import { converter } from 'culori';
import { COLOUR } from '../config/matcherThresholds';
import { HAIR_COLOURS, PRIMARY_COLOURS, SKIN_TONES } from '../config/palettes';
import { nearestSwatch, rgbToHex } from '../svg/colourUtils';
import { SEG, type FaceBox, type Mask } from './segmentation';
import type { ColourProposal } from './types';
import type { Confidence } from '../state/types';

const toOklch = converter('oklch');

interface Sample {
  r: number;
  g: number;
  b: number;
  l: number;
  c: number;
}

/**
 * Collect pixels belonging to a mask category, discarding anything that would
 * bias the estimate: deep shadow, blown highlights and high-chroma pixels
 * (makeup, colour cast, coloured lighting).
 */
function collectSamples(
  pixels: Uint8ClampedArray,
  imageWidth: number,
  mask: Mask,
  category: number,
  region: ((x: number, y: number) => boolean) | null,
  maxChroma: number,
): Sample[] {
  const samples: Sample[] = [];
  const scaleX = imageWidth / mask.width;
  const scaleY = pixels.length / 4 / imageWidth / mask.height;

  for (let my = 0; my < mask.height; my++) {
    for (let mx = 0; mx < mask.width; mx++) {
      if (mask.data[my * mask.width + mx] !== category) continue;

      const nx = mx / mask.width;
      const ny = my / mask.height;
      if (region && !region(nx, ny)) continue;

      const px = Math.floor(mx * scaleX);
      const py = Math.floor(my * scaleY);
      const offset = (py * imageWidth + px) * 4;
      if (offset < 0 || offset + 2 >= pixels.length) continue;

      const r = pixels[offset];
      const g = pixels[offset + 1];
      const b = pixels[offset + 2];
      const oklch = toOklch({ mode: 'rgb', r: r / 255, g: g / 255, b: b / 255 });
      const l = oklch?.l ?? 0;
      const c = oklch?.c ?? 0;

      if (l < COLOUR.minLightness || l > COLOUR.maxLightness) continue;
      if (c > maxChroma) continue;

      samples.push({ r, g, b, l, c });
    }
  }

  return samples;
}

/**
 * Robust central colour: sort by lightness, keep the interquartile band and
 * take the per-channel median. Resistant to the shadows and specular highlights
 * that a plain mean would smear together.
 */
function robustMedian(samples: Sample[]): { r: number; g: number; b: number } {
  const sorted = [...samples].sort((a, b) => a.l - b.l);
  const lo = Math.floor(sorted.length * COLOUR.lowPercentile);
  const hi = Math.ceil(sorted.length * COLOUR.highPercentile);
  const band = sorted.slice(lo, Math.max(lo + 1, hi));

  const median = (values: number[]) => {
    const s = [...values].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  };

  return {
    r: median(band.map((s) => s.r)),
    g: median(band.map((s) => s.g)),
    b: median(band.map((s) => s.b)),
  };
}

function confidenceFromSamples(count: number): Confidence {
  if (count < COLOUR.minSamples) return 'Low';
  if (count < COLOUR.goodSamples) return 'Medium';
  return 'High';
}

/**
 * Skin tone from safe cheek and forehead regions only.
 *
 * The face-skin mask already excludes hair and clothing; the region filter
 * additionally avoids the eye band and the mouth, where eyebrows, lashes and
 * lips would drag the sample away from the true skin colour.
 */
export function extractSkinTone(
  pixels: Uint8ClampedArray,
  imageWidth: number,
  mask: Mask,
  face: FaceBox,
): ColourProposal {
  const eyeBandTop = face.y + face.height * 0.28;
  const eyeBandBottom = face.y + face.height * 0.52;
  const mouthTop = face.y + face.height * 0.62;

  const samples = collectSamples(
    pixels,
    imageWidth,
    mask,
    SEG.faceSkin,
    (x, y) => {
      if (x < face.x || x > face.x + face.width) return false;
      if (y < face.y + face.height * 0.08) return false;
      // Skip the eye band and everything at or below the mouth.
      if (y > eyeBandTop && y < eyeBandBottom) return false;
      if (y > mouthTop) return false;
      return true;
    },
    COLOUR.maxSkinChroma,
  );

  if (samples.length === 0) {
    return {
      hex: SKIN_TONES[7],
      confidence: 'Low',
      reasons: ['no usable face-skin pixels; fell back to a mid tone'],
    };
  }

  const median = robustMedian(samples);
  const raw = rgbToHex(median);
  return {
    hex: nearestSwatch(raw, SKIN_TONES),
    confidence: confidenceFromSamples(samples.length),
    reasons: [
      `${samples.length} cheek and forehead pixels`,
      `sampled ${raw}, snapped to the nearest approved skin tone in OKLab`,
    ],
  };
}

/**
 * Hair (or headwear) colour from the central part of the mask.
 *
 * Chroma is not clamped as tightly as for skin: dyed hair and coloured hijabs
 * are legitimately saturated.
 */
export function extractHairColour(
  pixels: Uint8ClampedArray,
  imageWidth: number,
  mask: Mask,
  face: FaceBox,
  headwear: boolean,
): ColourProposal {
  const palette = headwear ? PRIMARY_COLOURS : HAIR_COLOURS;
  const category = headwear ? SEG.accessory : SEG.hair;

  // Prefer the crown: it is the least likely part to be in shadow or motion.
  const samples = collectSamples(
    pixels,
    imageWidth,
    mask,
    category,
    (_x, y) => y < face.y + face.height * 0.5,
    1,
  );
  const usable = samples.length > 0
    ? samples
    : collectSamples(pixels, imageWidth, mask, category, null, 1);

  if (usable.length === 0) {
    return {
      hex: palette[0],
      confidence: 'Low',
      reasons: [
        `no usable ${headwear ? 'headwear' : 'hair'} pixels; fell back to the first approved colour`,
      ],
    };
  }

  const median = robustMedian(usable);
  const raw = rgbToHex(median);
  return {
    hex: nearestSwatch(raw, palette),
    confidence: confidenceFromSamples(usable.length),
    reasons: [
      `${usable.length} ${headwear ? 'headwear' : 'hair'} pixels`,
      `sampled ${raw}, snapped to the nearest approved colour in OKLab`,
    ],
  };
}

/**
 * Mean darkness of the pixels just above each eye.
 *
 * A conservative, deliberately weak signal for eye makeup; the matcher never
 * lets it win a category on its own.
 */
export function measureEyelidDarkness(
  pixels: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  eyeCentres: { x: number; y: number }[],
  eyeWidth: number,
): number {
  let dark = 0;
  let total = 0;
  const halfW = Math.max(2, Math.round(eyeWidth * imageWidth * 0.6));
  const halfH = Math.max(2, Math.round(eyeWidth * imageWidth * 0.35));

  for (const centre of eyeCentres) {
    const cx = Math.round(centre.x * imageWidth);
    const cy = Math.round(centre.y * imageHeight) - halfH;
    for (let y = cy - halfH; y <= cy + halfH; y++) {
      for (let x = cx - halfW; x <= cx + halfW; x++) {
        if (x < 0 || y < 0 || x >= imageWidth || y >= imageHeight) continue;
        const offset = (y * imageWidth + x) * 4;
        const luma =
          (0.2126 * pixels[offset] + 0.7152 * pixels[offset + 1] + 0.0722 * pixels[offset + 2]) /
          255;
        total++;
        if (luma < 0.35) dark++;
      }
    }
  }

  return total === 0 ? 0 : dark / total;
}

/** Fraction of bright pixels inside the mouth opening: a teeth test. */
export function measureTeethBrightness(
  pixels: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  mouth: { x: number; y: number; width: number; height: number },
): number {
  const x0 = Math.max(0, Math.round(mouth.x * imageWidth));
  const x1 = Math.min(imageWidth - 1, Math.round((mouth.x + mouth.width) * imageWidth));
  const y0 = Math.max(0, Math.round(mouth.y * imageHeight));
  const y1 = Math.min(imageHeight - 1, Math.round((mouth.y + mouth.height) * imageHeight));

  let bright = 0;
  let total = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const offset = (y * imageWidth + x) * 4;
      const oklch = toOklch({
        mode: 'rgb',
        r: pixels[offset] / 255,
        g: pixels[offset + 1] / 255,
        b: pixels[offset + 2] / 255,
      });
      total++;
      // Teeth are bright and nearly neutral; lips are bright but saturated.
      if ((oklch?.l ?? 0) > 0.72 && (oklch?.c ?? 1) < 0.06) bright++;
    }
  }

  return total === 0 ? 0 : bright / total;
}
