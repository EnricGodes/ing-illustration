/**
 * Facial expression presets, after page 17 of the ING illustration guidelines
 * ("A look says more than a thousand words").
 *
 * The guide builds each expression from the same feature parts, repositioned:
 * `ouch` is the serious mouth pushed down and to one side, `considering` is a
 * large mouth swung down-right, and so on. This file is the "asset manifest
 * transform" the build brief allows — feature geometry is never redrawn, only
 * translated and rotated by the amounts declared here.
 *
 * These are approximations. The page-17 sheet is drawn with a richer feature
 * set than the SVGs supplied in `_resources` (thicker brows, lidded eyes, full
 * lips), so each preset picks the nearest available asset and nudges it.
 */

export type TransformTarget = 'eyebrows' | 'eyes' | 'nose' | 'mouth';

export interface LayerTransform {
  /** Canonical 160x160 units. Positive x is right, positive y is down. */
  x?: number;
  y?: number;
  /** Degrees, clockwise, about the feature's pivot. */
  rotate?: number;
  scale?: number;
}

export interface FacialExpression {
  id: string;
  label: string;
  eyebrowsId: string;
  eyesId: string;
  mouthId: string;
  /** Optional expression-detail overlay. */
  expressionId?: string | null;
  transforms?: Partial<Record<TransformTarget, LayerTransform>>;
}

/**
 * Rotation pivots per feature, in canonical coordinates. Taken from the centre
 * of each feature's artwork so a rotation reads as a tilt rather than a swing.
 */
export const TRANSFORM_PIVOTS: Record<TransformTarget, { x: number; y: number }> = {
  eyebrows: { x: 80, y: 57 },
  eyes: { x: 80, y: 67 },
  nose: { x: 80, y: 80 },
  mouth: { x: 80, y: 92 },
};

export const FACIAL_EXPRESSIONS: FacialExpression[] = [
  {
    id: 'neutral',
    label: 'Neutral',
    eyebrowsId: 'eyebrows-neutral',
    eyesId: 'eyes-neutros',
    mouthId: 'mouth-mediana',
  },
  {
    id: 'attentive',
    label: 'Attentive',
    eyebrowsId: 'eyebrows-curiosa',
    eyesId: 'eyes-centrados',
    mouthId: 'mouth-mediana',
    transforms: { eyebrows: { y: -1 } },
  },
  {
    id: 'shocked',
    label: 'Shocked',
    eyebrowsId: 'eyebrows-contenta',
    eyesId: 'eyes-neutros',
    mouthId: 'mouth-redondeada',
    // Brows fly up; the mouth drops open.
    transforms: { eyebrows: { y: -4 }, mouth: { y: 1 } },
  },
  {
    id: 'relaxed',
    label: 'Relaxed',
    eyebrowsId: 'eyebrows-tranquila',
    eyesId: 'eyes-entrecerrados',
    mouthId: 'mouth-sonriente',
    transforms: { eyebrows: { y: -1.5 } },
  },
  {
    id: 'skeptical',
    label: 'Skeptical',
    eyebrowsId: 'eyebrows-curiosa',
    eyesId: 'eyes-laterales',
    mouthId: 'mouth-ladeada',
    transforms: { eyebrows: { y: -1.5, rotate: -3 }, mouth: { x: 1, rotate: -4 } },
  },
  {
    id: 'angry',
    label: 'Angry',
    eyebrowsId: 'eyebrows-enfadada',
    eyesId: 'eyes-entrecerrados',
    mouthId: 'mouth-ladeada',
    transforms: { eyebrows: { y: 1.5 }, mouth: { y: 1 } },
  },
  {
    id: 'disappointed',
    label: 'Disappointed',
    eyebrowsId: 'eyebrows-preocupada',
    eyesId: 'eyes-neutros',
    mouthId: 'mouth-confundida',
    // The mouth sits low and heavy.
    transforms: { eyebrows: { y: -1 }, mouth: { y: 2.5 } },
  },
  {
    id: 'unwell',
    label: 'Unwell',
    eyebrowsId: 'eyebrows-preocupada',
    eyesId: 'eyes-pensativos',
    mouthId: 'mouth-ladeada',
    transforms: { mouth: { x: -1.5, y: 2, rotate: 4 } },
  },
  {
    id: 'surprised',
    label: 'Surprised',
    eyebrowsId: 'eyebrows-contenta',
    eyesId: 'eyes-neutros',
    mouthId: 'mouth-redondeada',
    transforms: { eyebrows: { y: -3 }, mouth: { y: 2 } },
  },
  {
    id: 'curious',
    label: 'Curious',
    eyebrowsId: 'eyebrows-curiosa',
    eyesId: 'eyes-laterales',
    mouthId: 'mouth-cerrada',
    transforms: { eyebrows: { y: -1 } },
  },
  {
    id: 'thinking',
    label: 'Thinking',
    eyebrowsId: 'eyebrows-curiosa',
    eyesId: 'eyes-pensativos',
    mouthId: 'mouth-cerrada',
    transforms: { mouth: { x: 1.5, y: 0.5 } },
  },
  {
    id: 'happy',
    label: 'Happy',
    eyebrowsId: 'eyebrows-amable',
    eyesId: 'eyes-neutros',
    mouthId: 'mouth-sonriente-dientes',
    expressionId: 'expression-sonrisa',
  },
  {
    id: 'glad',
    label: 'Glad',
    eyebrowsId: 'eyebrows-amable',
    eyesId: 'eyes-neutros',
    mouthId: 'mouth-abierta-dientes',
    transforms: { eyebrows: { y: -1 } },
  },
  {
    id: 'bored',
    label: 'Bored',
    eyebrowsId: 'eyebrows-seria',
    eyesId: 'eyes-entrecerrados',
    mouthId: 'mouth-mediana',
    transforms: { eyes: { y: -1 } },
  },
  {
    id: 'ouch',
    label: 'Ouch',
    eyebrowsId: 'eyebrows-preocupada',
    eyesId: 'eyes-entrecerrados',
    mouthId: 'mouth-seria',
    // The guide's "ouch": the flat serious mouth shoved down and to one side.
    transforms: { mouth: { x: 3, y: 2.5, rotate: -5 }, eyebrows: { y: -1 } },
  },
  {
    id: 'annoyed',
    label: 'Annoyed',
    eyebrowsId: 'eyebrows-enfadada',
    eyesId: 'eyes-entrecerrados',
    mouthId: 'mouth-confundida',
    transforms: { eyebrows: { y: 1 }, mouth: { y: 1 } },
  },
  {
    id: 'aw',
    label: 'Aw',
    eyebrowsId: 'eyebrows-amable',
    eyesId: 'eyes-neutros',
    mouthId: 'mouth-sonriente',
    transforms: { eyebrows: { y: -1.5 } },
  },
  {
    id: 'sarcastic',
    label: 'Sarcastic',
    eyebrowsId: 'eyebrows-curiosa',
    eyesId: 'eyes-laterales',
    mouthId: 'mouth-ladeada',
    transforms: { eyebrows: { rotate: -4 }, mouth: { x: 2, y: 1, rotate: 10 } },
  },
  {
    id: 'considering',
    label: 'Considering',
    eyebrowsId: 'eyebrows-curiosa',
    eyesId: 'eyes-arriba',
    mouthId: 'mouth-grande',
    // The most displaced of the set: the mouth swings down and to one side.
    transforms: { mouth: { x: 4, y: 4, rotate: -12 } },
  },
  {
    id: 'embarrassed',
    label: 'Embarrassed',
    eyebrowsId: 'eyebrows-preocupada',
    eyesId: 'eyes-entrecerrados',
    mouthId: 'mouth-seria',
    transforms: { mouth: { y: 1.5 } },
  },
  {
    id: 'brooding',
    label: 'Brooding',
    eyebrowsId: 'eyebrows-seria',
    eyesId: 'eyes-pensativos',
    mouthId: 'mouth-confundida',
    transforms: { eyebrows: { y: 1 }, mouth: { y: 1.5 } },
  },
];

export const FACIAL_EXPRESSIONS_BY_ID: ReadonlyMap<string, FacialExpression> = new Map(
  FACIAL_EXPRESSIONS.map((e) => [e.id, e]),
);

/** Serialise a transform into an SVG `transform` attribute, or null if identity. */
export function transformAttribute(
  target: TransformTarget,
  transform: LayerTransform | undefined,
): string | null {
  if (!transform) return null;
  const { x = 0, y = 0, rotate = 0, scale = 1 } = transform;
  if (x === 0 && y === 0 && rotate === 0 && scale === 1) return null;

  const pivot = TRANSFORM_PIVOTS[target];
  const parts: string[] = [];
  if (x !== 0 || y !== 0) parts.push(`translate(${x} ${y})`);
  if (rotate !== 0) parts.push(`rotate(${rotate} ${pivot.x} ${pivot.y})`);
  if (scale !== 1) {
    parts.push(
      `translate(${pivot.x} ${pivot.y}) scale(${scale}) translate(${-pivot.x} ${-pivot.y})`,
    );
  }
  return parts.join(' ');
}
