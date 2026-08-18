import { composeSvg } from '../svg/compose';
import type { CharacterState, ColourRoleValues } from '../state/types';

export interface SvgExportOptions {
  /** Omit the background rectangle for a transparent image. */
  transparent: boolean;
}

/**
 * Build a self-contained SVG document.
 *
 * All colour roles are resolved to literal fills, every id is already prefixed
 * by the build-time normaliser, and no photo, mask or landmark data ever
 * reaches this path — the exporter only ever sees CharacterState.
 */
export function buildStandaloneSvg(
  state: CharacterState,
  values: ColourRoleValues,
  options: SvgExportOptions,
): string {
  const svg = composeSvg(state, values, {
    includeBackground: !options.transparent,
    resolveVariables: true,
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`;
}

export interface SvgValidationResult {
  ok: boolean;
  errors: string[];
}

/**
 * Assert the invariants the brief requires of an exported file: no external
 * references, no leftover CSS variables, unique ids and resolvable funcIRIs.
 */
export function validateStandaloneSvg(svg: string): SvgValidationResult {
  const errors: string[] = [];

  if (/var\(\s*--/.test(svg)) errors.push('unresolved CSS custom property');
  if (/\b(?:https?:)?\/\//.test(svg.replace(/xmlns[^=]*="[^"]*"/g, ''))) {
    errors.push('external URL reference');
  }
  if (/<script|\son[a-z]+=/i.test(svg)) errors.push('script or event handler');
  if (/<image\b|xlink:href="(?!#)/i.test(svg)) errors.push('embedded or linked image');
  if (/data:image\//i.test(svg)) errors.push('embedded raster data');
  if (/blob:/i.test(svg)) errors.push('object URL reference');

  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) errors.push(`duplicate id "${id}"`);
    seen.add(id);
  }

  for (const m of svg.matchAll(/url\(#([^)]+)\)/g)) {
    if (!seen.has(m[1])) errors.push(`unresolved reference url(#${m[1]})`);
  }
  for (const m of svg.matchAll(/(?:xlink:)?href="#([^"]+)"/g)) {
    if (!seen.has(m[1])) errors.push(`unresolved reference #${m[1]}`);
  }

  return { ok: errors.length === 0, errors };
}

/** `ing-woman-illustration-20260817-1530` */
export function exportFilename(extension: string, now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp =
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `-${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `ing-woman-illustration-${stamp}.${extension}`;
}

/** Trigger a download, revoking the object URL once the browser has taken it. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    // Give the browser a tick to start the download before releasing the URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function downloadSvg(
  state: CharacterState,
  values: ColourRoleValues,
  options: SvgExportOptions,
): SvgValidationResult {
  const svg = buildStandaloneSvg(state, values, options);
  const result = validateStandaloneSvg(svg);
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), exportFilename('svg'));
  return result;
}
