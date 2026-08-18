/**
 * Build-time SVG normalisation.
 *
 * Reads every asset listed in the manifest from src/assets/source and emits a
 * single generated module (src/assets/normalised.ts) containing validated,
 * ID-prefixed, role-tagged inner markup for each asset.
 *
 * Doing this at build time rather than at runtime means IDs are stable and
 * identical between the on-screen preview and the exported SVG, and no
 * user-supplied markup ever reaches dangerouslySetInnerHTML.
 *
 * Run: npm run normalise
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { JSDOM } from 'jsdom';

import { ALL_ASSETS } from '../src/config/assetManifest.ts';
import { resolveRole, ROLE_VAR, expandHex, LITERAL_COLOURS } from '../src/config/colourRoles.ts';
import {
  VIEW_BOX_BOUNDS,
  SOURCE_ORIGIN_X,
  SOURCE_ORIGIN_Y,
  SOURCE_WIDTH,
} from '../src/config/frame.ts';
import { ASSET_ADJUSTMENTS, adjustmentTransform } from '../src/config/assetAdjustments.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = path.join(ROOT, 'src', 'assets', 'source');
const OUT_FILE = path.join(ROOT, 'src', 'assets', 'normalised.ts');

/**
 * Coordinate-pair arity per path command, for the bounding-box pass.
 * Curve control points are included in the box, making it a conservative
 * superset of the true ink extent — which is what an overflow check wants.
 */
const PATH_ARITY = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

function pathPoints(d) {
  const points = [];
  let cx = 0, cy = 0, sx = 0, sy = 0, cmd = null, i = 0;
  const tokens = d.match(/[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) {
      cmd = tokens[i];
      i += 1;
      if (cmd.toLowerCase() === 'z') { cx = sx; cy = sy; continue; }
    }
    if (!cmd) break;
    const lower = cmd.toLowerCase();
    const relative = cmd !== cmd.toUpperCase();
    const arity = PATH_ARITY[lower];
    const args = tokens.slice(i, i + arity).map(Number);
    if (args.length < arity) break;
    i += arity;

    if (lower === 'h') {
      cx = relative ? cx + args[0] : args[0];
      points.push([cx, cy]);
    } else if (lower === 'v') {
      cy = relative ? cy + args[0] : args[0];
      points.push([cx, cy]);
    } else if (lower === 'a') {
      // Only the arc endpoint; the sweep itself stays inside the chord's box
      // closely enough for a frame check.
      cx = relative ? cx + args[5] : args[5];
      cy = relative ? cy + args[6] : args[6];
      points.push([cx, cy]);
    } else {
      for (let k = 0; k + 1 < arity; k += 2) {
        points.push([
          relative ? cx + args[k] : args[k],
          relative ? cy + args[k + 1] : args[k + 1],
        ]);
      }
      cx = relative ? cx + args[arity - 2] : args[arity - 2];
      cy = relative ? cy + args[arity - 1] : args[arity - 1];
      if (lower === 'm') { sx = cx; sy = cy; }
    }
    // A repeated coordinate set after M is an implicit L.
    if (lower === 'm') cmd = relative ? 'l' : 'L';
  }
  return points;
}

/** Bounding box of everything an SVG paints, or null when it paints nothing. */
function inkBox(svg) {
  const points = [];
  const num = (el, attr) => Number(el.getAttribute(attr) ?? 0);
  for (const el of [...svg.querySelectorAll('path')]) {
    if (isInsideDefinition(el)) continue;
    points.push(...pathPoints(el.getAttribute('d') ?? ''));
  }
  for (const el of [...svg.querySelectorAll('circle, ellipse')]) {
    if (isInsideDefinition(el)) continue;
    const rx = el.tagName.toLowerCase() === 'circle' ? num(el, 'r') : num(el, 'rx');
    const ry = el.tagName.toLowerCase() === 'circle' ? num(el, 'r') : num(el, 'ry');
    points.push([num(el, 'cx') - rx, num(el, 'cy') - ry], [num(el, 'cx') + rx, num(el, 'cy') + ry]);
  }
  for (const el of [...svg.querySelectorAll('rect')]) {
    if (isInsideDefinition(el)) continue;
    points.push(
      [num(el, 'x'), num(el, 'y')],
      [num(el, 'x') + num(el, 'width'), num(el, 'y') + num(el, 'height')],
    );
  }
  if (points.length === 0) return null;
  return {
    minX: Math.min(...points.map((p) => p[0])),
    minY: Math.min(...points.map((p) => p[1])),
    maxX: Math.max(...points.map((p) => p[0])),
    maxY: Math.max(...points.map((p) => p[1])),
  };
}

/** Elements that actually paint and therefore carry a colour role. */
const PAINTED = new Set([
  'path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line', 'text',
]);

/** Attributes that may hold a `url(#id)` reference. */
const REF_ATTRS = [
  'clip-path', 'mask', 'filter', 'fill', 'stroke', 'marker-start',
  'marker-mid', 'marker-end', 'style',
];

/** Structural/presentational attributes we keep. Everything else is dropped. */
const DROPPED_ROOT_ATTRS = ['width', 'height', 'x', 'y', 'xmlns', 'xmlns:xlink', 'version', 'id'];

const problems = [];
/** Painted extent per asset, summarised at the end so the frame can be sized. */
const inkBoxes = [];
function reportProblem(assetId, message) {
  problems.push(`${assetId}: ${message}`);
}

/**
 * Parse the `<style>` blocks into a class -> declarations map.
 * The supplied artwork only ever uses flat single-class selectors.
 */
function collectStyleRules(svg, assetId) {
  const rules = new Map();
  for (const styleEl of [...svg.querySelectorAll('style')]) {
    const text = styleEl.textContent ?? '';
    const ruleRe = /\.([A-Za-z0-9_-]+)\s*\{([^}]*)\}/g;
    let m;
    while ((m = ruleRe.exec(text)) !== null) {
      const [, className, body] = m;
      const decls = {};
      for (const decl of body.split(';')) {
        const idx = decl.indexOf(':');
        if (idx === -1) continue;
        const prop = decl.slice(0, idx).trim();
        const value = decl.slice(idx + 1).trim();
        if (prop) decls[prop] = value;
      }
      if (rules.has(className)) {
        reportProblem(assetId, `duplicate style rule for .${className}`);
      }
      rules.set(className, decls);
    }
    if (text.trim() && !ruleRe.lastIndex && rules.size === 0) {
      reportProblem(assetId, 'a <style> block could not be parsed');
    }
    styleEl.remove();
  }
  return rules;
}

/** Move class-based declarations onto the element as presentation attributes. */
function inlineClasses(svg, rules, assetId) {
  for (const el of [...svg.querySelectorAll('[class]')]) {
    const classNames = (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
    for (const className of classNames) {
      const decls = rules.get(className);
      if (!decls) {
        reportProblem(assetId, `class .${className} has no matching style rule`);
        continue;
      }
      for (const [prop, value] of Object.entries(decls)) {
        // An attribute already present on the element wins over the class rule
        // only if it was authored directly; CSS would normally win, but the
        // supplied files never set both, so this stays deterministic.
        if (!el.hasAttribute(prop)) el.setAttribute(prop, value);
      }
    }
    el.removeAttribute('class');
  }
}

/** Strip scripts, event handlers and anything pointing outside the document. */
function sanitise(svg, assetId) {
  for (const el of [...svg.querySelectorAll('script, foreignObject, image, use')]) {
    // `use` and `image` are not present in the supplied artwork; if one appears
    // later it needs a deliberate decision rather than a silent pass-through.
    reportProblem(assetId, `removed unsupported element <${el.tagName}>`);
    el.remove();
  }
  for (const el of [...svg.querySelectorAll('*'), svg]) {
    for (const attr of [...el.attributes]) {
      if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
      const v = attr.value ?? '';
      if (/url\(\s*['"]?(https?:|\/\/)/i.test(v)) {
        reportProblem(assetId, `removed external reference in ${attr.name}`);
        el.removeAttribute(attr.name);
      }
    }
  }
}

/** True when the element is inside a clipPath/mask definition and never paints. */
function isInsideDefinition(el) {
  let node = el.parentElement;
  while (node) {
    const tag = node.tagName.toLowerCase();
    if (tag === 'clippath' || tag === 'mask') return true;
    node = node.parentElement;
  }
  return false;
}

/** Effective paint value for an element, walking up for inherited fills. */
function effectivePaint(el, attr) {
  let node = el;
  while (node && node.tagName.toLowerCase() !== 'svg') {
    if (node.hasAttribute(attr)) return node.getAttribute(attr);
    node = node.parentElement;
  }
  // SVG's initial fill is black; stroke defaults to none.
  return attr === 'fill' ? '#000000' : null;
}

/** Replace literal colours with role-driven CSS variables. */
function applyColourRoles(svg, asset) {
  const usedRoles = new Set();

  for (const el of [...svg.querySelectorAll('*')]) {
    const tag = el.tagName.toLowerCase();
    if (!PAINTED.has(tag)) continue;
    if (isInsideDefinition(el)) continue;

    for (const attr of ['fill', 'stroke']) {
      const raw = effectivePaint(el, attr);
      if (raw === null) continue;
      const value = raw.trim().toLowerCase();
      if (LITERAL_COLOURS.has(value) || value.startsWith('url(')) {
        // Keep structural values exactly as authored.
        if (!el.hasAttribute(attr) && attr === 'fill') el.setAttribute(attr, value);
        continue;
      }
      if (!/^#[0-9a-f]{3,6}$/.test(value)) {
        reportProblem(asset.id, `unsupported ${attr} value "${raw}"`);
        continue;
      }

      const hex = expandHex(value);
      const role = resolveRole(asset.id, asset.category, hex);
      if (!role) {
        reportProblem(asset.id, `no colour role mapped for ${attr} ${hex}`);
        el.setAttribute(attr, hex);
        continue;
      }
      usedRoles.add(role);
      // The literal source colour stays as the CSS fallback, so the artwork
      // still renders correctly if a role is ever left unset.
      el.setAttribute(attr, `var(${ROLE_VAR[role]}, ${hex})`);
      el.setAttribute(`data-color-role-${attr}`, role);
    }
  }

  return [...usedRoles].sort();
}

/** Prefix every internal id and rewrite every reference to it. */
function prefixIds(svg, assetId) {
  const prefix = `${assetId}--`;
  const renamed = new Map();

  for (const el of [...svg.querySelectorAll('[id]')]) {
    const oldId = el.getAttribute('id');
    if (!oldId) continue;
    const newId = `${prefix}${oldId}`;
    if (renamed.has(oldId)) reportProblem(assetId, `duplicate id "${oldId}" within the file`);
    renamed.set(oldId, newId);
    el.setAttribute('id', newId);
  }

  // Only rewrites `url(#id)` funcIRIs. Paint attributes also legitimately hold
  // plain hex colours, so a bare `#...` must not be treated as a reference here.
  const rewriteFuncIri = (value) =>
    value.replace(/url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)/g, (match, id) => {
      const target = renamed.get(id);
      if (!target) {
        reportProblem(assetId, `reference url(#${id}) does not resolve`);
        return match;
      }
      return `url(#${target})`;
    });

  for (const el of [...svg.querySelectorAll('*')]) {
    for (const attr of REF_ATTRS) {
      if (el.hasAttribute(attr)) {
        el.setAttribute(attr, rewriteFuncIri(el.getAttribute(attr)));
      }
    }
    // href/xlink:href are always a bare local reference in this artwork.
    for (const attr of ['href', 'xlink:href']) {
      const v = el.getAttribute(attr);
      if (!v || !v.startsWith('#')) continue;
      const target = renamed.get(v.slice(1));
      if (!target) {
        reportProblem(assetId, `reference ${v} does not resolve`);
        continue;
      }
      el.setAttribute(attr, `#${target}`);
    }
  }

  return renamed;
}

function normaliseAsset(asset) {
  const filePath = path.join(SOURCE_DIR, asset.file);
  let raw;
  try {
    raw = readFileSync(filePath, 'utf8');
  } catch {
    reportProblem(asset.id, `missing file ${asset.file}`);
    return null;
  }

  const dom = new JSDOM(raw, { contentType: 'image/svg+xml' });
  const svg = dom.window.document.documentElement;

  if (svg.tagName.toLowerCase() !== 'svg') {
    reportProblem(asset.id, 'root element is not <svg>');
    return null;
  }

  // Every file must share the same registration — origin at 0,0 and 160 units
  // wide — but not the same canvas height. The hair re-export gives a bun or a
  // braid the extra room it needs per file, and the compositor supplies one
  // frame for the lot, so only the parts that fix the coordinate system are
  // checked here.
  const viewBox = (svg.getAttribute('viewBox') ?? '').trim();
  const parts = viewBox.split(/[\s,]+/).map(Number);
  const registered =
    parts.length === 4 &&
    parts.every((n) => Number.isFinite(n)) &&
    parts[0] === SOURCE_ORIGIN_X &&
    parts[1] === SOURCE_ORIGIN_Y &&
    parts[2] === SOURCE_WIDTH;
  if (!registered) {
    reportProblem(
      asset.id,
      `viewBox is "${viewBox}", expected "${SOURCE_ORIGIN_X} ${SOURCE_ORIGIN_Y} ${SOURCE_WIDTH} <height>"`,
    );
    return null;
  }

  // The file's own canvas may be too small for what it draws — several of the
  // supplied files clip themselves. That is harmless here because the frame is
  // discarded, but anything outside the composition frame really would be lost.
  const offset = ASSET_ADJUSTMENTS[asset.id] ?? {};
  const ink = inkBox(svg);
  if (ink) {
    ink.minX += offset.x ?? 0;
    ink.maxX += offset.x ?? 0;
    ink.minY += offset.y ?? 0;
    ink.maxY += offset.y ?? 0;
    const { x, y, width, height } = VIEW_BOX_BOUNDS;
    const over = [
      ink.minX < x && `${(x - ink.minX).toFixed(1)} left`,
      ink.minY < y && `${(y - ink.minY).toFixed(1)} above`,
      ink.maxX > x + width && `${(ink.maxX - x - width).toFixed(1)} right`,
      ink.maxY > y + height && `${(ink.maxY - y - height).toFixed(1)} below`,
    ].filter(Boolean);
    if (over.length) {
      reportProblem(asset.id, `overflows the composition frame by ${over.join(', ')}`);
    }
    inkBoxes.push({ id: asset.id, ...ink });
  }

  sanitise(svg, asset.id);
  const rules = collectStyleRules(svg, asset.id);
  inlineClasses(svg, rules, asset.id);
  const colourRoles = applyColourRoles(svg, asset);
  const ids = prefixIds(svg, asset.id);

  for (const attr of DROPPED_ROOT_ATTRS) svg.removeAttribute(attr);

  // `px` is not valid on SVG presentation attributes even though browsers
  // tolerate it; strip it so vector editors read the stroke widths correctly.
  for (const el of [...svg.querySelectorAll('[stroke-width], [stroke-dasharray]')]) {
    for (const attr of ['stroke-width', 'stroke-dasharray']) {
      const v = el.getAttribute(attr);
      if (v) el.setAttribute(attr, v.replace(/px\b/g, ''));
    }
  }

  // Drop <defs> left empty after the <style> blocks were inlined.
  for (const defs of [...svg.querySelectorAll('defs')]) {
    if (!defs.children.length) defs.remove();
  }

  // Serialise the children only: the compositor supplies the single root <svg>.
  let markup = [...svg.childNodes]
    .map((n) => (n.nodeType === 1 ? n.outerHTML : ''))
    .join('')
    // jsdom re-declares the SVG namespace on every serialised element. The root
    // <svg> the compositor emits already declares it, so strip the repetition.
    .replace(/ xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s+/g, ' ')
    .trim();

  if (!markup) reportProblem(asset.id, 'produced empty markup');

  // A registration fix, if this asset needs one. Wrapping rather than rewriting
  // the path data keeps the correction visible and reversible.
  const transform = adjustmentTransform(asset.id);
  if (transform) markup = `<g data-adjustment="${transform}" transform="${transform}">${markup}</g>`;

  return { asset, markup, colourRoles, ids: [...ids.values()] };
}

// ---------------------------------------------------------------------------

const results = [];
for (const asset of ALL_ASSETS) {
  const result = normaliseAsset(asset);
  if (result) results.push(result);
}

// Cross-asset ID collision check: the whole point of prefixing.
const seenIds = new Map();
for (const r of results) {
  for (const id of r.ids) {
    if (seenIds.has(id)) {
      problems.push(`ID collision "${id}" between ${seenIds.get(id)} and ${r.asset.id}`);
    }
    seenIds.set(id, r.asset.id);
  }
}

const banner = `// GENERATED FILE - do not edit by hand.
// Produced by scripts/normalise-assets.mjs from src/assets/source/*.svg.
// Run \`npm run normalise\` to regenerate.
`;

const body = `${banner}
import type { ColourRole } from '../config/colourRoles';

export interface NormalisedAsset {
  /** Inner SVG markup, ready to inline inside a root <svg> at CANONICAL_VIEW_BOX. */
  markup: string;
  /** Colour roles this asset actually paints with. */
  colourRoles: ColourRole[];
}

export const NORMALISED_ASSETS: Record<string, NormalisedAsset> = {
${results
  .map(
    (r) =>
      `  ${JSON.stringify(r.asset.id)}: {\n` +
      `    markup: ${JSON.stringify(r.markup)},\n` +
      `    colourRoles: ${JSON.stringify(r.colourRoles)},\n` +
      `  },`,
  )
  .join('\n')}
};

/** Every prefixed element id present across all normalised assets. */
export const ALL_ASSET_IDS: string[] = ${JSON.stringify([...seenIds.keys()], null, 2)};

/** Asset problems detected during the last normalisation run. */
export const ASSET_PROBLEMS: string[] = ${JSON.stringify(problems, null, 2)};
`;

mkdirSync(path.dirname(OUT_FILE), { recursive: true });
writeFileSync(OUT_FILE, body, 'utf8');

console.log(`Normalised ${results.length}/${ALL_ASSETS.length} assets -> ${path.relative(ROOT, OUT_FILE)}`);

if (inkBoxes.length) {
  const union = {
    minX: Math.min(...inkBoxes.map((b) => b.minX)),
    minY: Math.min(...inkBoxes.map((b) => b.minY)),
    maxX: Math.max(...inkBoxes.map((b) => b.maxX)),
    maxY: Math.max(...inkBoxes.map((b) => b.maxY)),
  };
  const { x, y, width, height } = VIEW_BOX_BOUNDS;
  const fmt = (n) => n.toFixed(1);
  console.log(
    `Painted extent [${fmt(union.minX)}, ${fmt(union.minY)}] .. ` +
      `[${fmt(union.maxX)}, ${fmt(union.maxY)}] inside frame [${x}, ${y}] .. ` +
      `[${x + width}, ${y + height}] ` +
      `(margins L${fmt(union.minX - x)} T${fmt(union.minY - y)} ` +
      `R${fmt(x + width - union.maxX)} B${fmt(y + height - union.maxY)})`,
  );
}
if (problems.length) {
  console.warn(`\n${problems.length} asset problem(s) reported:`);
  for (const p of problems) console.warn(`  - ${p}`);
} else {
  console.log('No asset problems detected.');
}

// Missing files or bad viewBoxes are fatal; softer issues are only reported.
const fatal = problems.filter((p) =>
  /missing file|viewBox is|not <svg>|empty markup|ID collision|overflows the composition frame/.test(p),
);
if (fatal.length) {
  console.error(`\n${fatal.length} fatal asset problem(s). Aborting.`);
  process.exit(1);
}
