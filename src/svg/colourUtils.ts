import { converter, differenceEuclidean, parse, formatHex } from 'culori';

const toOklab = converter('oklab');
const oklabDistance = differenceEuclidean('oklab');

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/**
 * Snap an arbitrary colour to the nearest approved swatch.
 *
 * Perceptual (OKLab) distance, not raw RGB distance: sRGB is badly non-uniform
 * and would pick visibly wrong skin and hair tones.
 */
export function nearestSwatch(colour: string, palette: readonly string[]): string {
  if (palette.length === 0) throw new Error('nearestSwatch called with an empty palette');
  const target = parse(colour);
  if (!target) throw new Error(`Unparseable colour: ${colour}`);

  let best = palette[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const swatch of palette) {
    const distance = oklabDistance(target, swatch);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = swatch;
    }
  }
  return best;
}

/** Rank a palette by perceptual closeness; used to suggest alternatives. */
export function rankSwatches(
  colour: string,
  palette: readonly string[],
): { hex: string; distance: number }[] {
  return palette
    .map((hex) => ({ hex, distance: oklabDistance(colour, hex) }))
    .sort((a, b) => a.distance - b.distance);
}

export function rgbToHex({ r, g, b }: Rgb): string {
  return formatHex({ mode: 'rgb', r: r / 255, g: g / 255, b: b / 255 }) ?? '#000000';
}

export function oklabLightness(colour: string): number {
  return toOklab(colour)?.l ?? 0;
}

/** WCAG relative luminance. */
export function relativeLuminance(colour: string): number {
  const parsed = parse(colour);
  if (!parsed) return 0;
  const rgb = converter('rgb')(parsed);
  const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

/** WCAG contrast ratio between two colours, 1..21. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
