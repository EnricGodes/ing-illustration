import { useState } from 'react';
import { downloadSvg } from '../export/exportSvg';
import { downloadPng, PNG_SIZES, DEFAULT_PNG_SIZE } from '../export/exportPng';
import type { CharacterState, ColourRoleValues } from '../state/types';

interface ExportControlsProps {
  character: CharacterState;
  colours: ColourRoleValues;
  onTransparentChange: (value: boolean) => void;
}

export function ExportControls({
  character,
  colours,
  onTransparentChange,
}: ExportControlsProps) {
  const [size, setSize] = useState<number>(DEFAULT_PNG_SIZE);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const transparent = character.transparentBackground;

  const handleSvg = () => {
    setStatus(null);
    try {
      const result = downloadSvg(character, colours, { transparent });
      setStatus(
        result.ok
          ? 'SVG downloaded.'
          : `SVG downloaded, but validation reported: ${result.errors.join('; ')}`,
      );
    } catch (error) {
      setStatus(`SVG export failed: ${(error as Error).message}`);
    }
  };

  const handlePng = async () => {
    setStatus(null);
    setBusy(true);
    try {
      await downloadPng(character, colours, size, transparent);
      setStatus(`PNG downloaded at ${size} × ${size} pixels.`);
    } catch (error) {
      setStatus(`PNG export failed: ${(error as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel" aria-labelledby="export-heading">
      <h2 id="export-heading" className="panel__heading">
        Export
      </h2>

      <label className="field field--inline">
        <input
          type="checkbox"
          checked={transparent}
          onChange={(e) => onTransparentChange(e.target.checked)}
        />
        <span>Transparent background</span>
      </label>

      <label className="field">
        <span className="field__label">PNG size</span>
        <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
          {PNG_SIZES.map((s) => (
            <option key={s} value={s}>
              {s} × {s} px
            </option>
          ))}
        </select>
      </label>

      <div className="button-row">
        <button type="button" className="button button--primary" onClick={handleSvg}>
          Download SVG
        </button>
        <button
          type="button"
          className="button button--primary"
          onClick={handlePng}
          disabled={busy}
        >
          {busy ? 'Rendering…' : 'Download PNG'}
        </button>
      </div>

      <p className="status" role="status">
        {status}
      </p>
    </section>
  );
}
