/**
 * Typed asset manifest.
 *
 * Filenames on disk are preserved exactly as supplied (accents and ñ included),
 * which is why the hair files follow a different naming scheme from the rest:
 * they come from a later re-export. The UI only ever shows the English `label`.
 *
 * Source files do not all declare the same viewBox — the re-exported hair uses
 * a taller canvas per file where a bun or a braid needs one. They do all share
 * the same coordinate system, so the normaliser drops each file's canvas and
 * the compositor supplies one frame for the lot (see CANONICAL_VIEW_BOX).
 */

export type AssetCategory =
  | 'base'
  | 'ears'
  | 'eyebrows'
  | 'eyes'
  | 'nose'
  | 'mouth'
  | 'expression'
  | 'hairFront'
  | 'hairBack'
  | 'accessory';

export interface IllustrationAsset {
  id: string;
  category: AssetCategory;
  label: string;
  file: string;
  tags?: string[];
}

function asset(
  id: string,
  category: AssetCategory,
  label: string,
  file: string,
  tags?: string[],
): IllustrationAsset {
  return { id, category, label, file, ...(tags ? { tags } : {}) };
}

export const BASE_ASSETS: IllustrationAsset[] = [
  asset('base-face', 'base', 'Base face', '08_Cara_Base.svg'),
  asset('base-ears', 'ears', 'Ears', '08_Orejas_Base.svg'),
];

export const EYEBROW_ASSETS: IllustrationAsset[] = [
  asset('eyebrows-amable', 'eyebrows', 'Friendly', '01_Cejas_Mujer_Amable.svg'),
  asset('eyebrows-confundida', 'eyebrows', 'Confused', '01_Cejas_Mujer_Confundida.svg'),
  asset('eyebrows-contenta', 'eyebrows', 'Happy', '01_Cejas_Mujer_Contenta.svg'),
  asset('eyebrows-curiosa', 'eyebrows', 'Curious', '01_Cejas_Mujer_Curiosa.svg'),
  asset('eyebrows-enfadada', 'eyebrows', 'Angry', '01_Cejas_Mujer_Enfadada.svg'),
  asset('eyebrows-neutral', 'eyebrows', 'Neutral', '01_Cejas_Mujer_Neutral.svg'),
  asset('eyebrows-preocupada', 'eyebrows', 'Worried', '01_Cejas_Mujer_Preocupada.svg'),
  asset('eyebrows-seria', 'eyebrows', 'Serious', '01_Cejas_Mujer_Seria.svg'),
  asset('eyebrows-tranquila', 'eyebrows', 'Calm', '01_Cejas_Mujer_Tranquila.svg'),
];

export const EYE_ASSETS: IllustrationAsset[] = [
  asset('eyes-arriba', 'eyes', 'Looking up', '02_Ojos_Mujer_Arriba.svg'),
  asset('eyes-centrados', 'eyes', 'Centred', '02_Ojos_Mujer_Centrados.svg'),
  asset('eyes-cerrados', 'eyes', 'Closed', '02_Ojos_Mujer_Cerrados.svg'),
  asset('eyes-entrecerrados', 'eyes', 'Narrowed', '02_Ojos_Mujer_Entrecerrados.svg'),
  asset('eyes-guino', 'eyes', 'Wink', '02_Ojos_Mujer_Guiño.svg'),
  asset('eyes-laterales', 'eyes', 'Looking sideways', '02_Ojos_Mujer_Laterales.svg'),
  asset('eyes-maquillados', 'eyes', 'With makeup', '02_Ojos_Mujer_Maquillados.svg', ['makeup']),
  asset('eyes-neutros', 'eyes', 'Neutral', '02_Ojos_Mujer_Neutros.svg'),
  asset('eyes-pensativos', 'eyes', 'Thoughtful', '02_Ojos_Mujer_Pensativos.svg'),
];

export const NOSE_ASSETS: IllustrationAsset[] = [
  asset('nose-ancha', 'nose', 'Wide', '03_Nariz_Mujer_Ancha.svg'),
  asset('nose-diminuta', 'nose', 'Tiny', '03_Nariz_Mujer_Diminuta.svg'),
  asset('nose-mediana', 'nose', 'Medium', '03_Nariz_Mujer_Mediana.svg'),
  asset('nose-pequena', 'nose', 'Small', '03_Nariz_Mujer_Pequeña.svg'),
  asset('nose-redondeada', 'nose', 'Rounded', '03_Nariz_Mujer_Redondeada.svg'),
];

export const MOUTH_ASSETS: IllustrationAsset[] = [
  asset('mouth-abierta-dientes', 'mouth', 'Open, showing teeth', '04_Boca_Mujer_Abierta_Dientes.svg', ['teeth']),
  asset('mouth-abierta-dientes-separados', 'mouth', 'Open, spaced teeth', '04_Boca_Mujer_Abierta_Dientes_Separados.svg', ['teeth']),
  asset('mouth-cerrada', 'mouth', 'Closed', '04_Boca_Mujer_Cerrada.svg'),
  asset('mouth-confundida', 'mouth', 'Confused', '04_Boca_Mujer_Confundida.svg'),
  asset('mouth-grande', 'mouth', 'Large', '04_Boca_Mujer_Grande.svg'),
  asset('mouth-ladeada', 'mouth', 'Sideways', '04_Boca_Mujer_Ladeada.svg'),
  asset('mouth-mediana', 'mouth', 'Medium', '04_Boca_Mujer_Mediana.svg'),
  asset('mouth-neutral', 'mouth', 'Neutral', '04_Boca_Mujer_Neutral.svg'),
  asset('mouth-redondeada', 'mouth', 'Rounded', '04_Boca_Mujer_Redondeada.svg'),
  asset('mouth-seria', 'mouth', 'Serious', '04_Boca_Mujer_Seria.svg'),
  asset('mouth-sonriente', 'mouth', 'Smiling', '04_Boca_Mujer_Sonriente.svg', ['smile']),
  asset('mouth-sonriente-dientes', 'mouth', 'Smiling, showing teeth', '04_Boca_Mujer_Sonriente_Dientes.svg', ['smile', 'teeth']),
];

export const EXPRESSION_ASSETS: IllustrationAsset[] = [
  asset('expression-barbilla', 'expression', 'Chin detail', '05_Expresiones_Mujer_Barbilla.svg'),
  asset('expression-sonrisa', 'expression', 'Smile lines', '05_Expresiones_Mujer_Sonrisa.svg'),
];

export const HAIR_FRONT_ASSETS: IllustrationAsset[] = [
  asset('hair-front-afro', 'hairFront', 'Afro', '07_Mujer_Pelo_Front_Afro.svg'),
  asset('hair-front-colas', 'hairFront', 'Pigtails', '10_Mujer_Pelo_Front_Colas.svg'),
  asset('hair-front-colas-largas', 'hairFront', 'Long pigtails', '05_Mujer_Pelo_Front_Colas_Largas.svg'),
  asset('hair-front-cola-rizada', 'hairFront', 'Curly ponytail', '22_Mujer_Pelo_Front_Cola_Rizada.svg'),
  asset('hair-front-corto', 'hairFront', 'Short', '14_Mujer_Pelo_Front_Corto.svg'),
  asset('hair-front-corto-asimetrico', 'hairFront', 'Short asymmetric', '18_Mujer_Pelo_Front_Corto_Asimetrico.svg'),
  asset('hair-front-corto-flequillo', 'hairFront', 'Short with fringe', '09_Mujer_Pelo_Front_Corto_Flequillo.svg'),
  asset('hair-front-flequillo', 'hairFront', 'Fringe', '21_Mujer_Pelo_Front_Flequillo.svg'),
  asset('hair-front-trenzas', 'hairFront', 'Braids', '25_Mujer_Pelo_Front_Trenzas.svg'),
  asset('hair-front-hiyab-lateral', 'hairFront', 'Side hijab', '16_Mujer_Pelo_Front_Hiyab_Lateral.svg', ['headwear']),
  asset('hair-front-hiyab-recto', 'hairFront', 'Straight hijab', '20_Mujer_Pelo_Front_Hiyab_Recto.svg', ['headwear']),
  asset('hair-front-largo-liso', 'hairFront', 'Long straight', '11_Mujer_Pelo_Front_Largo_Liso.svg'),
  asset('hair-front-largo-repartido', 'hairFront', 'Long, centre-parted', '08_Mujer_Pelo_Front_Largo_Repartido.svg'),
  asset('hair-front-largo-suelto', 'hairFront', 'Long and loose', '01_Mujer_Pelo_Front_Largo_Suelto.svg'),
  asset('hair-front-medio', 'hairFront', 'Medium length', '17_Mujer_Pelo_Front_Medio.svg'),
  asset('hair-front-monitos-altos', 'hairFront', 'High mini buns', '03_Mujer_Pelo_Front_Moñitos_Altos.svg'),
  asset('hair-front-monitos-bajos', 'hairFront', 'Low mini buns', '24_Mujer_Pelo_Front_Moñitos_Bajos.svg'),
  asset('hair-front-monos', 'hairFront', 'Double buns', '02_Mujer_Pelo_Front_Moños.svg'),
  asset('hair-front-mono-alto', 'hairFront', 'High bun', '06_Mujer_Pelo_Front_Moño_Alto.svg'),
  asset('hair-front-mono-lateral', 'hairFront', 'Side bun', '04_Mujer_Pelo_Front_Moño_Lateral.svg'),
  asset('hair-front-redondo', 'hairFront', 'Rounded', '13_Mujer_Pelo_Front_Redondo.svg'),
  asset('hair-front-rizado', 'hairFront', 'Curly', '12_Mujer_Pelo_Front_Rizado.svg'),
  asset('hair-front-rizado-corto', 'hairFront', 'Short curly', '19_Mujer_Pelo_Front_Rizado_Corto.svg'),
  asset('hair-front-suelto-mono', 'hairFront', 'Loose with bun', '15_Mujer_Pelo_Front_Suelto_Moño.svg'),
  asset('hair-front-voluminoso', 'hairFront', 'Voluminous', '23_Mujer_Pelo_Front_Redondo_Voluminoso.svg'),
];

export const HAIR_BACK_ASSETS: IllustrationAsset[] = [
  asset('hair-back-afro', 'hairBack', 'Afro', '05_Mujer_Pelo_Back_Afro.svg'),
  asset('hair-back-colas', 'hairBack', 'Pigtails', '07_Mujer_Pelo_Back_Colas.svg'),
  asset('hair-back-colas-largas', 'hairBack', 'Long pigtails', '04_Mujer_Pelo_Back_Colas_Largas.svg'),
  asset('hair-back-cola-rizada', 'hairBack', 'Curly ponytail', '15_Mujer_Pelo_Back_Cola_Rizada.svg'),
  asset('hair-back-trenzas', 'hairBack', 'Braids', '18_Mujer_Pelo_Back_Trenzas.svg'),
  asset('hair-back-hiyab-lateral', 'hairBack', 'Side hijab', '11_Mujer_Pelo_Back_Hiyab_Lateral.svg', ['headwear']),
  asset('hair-back-hiyab-recto', 'hairBack', 'Straight hijab', '14_Mujer_Pelo_Back_Hiyab_Recto.svg', ['headwear']),
  asset('hair-back-largo-liso', 'hairBack', 'Long straight', '08_Mujer_Pelo_Back_Largo_Liso.svg'),
  asset('hair-back-largo-repartido', 'hairBack', 'Long, centre-parted', '06_Mujer_Pelo_Back_Largo_Repartido.svg'),
  asset('hair-back-largo-suelto', 'hairBack', 'Long and loose', '01_Mujer_Pelo_Back_Largo_Suelto.svg'),
  asset('hair-back-medio', 'hairBack', 'Medium length', '12_Mujer_Pelo_Back_Medio.svg'),
  asset('hair-back-monitos-bajos', 'hairBack', 'Low mini buns', '17_Mujer_Pelo_Back_Moñitos_Bajos.svg'),
  asset('hair-back-monos', 'hairBack', 'Double buns', '02_Mujer_Pelo_Back_Moños.svg'),
  asset('hair-back-mono-lateral', 'hairBack', 'Side bun', '03_Mujer_Pelo_Back_Moño_Lateral.svg'),
  asset('hair-back-redondo', 'hairBack', 'Rounded', '10_Mujer_Pelo_Back_Redondo.svg'),
  asset('hair-back-redondo-voluminoso', 'hairBack', 'Voluminous', '16_Mujer_Pelo_Back_Redondo_Voluminoso.svg'),
  asset('hair-back-rizado', 'hairBack', 'Curly', '09_Mujer_Pelo_Back_Rizado.svg'),
  asset('hair-back-rizado-corto', 'hairBack', 'Short curly', '13_Mujer_Pelo_Back_Rizado_Corto.svg'),
];

/**
 * Accessories, traced off page 38 of the style guidelines.
 *
 * The page draws them on complete characters rather than as a parts sheet, so
 * each shape was cut out and mapped back into the canonical 160x160 face space
 * using its own character's base head as the reference frame.
 */
export type AccessorySlot = 'eyewear' | 'earrings' | 'forehead' | 'hat';

/**
 * Where an accessory sits in the layer stack, following how page 38 orders the
 * shapes it draws them on.
 *
 * `behindFace` goes on top of the ear but underneath the head, so an earring
 * hangs off the ear and is clipped by the cheek instead of sitting on it.
 */
export type AccessoryLayer = 'behindFace' | 'overHair';

export interface AccessoryAsset extends IllustrationAsset {
  category: 'accessory';
  /** Only one accessory per slot can be worn at a time. */
  slot: AccessorySlot;
  layer: AccessoryLayer;
}

function accessory(
  id: string,
  label: string,
  file: string,
  slot: AccessorySlot,
  layer: AccessoryLayer,
): AccessoryAsset {
  return { id, category: 'accessory', label, file, slot, layer };
}

export const ACCESSORY_ASSETS: AccessoryAsset[] = [
  accessory('accessory-gafas', 'Glasses', '09_Accesorios_Mujer_Gafas.svg', 'eyewear', 'overHair'),
  accessory('accessory-pendientes', 'Earrings', '09_Accesorios_Mujer_Pendientes.svg', 'earrings', 'behindFace'),
  accessory('accessory-bindi', 'Bindi', '09_Accesorios_Mujer_Bindi.svg', 'forehead', 'overHair'),
  accessory('accessory-boina', 'Beret', '09_Accesorios_Mujer_Boina.svg', 'hat', 'overHair'),
  accessory('accessory-gorro', 'Cap', '09_Accesorios_Mujer_Gorro.svg', 'hat', 'overHair'),
];

/** Slot order and labels for the Accessories controls. */
export const ACCESSORY_SLOTS: { slot: AccessorySlot; label: string }[] = [
  { slot: 'eyewear', label: 'Glasses' },
  { slot: 'earrings', label: 'Earrings' },
  { slot: 'forehead', label: 'Bindi' },
  { slot: 'hat', label: 'Hat' },
];

export function accessoriesForSlot(slot: AccessorySlot): AccessoryAsset[] {
  return ACCESSORY_ASSETS.filter((a) => a.slot === slot);
}

export const ALL_ASSETS: IllustrationAsset[] = [
  ...BASE_ASSETS,
  ...EYEBROW_ASSETS,
  ...EYE_ASSETS,
  ...NOSE_ASSETS,
  ...MOUTH_ASSETS,
  ...EXPRESSION_ASSETS,
  ...HAIR_FRONT_ASSETS,
  ...HAIR_BACK_ASSETS,
  ...ACCESSORY_ASSETS,
];

export const ASSETS_BY_ID: ReadonlyMap<string, IllustrationAsset> = new Map(
  ALL_ASSETS.map((a) => [a.id, a]),
);

export function getAsset(id: string): IllustrationAsset {
  const found = ASSETS_BY_ID.get(id);
  if (!found) throw new Error(`Unknown asset id: ${id}`);
  return found;
}
