/**
 * Development helper: rasterise every facial expression preset side by side so
 * the transforms can be compared against page 17 of the style guidelines.
 *
 * Run: npx vite-node scripts/render-expressions.mjs -- expressions.png
 */

import { writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

import {
  DEFAULT_CHARACTER,
  characterReducer,
  resolveColourRoles,
} from '../src/state/characterReducer.ts';
import { composeSvg } from '../src/svg/compose.ts';
import { VIEW_BOX_BOUNDS } from '../src/config/frame.ts';
import { FACIAL_EXPRESSIONS } from '../src/config/facialExpressions.ts';

const out = process.argv[2] ?? 'expressions.png';

const CELL = 240;
const LABEL = 34;
const COLS = 7;

// A face close to the guide's own reference character.
const BASE = {
  ...DEFAULT_CHARACTER,
  // A style that leaves the forehead clear so the brows are visible.
  hairStyleId: 'largo-suelto',
  hairColour: '#5c1c13',
  skinTone: '#ffa28f',
  neckTone: '#f5836d',
  lipColour: '#5c1c13',
};

function cell(state, label, x, y) {
  const svg = composeSvg(state, resolveColourRoles(state), {
    includeBackground: true,
    resolveVariables: true,
  });
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  return (
    `<g transform="translate(${x},${y})">` +
    `<g transform="translate(${-VIEW_BOX_BOUNDS.x * (CELL / VIEW_BOX_BOUNDS.width)},`
    + `${-VIEW_BOX_BOUNDS.y * (CELL / VIEW_BOX_BOUNDS.width)}) `
    + `scale(${CELL / VIEW_BOX_BOUNDS.width})">${inner}</g>` +
    `<text x="${CELL / 2}" y="${CELL + 22}" text-anchor="middle" ` +
    `font-family="sans-serif" font-size="17" fill="#111">${label}</text>` +
    `</g>`
  );
}

const rows = Math.ceil(FACIAL_EXPRESSIONS.length / COLS);
const width = COLS * CELL;
const height = rows * (CELL + LABEL);

const sheet =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
  `viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="#fff"/>` +
  FACIAL_EXPRESSIONS.map((preset, i) =>
    cell(
      characterReducer(BASE, { type: 'setFacialExpression', id: preset.id }),
      preset.label,
      (i % COLS) * CELL,
      Math.floor(i / COLS) * (CELL + LABEL),
    ),
  ).join('') +
  '</svg>';

writeFileSync(out, new Resvg(sheet, { fitTo: { mode: 'width', value: width } }).render().asPng());
console.log(`Rendered ${FACIAL_EXPRESSIONS.length} expressions to ${out}`);
