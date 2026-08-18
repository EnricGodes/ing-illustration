import { NORMALISED_ASSETS } from '../assets/normalised';
import { VIEW_BOX_BOUNDS, CANONICAL_VIEW_BOX } from '../config/frame';
import { ROLE_VAR, type ColourRole } from '../config/colourRoles';
import { getHairStyle } from '../config/hairStyles';
import { transformAttribute, type TransformTarget } from '../config/facialExpressions';
import {
  ACCESSORY_ASSETS,
  ACCESSORY_SLOTS,
  type AccessoryAsset,
} from '../config/assetManifest';
import { ACCESSORY_SLOT_FIELD, activeTransforms } from '../state/characterReducer';
import type { CharacterState, ColourRoleValues } from '../state/types';

export { CANONICAL_VIEW_BOX, VIEW_BOX_BOUNDS } from '../config/frame';

export interface Layer {
  /** Name of the <g> in the composed output, for debugging and export. */
  name: string;
  assetId: string;
  markup: string;
  /** SVG transform attribute from the active expression preset, if any. */
  transform?: string;
}

/** The accessories currently worn, in slot order. */
export function wornAccessories(state: CharacterState): AccessoryAsset[] {
  const worn: AccessoryAsset[] = [];
  for (const { slot } of ACCESSORY_SLOTS) {
    const id = state[ACCESSORY_SLOT_FIELD[slot]];
    if (typeof id !== 'string') continue;
    const asset = ACCESSORY_ASSETS.find((a) => a.id === id);
    if (!asset) throw new Error(`Unknown accessory id: ${id}`);
    worn.push(asset);
  }
  return worn;
}

/**
 * Back-to-front layer order.
 *
 * Ears sit above the base face and below the facial features, so front hair
 * still covers them where the artwork intends it to.
 */
export function buildLayers(state: CharacterState): Layer[] {
  const style = getHairStyle(state.hairStyleId);
  const transforms = activeTransforms(state);
  const layers: Layer[] = [];

  const push = (name: string, assetId: string | null, target?: TransformTarget) => {
    if (!assetId) return;
    const normalised = NORMALISED_ASSETS[assetId];
    if (!normalised) {
      throw new Error(`Asset "${assetId}" is missing from the normalised bundle`);
    }
    const transform = target ? transformAttribute(target, transforms[target]) : null;
    layers.push({
      name,
      assetId,
      markup: normalised.markup,
      ...(transform ? { transform } : {}),
    });
  };

  push('hair-back', style.back);
  // Ears and anything hanging off them go under the head: page 38 draws the ear,
  // then the earring, then the neck and face over the top, so the cheek clips
  // the inner edge of the hoop. Ears and face share the skin role, so putting
  // the ears underneath changes nothing else.
  if (state.showEars) push('ears', 'base-ears');
  for (const a of wornAccessories(state)) {
    if (a.layer === 'behindFace') push(`accessory-${a.slot}`, a.id);
  }
  push('base', 'base-face');
  push('eyes', state.eyesId, 'eyes');
  push('eyebrows', state.eyebrowsId, 'eyebrows');
  push('nose', state.noseId, 'nose');
  push('mouth', state.mouthId, 'mouth');
  // The expression detail sits with the mouth it belongs to.
  push('expression', state.expressionId, 'mouth');
  push('hair-front', style.front);
  // Glasses, the bindi and the hats are worn over the hair.
  for (const a of wornAccessories(state)) {
    if (a.layer === 'overHair') push(`accessory-${a.slot}`, a.id);
  }

  return layers;
}

/** Roles actually used by the current composition. */
export function usedColourRoles(state: CharacterState): ColourRole[] {
  const roles = new Set<ColourRole>();
  for (const layer of buildLayers(state)) {
    for (const role of NORMALISED_ASSETS[layer.assetId].colourRoles) roles.add(role);
  }
  return [...roles];
}

/**
 * CSS custom properties for the root <svg>. Roles resolved to `null` are
 * omitted so the artwork's own colour survives through the var() fallback.
 */
export function roleStyleProperties(values: ColourRoleValues): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [role, value] of Object.entries(values) as [ColourRole, string | null][]) {
    if (value === null) continue;
    out[ROLE_VAR[role]] = value;
  }
  return out;
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

export interface ComposeOptions {
  /** Emit the background as a <rect>. False produces a transparent image. */
  includeBackground: boolean;
  /** Inline colour roles as literal fill values instead of CSS variables. */
  resolveVariables: boolean;
  /** Pixel size for the width/height attributes. Omitted when undefined. */
  pixelSize?: number;
}

/**
 * Compose a complete, standalone SVG document string.
 *
 * This is the single source of truth for both the preview and the export, so
 * what the user downloads is exactly what they saw.
 */
export function composeSvg(
  state: CharacterState,
  values: ColourRoleValues,
  options: ComposeOptions,
): string {
  const layers = buildLayers(state);

  let body = layers
    .map(
      (l) =>
        `<g id="layer-${l.name}" data-layer="${l.name}"` +
        `${l.transform ? ` transform="${escapeAttr(l.transform)}"` : ''}>${l.markup}</g>`,
    )
    .join('');

  if (options.includeBackground) {
    const bg = escapeAttr(state.backgroundColour);
    body =
      `<rect id="layer-background" data-layer="background"` +
      ` x="${VIEW_BOX_BOUNDS.x}" y="${VIEW_BOX_BOUNDS.y}"` +
      ` width="${VIEW_BOX_BOUNDS.width}" height="${VIEW_BOX_BOUNDS.height}" fill="${bg}"/>` +
      body;
  }

  if (options.resolveVariables) {
    body = inlineRoleVariables(body, values);
  }

  const styleAttr = options.resolveVariables
    ? ''
    : ` style="${Object.entries(roleStyleProperties(values))
        .map(([k, v]) => `${k}:${escapeAttr(v)}`)
        .join(';')}"`;

  const size = options.pixelSize
    ? ` width="${options.pixelSize}" height="${options.pixelSize}"`
    : '';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${CANONICAL_VIEW_BOX}"${size}` +
    ` role="img" aria-label="Illustrated portrait"${styleAttr}>${body}</svg>`
  );
}

/**
 * Replace every `var(--role, fallback)` with the literal colour.
 *
 * Exported files must not depend on CSS custom properties: many vector editors
 * ignore them and would render the fallback, or nothing at all.
 */
export function inlineRoleVariables(markup: string, values: ColourRoleValues): string {
  const byVar = new Map<string, string | null>();
  for (const [role, value] of Object.entries(values) as [ColourRole, string | null][]) {
    byVar.set(ROLE_VAR[role], value);
  }

  return markup.replace(
    /var\((--[a-z-]+),\s*([^)]+)\)/g,
    (_match, varName: string, fallback: string) => {
      const resolved = byVar.get(varName);
      return resolved ?? fallback.trim();
    },
  );
}
