export type Mode = 'manual' | 'photo';

interface ModeSwitchProps {
  mode: Mode;
  onChange: (mode: Mode) => void;
}

const MODES: { id: Mode; label: string }[] = [
  { id: 'manual', label: 'Build manually' },
  { id: 'photo', label: 'Create from photo' },
];

export function ModeSwitch({ mode, onChange }: ModeSwitchProps) {
  return (
    <div className="mode-switch" role="tablist" aria-label="Creation mode">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          role="tab"
          id={`mode-tab-${m.id}`}
          aria-selected={mode === m.id}
          aria-controls={`mode-panel-${m.id}`}
          tabIndex={mode === m.id ? 0 : -1}
          className={`mode-switch__button${mode === m.id ? ' mode-switch__button--active' : ''}`}
          onClick={() => onChange(m.id)}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
