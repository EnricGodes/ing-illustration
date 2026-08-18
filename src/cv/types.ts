import type { Confidence } from '../state/types';

export interface RankedMatch {
  assetId: string;
  /** 0..1, higher is a better fit. Never shown as a percentage in the UI. */
  score: number;
  /** Human-readable justifications, surfaced in the diagnostics panel. */
  reasons: string[];
}

export interface ColourProposal {
  hex: string;
  confidence: Confidence;
  reasons: string[];
}

/** Feature categories the matcher ranks. Keys match the manual control ids. */
export interface RankedFeatures {
  hair: RankedMatch[];
  eyebrows: RankedMatch[];
  eyes: RankedMatch[];
  nose: RankedMatch[];
  mouth: RankedMatch[];
  expression: RankedMatch[];
}

export interface PhotoProposal {
  skinTone: ColourProposal;
  hairColour: ColourProposal;
  ranked: RankedFeatures;
  confidence: Record<keyof RankedFeatures, Confidence>;
  /** True when the dominant head covering looks like headwear rather than hair. */
  headwearLikely: boolean;
  warnings: string[];
}

/** Normalised, resolution-independent measurements taken from the face mesh. */
export interface FeatureMeasurements {
  /** Degrees. Positive yaw = turned to the subject's left. */
  yaw: number;
  pitch: number;
  roll: number;

  faceWidth: number;
  faceHeight: number;

  /** Eyelid opening / eye width, averaged and per side. */
  eyeOpenness: number;
  eyeOpennessLeft: number;
  eyeOpennessRight: number;
  irisOffsetX: number;
  irisOffsetY: number;
  eyelidDarkness: number;

  browHeight: number;
  browSlope: number;
  browAsymmetry: number;

  noseWidthRatio: number;
  noseLengthRatio: number;

  mouthWidthRatio: number;
  mouthOpenRatio: number;
  mouthCornerLift: number;
  mouthAsymmetry: number;
  teethBrightness: number;

  blendshapes: Record<string, number>;
}

/** Silhouette descriptors derived from the hair segmentation mask. */
export interface HairDescriptors {
  /** All values are normalised against face width/height. */
  widthRatio: number;
  heightRatio: number;
  areaAboveHead: number;
  sideLengthLeft: number;
  sideLengthRight: number;
  bottomExtent: number;
  symmetry: number;
  componentCount: number;
  centrePartingEvidence: number;
  lobeCount: number;
  edgeIrregularity: number;
  /** Fraction of the mask classified as clothes/accessory rather than hair. */
  accessoryFraction: number;
  /** 0..1 quality signal; low values force a low-confidence result. */
  maskQuality: number;
}

export type AnalysisStage =
  | 'idle'
  | 'loading-models'
  | 'detecting-face'
  | 'analysing-features'
  | 'matching'
  | 'ready'
  | 'error';

export const STAGE_LABELS: Record<AnalysisStage, string> = {
  idle: 'Idle',
  'loading-models': 'Loading local models',
  'detecting-face': 'Detecting face',
  'analysing-features': 'Analysing features',
  matching: 'Matching illustration',
  ready: 'Ready to review',
  error: 'Could not analyse',
};

/** A recoverable analysis failure with copy the UI can show directly. */
export class AnalysisError extends Error {
  constructor(
    message: string,
    readonly recovery: string,
  ) {
    super(message);
    this.name = 'AnalysisError';
  }
}
