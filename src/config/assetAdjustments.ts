/**
 * Per-asset registration fixes.
 *
 * Two files in the hair re-export are drawn at the right size but sit too low
 * on the canvas. Both are styles whose bun rises above the top of the 160-unit
 * artboard, and both have their topmost ink at exactly y = 0 — the fingerprint
 * of artwork that was pushed down until it cleared the artboard edge, with the
 * canvas grown at the bottom to compensate (which is why their viewBoxes are
 * 183.98 and 165.48 tall rather than 160).
 *
 * The offsets below put them back. They are pure translations: no scaling, no
 * reshaping. The artwork is never rewritten — the normaliser wraps the asset in
 * a `<g transform="translate(…)">`, so the adjustment is visible in the DOM and
 * in the exported SVG, and deleting an entry here restores the file as
 * delivered. Replace a corrected file with a fixed re-export and remove its
 * entry rather than stacking a second correction on top.
 *
 * `src/test/fit.test.ts` verifies the result by probing the rendered pixels, so
 * a wrong number here fails the build rather than shipping quietly.
 */

export interface AssetAdjustment {
  x?: number;
  y?: number;
  /** Why the offset exists and how it was measured. Kept with the number. */
  reason: string;
}

export const ASSET_ADJUSTMENTS: Record<string, AssetAdjustment> = {
  // Measured against the same hairstyle on page 38 of the guidelines, mapped
  // into face space through that character's own base head. Horizontally the
  // file matches the guide to within 0.4 units, but the hairline, the band and
  // the bun are each 16.4–17.7 too low; -16.7 lands all three within 0.15 of
  // the guide. As delivered, the band crosses the eyes.
  'hair-front-mono-alto': { y: -16.7, reason: 'sits 16.7 too low; band covers the eyes' },

  // No guide reference for this style, so it is matched to its siblings: on
  // every other front piece the silhouette meets the vertical centre line at
  // y 16.0–16.9 (median 16.375). This one meets it at 21.6, leaving a bald
  // strip across the crown; -5.2 puts it exactly on the median.
  'hair-front-suelto-mono': { y: -5.2, reason: 'sits 5.2 too low; bald strip at the crown' },
};

/** SVG transform for an asset, or null when it needs no adjustment. */
export function adjustmentTransform(assetId: string): string | null {
  const adjustment = ASSET_ADJUSTMENTS[assetId];
  if (!adjustment) return null;
  const { x = 0, y = 0 } = adjustment;
  if (x === 0 && y === 0) return null;
  return `translate(${x} ${y})`;
}
