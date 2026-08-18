/**
 * Hair and headwear pairing map.
 *
 * A hair style is a single UI choice even when it needs two SVG layers.
 * `back: null` is valid and not an error — several styles have no back layer.
 */

export interface HairStyle {
  id: string;
  label: string;
  front: string;
  back: string | null;
  /** Hijab styles use the primary object palette, not the hair palette. */
  isHeadwear?: boolean;
  /** Coarse silhouette hints used by the photo matcher. */
  tags?: string[];
}

export const HAIR_STYLES: HairStyle[] = [
  { id: 'afro', label: 'Afro', front: 'hair-front-afro', back: 'hair-back-afro', tags: ['voluminous', 'curly', 'medium'] },
  { id: 'colas', label: 'Pigtails', front: 'hair-front-colas', back: 'hair-back-colas', tags: ['lobes', 'medium'] },
  { id: 'colas-largas', label: 'Long pigtails', front: 'hair-front-colas-largas', back: 'hair-back-colas-largas', tags: ['lobes', 'long'] },
  { id: 'cola-rizada', label: 'Curly ponytail', front: 'hair-front-cola-rizada', back: 'hair-back-cola-rizada', tags: ['curly', 'lobes', 'long'] },
  { id: 'corto', label: 'Short', front: 'hair-front-corto', back: null, tags: ['short'] },
  { id: 'corto-asimetrico', label: 'Short asymmetric', front: 'hair-front-corto-asimetrico', back: null, tags: ['short', 'asymmetric'] },
  { id: 'corto-flequillo', label: 'Short with fringe', front: 'hair-front-corto-flequillo', back: null, tags: ['short', 'fringe'] },
  { id: 'flequillo', label: 'Fringe', front: 'hair-front-flequillo', back: null, tags: ['short', 'fringe'] },
  { id: 'trenzas', label: 'Braids', front: 'hair-front-trenzas', back: 'hair-back-trenzas', tags: ['long', 'lobes'] },
  { id: 'hiyab-lateral', label: 'Side hijab', front: 'hair-front-hiyab-lateral', back: 'hair-back-hiyab-lateral', isHeadwear: true, tags: ['headwear', 'asymmetric'] },
  { id: 'hiyab-recto', label: 'Straight hijab', front: 'hair-front-hiyab-recto', back: 'hair-back-hiyab-recto', isHeadwear: true, tags: ['headwear'] },
  { id: 'largo-liso', label: 'Long straight', front: 'hair-front-largo-liso', back: 'hair-back-largo-liso', tags: ['long', 'straight'] },
  { id: 'largo-repartido', label: 'Long, centre-parted', front: 'hair-front-largo-repartido', back: 'hair-back-largo-repartido', tags: ['long', 'straight', 'parted'] },
  { id: 'largo-suelto', label: 'Long and loose', front: 'hair-front-largo-suelto', back: 'hair-back-largo-suelto', tags: ['long'] },
  { id: 'medio', label: 'Medium length', front: 'hair-front-medio', back: 'hair-back-medio', tags: ['medium'] },
  { id: 'monitos-altos', label: 'High mini buns', front: 'hair-front-monitos-altos', back: null, tags: ['lobes', 'short'] },
  { id: 'monitos-bajos', label: 'Low mini buns', front: 'hair-front-monitos-bajos', back: 'hair-back-monitos-bajos', tags: ['lobes', 'medium'] },
  { id: 'monos', label: 'Double buns', front: 'hair-front-monos', back: 'hair-back-monos', tags: ['lobes', 'medium'] },
  { id: 'mono-alto', label: 'High bun', front: 'hair-front-mono-alto', back: null, tags: ['lobes', 'short'] },
  { id: 'mono-lateral', label: 'Side bun', front: 'hair-front-mono-lateral', back: 'hair-back-mono-lateral', tags: ['lobes', 'asymmetric', 'medium'] },
  { id: 'redondo', label: 'Rounded', front: 'hair-front-redondo', back: 'hair-back-redondo', tags: ['medium', 'voluminous'] },
  { id: 'rizado', label: 'Curly', front: 'hair-front-rizado', back: 'hair-back-rizado', tags: ['curly', 'long'] },
  { id: 'rizado-corto', label: 'Short curly', front: 'hair-front-rizado-corto', back: 'hair-back-rizado-corto', tags: ['curly', 'short'] },
  { id: 'suelto-mono', label: 'Loose with bun', front: 'hair-front-suelto-mono', back: null, tags: ['medium', 'lobes'] },
  { id: 'voluminoso', label: 'Voluminous', front: 'hair-front-voluminoso', back: 'hair-back-redondo-voluminoso', tags: ['voluminous', 'long'] },
];

export const HAIR_STYLES_BY_ID: ReadonlyMap<string, HairStyle> = new Map(
  HAIR_STYLES.map((s) => [s.id, s]),
);

export function getHairStyle(id: string): HairStyle {
  const found = HAIR_STYLES_BY_ID.get(id);
  if (!found) throw new Error(`Unknown hair style id: ${id}`);
  return found;
}
