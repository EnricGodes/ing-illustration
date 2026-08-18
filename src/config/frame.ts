/**
 * The frame every composition is drawn in.
 *
 * The artwork is authored in a 160x160 face space, but hair is not bound by it:
 * the high bun reaches ~16 units above the top edge and long braids run ~15
 * past the bottom, and the supplied files each carry their own taller canvas to
 * suit.
 *
 * Rather than move the artwork to fit — which would invalidate the expression
 * pivots, the accessory registration and every coordinate in this codebase —
 * the frame is opened up around it with a negative origin. Every existing asset
 * coordinate still means exactly what it did. It stays square so the PNG export
 * keeps its 1:1 ratio.
 *
 * These bounds clear the union of all painted geometry with room to spare.
 * `npm run normalise` measures every asset against them and reports anything
 * that would be clipped, so widen the frame here if new artwork overflows.
 */
export const VIEW_BOX_BOUNDS = { x: -24, y: -24, width: 208, height: 208 } as const;

export const CANONICAL_VIEW_BOX =
  `${VIEW_BOX_BOUNDS.x} ${VIEW_BOX_BOUNDS.y} ${VIEW_BOX_BOUNDS.width} ${VIEW_BOX_BOUNDS.height}`;

/**
 * The registration every source file shares: origin at 0,0 and 160 units wide.
 *
 * Height is deliberately not pinned. The re-exported hair uses a taller canvas
 * per file where the style needs one, and since the origin and scale match, the
 * extra height is only that file's own canvas — the compositor discards it.
 */
export const SOURCE_ORIGIN_X = 0;
export const SOURCE_ORIGIN_Y = 0;
export const SOURCE_WIDTH = 160;
