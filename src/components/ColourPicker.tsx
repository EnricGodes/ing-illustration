interface ColourPickerProps {
  legend: string;
  palette: readonly string[];
  selected: string;
  onSelect: (hex: string) => void;
  /** Optional per-swatch note, e.g. "Suggested from photo". */
  annotate?: (hex: string) => string | undefined;
}

/**
 * Approved-swatch selector.
 *
 * Only palette members are ever offered, and selection is announced through
 * aria-checked and a tick rather than by the swatch colour alone.
 */
export function ColourPicker({
  legend,
  palette,
  selected,
  onSelect,
  annotate,
}: ColourPickerProps) {
  return (
    <fieldset className="picker">
      <legend className="picker__legend">{legend}</legend>
      <div className="swatches" role="radiogroup" aria-label={legend}>
        {palette.map((hex) => {
          const isSelected = hex.toLowerCase() === selected.toLowerCase();
          const note = annotate?.(hex);
          return (
            <button
              key={hex}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={isSelected ? 0 : -1}
              className={`swatch${isSelected ? ' swatch--selected' : ''}`}
              style={{ backgroundColor: hex }}
              onClick={() => onSelect(hex)}
              title={note ? `${hex} — ${note}` : hex}
            >
              <span className="visually-hidden">
                {legend} {hex}
                {note ? `, ${note}` : ''}
              </span>
              <span className="swatch__check" aria-hidden="true">
                {isSelected ? '✓' : ''}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
