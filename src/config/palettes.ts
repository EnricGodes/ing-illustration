/**
 * Approved colour system, taken verbatim from the build brief and the ING
 * illustration style guidelines. Manual controls must only offer these values,
 * and photo-derived colours are snapped to the nearest member in OKLab.
 */

export const SKIN_TONES = [
  '#fce3ca', '#ffd4a9', '#ffbd7a', '#f0a86b', '#e3944f',
  '#ffe6db', '#ffd4c2', '#ffc6ad', '#f5b091', '#ff976b', '#d96b55',
  '#ffdbd9', '#ffc4b8', '#ffa28f', '#f5836d', '#fe5e57',
  '#bf7461', '#a86554', '#7d441c', '#693725', '#5d2b1a',
  '#9f5621', '#8f411f', '#9e3f39', '#7a2f37', '#420f0f',
] as const;

export const HAIR_COLOURS = [
  '#f2b062', '#faa332', '#dfa245', '#bf852e',
  '#30304a', '#232144', '#191c15', '#291028', '#171111',
  '#ca542a', '#a3422e',
  '#e6e6e6', '#c6c6c6', '#a8a8a8', '#797878', '#4f4f59',
  '#8b181d', '#572b20', '#76341e', '#5c1c13', '#420f0f',
] as const;

export const PRIMARY_COLOURS = [
  '#232144', '#463ec5', '#3867c3', '#4b7cfe', '#7070ff',
  '#891229', '#e73245', '#ed1e79', '#f7931e', '#faa332', '#fbb03b',
  '#01464d', '#bac09a', '#abb8b9', '#006931', '#00401e',
  '#f7c7a1', '#f7e5cd', '#d8cbc5', '#e6e3da',
] as const;

export const BACKGROUND_COLOURS = [
  '#ffffff',
  '#f1e9ff', '#e4f5ff', '#fbe6f5', '#fffce5',
  '#b487ff', '#bee8fe', '#ff9fc7', '#ff68d5', '#fabefe', '#ffee73',
  '#7724ff', '#89d6fd', '#4d0020', '#d40199', '#f689fd', '#ffe100',
  '#3c1280', '#185a7b', '#340016', '#8f096a', '#be08c9', '#aa9600',
  '#ff6200',
] as const;

/**
 * Lip colours.
 *
 * The first five are the colours the supplied mouth artwork already ships with,
 * so they are guaranteed to be on-style; the rest are approved reds and nudes
 * drawn from the primary palette. Teeth are a separate role and stay white.
 */
export const LIP_COLOURS = [
  '#e73245', '#ff6200', '#ff9c5e', '#5c1c13', '#000000',
  '#891229', '#8b181d', '#a3422e', '#76341e', '#420f0f',
  '#ed1e79', '#d96b55', '#bf7461', '#f7c7a1',
] as const;

/**
 * Accessory colours.
 *
 * The first four are the colours page 38 already draws the accessories in, so
 * they are guaranteed to be on-style; the rest is the primary object palette.
 * ING orange is a background colour for objects, but the guidelines do use it
 * for the earrings and the bindi, so it stays available here.
 */
export const ACCESSORY_COLOURS = [
  '#ff6200', '#ffffff', '#000000', '#e73245',
  ...PRIMARY_COLOURS,
] as const;

export type SkinTone = (typeof SKIN_TONES)[number];
export type HairColour = (typeof HAIR_COLOURS)[number];
export type PrimaryColour = (typeof PRIMARY_COLOURS)[number];
export type BackgroundColour = (typeof BACKGROUND_COLOURS)[number];

/** ING orange. Never a hair or clothing colour; only ever a background. */
export const ING_ORANGE = '#ff6200';

/**
 * Explicit skin tone -> neck tone map.
 *
 * The neck must always read darker than the face, and both values must be
 * members of SKIN_TONES — never generated at runtime. Edit this table rather
 * than deriving shades algorithmically.
 */
export const SKIN_TO_NECK: Record<string, string> = {
  // Warm yellow family
  '#fce3ca': '#f0a86b',
  '#ffd4a9': '#e3944f',
  '#ffbd7a': '#9f5621',
  '#f0a86b': '#8f411f',
  '#e3944f': '#7d441c',
  // Warm peach family
  '#ffe6db': '#f5b091',
  '#ffd4c2': '#ff976b',
  '#ffc6ad': '#d96b55',
  '#f5b091': '#d96b55',
  '#ff976b': '#bf7461',
  '#d96b55': '#a86554',
  // Pink family
  '#ffdbd9': '#ffa28f',
  '#ffc4b8': '#f5836d',
  '#ffa28f': '#fe5e57',
  '#f5836d': '#9e3f39',
  '#fe5e57': '#9e3f39',
  // Mid browns
  '#bf7461': '#a86554',
  '#a86554': '#693725',
  '#7d441c': '#5d2b1a',
  '#693725': '#5d2b1a',
  '#5d2b1a': '#420f0f',
  // Deep tones
  '#9f5621': '#7d441c',
  '#8f411f': '#5d2b1a',
  '#9e3f39': '#7a2f37',
  '#7a2f37': '#420f0f',
  '#420f0f': '#420f0f',
};

export function neckToneFor(skin: string): string {
  return SKIN_TO_NECK[skin.toLowerCase()] ?? skin;
}

export function isApproved(colour: string, palette: readonly string[]): boolean {
  return palette.includes(colour.toLowerCase());
}
