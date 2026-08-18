import { describe, expect, it } from 'vitest';

import {
  buildRankedFeatures,
  confidenceFor,
  matchExpression,
  matchEyebrows,
  matchEyes,
  matchHair,
  matchMouth,
  matchNose,
} from '../cv/assetMatcher';
import { estimatePose, measureFeatures, LM, type Point } from '../cv/faceAnalysis';
import { countComponents, describeHair, SEG, type Mask } from '../cv/segmentation';
import { nearestSwatch, contrastRatio } from '../svg/colourUtils';
import {
  BACKGROUND_COLOURS,
  HAIR_COLOURS,
  PRIMARY_COLOURS,
  SKIN_TONES,
  SKIN_TO_NECK,
  neckToneFor,
} from '../config/palettes';
import { HAIR_STYLES } from '../config/hairStyles';
import { HAIR_REFERENCE } from '../config/matcherThresholds';
import type { FeatureMeasurements, HairDescriptors } from '../cv/types';

/** A neutral, front-facing baseline. Individual tests override single fields. */
function measurements(overrides: Partial<FeatureMeasurements> = {}): FeatureMeasurements {
  return {
    yaw: 0,
    pitch: 0,
    roll: 0,
    faceWidth: 0.4,
    faceHeight: 0.5,
    eyeOpenness: 0.32,
    eyeOpennessLeft: 0.32,
    eyeOpennessRight: 0.32,
    irisOffsetX: 0,
    irisOffsetY: 0,
    eyelidDarkness: 0.1,
    browHeight: 0.078,
    browSlope: 0,
    browAsymmetry: 0.005,
    noseWidthRatio: 0.25,
    noseLengthRatio: 0.24,
    mouthWidthRatio: 0.35,
    mouthOpenRatio: 0.02,
    mouthCornerLift: 0,
    mouthAsymmetry: 0.002,
    teethBrightness: 0.02,
    blendshapes: {},
    ...overrides,
  };
}

function hairDescriptors(overrides: Partial<HairDescriptors> = {}): HairDescriptors {
  return {
    widthRatio: 0.8,
    heightRatio: 0.62,
    areaAboveHead: 0.45,
    sideLengthLeft: 0.5,
    sideLengthRight: 0.5,
    bottomExtent: 0.45,
    symmetry: 0.9,
    componentCount: 1,
    centrePartingEvidence: 0.3,
    lobeCount: 0,
    edgeIrregularity: 0.25,
    accessoryFraction: 0.02,
    maskQuality: 0.8,
    ...overrides,
  };
}

const top = (matches: { assetId: string }[]) => matches[0].assetId;

describe('matcher determinism', () => {
  it('produces identical output for identical input', () => {
    const a = buildRankedFeatures(measurements(), hairDescriptors());
    const b = buildRankedFeatures(measurements(), hairDescriptors());
    expect(a).toEqual(b);
  });

  it('ranks every asset in each category', () => {
    const ranked = buildRankedFeatures(measurements(), hairDescriptors());
    expect(ranked.eyebrows).toHaveLength(9);
    expect(ranked.eyes).toHaveLength(9);
    expect(ranked.nose).toHaveLength(5);
    expect(ranked.mouth).toHaveLength(12);
    expect(ranked.expression).toHaveLength(2);
    expect(ranked.hair).toHaveLength(25);
  });

  it('returns scores sorted descending and clamped to 0..1', () => {
    for (const list of Object.values(buildRankedFeatures(measurements(), hairDescriptors()))) {
      for (let i = 1; i < list.length; i++) {
        expect(list[i - 1].score).toBeGreaterThanOrEqual(list[i].score);
      }
      for (const match of list) {
        expect(match.score).toBeGreaterThanOrEqual(0);
        expect(match.score).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('eye matching', () => {
  it('picks closed eyes when the eyelids are shut', () => {
    expect(
      top(matchEyes(measurements({
        eyeOpenness: 0.03,
        eyeOpennessLeft: 0.03,
        eyeOpennessRight: 0.03,
        blendshapes: { eyeBlinkLeft: 0.95, eyeBlinkRight: 0.95 },
      }))),
    ).toBe('eyes-cerrados');
  });

  it('picks a wink when only one eye is closed', () => {
    expect(
      top(matchEyes(measurements({
        eyeOpenness: 0.2,
        eyeOpennessLeft: 0.02,
        eyeOpennessRight: 0.38,
      }))),
    ).toBe('eyes-guino');
  });

  it('picks sideways eyes on a strong horizontal gaze', () => {
    expect(top(matchEyes(measurements({ irisOffsetX: 0.3 })))).toBe('eyes-laterales');
  });

  it('never lets the makeup heuristic win on its own', () => {
    // Makeup cannot be read reliably from landmarks, so it must stay an option
    // rather than a confident answer.
    const ranked = matchEyes(measurements({ eyelidDarkness: 1 }));
    expect(top(ranked)).not.toBe('eyes-maquillados');
    expect(ranked.find((m) => m.assetId === 'eyes-maquillados')!.score).toBeGreaterThan(0);
  });
});

describe('eyebrow matching', () => {
  it('picks angry brows when they are pulled down and angled', () => {
    expect(
      top(matchEyebrows(measurements({
        browSlope: -0.12,
        blendshapes: { browDownLeft: 0.8, browDownRight: 0.8 },
      }))),
    ).toBe('eyebrows-enfadada');
  });

  it('picks worried brows when the inner ends lift', () => {
    expect(
      top(matchEyebrows(measurements({ browSlope: 0.12, blendshapes: { browInnerUp: 0.85 } }))),
    ).toBe('eyebrows-preocupada');
  });

  it('falls back to neutral with no brow movement', () => {
    expect(top(matchEyebrows(measurements()))).toBe('eyebrows-neutral');
  });
});

describe('nose matching', () => {
  it('tracks nose width', () => {
    expect(top(matchNose(measurements({ noseWidthRatio: 0.32 })))).toBe('nose-ancha');
    expect(top(matchNose(measurements({ noseWidthRatio: 0.25 })))).toBe('nose-mediana');
    expect(top(matchNose(measurements({ noseWidthRatio: 0.17 })))).toBe('nose-diminuta');
  });

  it('never proposes Rounded as the top match', () => {
    // Rounded is an explicitly weak heuristic and is penalised for it.
    for (const width of [0.16, 0.2, 0.25, 0.3, 0.35]) {
      expect(top(matchNose(measurements({ noseWidthRatio: width })))).not.toBe(
        'nose-redondeada',
      );
    }
  });
});

describe('mouth matching', () => {
  it('picks an open, teeth-showing mouth', () => {
    expect(
      top(matchMouth(measurements({
        mouthOpenRatio: 0.22,
        teethBrightness: 0.5,
        blendshapes: { jawOpen: 0.6 },
      }))),
    ).toBe('mouth-abierta-dientes');
  });

  it('picks a closed smile without visible teeth', () => {
    expect(
      top(matchMouth(measurements({
        mouthCornerLift: 0.05,
        blendshapes: { mouthSmileLeft: 0.7, mouthSmileRight: 0.7 },
      }))),
    ).toBe('mouth-sonriente');
  });

  it('picks a sideways mouth on strong corner asymmetry', () => {
    expect(top(matchMouth(measurements({ mouthAsymmetry: 0.06 })))).toBe('mouth-ladeada');
  });

  it('falls back to neutral with no expression', () => {
    expect(top(matchMouth(measurements()))).toBe('mouth-neutral');
  });
});

describe('expression matching', () => {
  it('scores nothing when the evidence is weak', () => {
    // Expression details are opt-in: a zero top score means "None".
    expect(matchExpression(measurements())[0].score).toBe(0);
  });

  it('proposes smile lines only on strong smile evidence', () => {
    const ranked = matchExpression(measurements({
      mouthCornerLift: 0.06,
      blendshapes: { mouthSmileLeft: 0.8, mouthSmileRight: 0.8 },
    }));
    expect(top(ranked)).toBe('expression-sonrisa');
    expect(ranked[0].score).toBeGreaterThan(0);
  });
});

describe('hair matching', () => {
  it('has reference descriptors for every style', () => {
    for (const style of HAIR_STYLES) {
      expect(HAIR_REFERENCE[style.id], style.id).toBeDefined();
    }
  });

  it('prefers hijab styles when the accessory mask dominates', () => {
    const ranked = matchHair(hairDescriptors({ accessoryFraction: 0.6, symmetry: 0.95 }));
    expect(['hiyab-recto', 'hiyab-lateral']).toContain(top(ranked));
  });

  it('suppresses hijab styles when no accessory is present', () => {
    const ranked = matchHair(hairDescriptors({ accessoryFraction: 0 }));
    expect(['hiyab-recto', 'hiyab-lateral']).not.toContain(top(ranked));
  });

  it('prefers long styles for a long silhouette', () => {
    const ranked = matchHair(
      hairDescriptors({ bottomExtent: 0.9, heightRatio: 0.88, edgeIrregularity: 0.18 }),
    );
    const style = HAIR_STYLES.find((s) => s.id === top(ranked))!;
    expect(style.tags).toContain('long');
  });

  it('prefers short styles for a short silhouette', () => {
    const ranked = matchHair(
      hairDescriptors({ bottomExtent: 0.1, heightRatio: 0.4, areaAboveHead: 0.4 }),
    );
    const style = HAIR_STYLES.find((s) => s.id === top(ranked))!;
    expect(style.tags).toContain('short');
  });

  it('always offers at least three alternatives', () => {
    expect(matchHair(hairDescriptors()).length).toBeGreaterThanOrEqual(3);
  });
});

describe('confidence calibration', () => {
  const ranked = (scores: number[]) =>
    scores.map((score, i) => ({ assetId: `a${i}`, score, reasons: [] }));

  it('is High only with good evidence and a clear winner', () => {
    expect(confidenceFor(ranked([0.9, 0.4]), 1)).toBe('High');
  });

  it('drops to Medium when two candidates are close', () => {
    expect(confidenceFor(ranked([0.9, 0.8]), 1)).toBe('Medium');
  });

  it('drops to Low when the top two are nearly tied', () => {
    expect(confidenceFor(ranked([0.9, 0.88]), 1)).toBe('Low');
  });

  it('drops to Low on a poor mask however clear the winner', () => {
    expect(confidenceFor(ranked([0.9, 0.1]), 0.1)).toBe('Low');
  });

  it('never returns High when neverHigh is set', () => {
    // Hairstyle matching uses this: it is documented as never confident.
    expect(confidenceFor(ranked([0.95, 0.1]), 1, { neverHigh: true })).toBe('Medium');
  });
});

describe('pose estimation', () => {
  /** Synthetic frontal mesh: only the landmarks the pose maths reads. */
  function mesh(overrides: Record<number, Point> = {}): Point[] {
    const pts: Point[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
    pts[LM.faceLeft] = { x: 0.3, y: 0.5 };
    pts[LM.faceRight] = { x: 0.7, y: 0.5 };
    pts[LM.forehead] = { x: 0.5, y: 0.25 };
    pts[LM.chin] = { x: 0.5, y: 0.75 };
    pts[LM.noseTip] = { x: 0.5, y: 0.5 };
    pts[LM.leftEyeOuter] = { x: 0.38, y: 0.42 };
    pts[LM.leftEyeInner] = { x: 0.46, y: 0.42 };
    pts[LM.rightEyeOuter] = { x: 0.62, y: 0.42 };
    pts[LM.rightEyeInner] = { x: 0.54, y: 0.42 };
    return Object.assign(pts, overrides);
  }

  it('reads a frontal face as neutral', () => {
    const pose = estimatePose(mesh());
    expect(Math.abs(pose.yaw)).toBeLessThan(1);
    expect(Math.abs(pose.roll)).toBeLessThan(1);
    expect(Math.abs(pose.pitch)).toBeLessThan(1);
  });

  it('detects yaw when the nose shifts off centre', () => {
    expect(estimatePose(mesh({ [LM.noseTip]: { x: 0.58, y: 0.5 } })).yaw).toBeGreaterThan(20);
  });

  it('detects roll when the eye line tilts', () => {
    const tilted = mesh({
      [LM.leftEyeOuter]: { x: 0.38, y: 0.46 },
      [LM.leftEyeInner]: { x: 0.46, y: 0.46 },
    });
    expect(Math.abs(estimatePose(tilted).roll)).toBeGreaterThan(5);
  });

  it('produces resolution-independent ratios', () => {
    // Scaling the whole mesh must not change any normalised measurement.
    const base = mesh();
    const scaled = base.map((p) => ({ x: p.x * 0.5 + 0.25, y: p.y * 0.5 + 0.25 }));
    const a = measureFeatures(base, {}, { eyelidDarkness: 0, teethBrightness: 0 });
    const b = measureFeatures(scaled, {}, { eyelidDarkness: 0, teethBrightness: 0 });
    expect(b.noseWidthRatio).toBeCloseTo(a.noseWidthRatio, 6);
    expect(b.mouthWidthRatio).toBeCloseTo(a.mouthWidthRatio, 6);
    expect(b.eyeOpenness).toBeCloseTo(a.eyeOpenness, 6);
  });
});

describe('segmentation descriptors', () => {
  /** Build a mask with a rectangular hair region. */
  function maskWith(region: { x0: number; y0: number; x1: number; y1: number }): Mask {
    const size = 64;
    const data = new Uint8Array(size * size).fill(SEG.background);
    for (let y = region.y0; y < region.y1; y++) {
      for (let x = region.x0; x < region.x1; x++) data[y * size + x] = SEG.hair;
    }
    return { data, width: size, height: size };
  }

  const face = { x: 0.3, y: 0.3, width: 0.4, height: 0.4 };

  it('returns empty descriptors when there is no hair', () => {
    const empty = describeHair(
      { data: new Uint8Array(64 * 64), width: 64, height: 64 },
      face,
    );
    expect(empty.maskQuality).toBe(0);
    expect(empty.bottomExtent).toBe(0);
  });

  it('reports a larger bottom extent for hair reaching further down', () => {
    const short = describeHair(maskWith({ x0: 16, y0: 10, x1: 48, y1: 30 }), face);
    const long = describeHair(maskWith({ x0: 16, y0: 10, x1: 48, y1: 60 }), face);
    expect(long.bottomExtent).toBeGreaterThan(short.bottomExtent);
  });

  it('reports high symmetry for a centred region', () => {
    expect(describeHair(maskWith({ x0: 16, y0: 8, x1: 48, y1: 40 }), face).symmetry)
      .toBeGreaterThan(0.9);
  });

  it('reports low symmetry for a one-sided region', () => {
    expect(describeHair(maskWith({ x0: 4, y0: 8, x1: 28, y1: 40 }), face).symmetry)
      .toBeLessThan(0.6);
  });

  it('counts connected components and ignores speckle', () => {
    const size = 64;
    const data = new Uint8Array(size * size);
    // Two solid blobs plus one single-pixel speck.
    for (let y = 4; y < 14; y++) for (let x = 4; x < 14; x++) data[y * size + x] = SEG.hair;
    for (let y = 40; y < 50; y++) for (let x = 40; x < 50; x++) data[y * size + x] = SEG.hair;
    data[30 * size + 30] = SEG.hair;
    expect(countComponents({ data, width: size, height: size }, SEG.hair)).toBe(2);
  });
});

describe('approved palettes', () => {
  it('snaps to a palette member', () => {
    expect(SKIN_TONES).toContain(nearestSwatch('#fdd6b0', SKIN_TONES));
    expect(HAIR_COLOURS).toContain(nearestSwatch('#101010', HAIR_COLOURS));
    expect(PRIMARY_COLOURS).toContain(nearestSwatch('#4a80ff', PRIMARY_COLOURS));
  });

  it('returns an exact palette colour unchanged', () => {
    for (const hex of SKIN_TONES) expect(nearestSwatch(hex, SKIN_TONES)).toBe(hex);
  });

  it('uses perceptual distance rather than raw RGB', () => {
    // Mid grey is perceptually much closer to the light greys than to black,
    // which a naive RGB metric gets wrong.
    expect(nearestSwatch('#b0b0b0', HAIR_COLOURS)).toBe('#a8a8a8');
  });

  it('maps every skin tone to a neck tone that is also approved and darker', () => {
    for (const tone of SKIN_TONES) {
      const neck = neckToneFor(tone);
      expect(SKIN_TONES, tone).toContain(neck);
      // The deepest tone maps to itself; everything else must go darker.
      if (tone !== '#420f0f') {
        expect(contrastRatio(neck, '#ffffff'), tone).toBeGreaterThan(
          contrastRatio(tone, '#ffffff') - 0.001,
        );
      }
    }
  });

  it('covers every skin tone in the neck map', () => {
    for (const tone of SKIN_TONES) expect(SKIN_TO_NECK[tone], tone).toBeDefined();
  });

  it('has no duplicate entries in any palette', () => {
    for (const [name, palette] of Object.entries({
      SKIN_TONES,
      HAIR_COLOURS,
      PRIMARY_COLOURS,
      BACKGROUND_COLOURS,
    })) {
      expect(new Set(palette).size, name).toBe(palette.length);
    }
  });

  it('defaults the background to white', () => {
    expect(BACKGROUND_COLOURS[0]).toBe('#ffffff');
  });
});
