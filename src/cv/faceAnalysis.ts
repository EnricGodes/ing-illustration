import type { FeatureMeasurements } from './types';

/**
 * Landmark indices into the MediaPipe 478-point face mesh (468 face + 10 iris).
 * Named rather than inlined so the geometry below stays readable.
 */
export const LM = {
  faceLeft: 234,
  faceRight: 454,
  forehead: 10,
  chin: 152,

  leftEyeOuter: 33,
  leftEyeInner: 133,
  leftEyeUpper: 159,
  leftEyeLower: 145,
  rightEyeOuter: 263,
  rightEyeInner: 362,
  rightEyeUpper: 386,
  rightEyeLower: 374,

  leftIris: 468,
  rightIris: 473,

  leftBrowInner: 55,
  leftBrowMid: 105,
  leftBrowOuter: 46,
  rightBrowInner: 285,
  rightBrowMid: 334,
  rightBrowOuter: 276,

  noseTip: 1,
  noseBridge: 168,
  noseBottom: 2,
  noseLeftAlar: 129,
  noseRightAlar: 358,

  mouthLeft: 61,
  mouthRight: 291,
  mouthUpperInner: 13,
  mouthLowerInner: 14,
  mouthUpperOuter: 0,
  mouthLowerOuter: 17,
} as const;

export interface Point {
  x: number;
  y: number;
  z?: number;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/**
 * Head pose in degrees, estimated from the mesh alone.
 *
 * Deliberately simple: this only has to decide whether the photo is usably
 * frontal, not reconstruct an accurate 3D pose.
 */
export function estimatePose(pts: Point[]): { yaw: number; pitch: number; roll: number } {
  const left = pts[LM.faceLeft];
  const right = pts[LM.faceRight];
  const nose = pts[LM.noseTip];
  const forehead = pts[LM.forehead];
  const chin = pts[LM.chin];

  const leftEye = mid(pts[LM.leftEyeOuter], pts[LM.leftEyeInner]);
  const rightEye = mid(pts[LM.rightEyeOuter], pts[LM.rightEyeInner]);

  // Roll: tilt of the inter-ocular line.
  const roll = (Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * 180) / Math.PI;

  // Yaw: how far the nose sits from the horizontal centre of the face oval.
  const faceWidth = Math.abs(right.x - left.x) || 1e-6;
  const noseOffset = (nose.x - (left.x + right.x) / 2) / faceWidth;
  const yaw = noseOffset * 180;

  // Pitch: where the nose tip falls between the brow line and the chin.
  const faceHeight = Math.abs(chin.y - forehead.y) || 1e-6;
  const expected = 0.5;
  const actual = (nose.y - forehead.y) / faceHeight;
  const pitch = (actual - expected) * 180;

  return { yaw, pitch, roll };
}

/** Vertical eyelid gap divided by eye width. */
function eyeOpenness(pts: Point[], side: 'left' | 'right'): number {
  const [outer, inner, upper, lower] =
    side === 'left'
      ? [LM.leftEyeOuter, LM.leftEyeInner, LM.leftEyeUpper, LM.leftEyeLower]
      : [LM.rightEyeOuter, LM.rightEyeInner, LM.rightEyeUpper, LM.rightEyeLower];
  const width = dist(pts[outer], pts[inner]) || 1e-6;
  return dist(pts[upper], pts[lower]) / width;
}

/**
 * Derive every normalised measurement the matcher needs.
 *
 * All ratios are relative to face width or height, so results do not depend on
 * the photo's resolution or how much of the frame the face fills.
 */
export function measureFeatures(
  pts: Point[],
  blendshapes: Record<string, number>,
  extra: { eyelidDarkness: number; teethBrightness: number },
): FeatureMeasurements {
  const faceWidth = dist(pts[LM.faceLeft], pts[LM.faceRight]) || 1e-6;
  const faceHeight = dist(pts[LM.forehead], pts[LM.chin]) || 1e-6;
  const { yaw, pitch, roll } = estimatePose(pts);

  const opennessLeft = eyeOpenness(pts, 'left');
  const opennessRight = eyeOpenness(pts, 'right');

  // Iris displacement inside the eye opening, normalised by eye width.
  const leftEyeCentre = mid(pts[LM.leftEyeOuter], pts[LM.leftEyeInner]);
  const rightEyeCentre = mid(pts[LM.rightEyeOuter], pts[LM.rightEyeInner]);
  const leftEyeWidth = dist(pts[LM.leftEyeOuter], pts[LM.leftEyeInner]) || 1e-6;
  const rightEyeWidth = dist(pts[LM.rightEyeOuter], pts[LM.rightEyeInner]) || 1e-6;

  const irisOffsetX =
    ((pts[LM.leftIris]?.x ?? leftEyeCentre.x) - leftEyeCentre.x) / leftEyeWidth / 2 +
    ((pts[LM.rightIris]?.x ?? rightEyeCentre.x) - rightEyeCentre.x) / rightEyeWidth / 2;
  const irisOffsetY =
    ((pts[LM.leftIris]?.y ?? leftEyeCentre.y) - leftEyeCentre.y) / leftEyeWidth / 2 +
    ((pts[LM.rightIris]?.y ?? rightEyeCentre.y) - rightEyeCentre.y) / rightEyeWidth / 2;

  // Brow height above the eye, and the inner-to-outer tilt.
  const leftBrowHeight = (leftEyeCentre.y - pts[LM.leftBrowMid].y) / faceHeight;
  const rightBrowHeight = (rightEyeCentre.y - pts[LM.rightBrowMid].y) / faceHeight;
  const browHeight = (leftBrowHeight + rightBrowHeight) / 2;

  // Positive slope = outer end sits higher than the inner end.
  const leftSlope = (pts[LM.leftBrowInner].y - pts[LM.leftBrowOuter].y) / faceHeight;
  const rightSlope = (pts[LM.rightBrowInner].y - pts[LM.rightBrowOuter].y) / faceHeight;
  const browSlope = (leftSlope + rightSlope) / 2;

  const noseWidthRatio = dist(pts[LM.noseLeftAlar], pts[LM.noseRightAlar]) / faceWidth;
  const noseLengthRatio = dist(pts[LM.noseBridge], pts[LM.noseBottom]) / faceHeight;

  const mouthLeft = pts[LM.mouthLeft];
  const mouthRight = pts[LM.mouthRight];
  const mouthWidthRatio = dist(mouthLeft, mouthRight) / faceWidth;
  const mouthOpenRatio = dist(pts[LM.mouthUpperInner], pts[LM.mouthLowerInner]) / faceHeight;

  // Corner lift: how far the corners sit above the mouth's own centre line.
  const mouthCentreY = (pts[LM.mouthUpperOuter].y + pts[LM.mouthLowerOuter].y) / 2;
  const mouthCornerLift =
    (mouthCentreY - (mouthLeft.y + mouthRight.y) / 2) / faceHeight;
  const mouthAsymmetry = Math.abs(mouthLeft.y - mouthRight.y) / faceHeight;

  return {
    yaw,
    pitch,
    roll,
    faceWidth,
    faceHeight,
    eyeOpenness: (opennessLeft + opennessRight) / 2,
    eyeOpennessLeft: opennessLeft,
    eyeOpennessRight: opennessRight,
    irisOffsetX,
    irisOffsetY,
    eyelidDarkness: extra.eyelidDarkness,
    browHeight,
    browSlope,
    browAsymmetry: Math.abs(leftBrowHeight - rightBrowHeight),
    noseWidthRatio,
    noseLengthRatio,
    mouthWidthRatio,
    mouthOpenRatio,
    mouthCornerLift,
    mouthAsymmetry,
    teethBrightness: extra.teethBrightness,
    blendshapes,
  };
}
