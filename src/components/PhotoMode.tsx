import { useCallback, useEffect, useRef, useState } from 'react';
import { analysePhoto } from '../cv/analysePhoto';
import { prepareImage, type WorkingImage } from '../cv/imagePrep';
import { AnalysisError, STAGE_LABELS, type AnalysisStage, type PhotoProposal } from '../cv/types';
import { IMAGE } from '../config/matcherThresholds';
import { getHairStyle } from '../config/hairStyles';
import { ManualControls, type CategoryId } from './ManualControls';
import { PhotoReview } from './PhotoReview';
import type { CharacterAction, CharacterState, ColourRoleValues } from '../state/types';

interface PhotoModeProps {
  character: CharacterState;
  colours: ColourRoleValues;
  dispatch: (action: CharacterAction) => void;
  proposal: PhotoProposal | null;
  onProposal: (proposal: PhotoProposal | null) => void;
  badgeFor: (category: CategoryId, optionId: string) => string | undefined;
}

/**
 * Upload, local analysis, and review.
 *
 * The photo lives only in this component's ref for the duration of the
 * analysis. Removing it disposes the canvas and revokes the object URL, and
 * nothing derived from it is ever persisted.
 */
export function PhotoMode({
  character,
  colours,
  dispatch,
  proposal,
  onProposal,
  badgeFor,
}: PhotoModeProps) {
  const [stage, setStage] = useState<AnalysisStage>('idle');
  const [error, setError] = useState<{ message: string; recovery: string } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const workingImage = useRef<WorkingImage | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const disposePhoto = useCallback(() => {
    workingImage.current?.dispose();
    workingImage.current = null;
    setPreviewUrl(null);
  }, []);

  // The photo must not survive leaving photo mode or reloading the page.
  useEffect(() => disposePhoto, [disposePhoto]);

  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      disposePhoto();
      onProposal(null);

      try {
        const image = await prepareImage(file);
        workingImage.current = image;
        setPreviewUrl(image.previewUrl);

        const result = await analysePhoto(image, setStage);
        onProposal(result);

        // Apply the top-ranked proposal immediately; everything stays editable.
        const style = getHairStyle(result.ranked.hair[0].assetId);
        dispatch({
          type: 'applyProposal',
          patch: {
            hairStyleId: style.id,
            eyebrowsId: result.ranked.eyebrows[0].assetId,
            eyesId: result.ranked.eyes[0].assetId,
            noseId: result.ranked.nose[0].assetId,
            mouthId: result.ranked.mouth[0].assetId,
            // Expression details are opt-in: only applied on strong evidence.
            expressionId:
              result.ranked.expression[0].score > 0
                ? result.ranked.expression[0].assetId
                : null,
            skinTone: result.skinTone.hex,
            ...(style.isHeadwear
              ? { headwearColour: result.hairColour.hex }
              : { hairColour: result.hairColour.hex }),
          },
        });
      } catch (caught) {
        setStage('error');
        if (caught instanceof AnalysisError) {
          setError({ message: caught.message, recovery: caught.recovery });
        } else {
          setError({
            message: 'Something went wrong while analysing that photo.',
            recovery: 'Try a different photo, or switch to Build manually.',
          });
        }
        disposePhoto();
      }
    },
    [disposePhoto, dispatch, onProposal],
  );

  const busy =
    stage !== 'idle' && stage !== 'ready' && stage !== 'error';

  return (
    <div className="photo-mode">
      <section className="panel">
        <h2 className="panel__heading">Create from photo</h2>
        <p className="privacy-note">
          Your photo is analysed on this device and is never uploaded.
        </p>

        {!previewUrl && (
          <div
            className={`dropzone${dragging ? ' dropzone--active' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
          >
            <p>Drag a front-facing portrait here, or</p>
            <button
              type="button"
              className="button button--primary"
              onClick={() => inputRef.current?.click()}
            >
              Choose a photo
            </button>
            <input
              ref={inputRef}
              type="file"
              accept={IMAGE.acceptedTypes.join(',')}
              className="visually-hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                // Allow re-selecting the same file after a removal.
                e.target.value = '';
              }}
            />
            <p className="hint">
              JPG, PNG or WebP, up to {IMAGE.maxFileBytes / 1024 / 1024} MB. One clearly
              visible, approximately front-facing face.
            </p>
          </div>
        )}

        {busy && (
          <p className="status status--busy" role="status">
            {STAGE_LABELS[stage]}…
          </p>
        )}

        {error && (
          <div className="error" role="alert">
            <strong>{error.message}</strong>
            <p>{error.recovery}</p>
            <div className="button-row">
              <button
                type="button"
                className="button"
                onClick={() => {
                  setError(null);
                  setStage('idle');
                }}
              >
                Try another photo
              </button>
            </div>
            <p className="hint">
              You can keep going in <strong>Build manually</strong> at any time — it
              works without any photo or model files.
            </p>
          </div>
        )}

        {previewUrl && (
          <div className="photo-review__source">
            <img src={previewUrl} alt="The portrait you uploaded" className="photo-thumb" />
            <button
              type="button"
              className="button"
              onClick={() => {
                disposePhoto();
                onProposal(null);
                setStage('idle');
              }}
            >
              Remove photo
            </button>
            <p className="hint">
              Removing the photo discards it and all analysis data immediately. Your
              illustration is kept.
            </p>
          </div>
        )}
      </section>

      {proposal && <PhotoReview proposal={proposal} character={character} dispatch={dispatch} />}

      <ManualControls
        character={character}
        colours={colours}
        dispatch={dispatch}
        badgeFor={badgeFor}
      />
    </div>
  );
}
