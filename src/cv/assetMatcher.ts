import {
  BROWS,
  CONFIDENCE,
  EXPRESSION,
  EYES,
  HAIR,
  HAIR_REFERENCE,
  MOUTH,
  NOSE,
} from '../config/matcherThresholds';
import { HAIR_STYLES } from '../config/hairStyles';
import type { Confidence } from '../state/types';
import type {
  FeatureMeasurements,
  HairDescriptors,
  RankedFeatures,
  RankedMatch,
} from './types';

/**
 * Deterministic feature -> asset matching.
 *
 * Every function here is pure and depends only on measurements plus the named
 * thresholds, so the same input always produces the same ranking and the logic
 * can be tested against fixed fixtures without running any model.
 */

interface Candidate {
  assetId: string;
  score: number;
  reasons: string[];
}

function rank(candidates: Candidate[]): RankedMatch[] {
  return [...candidates]
    .sort((a, b) => b.score - a.score || a.assetId.localeCompare(b.assetId))
    .map(({ assetId, score, reasons }) => ({
      assetId,
      score: clamp01(score),
      reasons,
    }));
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Score that peaks at 1 when `value` equals `target` and decays over `spread`. */
function proximity(value: number, target: number, spread: number): number {
  return clamp01(1 - Math.abs(value - target) / spread);
}

const bs = (m: FeatureMeasurements, name: string): number => m.blendshapes[name] ?? 0;

// ---------------------------------------------------------------------------
// Eyes

export function matchEyes(m: FeatureMeasurements): RankedMatch[] {
  const open = m.eyeOpenness;
  const asym = Math.abs(m.eyeOpennessLeft - m.eyeOpennessRight);
  const blink = Math.max(bs(m, 'eyeBlinkLeft'), bs(m, 'eyeBlinkRight'));
  const squint = Math.max(bs(m, 'eyeSquintLeft'), bs(m, 'eyeSquintRight'));
  const candidates: Candidate[] = [];

  candidates.push({
    assetId: 'eyes-cerrados',
    score: (open <= EYES.closedOpenness ? 0.9 : 0) + blink * 0.4,
    reasons: [`eyelid opening ${open.toFixed(2)}, blink blendshape ${blink.toFixed(2)}`],
  });

  candidates.push({
    assetId: 'eyes-guino',
    // A wink is one eye closed while the other stays open.
    score:
      asym >= EYES.winkAsymmetry && open > EYES.closedOpenness
        ? 0.55 + Math.min(0.4, asym * 2)
        : 0,
    reasons: [`left/right openness differs by ${asym.toFixed(2)}`],
  });

  candidates.push({
    assetId: 'eyes-entrecerrados',
    score:
      proximity(open, EYES.narrowedOpenness, 0.14) * 0.7 + squint * 0.3,
    reasons: [`opening ${open.toFixed(2)} near narrowed band, squint ${squint.toFixed(2)}`],
  });

  const sideways = Math.abs(m.irisOffsetX);
  candidates.push({
    assetId: 'eyes-laterales',
    score: sideways >= EYES.lookSideOffset ? 0.5 + Math.min(0.45, sideways * 2) : sideways * 1.5,
    reasons: [`horizontal iris offset ${m.irisOffsetX.toFixed(2)}`],
  });

  candidates.push({
    assetId: 'eyes-arriba',
    score: m.irisOffsetY <= -EYES.lookUpOffset ? 0.5 + Math.min(0.45, -m.irisOffsetY * 2) : 0,
    reasons: [`vertical iris offset ${m.irisOffsetY.toFixed(2)}`],
  });

  candidates.push({
    assetId: 'eyes-pensativos',
    // An unfocused, slightly-aside gaze with relaxed lids.
    score:
      m.irisOffsetY < -EYES.thoughtfulOffset && sideways > EYES.thoughtfulOffset
        ? 0.45 + Math.min(0.3, sideways)
        : 0.1,
    reasons: ['gaze drifts up and to one side'],
  });

  candidates.push({
    assetId: 'eyes-centrados',
    score: sideways < EYES.thoughtfulOffset && Math.abs(m.irisOffsetY) < EYES.thoughtfulOffset
      ? 0.6 + proximity(open, EYES.neutralOpenness, 0.2) * 0.3
      : 0.15,
    reasons: ['gaze is centred'],
  });

  candidates.push({
    assetId: 'eyes-neutros',
    score: proximity(open, EYES.neutralOpenness, 0.18) * 0.75,
    reasons: [`opening ${open.toFixed(2)} sits in the neutral band`],
  });

  candidates.push({
    assetId: 'eyes-maquillados',
    // Deliberately conservative: darkness around the lids is weak evidence and
    // must never win outright on its own.
    score:
      m.eyelidDarkness >= EYES.makeupDarkness
        ? m.eyelidDarkness * EYES.makeupWeight
        : 0,
    reasons: [
      `dark eyelid pixels ${m.eyelidDarkness.toFixed(2)} — makeup cannot be determined reliably`,
    ],
  });

  return rank(candidates);
}

// ---------------------------------------------------------------------------
// Eyebrows

export function matchEyebrows(m: FeatureMeasurements): RankedMatch[] {
  const raised = Math.max(bs(m, 'browInnerUp'), bs(m, 'browOuterUpLeft'), bs(m, 'browOuterUpRight'));
  const lowered = Math.max(bs(m, 'browDownLeft'), bs(m, 'browDownRight'));
  const slope = m.browSlope;
  const height = m.browHeight;

  const candidates: Candidate[] = [
    {
      assetId: 'eyebrows-enfadada',
      // Angry: brows pulled down and angled inward-down.
      score: lowered * 0.6 + (slope <= -BROWS.strongSlope ? 0.45 : 0),
      reasons: [`brow-down ${lowered.toFixed(2)}, slope ${slope.toFixed(3)}`],
    },
    {
      assetId: 'eyebrows-preocupada',
      // Worried: inner ends lifted, outer ends dropping.
      score: bs(m, 'browInnerUp') * 0.6 + (slope >= BROWS.strongSlope ? 0.4 : 0),
      reasons: [`inner brow raised ${bs(m, 'browInnerUp').toFixed(2)}`],
    },
    {
      assetId: 'eyebrows-curiosa',
      // Curious: one brow noticeably higher than the other.
      score:
        m.browAsymmetry >= BROWS.asymmetryThreshold
          ? 0.5 + Math.min(0.4, m.browAsymmetry * 4)
          : 0.1,
      reasons: [`brow asymmetry ${m.browAsymmetry.toFixed(3)}`],
    },
    {
      assetId: 'eyebrows-contenta',
      score: raised * 0.5 + (height >= BROWS.raisedHeight ? 0.4 : 0),
      reasons: [`brows raised, height ratio ${height.toFixed(3)}`],
    },
    {
      assetId: 'eyebrows-amable',
      // Friendly needs an actual gentle upward tilt, not merely an average
      // height, or it would beat Neutral on every expressionless face.
      score:
        slope > BROWS.mildSlope / 2 && slope < BROWS.strongSlope
          ? 0.5 + proximity(height, (BROWS.raisedHeight + BROWS.loweredHeight) / 2, 0.05) * 0.35
          : proximity(height, (BROWS.raisedHeight + BROWS.loweredHeight) / 2, 0.05) * 0.4,
      reasons: ['relaxed height with a gentle upward slope'],
    },
    {
      assetId: 'eyebrows-tranquila',
      score: proximity(height, BROWS.loweredHeight, 0.04) * 0.55,
      reasons: ['low, level brows'],
    },
    {
      assetId: 'eyebrows-seria',
      score: (lowered > 0.15 ? 0.35 : 0) + (Math.abs(slope) < BROWS.mildSlope ? 0.4 : 0),
      reasons: ['level brows held slightly low'],
    },
    {
      assetId: 'eyebrows-confundida',
      score:
        m.browAsymmetry >= BROWS.asymmetryThreshold && bs(m, 'browInnerUp') > 0.2
          ? 0.5 + Math.min(0.3, m.browAsymmetry * 3)
          : 0.05,
      reasons: ['asymmetric brows with a raised inner end'],
    },
    {
      assetId: 'eyebrows-neutral',
      score:
        Math.abs(slope) < BROWS.mildSlope &&
        m.browAsymmetry < BROWS.asymmetryThreshold &&
        raised < 0.2 &&
        lowered < 0.2
          ? 0.82
          : 0.25,
      reasons: ['no strong brow movement detected'],
    },
  ];

  return rank(candidates);
}

// ---------------------------------------------------------------------------
// Nose

export function matchNose(m: FeatureMeasurements): RankedMatch[] {
  const w = m.noseWidthRatio;
  const candidates: Candidate[] = [
    {
      assetId: 'nose-ancha',
      score: proximity(w, NOSE.wideRatio, 0.09),
      reasons: [`nose width ${w.toFixed(3)} of face width`],
    },
    {
      assetId: 'nose-mediana',
      score: proximity(w, NOSE.mediumRatio, 0.07),
      reasons: [`nose width ${w.toFixed(3)} of face width`],
    },
    {
      assetId: 'nose-pequena',
      score: proximity(w, NOSE.smallRatio, 0.06),
      reasons: [`nose width ${w.toFixed(3)} of face width`],
    },
    {
      assetId: 'nose-diminuta',
      score: proximity(w, NOSE.tinyRatio, 0.055),
      reasons: [`nose width ${w.toFixed(3)} of face width`],
    },
    {
      assetId: 'nose-redondeada',
      // Rounded is a weak visual reading of a short, wide tip; it is penalised
      // so it surfaces as an alternative rather than a confident winner.
      score:
        proximity(w, NOSE.mediumRatio, 0.09) *
          (m.noseLengthRatio < NOSE.longRatio ? 1 : 0.6) -
        NOSE.roundedPenalty,
      reasons: ['short tip with a moderate width — weak heuristic'],
    },
  ];

  return rank(candidates);
}

// ---------------------------------------------------------------------------
// Mouth

export function matchMouth(m: FeatureMeasurements): RankedMatch[] {
  const smile = Math.max(bs(m, 'mouthSmileLeft'), bs(m, 'mouthSmileRight'));
  const frown = Math.max(bs(m, 'mouthFrownLeft'), bs(m, 'mouthFrownRight'));
  const jawOpen = bs(m, 'jawOpen');
  const open = m.mouthOpenRatio;
  const width = m.mouthWidthRatio;
  const teeth = m.teethBrightness;
  const isOpen = open >= MOUTH.openRatio || jawOpen >= 0.3;
  const showsTeeth = teeth >= MOUTH.teethBrightness;

  const candidates: Candidate[] = [
    {
      assetId: 'mouth-abierta-dientes',
      score: (isOpen ? 0.55 : 0) + (showsTeeth ? 0.4 : 0),
      reasons: [`open ratio ${open.toFixed(3)}, bright pixels ${teeth.toFixed(2)}`],
    },
    {
      assetId: 'mouth-abierta-dientes-separados',
      // Same evidence as above; separated only by a wider opening.
      score: (isOpen && open > MOUTH.openRatio * 1.4 ? 0.55 : 0) + (showsTeeth ? 0.35 : 0),
      reasons: ['wide opening with visible teeth'],
    },
    {
      assetId: 'mouth-sonriente-dientes',
      score:
        (smile >= MOUTH.strongSmileBlendshape ? 0.5 : smile * 0.6) +
        (showsTeeth ? 0.4 : 0) -
        (isOpen ? 0 : 0.1),
      reasons: [`smile ${smile.toFixed(2)} with visible teeth`],
    },
    {
      assetId: 'mouth-sonriente',
      score:
        (m.mouthCornerLift >= MOUTH.smileCornerLift ? 0.45 : 0) +
        smile * 0.5 -
        (showsTeeth ? 0.2 : 0),
      reasons: [`corner lift ${m.mouthCornerLift.toFixed(3)}, smile ${smile.toFixed(2)}`],
    },
    {
      assetId: 'mouth-ladeada',
      score:
        m.mouthAsymmetry >= MOUTH.asymmetryThreshold
          ? 0.45 + Math.min(0.4, m.mouthAsymmetry * 6)
          : 0.05,
      reasons: [`corner height differs by ${m.mouthAsymmetry.toFixed(3)}`],
    },
    {
      assetId: 'mouth-confundida',
      score:
        m.mouthAsymmetry >= MOUTH.asymmetryThreshold && frown > 0.2
          ? 0.45 + Math.min(0.3, m.mouthAsymmetry * 4)
          : 0.05,
      reasons: ['asymmetric mouth pulled down on one side'],
    },
    {
      assetId: 'mouth-seria',
      score: frown * 0.4 + (!isOpen && Math.abs(m.mouthCornerLift) < 0.01 ? 0.45 : 0),
      reasons: [`flat, closed mouth; frown ${frown.toFixed(2)}`],
    },
    {
      assetId: 'mouth-redondeada',
      score:
        open >= MOUTH.slightlyOpenRatio && width < MOUTH.mediumRatio && !showsTeeth
          ? 0.55
          : 0.05,
      reasons: ['small, open, rounded mouth'],
    },
    // Size-only candidates. Weighted below the expression-driven ones so they
    // surface as alternatives rather than winning an expressionless face.
    {
      assetId: 'mouth-grande',
      score: proximity(width, MOUTH.wideRatio, 0.1) * 0.55,
      reasons: [`mouth width ${width.toFixed(3)} of face width`],
    },
    {
      assetId: 'mouth-mediana',
      score: proximity(width, MOUTH.mediumRatio, 0.08) * 0.5,
      reasons: [`mouth width ${width.toFixed(3)} of face width`],
    },
    {
      assetId: 'mouth-cerrada',
      score: !isOpen ? 0.5 + (smile > 0.15 ? 0.2 : 0) : 0.05,
      reasons: ['closed mouth with a slight curve'],
    },
    {
      assetId: 'mouth-neutral',
      score:
        !isOpen && smile < 0.15 && frown < 0.15 && m.mouthAsymmetry < MOUTH.asymmetryThreshold
          ? 0.72
          : 0.15,
      reasons: ['no strong mouth expression detected'],
    },
  ];

  return rank(candidates);
}

// ---------------------------------------------------------------------------
// Expression detail

export function matchExpression(m: FeatureMeasurements): RankedMatch[] {
  const smile = Math.max(bs(m, 'mouthSmileLeft'), bs(m, 'mouthSmileRight'));

  const candidates: Candidate[] = [
    {
      assetId: 'expression-sonrisa',
      // Only proposed on strong smile evidence, per the brief.
      score:
        smile >= EXPRESSION.smileLinesBlendshape &&
        m.mouthCornerLift >= EXPRESSION.smileLinesCornerLift
          ? 0.5 + smile * 0.5
          : 0,
      reasons: [`strong smile evidence (${smile.toFixed(2)})`],
    },
    {
      assetId: 'expression-barbilla',
      score:
        bs(m, 'jawOpen') >= EXPRESSION.chinDetailJawOpen
          ? EXPRESSION.chinDetailMinScore
          : 0,
      reasons: [`jaw open ${bs(m, 'jawOpen').toFixed(2)}`],
    },
  ];

  return rank(candidates);
}

// ---------------------------------------------------------------------------
// Hair

export function matchHair(d: HairDescriptors): RankedMatch[] {
  const w = HAIR.weights;
  const headwearLikely = d.accessoryFraction >= HAIR.headwearAccessoryFraction;

  const candidates: Candidate[] = HAIR_STYLES.map((style) => {
    const ref = HAIR_REFERENCE[style.id];
    if (!ref) {
      return { assetId: style.id, score: 0, reasons: ['no reference descriptors'] };
    }

    // Weighted similarity across several deliberately weak descriptors.
    const terms: [number, number, string][] = [
      [w.widthRatio, 1 - Math.abs(d.widthRatio - ref.widthRatio), 'overall width'],
      [w.heightRatio, 1 - Math.abs(d.heightRatio - ref.heightRatio), 'overall height'],
      [w.bottomExtent, 1 - Math.abs(d.bottomExtent - ref.bottomExtent), 'hair length'],
      [w.areaAboveHead, 1 - Math.abs(d.areaAboveHead - ref.areaAboveHead), 'volume above the head'],
      [w.symmetry, 1 - Math.abs(d.symmetry - ref.symmetry), 'symmetry'],
      [w.lobeCount, 1 - Math.min(1, Math.abs(d.lobeCount - ref.lobeCount) / 2), 'buns or ponytails'],
      [w.centreParting, 1 - Math.abs(d.centrePartingEvidence - ref.centreParting), 'centre parting'],
      [w.edgeIrregularity, 1 - Math.abs(d.edgeIrregularity - ref.edgeIrregularity), 'curl and texture'],
    ];

    let score = terms.reduce((acc, [weight, similarity]) => acc + weight * clamp01(similarity), 0);

    // A hijab reading is driven by the accessory mask, not the silhouette.
    if (style.isHeadwear) score += headwearLikely ? 0.25 : -0.35;

    const strongest = [...terms].sort((a, b) => b[0] * b[1] - a[0] * a[1])[0];
    return {
      assetId: style.id,
      score,
      reasons: [`closest on ${strongest[2]}`],
    };
  });

  return rank(candidates);
}

// ---------------------------------------------------------------------------
// Confidence

/**
 * Confidence combines evidence quality with the margin between the top two
 * candidates: a clean mask that still cannot separate two assets is Medium,
 * not High.
 */
export function confidenceFor(
  ranked: RankedMatch[],
  evidenceQuality: number,
  options: { neverHigh?: boolean } = {},
): Confidence {
  if (ranked.length === 0) return 'Low';
  const margin = ranked.length > 1 ? ranked[0].score - ranked[1].score : 1;

  if (evidenceQuality < CONFIDENCE.minMaskQuality || ranked[0].score < 0.3) return 'Low';
  if (margin < CONFIDENCE.closeMargin) return 'Low';
  if (margin < CONFIDENCE.clearMargin || options.neverHigh) return 'Medium';
  return 'High';
}

export function buildRankedFeatures(
  m: FeatureMeasurements,
  hair: HairDescriptors,
): RankedFeatures {
  return {
    hair: matchHair(hair),
    eyebrows: matchEyebrows(m),
    eyes: matchEyes(m),
    nose: matchNose(m),
    mouth: matchMouth(m),
    expression: matchExpression(m),
  };
}
