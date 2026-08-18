import { describe, expect, it } from 'vitest';

import { ACCESSORY_ASSETS } from '../config/assetManifest';
import { FACIAL_EXPRESSIONS_BY_ID } from '../config/facialExpressions';
import { getHairStyle } from '../config/hairStyles';
import {
  ACCESSORY_COLOURS,
  BACKGROUND_COLOURS,
  HAIR_COLOURS,
  ING_ORANGE,
  LIP_COLOURS,
  PRIMARY_COLOURS,
  SKIN_TONES,
  SKIN_TO_NECK,
} from '../config/palettes';
import { randomiseCharacter } from '../state/randomiseCharacter';
import { buildLayers } from '../svg/compose';
import { checkContrast } from '../svg/contrast';
import { relativeLuminance } from '../svg/colourUtils';

/**
 * Deterministic, well-spread sequence so a run covers the whole option space.
 *
 * Consecutive seeds put an LCG's first outputs right next to each other, which
 * would make every sampled character pick nearly the same skin tone, so the
 * state is stirred before the first value is handed out.
 */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  const step = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  for (let i = 0; i < 16; i++) step();
  return step;
}

const SAMPLE = Array.from({ length: 400 }, (_, i) => randomiseCharacter(seeded(i + 1)));

describe('randomiseCharacter', () => {
  it('only ever picks approved palette colours', () => {
    for (const c of SAMPLE) {
      expect(SKIN_TONES).toContain(c.skinTone);
      expect(SKIN_TONES).toContain(c.neckTone);
      expect(HAIR_COLOURS).toContain(c.hairColour);
      expect(PRIMARY_COLOURS).toContain(c.headwearColour);
      expect(ACCESSORY_COLOURS).toContain(c.accessoryColour);
      expect(BACKGROUND_COLOURS).toContain(c.backgroundColour);
      if (c.lipColour !== null) expect(LIP_COLOURS).toContain(c.lipColour);
    }
  });

  it('keeps the neck darker than the skin, from the explicit map', () => {
    for (const c of SAMPLE) {
      expect(c.neckTone).toBe(SKIN_TO_NECK[c.skinTone]);
      // The darkest tone maps to itself: there is nothing below it on the
      // palette, and the map never invents an off-palette shade.
      const darkest = c.skinTone === SKIN_TO_NECK[c.skinTone];
      const compare = darkest ? 'toBeLessThanOrEqual' : 'toBeLessThan';
      expect(relativeLuminance(c.neckTone))[compare](relativeLuminance(c.skinTone));
    }
  });

  it('never wears ING orange on the head', () => {
    for (const c of SAMPLE) {
      expect(c.hairColour).not.toBe(ING_ORANGE);
      expect(c.headwearColour).not.toBe(ING_ORANGE);
    }
  });

  it('pairs hijabs with hidden ears and plain hair with visible ears', () => {
    for (const c of SAMPLE) {
      const headwear = getHairStyle(c.hairStyleId).isHeadwear === true;
      expect(c.showEars).toBe(!headwear);
      // A hijab leaves nowhere for a hat and no ear for an earring.
      if (headwear) {
        expect(c.hatId).toBeNull();
        expect(c.earringsId).toBeNull();
      }
    }
  });

  it('builds the face from a page-17 preset', () => {
    for (const c of SAMPLE) {
      const preset = FACIAL_EXPRESSIONS_BY_ID.get(c.facialExpressionId!);
      expect(preset).toBeDefined();
      expect(c.eyebrowsId).toBe(preset!.eyebrowsId);
      expect(c.eyesId).toBe(preset!.eyesId);
      expect(c.mouthId).toBe(preset!.mouthId);
      expect(c.expressionId).toBe(preset!.expressionId ?? null);
    }
  });

  it('puts at most one accessory in each slot, all from the manifest', () => {
    const ids = new Set(ACCESSORY_ASSETS.map((a) => a.id));
    const bySlot = new Map(ACCESSORY_ASSETS.map((a) => [a.id, a.slot]));
    for (const c of SAMPLE) {
      const worn = [c.eyewearId, c.earringsId, c.foreheadId, c.hatId].filter(
        (x): x is string => x !== null,
      );
      for (const id of worn) expect(ids).toContain(id);
      expect(new Set(worn.map((id) => bySlot.get(id))).size).toBe(worn.length);
    }
  });

  it('keeps a white background the normal case', () => {
    const white = SAMPLE.filter((c) => c.backgroundColour === '#ffffff').length;
    expect(white / SAMPLE.length).toBeGreaterThan(0.7);
  });

  // White is exempt: the guide draws its palest characters on white, and the
  // app's own warning covers those. A coloured background is a deliberate
  // choice, so the generator only makes one that actually reads.
  it('never chooses a coloured background the contrast check rejects', () => {
    for (const c of SAMPLE) {
      if (c.backgroundColour === '#ffffff') continue;
      expect(checkContrast(c)).toBeNull();
    }
  });

  it('always composes into a renderable layer stack', () => {
    for (const c of SAMPLE) expect(() => buildLayers(c)).not.toThrow();
  });

  it('carries the export setting over rather than randomising it', () => {
    const base = randomiseCharacter(seeded(7));
    const next = randomiseCharacter(seeded(9), { ...base, transparentBackground: true });
    expect(next.transparentBackground).toBe(true);
  });
});
