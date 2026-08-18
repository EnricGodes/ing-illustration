import { useMemo, type CSSProperties } from 'react';
import {
  buildLayers,
  roleStyleProperties,
  CANONICAL_VIEW_BOX,
  VIEW_BOX_BOUNDS,
} from '../svg/compose';
import type { CharacterState, ColourRoleValues } from '../state/types';

interface ComposerProps {
  character: CharacterState;
  colours: ColourRoleValues;
  /** Rendered as a decorative thumbnail rather than the main illustration. */
  decorative?: boolean;
  title?: string;
  className?: string;
}

/**
 * Renders the illustration as ONE root <svg> with the feature SVGs inlined.
 *
 * Stacked <img> elements cannot be recoloured or exported as a single vector
 * document, so every layer's markup is inlined into a named <g> instead.
 *
 * The markup passed to dangerouslySetInnerHTML is generated at build time by
 * scripts/normalise-assets.mjs from the supplied artwork. It is never derived
 * from anything the user provides.
 */
export function Composer({
  character,
  colours,
  decorative = false,
  title = 'Illustrated portrait',
  className,
}: ComposerProps) {
  const layers = useMemo(() => buildLayers(character), [character]);
  const style = useMemo(
    () => roleStyleProperties(colours) as CSSProperties,
    [colours],
  );

  const background = character.transparentBackground
    ? 'transparent'
    : character.backgroundColour;

  return (
    <svg
      className={className}
      viewBox={CANONICAL_VIEW_BOX}
      xmlns="http://www.w3.org/2000/svg"
      style={style}
      role={decorative ? 'presentation' : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : title}
    >
      {!decorative && <title>{title}</title>}
      <rect
        data-layer="background"
        x={VIEW_BOX_BOUNDS.x}
        y={VIEW_BOX_BOUNDS.y}
        width={VIEW_BOX_BOUNDS.width}
        height={VIEW_BOX_BOUNDS.height}
        fill={background}
      />
      {layers.map((layer) => (
        <g
          key={layer.name}
          data-layer={layer.name}
          transform={layer.transform}
          dangerouslySetInnerHTML={{ __html: layer.markup }}
        />
      ))}
    </svg>
  );
}
