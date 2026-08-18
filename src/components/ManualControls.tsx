import { useState } from 'react';
import { AssetPicker, type PickerOption } from './AssetPicker';
import { ColourPicker } from './ColourPicker';
import {
  ACCESSORY_SLOTS,
  accessoriesForSlot,
  EYEBROW_ASSETS,
  EYE_ASSETS,
  EXPRESSION_ASSETS,
  MOUTH_ASSETS,
  NOSE_ASSETS,
} from '../config/assetManifest';
import { HAIR_STYLES } from '../config/hairStyles';
import {
  ACCESSORY_COLOURS,
  BACKGROUND_COLOURS,
  HAIR_COLOURS,
  LIP_COLOURS,
  PRIMARY_COLOURS,
  SKIN_TONES,
} from '../config/palettes';
import {
  FACIAL_EXPRESSIONS,
  transformAttribute,
  type LayerTransform,
  type TransformTarget,
} from '../config/facialExpressions';
import { ACCESSORY_SLOT_FIELD, usesHeadwearColour } from '../state/characterReducer';
import type { CharacterAction, CharacterState, ColourRoleValues } from '../state/types';

/** Category order from the brief, plus the facial expression presets. */
const CATEGORIES = [
  { id: 'skin', label: 'Skin tone' },
  { id: 'hair', label: 'Hair style' },
  { id: 'hairColour', label: 'Hair colour' },
  { id: 'facialExpression', label: 'Facial expression' },
  { id: 'eyebrows', label: 'Eyebrows' },
  { id: 'eyes', label: 'Eyes' },
  { id: 'nose', label: 'Nose' },
  { id: 'mouth', label: 'Mouth' },
  { id: 'lipColour', label: 'Lip colour' },
  { id: 'expression', label: 'Expression detail' },
  { id: 'accessories', label: 'Accessories' },
  { id: 'background', label: 'Background' },
] as const;

type CategoryId = (typeof CATEGORIES)[number]['id'];

/** The explicit "None" option, only offered for expression details. */
const NO_EXPRESSION = '__none__';

/** Transform attribute for one feature of a preset, for use in thumbnails. */
function tf(
  preset: { transforms?: Partial<Record<TransformTarget, LayerTransform>> },
  target: TransformTarget,
): string | undefined {
  return transformAttribute(target, preset.transforms?.[target]) ?? undefined;
}

interface ManualControlsProps {
  character: CharacterState;
  colours: ColourRoleValues;
  dispatch: (action: CharacterAction) => void;
  /** Marks options the photo analysis suggested, in photo review mode. */
  badgeFor?: (category: CategoryId, optionId: string) => string | undefined;
}

export function ManualControls({
  character,
  colours,
  dispatch,
  badgeFor,
}: ManualControlsProps) {
  const [active, setActive] = useState<CategoryId>('skin');
  const headwear = usesHeadwearColour(character);

  const withBadge = (category: CategoryId, options: PickerOption[]): PickerOption[] =>
    badgeFor
      ? options.map((o) => {
          const badge = badgeFor(category, o.id);
          return badge ? { ...o, badge } : o;
        })
      : options;

  return (
    <div className="controls">
      <nav className="controls__nav" aria-label="Feature categories">
        {CATEGORIES.map((c) => {
          // The hair colour control becomes a headwear colour control when a
          // hijab is selected, and draws from the primary object palette.
          const label = c.id === 'hairColour' && headwear ? 'Headwear colour' : c.label;
          return (
            <button
              key={c.id}
              type="button"
              className={`controls__tab${active === c.id ? ' controls__tab--active' : ''}`}
              aria-current={active === c.id}
              onClick={() => setActive(c.id)}
            >
              {label}
            </button>
          );
        })}
      </nav>

      <div className="controls__body">
        {active === 'skin' && (
          <>
            <ColourPicker
              legend="Skin tone"
              palette={SKIN_TONES}
              selected={character.skinTone}
              onSelect={(hex) => dispatch({ type: 'setSkinTone', hex })}
            />
            <ColourPicker
              legend="Neck shade"
              palette={SKIN_TONES}
              selected={character.neckTone}
              onSelect={(hex) => dispatch({ type: 'setNeckTone', hex })}
            />
            <p className="hint">
              The neck shade follows the skin tone automatically. Change it here if you
              want a different depth of shadow.
            </p>
            <label className="field field--inline">
              <input
                type="checkbox"
                checked={character.showEars}
                onChange={(e) => dispatch({ type: 'toggleEars', value: e.target.checked })}
              />
              <span>Show ears</span>
            </label>
          </>
        )}

        {active === 'hair' && (
          <AssetPicker
            legend="Hair style"
            colours={colours}
            showContext
            selectedId={character.hairStyleId}
            onSelect={(id) => dispatch({ type: 'setHairStyle', id })}
            options={withBadge(
              'hair',
              HAIR_STYLES.map((style) => ({
                id: style.id,
                label: style.label,
                // Both layers are previewed together: one style, one choice.
                layers: [style.back, style.front]
                  .filter((x): x is string => x !== null)
                  .map((assetId) => ({ assetId })),
              })),
            )}
          />
        )}

        {active === 'facialExpression' && (
          <>
            <AssetPicker
              legend="Facial expression"
              colours={colours}
              showContext
              selectedId={character.facialExpressionId}
              onSelect={(id) => dispatch({ type: 'setFacialExpression', id })}
              options={FACIAL_EXPRESSIONS.map((preset) => ({
                id: preset.id,
                label: preset.label,
                // Thumbnails carry the same transforms as the composed face.
                layers: [
                  { assetId: preset.eyesId, transform: tf(preset, 'eyes') },
                  { assetId: preset.eyebrowsId, transform: tf(preset, 'eyebrows') },
                  { assetId: character.noseId, transform: tf(preset, 'nose') },
                  { assetId: preset.mouthId, transform: tf(preset, 'mouth') },
                  ...(preset.expressionId
                    ? [{ assetId: preset.expressionId, transform: tf(preset, 'mouth') }]
                    : []),
                ],
              }))}
            />
            <p className="hint">
              Presets from page 17 of the style guidelines. Each one sets the eyebrows,
              eyes and mouth together and nudges them into position — the guide builds
              expressions by repositioning the same parts, not by redrawing them.
            </p>
            <p className="hint">
              Editing any single feature below clears the preset and returns that feature
              to its authored position.
            </p>
          </>
        )}

        {active === 'hairColour' &&
          (headwear ? (
            <>
              <ColourPicker
                legend="Headwear colour"
                palette={PRIMARY_COLOURS}
                selected={character.headwearColour}
                onSelect={(hex) => dispatch({ type: 'setHeadwearColour', hex })}
              />
              <p className="hint">
                Hijab styles use the primary object palette rather than the hair palette.
              </p>
            </>
          ) : (
            <ColourPicker
              legend="Hair colour"
              palette={HAIR_COLOURS}
              selected={character.hairColour}
              onSelect={(hex) => dispatch({ type: 'setHairColour', hex })}
            />
          ))}

        {active === 'eyebrows' && (
          <AssetPicker
            legend="Eyebrows"
            colours={colours}
            showContext
            selectedId={character.eyebrowsId}
            onSelect={(id) => dispatch({ type: 'setEyebrows', id })}
            options={withBadge(
              'eyebrows',
              EYEBROW_ASSETS.map((a) => ({ id: a.id, label: a.label, layers: [{ assetId: a.id }] })),
            )}
          />
        )}

        {active === 'eyes' && (
          <AssetPicker
            legend="Eyes"
            colours={colours}
            showContext
            selectedId={character.eyesId}
            onSelect={(id) => dispatch({ type: 'setEyes', id })}
            options={withBadge(
              'eyes',
              EYE_ASSETS.map((a) => ({ id: a.id, label: a.label, layers: [{ assetId: a.id }] })),
            )}
          />
        )}

        {active === 'nose' && (
          <AssetPicker
            legend="Nose"
            colours={colours}
            showContext
            selectedId={character.noseId}
            onSelect={(id) => dispatch({ type: 'setNose', id })}
            options={withBadge(
              'nose',
              NOSE_ASSETS.map((a) => ({ id: a.id, label: a.label, layers: [{ assetId: a.id }] })),
            )}
          />
        )}

        {active === 'mouth' && (
          <AssetPicker
            legend="Mouth"
            colours={colours}
            showContext
            selectedId={character.mouthId}
            onSelect={(id) => dispatch({ type: 'setMouth', id })}
            options={withBadge(
              'mouth',
              MOUTH_ASSETS.map((a) => ({ id: a.id, label: a.label, layers: [{ assetId: a.id }] })),
            )}
          />
        )}

        {active === 'expression' && (
          <AssetPicker
            legend="Expression detail"
            colours={colours}
            showContext
            selectedId={character.expressionId ?? NO_EXPRESSION}
            onSelect={(id) =>
              dispatch({ type: 'setExpression', id: id === NO_EXPRESSION ? null : id })
            }
            options={withBadge('expression', [
              { id: NO_EXPRESSION, label: 'None', layers: [] },
              ...EXPRESSION_ASSETS.map((a) => ({
                id: a.id,
                label: a.label,
                layers: [{ assetId: a.id }],
              })),
            ])}
          />
        )}

        {active === 'accessories' && (
          <>
            {ACCESSORY_SLOTS.map(({ slot, label }) => (
              <AssetPicker
                key={slot}
                legend={label}
                colours={colours}
                showContext
                selectedId={(character[ACCESSORY_SLOT_FIELD[slot]] as string | null) ?? NO_EXPRESSION}
                onSelect={(id) =>
                  dispatch({
                    type: 'setAccessory',
                    slot,
                    id: id === NO_EXPRESSION ? null : id,
                  })
                }
                options={[
                  { id: NO_EXPRESSION, label: 'None', layers: [] },
                  ...accessoriesForSlot(slot).map((a) => ({
                    id: a.id,
                    label: a.label,
                    layers: [{ assetId: a.id }],
                  })),
                ]}
              />
            ))}
            <ColourPicker
              legend="Accessory colour"
              palette={ACCESSORY_COLOURS}
              selected={character.accessoryColour}
              onSelect={(hex) => dispatch({ type: 'setAccessoryColour', hex })}
            />
            <p className="hint">
              Traced from page 38 of the style guidelines. One colour drives every
              accessory worn, so a set reads as a single deliberate choice.
            </p>
          </>
        )}

        {active === 'lipColour' && (
          <>
            <div className="swatches swatches--with-reset">
              <button
                type="button"
                className={`button${character.lipColour === null ? ' button--primary' : ''}`}
                aria-pressed={character.lipColour === null}
                onClick={() => dispatch({ type: 'setLipColour', hex: null })}
              >
                Use the artwork's own colour
              </button>
            </div>
            <ColourPicker
              legend="Lip colour"
              palette={LIP_COLOURS}
              selected={character.lipColour ?? ''}
              onSelect={(hex) => dispatch({ type: 'setLipColour', hex })}
            />
            <p className="hint">
              Only the lips are recoloured. Teeth stay white, and the mouth interior keeps
              its facial-ink colour.
            </p>
          </>
        )}

        {active === 'background' && (
          <>
            <ColourPicker
              legend="Background"
              palette={BACKGROUND_COLOURS}
              selected={character.backgroundColour}
              onSelect={(hex) => dispatch({ type: 'setBackgroundColour', hex })}
            />
            <p className="hint">
              White is the normal background. Coloured backgrounds are exceptional and
              must stay in harmony with the illustration.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export type { CategoryId };
export { NO_EXPRESSION };
