/**
 * Does the hair actually fit the head?
 *
 * Nothing in the manifest can catch artwork that is registered a few units off:
 * the file is valid, its colours map, its ids are unique, and it still lands a
 * hairline across the eyes. The hair re-export shipped two such files. So this
 * rasterises each style and probes the pixels — hair must cover the crown and
 * must never cover an eye or the nose.
 *
 * It is what caught `mono-alto` and `suelto-mono`, and it is what stops a
 * future re-export from reintroducing the same class of bug silently.
 */
import { describe, expect, it } from 'vitest';
import { Resvg } from '@resvg/resvg-js';

import { HAIR_STYLES } from '../config/hairStyles';
import { VIEW_BOX_BOUNDS } from '../config/frame';
import { DEFAULT_CHARACTER, resolveColourRoles } from '../state/characterReducer';
import { composeSvg } from '../svg/compose';

/** Rendering resolution, in pixels per canonical unit. */
const PX = 8;

/**
 * Probe points in canonical 160-space.
 *
 * The crown sits just inside the top of the head (the face starts at y 18.06);
 * the eyes and nose are where the facial features are authored.
 */
const PROBES: { name: string; x: number; y: number; expect: 'hair' | 'skin' }[] = [
  { name: 'crown', x: 80, y: 21, expect: 'hair' },
  { name: 'left eye', x: 68, y: 66, expect: 'skin' },
  { name: 'right eye', x: 92, y: 66, expect: 'skin' },
  { name: 'nose', x: 80, y: 80, expect: 'skin' },
];

/** Render one style in flat black-on-white so a pixel probe is unambiguous. */
function probe(styleId: string) {
  const style = HAIR_STYLES.find((s) => s.id === styleId)!;
  const state = {
    ...DEFAULT_CHARACTER,
    hairStyleId: styleId,
    showEars: style.isHeadwear !== true,
    skinTone: '#ffffff',
    neckTone: '#ffffff',
    hairColour: '#000000',
    headwearColour: '#000000',
  };
  // The facial features are black too, so they are dropped: only the hair /
  // skin relationship is under test here.
  const svg = composeSvg(state, resolveColourRoles(state), {
    includeBackground: true,
    resolveVariables: true,
  }).replace(/<g id="layer-(eyes|eyebrows|nose|mouth|expression)"[\s\S]*?<\/g>/g, '');

  const img = new Resvg(svg, {
    fitTo: { mode: 'width', value: VIEW_BOX_BOUNDS.width * PX },
  }).render();

  return PROBES.filter((p) => {
    const x = Math.round((p.x - VIEW_BOX_BOUNDS.x) * PX);
    const y = Math.round((p.y - VIEW_BOX_BOUNDS.y) * PX);
    const red = img.pixels[(y * img.width + x) * 4]!;
    return (red < 128 ? 'hair' : 'skin') !== p.expect;
  }).map((p) => p.name);
}

describe('hair fit', () => {
  it.each(HAIR_STYLES.map((s) => s.id))('%s covers the crown and clears the face', (id) => {
    expect(probe(id)).toEqual([]);
  });
});
