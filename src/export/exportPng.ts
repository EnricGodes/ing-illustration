import { buildStandaloneSvg, downloadBlob, exportFilename } from './exportSvg';
import type { CharacterState, ColourRoleValues } from '../state/types';

export const PNG_SIZES = [800, 1600, 3200] as const;
export type PngSize = (typeof PNG_SIZES)[number];
export const DEFAULT_PNG_SIZE: PngSize = 1600;

export class PngExportError extends Error {}

/**
 * Rasterise the composed illustration through canvas.
 *
 * The SVG is loaded as a blob URL rather than a data URL so large documents do
 * not hit data-URL length limits; the URL is always revoked afterwards.
 */
export async function renderPng(
  state: CharacterState,
  values: ColourRoleValues,
  size: number,
  transparent: boolean,
): Promise<Blob> {
  const svg = buildStandaloneSvg(state, values, { transparent });
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));

  try {
    const image = await loadImage(url);

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new PngExportError('This browser could not provide a 2D canvas context.');

    if (!transparent) {
      ctx.fillStyle = state.backgroundColour;
      ctx.fillRect(0, 0, size, size);
    }
    ctx.drawImage(image, 0, 0, size, size);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    );
    if (!blob) throw new PngExportError('The browser failed to encode the PNG.');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new PngExportError('The composed illustration could not be rasterised.'));
    image.src = url;
  });
}

export async function downloadPng(
  state: CharacterState,
  values: ColourRoleValues,
  size: number,
  transparent: boolean,
): Promise<void> {
  const blob = await renderPng(state, values, size, transparent);
  downloadBlob(blob, exportFilename('png'));
}
