import { contrastRatio } from './colourUtils';
import { BACKGROUND_COLOURS, ING_ORANGE } from '../config/palettes';
import { usesHeadwearColour } from '../state/characterReducer';
import type { CharacterState } from '../state/types';

/**
 * Contrast below this reads as the illustration melting into the background.
 * Deliberately lenient: large flat shapes need less separation than text, and
 * the brief requires a warning rather than a block.
 */
export const MIN_CONTRAST_RATIO = 1.6;

/** Colours close enough to ING orange that they clash on the orange background. */
const ORANGE_CLASH_RATIO = 1.25;

export interface ContrastWarning {
  message: string;
  suggestions: string[];
}

/**
 * Check the illustration's dominant colours against the background.
 *
 * Never blocks export; the caller shows the message and the suggested swatches.
 */
export function checkContrast(state: CharacterState): ContrastWarning | null {
  if (state.transparentBackground) return null;

  const background = state.backgroundColour;
  const foregrounds = dominantColours(state);

  const tooClose = foregrounds.filter(
    (f) => contrastRatio(f.hex, background) < MIN_CONTRAST_RATIO,
  );

  const orangeClash =
    background.toLowerCase() === ING_ORANGE &&
    foregrounds.some((f) => contrastRatio(f.hex, ING_ORANGE) < ORANGE_CLASH_RATIO);

  if (tooClose.length === 0 && !orangeClash) return null;

  const message = orangeClash
    ? 'Low contrast: orange illustration colours sit too close to the ING orange background.'
    : `Low contrast: the ${tooClose.map((f) => f.name).join(' and ')} ` +
      `${tooClose.length > 1 ? 'blend' : 'blends'} into the background.`;

  return { message, suggestions: suggestBackgrounds(state) };
}

/**
 * The two large flat areas that decide whether the character reads against the
 * background: the face, and whatever covers the head.
 */
function dominantColours(state: CharacterState): { name: string; hex: string }[] {
  const headwear = usesHeadwearColour(state);
  return [
    { name: 'skin tone', hex: state.skinTone },
    headwear
      ? { name: 'headwear colour', hex: state.headwearColour }
      : { name: 'hair colour', hex: state.hairColour },
  ];
}

/** Approved backgrounds that clear the threshold against every foreground. */
export function suggestBackgrounds(state: CharacterState, limit = 4): string[] {
  const foregrounds = dominantColours(state).map((f) => f.hex);
  return BACKGROUND_COLOURS.filter((bg) =>
    foregrounds.every((fg) => contrastRatio(fg, bg) >= MIN_CONTRAST_RATIO),
  ).slice(0, limit);
}
