/**
 * Semantic colour roles.
 *
 * The supplied SVGs carry no `data-color-role` metadata, so the mapping from a
 * source colour to a role is declared here rather than guessed at runtime (see
 * the brief, "Semantic colour roles"). The build-time normaliser reads these
 * tables; anything it cannot map is reported as an asset problem.
 */

export const COLOUR_ROLES = [
  'skin',
  'skinShadow',
  'hair',
  'headwear',
  'accessory',
  'facialInk',
  'eyeWhite',
  'lip',
  'teeth',
  'background',
] as const;

export type ColourRole = (typeof COLOUR_ROLES)[number];

/** CSS custom property backing each role. */
export const ROLE_VAR: Record<ColourRole, string> = {
  skin: '--skin-color',
  skinShadow: '--skin-shadow-color',
  hair: '--hair-color',
  headwear: '--headwear-color',
  accessory: '--accessory-color',
  facialInk: '--facial-ink-color',
  eyeWhite: '--eye-white-color',
  lip: '--lip-color',
  teeth: '--teeth-color',
  background: '--background-color',
};

/**
 * Colours that must never be driven by a role: they are left exactly as the
 * artwork defines them. `none` in particular is structural (clip paths, stroked
 * shapes) and recolouring it would fill shapes that were never meant to be
 * filled.
 */
export const LITERAL_COLOURS = new Set(['none', 'transparent']);

/** Black in the sources appears as `#000`; normalise everything to 6 digits. */
export function expandHex(value: string): string {
  const hex = value.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(hex);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  return hex;
}

/**
 * Per-category source-colour -> role tables.
 *
 * `*` is the wildcard used by hair, where every file ships an arbitrary sample
 * colour that is always replaced by the chosen hair colour.
 */
export const CATEGORY_COLOUR_MAP: Record<string, Record<string, ColourRole>> = {
  // 08_Cara_Base: the face shape plus the darker neck shape beneath it.
  base: {
    '#9e3f39': 'skin',
    '#7a2f37': 'skinShadow',
  },
  ears: {
    '#9e3f39': 'skin',
  },
  // Eyebrows follow the hair colour. Some files carry no fill at all (implicit
  // black), others ship an arbitrary sample colour exactly like the hair files,
  // so every colour maps to the hair role.
  eyebrows: { '*': 'hair' },
  eyes: {
    '#ffffff': 'eyeWhite',
    '#000000': 'facialInk',
  },
  nose: {
    '#000000': 'facialInk',
  },
  mouth: {
    '#ffffff': 'teeth',
    // The unfilled paths inside open mouths are the mouth interior.
    '#000000': 'facialInk',
    '#e73245': 'lip',
    '#ff6200': 'lip',
    '#ff9c5e': 'lip',
    '#5c1c13': 'lip',
  },
  expression: {
    '#000000': 'facialInk',
  },
  hairFront: { '*': 'hair' },
  hairBack: { '*': 'hair' },
  // Accessories ship the sample colour page 38 draws them in; every one of them
  // follows the single accessory role so one control recolours the lot.
  accessory: { '*': 'accessory' },
};

/**
 * Per-asset overrides, applied before the category table.
 *
 * `04_Boca_Mujer_Seria` is a plain black line mouth: its black is the lip
 * itself, not the mouth interior, so it must follow the lip role.
 */
export const ASSET_COLOUR_OVERRIDES: Record<string, Record<string, ColourRole>> = {
  'mouth-seria': { '#000000': 'lip' },
  // Hijab styles are headwear, not hair: they draw from the primary object
  // palette rather than the hair palette.
  'hair-front-hiyab-lateral': { '*': 'headwear' },
  'hair-front-hiyab-recto': { '*': 'headwear' },
  'hair-back-hiyab-lateral': { '*': 'headwear' },
  'hair-back-hiyab-recto': { '*': 'headwear' },
};

/**
 * Resolve the role for one source colour on one asset.
 * Returns null when the colour should be left untouched.
 */
export function resolveRole(
  assetId: string,
  category: string,
  colour: string,
): ColourRole | null {
  const hex = expandHex(colour);
  if (LITERAL_COLOURS.has(hex)) return null;

  const override = ASSET_COLOUR_OVERRIDES[assetId];
  if (override) {
    if (override[hex]) return override[hex];
    if (override['*']) return override['*'];
  }

  const table = CATEGORY_COLOUR_MAP[category];
  if (!table) return null;
  return table[hex] ?? table['*'] ?? null;
}
