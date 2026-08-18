/**
 * Development helper: rasterise a contact sheet of composed characters so the
 * layer alignment and colour roles can be checked visually without a browser.
 *
 * Run: node scripts/render-preview.mjs [outfile.png]
 */

import { writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

import { DEFAULT_CHARACTER, resolveColourRoles } from '../src/state/characterReducer.ts';
import { composeSvg } from '../src/svg/compose.ts';
import { VIEW_BOX_BOUNDS } from '../src/config/frame.ts';
import { HAIR_STYLES } from '../src/config/hairStyles.ts';

const out = process.argv[2] ?? 'preview.png';

/** A spread of characters that exercises every colour role and layer. */
const CASES = [
  { label: 'default', patch: {} },
  { label: 'no ears', patch: { showEars: false } },
  { label: 'dark skin', patch: { skinTone: '#693725', neckTone: '#5d2b1a', hairColour: '#191c15' } },
  { label: 'light skin', patch: { skinTone: '#fce3ca', neckTone: '#f0a86b', hairColour: '#f2b062' } },
  { label: 'hijab', patch: { hairStyleId: 'hiyab-recto', headwearColour: '#463ec5', showEars: false } },
  { label: 'afro', patch: { hairStyleId: 'afro', hairColour: '#191c15' } },
  { label: 'open mouth', patch: { mouthId: 'mouth-abierta-dientes', eyesId: 'eyes-cerrados' } },
  { label: 'expression', patch: { expressionId: 'expression-sonrisa', mouthId: 'mouth-sonriente-dientes' } },
  { label: 'glasses', patch: { eyewearId: 'accessory-gafas', accessoryColour: '#ffffff' } },
  { label: 'earrings + bindi', patch: { earringsId: 'accessory-pendientes', foreheadId: 'accessory-bindi' } },
  { label: 'beret', patch: { hatId: 'accessory-boina', accessoryColour: '#000000' } },
  { label: 'cap + glasses', patch: { hatId: 'accessory-gorro', eyewearId: 'accessory-gafas', accessoryColour: '#e73245' } },
];

const CELL = 220;
const COLS = 4;

function cell(state, x, y) {
  const svg = composeSvg(state, resolveColourRoles(state), {
    includeBackground: true,
    resolveVariables: true,
  });
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  // The frame has a negative origin, so scale first and then shift the cell's
  // top-left corner onto the grid.
  const k = CELL / VIEW_BOX_BOUNDS.width;
  const ox = x - VIEW_BOX_BOUNDS.x * k;
  const oy = y - VIEW_BOX_BOUNDS.y * k;
  return `<g transform="translate(${ox},${oy}) scale(${k})">${inner}</g>`;
}

// One grid for the hand-picked cases, one for every hair style.
const groups = [
  CASES.map((c) => ({ ...DEFAULT_CHARACTER, ...c.patch })),
  HAIR_STYLES.map((s) => ({
    ...DEFAULT_CHARACTER,
    hairStyleId: s.id,
    showEars: !s.isHeadwear,
  })),
];

const states = groups.flat();
const rows = Math.ceil(states.length / COLS);
const width = COLS * CELL;
const height = rows * CELL;

const sheet =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
  `viewBox="0 0 ${width} ${height}">` +
  `<rect width="${width}" height="${height}" fill="#eeeeee"/>` +
  states
    .map((state, i) => cell(state, (i % COLS) * CELL, Math.floor(i / COLS) * CELL))
    .join('') +
  '</svg>';

const png = new Resvg(sheet, { fitTo: { mode: 'width', value: width } })
  .render()
  .asPng();
writeFileSync(out, png);
console.log(`Rendered ${states.length} characters to ${out} (${width}x${height})`);
