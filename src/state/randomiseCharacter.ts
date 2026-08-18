/**
 * Random, on-style character generation.
 *
 * Every value comes from an approved palette or the asset manifest, and the
 * combination rules below are the ones the style guidelines state outright:
 *
 * - the neck is always a darker member of SKIN_TONES, via the explicit map;
 * - hijabs draw from the primary object palette and hide the ears, hair styles
 *   draw from the hair palette and show them;
 * - ING orange is never a hair or headwear colour;
 * - expressions come from combining and repositioning the same feature parts,
 *   so the face is always a page-17 preset rather than an arbitrary mix;
 * - white is the normal background and a coloured one is exceptional, so
 *   colour is rare and only ever picked from swatches that clear the contrast
 *   threshold against the character;
 * - accessories are exceptional too, share a single colour, and a hat is never
 *   put on top of a hijab.
 *
 * The generator takes its randomness as a parameter so it can be tested
 * exhaustively with a seeded sequence.
 */

import {
  ACCESSORY_ASSETS,
  NOSE_ASSETS,
  type AccessorySlot,
} from '../config/assetManifest';
import { FACIAL_EXPRESSIONS } from '../config/facialExpressions';
import { HAIR_STYLES } from '../config/hairStyles';
import {
  ACCESSORY_COLOURS,
  BACKGROUND_COLOURS,
  HAIR_COLOURS,
  ING_ORANGE,
  LIP_COLOURS,
  PRIMARY_COLOURS,
  SKIN_TONES,
  neckToneFor,
} from '../config/palettes';
import { contrastRatio } from '../svg/colourUtils';
import { MIN_CONTRAST_RATIO } from '../svg/contrast';
import { DEFAULT_CHARACTER } from './characterReducer';
import type { CharacterState } from './types';

/** A `Math.random`-shaped source of randomness. */
export type Rng = () => number;

/**
 * How often each optional element shows up.
 *
 * These are deliberately low for anything the guidelines call exceptional: a
 * randomised sheet should look like the guide's own pages, where most
 * characters are a plain face on white.
 */
export interface RandomiserWeights {
  /** Chance the background is anything other than white. */
  colouredBackground: number;
  /** Chance the lips are recoloured instead of keeping the artwork's own. */
  lipColour: number;
  /** Chance each accessory slot is filled. */
  accessory: Record<AccessorySlot, number>;
}

export const RANDOMISER_WEIGHTS: RandomiserWeights = {
  colouredBackground: 0.2,
  lipColour: 0.25,
  accessory: {
    eyewear: 0.18,
    earrings: 0.3,
    forehead: 0.08,
    hat: 0.12,
  },
};

function pick<T>(rng: Rng, items: readonly T[]): T {
  const item = items[Math.floor(rng() * items.length)];
  // rng() is allowed to return values arbitrarily close to 1, so clamp rather
  // than trust the index.
  return item ?? items[items.length - 1]!;
}

function chance(rng: Rng, probability: number): boolean {
  return rng() < probability;
}

/** The palette minus one colour, widened so the comparison is not narrowed away. */
function without(palette: readonly string[], excluded: string): string[] {
  return palette.filter((c) => c !== excluded);
}

/** Approved swatches that read clearly against every colour behind them. */
function readableAgainst(
  palette: readonly string[],
  behind: readonly string[],
): string[] {
  return palette.filter((c) =>
    behind.every((b) => contrastRatio(c, b) >= MIN_CONTRAST_RATIO),
  );
}

/**
 * Build a complete character.
 *
 * Export settings are not part of the character's look, so `transparentBackground`
 * is carried over from the current state rather than randomised.
 */
export function randomiseCharacter(
  rng: Rng = Math.random,
  current: CharacterState = DEFAULT_CHARACTER,
): CharacterState {
  const skinTone = pick(rng, SKIN_TONES);
  const style = pick(rng, HAIR_STYLES);
  const isHeadwear = style.isHeadwear === true;

  // ING orange is a background colour for objects; it is never worn on the
  // head. Neither palette contains it, but the filter keeps that guarantee
  // local to the rule rather than to the palette's current contents.
  const hairColour = pick(rng, without(HAIR_COLOURS, ING_ORANGE));
  const headwearColour = pick(rng, without(PRIMARY_COLOURS, ING_ORANGE));

  // The face is always a preset: the guide composes expressions by pairing and
  // repositioning the same parts, never by mixing them at random.
  const expression = pick(rng, FACIAL_EXPRESSIONS);

  const headColour = isHeadwear ? headwearColour : hairColour;

  // White is the normal background, so it is the default and is never filtered
  // out: the guide itself draws its palest characters on white, and the app's
  // own contrast warning is there to flag the ones that need more separation.
  // A coloured background is exceptional, so it is both rare and restricted to
  // swatches that clear the threshold against this skin and head colour.
  const colouredBackgrounds = readableAgainst(
    without(BACKGROUND_COLOURS, '#ffffff'),
    [skinTone, headColour],
  );
  const backgroundColour =
    chance(rng, RANDOMISER_WEIGHTS.colouredBackground) && colouredBackgrounds.length > 0
      ? pick(rng, colouredBackgrounds)
      : '#ffffff';

  const accessories: Record<AccessorySlot, string | null> = {
    eyewear: null,
    earrings: null,
    forehead: null,
    hat: null,
  };
  for (const slot of Object.keys(accessories) as AccessorySlot[]) {
    // A hijab covers the head, so a hat goes nowhere and there is no ear left
    // for an earring to hang from.
    if (isHeadwear && (slot === 'hat' || slot === 'earrings')) continue;
    if (!chance(rng, RANDOMISER_WEIGHTS.accessory[slot])) continue;
    const options = ACCESSORY_ASSETS.filter((a) => a.slot === slot);
    accessories[slot] = pick(rng, options).id;
  }

  // One colour for the whole worn set, chosen to separate from the background
  // and from whatever each accessory sits on: skin for earrings and the bindi,
  // the head colour for glasses and hats.
  const behind = [backgroundColour];
  if (accessories.earrings || accessories.forehead) behind.push(skinTone);
  if (accessories.eyewear || accessories.hat) behind.push(headColour);
  const accessoryOptions = readableAgainst(ACCESSORY_COLOURS, behind);
  const accessoryColour =
    accessoryOptions.length > 0 ? pick(rng, accessoryOptions) : current.accessoryColour;

  return {
    hairStyleId: style.id,
    eyebrowsId: expression.eyebrowsId,
    eyesId: expression.eyesId,
    noseId: pick(rng, NOSE_ASSETS).id,
    mouthId: expression.mouthId,
    expressionId: expression.expressionId ?? null,
    // Hijab artwork does not draw over the ears, so they would protrude.
    showEars: !isHeadwear,
    facialExpressionId: expression.id,

    eyewearId: accessories.eyewear,
    earringsId: accessories.earrings,
    foreheadId: accessories.forehead,
    hatId: accessories.hat,

    skinTone,
    neckTone: neckToneFor(skinTone),
    hairColour,
    headwearColour,
    accessoryColour,
    lipColour: chance(rng, RANDOMISER_WEIGHTS.lipColour) ? pick(rng, LIP_COLOURS) : null,
    backgroundColour,
    transparentBackground: current.transparentBackground,
  };
}
