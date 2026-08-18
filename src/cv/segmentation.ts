import type { HairDescriptors } from './types';

/**
 * SelfieMulticlass 256x256 category indices.
 * 0 background, 1 hair, 2 body-skin, 3 face-skin, 4 clothes, 5 others/accessories.
 */
export const SEG = {
  background: 0,
  hair: 1,
  bodySkin: 2,
  faceSkin: 3,
  clothes: 4,
  accessory: 5,
} as const;

export interface Mask {
  data: Uint8Array;
  width: number;
  height: number;
}

export interface FaceBox {
  /** Normalised 0..1 coordinates within the working image. */
  x: number;
  y: number;
  width: number;
  height: number;
}

const has = (mask: Mask, x: number, y: number, category: number) =>
  mask.data[y * mask.width + x] === category;

/**
 * Reduce the hair mask to a handful of coarse silhouette descriptors.
 *
 * These are intentionally simple and weak: they feed a weighted distance
 * function rather than a classifier, and hairstyle matching is documented as
 * the least reliable part of the pipeline.
 */
export function describeHair(mask: Mask, face: FaceBox): HairDescriptors {
  const { width, height } = mask;
  const faceW = Math.max(1, face.width * width);
  const faceH = Math.max(1, face.height * height);
  const faceTop = face.y * height;
  const faceBottom = (face.y + face.height) * height;
  const faceCentreX = (face.x + face.width / 2) * width;

  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  let hairPixels = 0;
  let accessoryPixels = 0;
  let aboveHead = 0;
  let leftPixels = 0;
  let rightPixels = 0;
  let totalNonBackground = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const category = mask.data[y * mask.width + x];
      if (category !== SEG.background) totalNonBackground++;
      if (category === SEG.accessory || category === SEG.clothes) {
        // Only count accessories that sit around the head, not clothing.
        if (y < faceBottom) accessoryPixels++;
      }
      if (category !== SEG.hair) continue;

      hairPixels++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (y < faceTop) aboveHead++;
      if (x < faceCentreX) leftPixels++;
      else rightPixels++;
    }
  }

  if (hairPixels === 0) {
    return emptyDescriptors();
  }

  const widthRatio = (maxX - minX) / faceW;
  const heightRatio = (maxY - minY) / faceH;
  const bottomExtent = Math.max(0, (maxY - faceBottom) / faceH);
  const areaAboveHead = aboveHead / hairPixels;
  const symmetry =
    1 - Math.abs(leftPixels - rightPixels) / Math.max(1, leftPixels + rightPixels);

  return {
    widthRatio: clamp01(widthRatio / 1.6),
    heightRatio: clamp01(heightRatio / 1.6),
    areaAboveHead: clamp01(areaAboveHead * 2),
    sideLengthLeft: clamp01(leftPixels / hairPixels * 2),
    sideLengthRight: clamp01(rightPixels / hairPixels * 2),
    bottomExtent: clamp01(bottomExtent),
    symmetry: clamp01(symmetry),
    componentCount: countComponents(mask, SEG.hair),
    centrePartingEvidence: centreParting(mask, face),
    lobeCount: countLobes(mask, face),
    edgeIrregularity: edgeIrregularity(mask, hairPixels),
    accessoryFraction: accessoryPixels / Math.max(1, totalNonBackground),
    maskQuality: clamp01(hairPixels / Math.max(1, faceW * faceH * 0.5)),
  };
}

function emptyDescriptors(): HairDescriptors {
  return {
    widthRatio: 0,
    heightRatio: 0,
    areaAboveHead: 0,
    sideLengthLeft: 0,
    sideLengthRight: 0,
    bottomExtent: 0,
    symmetry: 1,
    componentCount: 0,
    centrePartingEvidence: 0,
    lobeCount: 0,
    edgeIrregularity: 0,
    accessoryFraction: 0,
    maskQuality: 0,
  };
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/**
 * A centre parting shows as a gap in the hair mask on the vertical midline of
 * the upper forehead.
 */
function centreParting(mask: Mask, face: FaceBox): number {
  const cx = Math.round((face.x + face.width / 2) * mask.width);
  const top = Math.round(face.y * mask.height);
  const bottom = Math.round((face.y + face.height * 0.25) * mask.height);
  if (bottom <= top) return 0;

  let gaps = 0;
  let rows = 0;
  for (let y = top; y < bottom; y++) {
    rows++;
    if (!has(mask, cx, y, SEG.hair)) gaps++;
  }
  return rows === 0 ? 0 : gaps / rows;
}

/**
 * Buns and ponytails show as separate hair blobs outside the main silhouette.
 * Counted by scanning the row above the head for disconnected runs.
 */
function countLobes(mask: Mask, face: FaceBox): number {
  const y = Math.max(0, Math.round((face.y - face.height * 0.12) * mask.height));
  let runs = 0;
  let inRun = false;
  for (let x = 0; x < mask.width; x++) {
    const hair = has(mask, x, y, SEG.hair);
    if (hair && !inRun) runs++;
    inRun = hair;
  }
  return runs >= 2 ? Math.min(2, runs) : runs;
}

/** Perimeter-to-area ratio: curly and textured hair has a much longer edge. */
function edgeIrregularity(mask: Mask, hairPixels: number): number {
  let perimeter = 0;
  for (let y = 1; y < mask.height - 1; y++) {
    for (let x = 1; x < mask.width - 1; x++) {
      if (!has(mask, x, y, SEG.hair)) continue;
      if (
        !has(mask, x - 1, y, SEG.hair) ||
        !has(mask, x + 1, y, SEG.hair) ||
        !has(mask, x, y - 1, SEG.hair) ||
        !has(mask, x, y + 1, SEG.hair)
      ) {
        perimeter++;
      }
    }
  }
  // A perfect circle gives ~2*sqrt(pi*A); anything longer is texture.
  const ideal = 2 * Math.sqrt(Math.PI * Math.max(1, hairPixels));
  return clamp01((perimeter / ideal - 1) / 2);
}

/** Connected components of a category, via an iterative flood fill. */
export function countComponents(mask: Mask, category: number): number {
  const seen = new Uint8Array(mask.width * mask.height);
  let components = 0;
  const stack: number[] = [];

  for (let i = 0; i < mask.data.length; i++) {
    if (mask.data[i] !== category || seen[i]) continue;
    components++;
    stack.push(i);
    seen[i] = 1;
    let size = 0;

    while (stack.length) {
      const index = stack.pop()!;
      size++;
      const x = index % mask.width;
      const y = (index / mask.width) | 0;
      const neighbours = [
        x > 0 ? index - 1 : -1,
        x < mask.width - 1 ? index + 1 : -1,
        y > 0 ? index - mask.width : -1,
        y < mask.height - 1 ? index + mask.width : -1,
      ];
      for (const n of neighbours) {
        if (n >= 0 && !seen[n] && mask.data[n] === category) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }

    // Ignore speckle so noisy masks do not inflate the count.
    if (size < 12) components--;
  }

  return components;
}
