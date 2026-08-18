import { useCallback, useMemo, useReducer, useState } from 'react';
import { Composer } from '../components/Composer';
import { ExportControls } from '../components/ExportControls';
import { ManualControls } from '../components/ManualControls';
import { ModeSwitch, type Mode } from '../components/ModeSwitch';
import { PhotoMode } from '../components/PhotoMode';
import { SelectionSummary } from '../components/SelectionSummary';
import {
  characterReducer,
  DEFAULT_CHARACTER,
  isDefaultCharacter,
  resolveColourRoles,
} from '../state/characterReducer';
import { randomiseCharacter } from '../state/randomiseCharacter';
import { checkContrast } from '../svg/contrast';
import type { PhotoProposal } from '../cv/types';

export function App() {
  const [character, dispatch] = useReducer(characterReducer, DEFAULT_CHARACTER);
  const [mode, setMode] = useState<Mode>('manual');
  const [proposal, setProposal] = useState<PhotoProposal | null>(null);

  const colours = useMemo(() => resolveColourRoles(character), [character]);
  const contrast = useMemo(() => checkContrast(character), [character]);

  const handleReset = useCallback(() => {
    // Only interrupt the user if there is actually something to lose.
    if (!isDefaultCharacter(character)) {
      const confirmed = window.confirm(
        'Reset the character back to the default? Your current selections will be lost.',
      );
      if (!confirmed) return;
    }
    dispatch({ type: 'reset' });
    setProposal(null);
  }, [character]);

  /**
   * A fresh on-style character. Unlike Reset this does not ask first: the point
   * of the button is to keep rolling, and rolling again is the way back.
   */
  const handleRandomise = useCallback(() => {
    dispatch({ type: 'randomise', character: randomiseCharacter(Math.random, character) });
    // A generated character no longer describes the uploaded photo.
    setProposal(null);
  }, [character]);

  /** Marks the assets the photo analysis suggested while reviewing a proposal. */
  const badgeFor = useCallback(
    (category: string, optionId: string): string | undefined => {
      if (!proposal) return undefined;
      const ranked = proposal.ranked[category as keyof typeof proposal.ranked];
      if (!ranked) return undefined;
      const index = ranked.findIndex((m) => m.assetId === optionId);
      if (index === 0) return 'Suggested';
      if (index === 1 || index === 2) return 'Alternative';
      return undefined;
    },
    [proposal],
  );

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1 className="header__title">ING Women Illustration Builder</h1>
          <p className="header__privacy">
            Everything runs on this device. Photos are analysed locally, never uploaded,
            and never stored.
          </p>
        </div>
        <div className="header__actions">
          <button type="button" className="button" onClick={handleRandomise}>
            Randomize
          </button>
          <button type="button" className="button" onClick={handleReset}>
            Reset
          </button>
        </div>
      </header>

      <ModeSwitch mode={mode} onChange={setMode} />

      <main className="layout">
        <section className="preview" aria-labelledby="preview-heading">
          <h2 id="preview-heading" className="visually-hidden">
            Illustration preview
          </h2>
          <div
            className="preview__stage"
            style={{
              // A chequerboard shows through where the export is transparent.
              background: character.transparentBackground ? undefined : 'transparent',
            }}
            data-transparent={character.transparentBackground || undefined}
          >
            <Composer character={character} colours={colours} className="preview__svg" />
          </div>

          {contrast && (
            <div className="warning" role="status">
              <strong>Low contrast</strong>
              <p>{contrast.message}</p>
              {contrast.suggestions.length > 0 && (
                <p className="warning__suggestions">
                  Try:{' '}
                  {contrast.suggestions.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className="swatch swatch--suggestion"
                      style={{ backgroundColor: hex }}
                      onClick={() => dispatch({ type: 'setBackgroundColour', hex })}
                    >
                      <span className="visually-hidden">Use background {hex}</span>
                    </button>
                  ))}
                </p>
              )}
            </div>
          )}

          <SelectionSummary character={character} proposal={proposal} />
        </section>

        <section className="sidebar">
          <div
            role="tabpanel"
            id="mode-panel-manual"
            aria-labelledby="mode-tab-manual"
            hidden={mode !== 'manual'}
          >
            {mode === 'manual' && (
              <ManualControls
                character={character}
                colours={colours}
                dispatch={dispatch}
              />
            )}
          </div>

          <div
            role="tabpanel"
            id="mode-panel-photo"
            aria-labelledby="mode-tab-photo"
            hidden={mode !== 'photo'}
          >
            {mode === 'photo' && (
              <PhotoMode
                character={character}
                colours={colours}
                dispatch={dispatch}
                proposal={proposal}
                onProposal={setProposal}
                badgeFor={badgeFor}
              />
            )}
          </div>

          <ExportControls
            character={character}
            colours={colours}
            onTransparentChange={(value) =>
              dispatch({ type: 'setTransparentBackground', value })
            }
          />
        </section>
      </main>
    </div>
  );
}
