import { useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { NORMALISED_ASSETS } from '../assets/normalised';
import { roleStyleProperties, CANONICAL_VIEW_BOX } from '../svg/compose';
import type { ColourRoleValues } from '../state/types';

export interface ThumbLayer {
  assetId: string;
  /** Optional SVG transform, used by the facial expression presets. */
  transform?: string;
}

export interface PickerOption {
  id: string;
  label: string;
  /** Layers stacked back-to-front to draw the thumbnail. */
  layers: ThumbLayer[];
  /** Shown as a small badge, e.g. "Suggested" or "Alternative". */
  badge?: string;
}

interface AssetPickerProps {
  legend: string;
  options: PickerOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  colours: ColourRoleValues;
  /** Faint base face drawn behind each thumbnail so features read in context. */
  showContext?: boolean;
}

/**
 * Grid of feature thumbnails.
 *
 * Uses a radiogroup with roving tabindex: arrow keys move between options and
 * Tab moves past the whole group, which is what a keyboard user expects from a
 * single-choice control.
 */
export function AssetPicker({
  legend,
  options,
  selectedId,
  onSelect,
  colours,
  showContext = false,
}: AssetPickerProps) {
  const listRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();

    const index = options.findIndex((o) => o.id === selectedId);
    const last = options.length - 1;
    let next = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = index >= last ? 0 : index + 1;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = index <= 0 ? last : index - 1;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = last;

    const option = options[next];
    if (!option) return;
    onSelect(option.id);
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    buttons?.[next]?.focus();
  };

  return (
    <fieldset className="picker">
      <legend className="picker__legend">{legend}</legend>
      <div
        ref={listRef}
        className="picker__grid"
        role="radiogroup"
        aria-label={legend}
        onKeyDown={handleKeyDown}
      >
        {options.map((option) => {
          const selected = option.id === selectedId;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              className={`thumb${selected ? ' thumb--selected' : ''}`}
              onClick={() => onSelect(option.id)}
            >
              <Thumbnail
                layers={option.layers}
                colours={colours}
                showContext={showContext}
              />
              <span className="thumb__label">{option.label}</span>
              {option.badge && <span className="thumb__badge">{option.badge}</span>}
              {/* Selection is signalled by the tick and the border, never by colour alone. */}
              <span className="thumb__check" aria-hidden="true">
                {selected ? '✓' : ''}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function Thumbnail({
  layers,
  colours,
  showContext,
}: {
  layers: ThumbLayer[];
  colours: ColourRoleValues;
  showContext: boolean;
}) {
  const all: ThumbLayer[] = showContext
    ? [{ assetId: 'base-face' }, { assetId: 'base-ears' }, ...layers]
    : layers;
  return (
    <svg
      className="thumb__svg"
      viewBox={CANONICAL_VIEW_BOX}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      style={roleStyleProperties(colours) as CSSProperties}
    >
      {all.map((layer, index) => {
        const normalised = NORMALISED_ASSETS[layer.assetId];
        if (!normalised) return null;
        return (
          <g
            key={`${layer.assetId}-${index}`}
            transform={layer.transform}
            dangerouslySetInnerHTML={{ __html: normalised.markup }}
          />
        );
      })}
    </svg>
  );
}
