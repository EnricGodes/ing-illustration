import { CONFIDENCE, HAIR, IMAGE, POSE } from '../config/matcherThresholds';
import { buildRankedFeatures, confidenceFor } from './assetMatcher';
import {
  extractHairColour,
  extractSkinTone,
  measureEyelidDarkness,
  measureTeethBrightness,
} from './colourExtraction';
import { LM, measureFeatures, type Point } from './faceAnalysis';
import { getPixels, type WorkingImage } from './imagePrep';
import { loadModels } from './modelLoader';
import { describeHair, type FaceBox, type Mask } from './segmentation';
import {
  AnalysisError,
  type AnalysisStage,
  type PhotoProposal,
  type RankedFeatures,
} from './types';

export type ProgressCallback = (stage: AnalysisStage) => void;

/** Let the browser paint between the synchronous MediaPipe calls. */
const yieldToUi = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Run the full local analysis and produce an editable proposal.
 *
 * MediaPipe's IMAGE-mode calls are synchronous, so the pipeline yields to the
 * event loop between stages to keep the progress states visible and the UI
 * responsive. Only the downscaled working copy is ever processed.
 */
export async function analysePhoto(
  image: WorkingImage,
  onProgress: ProgressCallback,
): Promise<PhotoProposal> {
  const warnings: string[] = [];

  onProgress('loading-models');
  const models = await loadModels();
  await yieldToUi();

  onProgress('detecting-face');
  const faceResult = models.faceLandmarker.detect(image.canvas);
  const faces = faceResult.faceLandmarks ?? [];

  if (faces.length === 0) {
    throw new AnalysisError(
      'No face was detected in that photo.',
      'Use a clear, front-facing portrait where the whole head is visible.',
    );
  }
  if (faces.length > 1) {
    throw new AnalysisError(
      `${faces.length} faces were detected.`,
      'This tool illustrates one person. Use a photo with a single face.',
    );
  }

  const points = faces[0] as Point[];
  const face = boundingBox(points);

  if (face.width * face.height < IMAGE.minFaceFraction) {
    throw new AnalysisError(
      'The face is too small in that photo to analyse.',
      'Move closer, or crop the photo so the head fills more of the frame.',
    );
  }
  if (
    face.x < -IMAGE.edgeMargin ||
    face.y < -IMAGE.edgeMargin ||
    face.x + face.width > 1 + IMAGE.edgeMargin ||
    face.y + face.height > 1 + IMAGE.edgeMargin
  ) {
    warnings.push('Part of the face falls outside the photo, so the result may be off.');
  }

  await yieldToUi();
  onProgress('analysing-features');

  const blendshapes = toBlendshapeMap(faceResult);
  const pixels = getPixels(image);

  const eyeCentres = [
    midpoint(points[LM.leftEyeOuter], points[LM.leftEyeInner]),
    midpoint(points[LM.rightEyeOuter], points[LM.rightEyeInner]),
  ];
  const eyeWidth = Math.abs(points[LM.leftEyeOuter].x - points[LM.leftEyeInner].x);

  const measurements = measureFeatures(points, blendshapes, {
    eyelidDarkness: measureEyelidDarkness(
      pixels,
      image.width,
      image.height,
      eyeCentres,
      eyeWidth,
    ),
    teethBrightness: measureTeethBrightness(pixels, image.width, image.height, {
      x: Math.min(points[LM.mouthLeft].x, points[LM.mouthRight].x),
      y: points[LM.mouthUpperInner].y,
      width: Math.abs(points[LM.mouthRight].x - points[LM.mouthLeft].x),
      height: Math.max(0.001, points[LM.mouthLowerInner].y - points[LM.mouthUpperInner].y),
    }),
  });

  // Pose validation: a turned or tilted head invalidates the width ratios the
  // nose and mouth rules depend on.
  const poseOk =
    Math.abs(measurements.yaw) <= POSE.maxYawDegrees &&
    Math.abs(measurements.roll) <= POSE.maxRollDegrees &&
    Math.abs(measurements.pitch) <= POSE.maxPitchDegrees;

  if (!poseOk) {
    throw new AnalysisError(
      'That face is turned or tilted too far from the camera.',
      'Use a photo where the person looks straight at the camera.',
    );
  }

  const poseMarginal =
    Math.abs(measurements.yaw) > POSE.cautionYawDegrees ||
    Math.abs(measurements.roll) > POSE.cautionRollDegrees;
  if (poseMarginal) {
    warnings.push('The head is slightly turned, so proportions are less reliable.');
  }

  await yieldToUi();

  const segResult = models.imageSegmenter.segment(image.canvas);
  const mask = toMask(segResult);
  segResult.close();

  const hairDescriptors = describeHair(mask, face);
  if (hairDescriptors.maskQuality < CONFIDENCE.minMaskQuality) {
    warnings.push('The hair outline is unclear, so hair suggestions are less reliable.');
  }
  if (hairDescriptors.heightRatio > 0 && face.y < 0.02) {
    warnings.push('The hair may be cropped by the top of the photo.');
  }

  const headwearLikely = hairDescriptors.accessoryFraction >= HAIR.headwearAccessoryFraction;

  const skinTone = extractSkinTone(pixels, image.width, mask, face);
  const hairColour = extractHairColour(pixels, image.width, mask, face, headwearLikely);

  await yieldToUi();
  onProgress('matching');

  const ranked: RankedFeatures = buildRankedFeatures(measurements, hairDescriptors);
  const quality = poseMarginal ? 0.5 : 1;

  const confidence = {
    // Hairstyle recognition is the least reliable step and is never High.
    hair: confidenceFor(ranked.hair, hairDescriptors.maskQuality, { neverHigh: true }),
    eyebrows: confidenceFor(ranked.eyebrows, quality),
    eyes: confidenceFor(ranked.eyes, quality),
    nose: confidenceFor(ranked.nose, quality),
    mouth: confidenceFor(ranked.mouth, quality),
    expression: confidenceFor(ranked.expression, quality),
  };

  onProgress('ready');

  return { skinTone, hairColour, ranked, confidence, headwearLikely, warnings };
}

function boundingBox(points: Point[]): FaceBox {
  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function midpoint(a: Point, b: Point): { x: number; y: number } {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function toBlendshapeMap(result: {
  faceBlendshapes?: { categories: { categoryName: string; score: number }[] }[];
}): Record<string, number> {
  const map: Record<string, number> = {};
  for (const category of result.faceBlendshapes?.[0]?.categories ?? []) {
    map[category.categoryName] = category.score;
  }
  return map;
}

function toMask(result: { categoryMask?: { getAsUint8Array(): Uint8Array; width: number; height: number } }): Mask {
  const categoryMask = result.categoryMask;
  if (!categoryMask) {
    throw new AnalysisError(
      'Segmentation produced no mask for that photo.',
      'Try a photo with clearer separation between the person and the background.',
    );
  }
  return {
    data: categoryMask.getAsUint8Array(),
    width: categoryMask.width,
    height: categoryMask.height,
  };
}
