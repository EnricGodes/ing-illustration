/**
 * Every threshold and scoring weight used by the photo matcher.
 *
 * Kept together and named so the heuristics stay inspectable and tunable; the
 * matcher itself must contain no bare numbers.
 */

export const POSE = {
  /** Beyond these the photo is not usably frontal. */
  maxYawDegrees: 22,
  maxRollDegrees: 18,
  maxPitchDegrees: 22,
  /** Above these, still usable but downgraded to low confidence. */
  cautionYawDegrees: 12,
  cautionRollDegrees: 10,
} as const;

export const IMAGE = {
  maxFileBytes: 12 * 1024 * 1024,
  acceptedTypes: ['image/jpeg', 'image/png', 'image/webp'],
  /** Longest edge of the working copy. Enough detail, cheap enough to process. */
  workingMaxEdge: 768,
  /** Face bounding box below this fraction of the image is too small to read. */
  minFaceFraction: 0.06,
  /** Face must sit inside the frame by at least this margin, in normalised units. */
  edgeMargin: 0.01,
} as const;

export const CONFIDENCE = {
  /** Score gap between the top two candidates that counts as a clear winner. */
  clearMargin: 0.14,
  closeMargin: 0.06,
  /** Segmentation masks below this quality never produce a high confidence. */
  minMaskQuality: 0.35,
} as const;

export const COLOUR = {
  /** Percentile band kept when taking a robust median sample. */
  lowPercentile: 0.25,
  highPercentile: 0.75,
  /** Reject near-black and near-blown pixels before sampling. */
  minLightness: 0.12,
  maxLightness: 0.95,
  /** High-chroma pixels are usually makeup or colour cast, not skin. */
  maxSkinChroma: 0.16,
  /** Minimum usable samples; below this the colour is low confidence. */
  minSamples: 120,
  goodSamples: 600,
} as const;

/** Eye ranking. Openness is eyelid gap / eye width. */
export const EYES = {
  closedOpenness: 0.12,
  narrowedOpenness: 0.22,
  neutralOpenness: 0.32,
  /** Per-eye openness difference that reads as a wink. */
  winkAsymmetry: 0.14,
  /** Iris displacement, normalised by eye width. */
  lookUpOffset: 0.12,
  lookSideOffset: 0.14,
  /** Thoughtful is an upward-and-aside gaze with a relaxed lid. */
  thoughtfulOffset: 0.08,
  /** Conservative dark-pixel fraction around the lid that hints at makeup. */
  makeupDarkness: 0.42,
  makeupWeight: 0.35,
} as const;

/** Eyebrow ranking. Slope is positive when the outer end sits higher. */
export const BROWS = {
  raisedHeight: 0.10,
  loweredHeight: 0.055,
  strongSlope: 0.09,
  mildSlope: 0.035,
  asymmetryThreshold: 0.05,
} as const;

/** Nose ranking, all ratios against face width or height. */
export const NOSE = {
  wideRatio: 0.30,
  mediumRatio: 0.25,
  smallRatio: 0.21,
  tinyRatio: 0.18,
  longRatio: 0.28,
  /** Rounded is a weak heuristic; it never outranks a clear width match alone. */
  roundedPenalty: 0.15,
} as const;

/** Mouth ranking. */
export const MOUTH = {
  wideRatio: 0.42,
  mediumRatio: 0.35,
  openRatio: 0.18,
  slightlyOpenRatio: 0.08,
  smileCornerLift: 0.035,
  strongSmileBlendshape: 0.45,
  frownBlendshape: 0.30,
  asymmetryThreshold: 0.03,
  /** Bright-pixel fraction inside the mouth that indicates visible teeth. */
  teethBrightness: 0.30,
} as const;

/** Expression details are proposed only on strong evidence. */
export const EXPRESSION = {
  smileLinesBlendshape: 0.55,
  smileLinesCornerLift: 0.045,
  chinDetailJawOpen: 0.35,
  chinDetailMinScore: 0.6,
} as const;

/**
 * Hair silhouette matching weights.
 *
 * Hairstyle recognition is the least reliable part of the pipeline, so these
 * weights are deliberately spread across several weak descriptors rather than
 * trusting any single one.
 */
export const HAIR = {
  weights: {
    widthRatio: 0.18,
    heightRatio: 0.16,
    bottomExtent: 0.22,
    areaAboveHead: 0.12,
    symmetry: 0.10,
    lobeCount: 0.10,
    centreParting: 0.06,
    edgeIrregularity: 0.06,
  },
  /** Accessory pixels above this fraction make headwear the likelier reading. */
  headwearAccessoryFraction: 0.35,
  /** Hair is never proposed with high confidence; always show three options. */
  alternativesShown: 3,
} as const;

/** Reference silhouette descriptors per hair style, on a 0..1 scale.
 *
 * Derived from the supplied artwork's geometry rather than measured at runtime,
 * so matching stays deterministic and testable.
 */
export const HAIR_REFERENCE: Record<
  string,
  {
    widthRatio: number;
    heightRatio: number;
    bottomExtent: number;
    areaAboveHead: number;
    symmetry: number;
    lobeCount: number;
    centreParting: number;
    edgeIrregularity: number;
  }
> = {
  afro:              { widthRatio: 0.95, heightRatio: 0.85, bottomExtent: 0.45, areaAboveHead: 0.80, symmetry: 0.95, lobeCount: 0, centreParting: 0.0, edgeIrregularity: 0.75 },
  colas:             { widthRatio: 0.90, heightRatio: 0.60, bottomExtent: 0.50, areaAboveHead: 0.45, symmetry: 0.92, lobeCount: 2, centreParting: 0.3, edgeIrregularity: 0.35 },
  'colas-largas':    { widthRatio: 0.88, heightRatio: 0.75, bottomExtent: 0.80, areaAboveHead: 0.40, symmetry: 0.92, lobeCount: 2, centreParting: 0.3, edgeIrregularity: 0.35 },
  'cola-rizada':     { widthRatio: 0.78, heightRatio: 0.72, bottomExtent: 0.70, areaAboveHead: 0.45, symmetry: 0.55, lobeCount: 1, centreParting: 0.1, edgeIrregularity: 0.80 },
  corto:             { widthRatio: 0.72, heightRatio: 0.42, bottomExtent: 0.12, areaAboveHead: 0.40, symmetry: 0.85, lobeCount: 0, centreParting: 0.1, edgeIrregularity: 0.30 },
  'corto-asimetrico':{ widthRatio: 0.74, heightRatio: 0.45, bottomExtent: 0.18, areaAboveHead: 0.42, symmetry: 0.45, lobeCount: 0, centreParting: 0.0, edgeIrregularity: 0.35 },
  'corto-flequillo': { widthRatio: 0.74, heightRatio: 0.45, bottomExtent: 0.15, areaAboveHead: 0.45, symmetry: 0.88, lobeCount: 0, centreParting: 0.0, edgeIrregularity: 0.28 },
  flequillo:         { widthRatio: 0.70, heightRatio: 0.38, bottomExtent: 0.10, areaAboveHead: 0.42, symmetry: 0.90, lobeCount: 0, centreParting: 0.0, edgeIrregularity: 0.22 },
  trenzas:           { widthRatio: 0.82, heightRatio: 0.80, bottomExtent: 0.82, areaAboveHead: 0.40, symmetry: 0.90, lobeCount: 2, centreParting: 0.6, edgeIrregularity: 0.55 },
  'hiyab-lateral':   { widthRatio: 0.92, heightRatio: 0.82, bottomExtent: 0.65, areaAboveHead: 0.55, symmetry: 0.50, lobeCount: 0, centreParting: 0.0, edgeIrregularity: 0.15 },
  'hiyab-recto':     { widthRatio: 0.92, heightRatio: 0.82, bottomExtent: 0.60, areaAboveHead: 0.55, symmetry: 0.95, lobeCount: 0, centreParting: 0.0, edgeIrregularity: 0.12 },
  'largo-liso':      { widthRatio: 0.84, heightRatio: 0.88, bottomExtent: 0.90, areaAboveHead: 0.42, symmetry: 0.93, lobeCount: 0, centreParting: 0.2, edgeIrregularity: 0.18 },
  'largo-repartido': { widthRatio: 0.84, heightRatio: 0.88, bottomExtent: 0.90, areaAboveHead: 0.40, symmetry: 0.94, lobeCount: 0, centreParting: 0.9, edgeIrregularity: 0.20 },
  'largo-suelto':    { widthRatio: 0.86, heightRatio: 0.86, bottomExtent: 0.85, areaAboveHead: 0.45, symmetry: 0.88, lobeCount: 0, centreParting: 0.3, edgeIrregularity: 0.30 },
  medio:             { widthRatio: 0.80, heightRatio: 0.62, bottomExtent: 0.45, areaAboveHead: 0.45, symmetry: 0.90, lobeCount: 0, centreParting: 0.3, edgeIrregularity: 0.25 },
  'monitos-altos':   { widthRatio: 0.78, heightRatio: 0.55, bottomExtent: 0.10, areaAboveHead: 0.70, symmetry: 0.90, lobeCount: 2, centreParting: 0.4, edgeIrregularity: 0.30 },
  'monitos-bajos':   { widthRatio: 0.84, heightRatio: 0.58, bottomExtent: 0.40, areaAboveHead: 0.45, symmetry: 0.90, lobeCount: 2, centreParting: 0.4, edgeIrregularity: 0.30 },
  monos:             { widthRatio: 0.86, heightRatio: 0.58, bottomExtent: 0.38, areaAboveHead: 0.55, symmetry: 0.92, lobeCount: 2, centreParting: 0.4, edgeIrregularity: 0.32 },
  'mono-alto':       { widthRatio: 0.70, heightRatio: 0.58, bottomExtent: 0.08, areaAboveHead: 0.72, symmetry: 0.85, lobeCount: 1, centreParting: 0.2, edgeIrregularity: 0.25 },
  'mono-lateral':    { widthRatio: 0.80, heightRatio: 0.52, bottomExtent: 0.30, areaAboveHead: 0.45, symmetry: 0.42, lobeCount: 1, centreParting: 0.1, edgeIrregularity: 0.28 },
  redondo:           { widthRatio: 0.90, heightRatio: 0.65, bottomExtent: 0.35, areaAboveHead: 0.60, symmetry: 0.94, lobeCount: 0, centreParting: 0.0, edgeIrregularity: 0.25 },
  rizado:            { widthRatio: 0.92, heightRatio: 0.85, bottomExtent: 0.75, areaAboveHead: 0.60, symmetry: 0.85, lobeCount: 0, centreParting: 0.2, edgeIrregularity: 0.85 },
  'rizado-corto':    { widthRatio: 0.80, heightRatio: 0.48, bottomExtent: 0.15, areaAboveHead: 0.52, symmetry: 0.85, lobeCount: 0, centreParting: 0.1, edgeIrregularity: 0.80 },
  'suelto-mono':     { widthRatio: 0.78, heightRatio: 0.60, bottomExtent: 0.35, areaAboveHead: 0.62, symmetry: 0.70, lobeCount: 1, centreParting: 0.2, edgeIrregularity: 0.35 },
  voluminoso:        { widthRatio: 0.98, heightRatio: 0.90, bottomExtent: 0.72, areaAboveHead: 0.70, symmetry: 0.92, lobeCount: 0, centreParting: 0.1, edgeIrregularity: 0.55 },
};
