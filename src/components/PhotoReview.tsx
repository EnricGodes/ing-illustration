import { ASSETS_BY_ID } from '../config/assetManifest';
import { HAIR_STYLES_BY_ID } from '../config/hairStyles';
import { HAIR } from '../config/matcherThresholds';
import type { PhotoProposal, RankedFeatures, RankedMatch } from '../cv/types';
import type { CharacterAction, CharacterState, Confidence } from '../state/types';

interface PhotoReviewProps {
  proposal: PhotoProposal;
  character: CharacterState;
  dispatch: (action: CharacterAction) => void;
}

type FeatureKey = keyof RankedFeatures;

const FEATURE_LABELS: Record<FeatureKey, string> = {
  hair: 'Hair style',
  eyebrows: 'Eyebrows',
  eyes: 'Eyes',
  nose: 'Nose',
  mouth: 'Mouth',
  expression: 'Expression detail',
};

/** How many candidates to show: the match plus up to two alternatives. */
const SHOWN = 3;

export function PhotoReview({ proposal, character, dispatch }: PhotoReviewProps) {
  const selectedFor = (key: FeatureKey): string | null => {
    switch (key) {
      case 'hair':
        return character.hairStyleId;
      case 'eyebrows':
        return character.eyebrowsId;
      case 'eyes':
        return character.eyesId;
      case 'nose':
        return character.noseId;
      case 'mouth':
        return character.mouthId;
      case 'expression':
        return character.expressionId;
    }
  };

  const apply = (key: FeatureKey, assetId: string) => {
    switch (key) {
      case 'hair':
        return dispatch({ type: 'setHairStyle', id: assetId });
      case 'eyebrows':
        return dispatch({ type: 'setEyebrows', id: assetId });
      case 'eyes':
        return dispatch({ type: 'setEyes', id: assetId });
      case 'nose':
        return dispatch({ type: 'setNose', id: assetId });
      case 'mouth':
        return dispatch({ type: 'setMouth', id: assetId });
      case 'expression':
        return dispatch({ type: 'setExpression', id: assetId });
    }
  };

  return (
    <section className="panel" aria-labelledby="review-heading">
      <h2 id="review-heading" className="panel__heading">
        Suggested match
      </h2>
      <p className="hint">
        These are suggestions, not an exact match. Change anything you disagree with —
        every option stays available below.
      </p>

      {proposal.warnings.length > 0 && (
        <ul className="warning warning--list">
          {proposal.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <dl className="review-colours">
        <div>
          <dt>Skin tone</dt>
          <dd>
            <span className="swatch swatch--static" style={{ backgroundColor: proposal.skinTone.hex }} />
            <span>{proposal.skinTone.hex}</span>
            <ConfidenceBadge value={proposal.skinTone.confidence} />
          </dd>
        </div>
        <div>
          <dt>{proposal.headwearLikely ? 'Headwear colour' : 'Hair colour'}</dt>
          <dd>
            <span className="swatch swatch--static" style={{ backgroundColor: proposal.hairColour.hex }} />
            <span>{proposal.hairColour.hex}</span>
            <ConfidenceBadge value={proposal.hairColour.confidence} />
          </dd>
        </div>
      </dl>

      {(Object.keys(FEATURE_LABELS) as FeatureKey[]).map((key) => {
        const ranked = proposal.ranked[key];
        const limit = key === 'hair' ? Math.max(SHOWN, HAIR.alternativesShown) : SHOWN;
        const shown = ranked.slice(0, limit);
        const selected = selectedFor(key);

        return (
          <div key={key} className="review-feature">
            <div className="review-feature__header">
              <h3>{FEATURE_LABELS[key]}</h3>
              <ConfidenceBadge value={proposal.confidence[key]} />
            </div>
            <ul className="review-feature__options">
              {shown.map((match, index) => (
                <li key={match.assetId}>
                  <button
                    type="button"
                    className={`review-option${match.assetId === selected ? ' review-option--selected' : ''}`}
                    aria-pressed={match.assetId === selected}
                    onClick={() => apply(key, match.assetId)}
                  >
                    <span className="review-option__label">{labelFor(key, match)}</span>
                    <span className="review-option__rank">
                      {index === 0 ? 'Suggested' : 'Alternative'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="hint hint--reason">{shown[0]?.reasons.join('; ')}</p>
          </div>
        );
      })}
    </section>
  );
}

function labelFor(key: FeatureKey, match: RankedMatch): string {
  if (key === 'hair') {
    return HAIR_STYLES_BY_ID.get(match.assetId)?.label ?? match.assetId;
  }
  return ASSETS_BY_ID.get(match.assetId)?.label ?? match.assetId;
}

/** Confidence is qualitative on purpose: no unvalidated percentages. */
function ConfidenceBadge({ value }: { value: Confidence }) {
  return (
    <span className={`confidence confidence--${value.toLowerCase()}`}>
      <span className="visually-hidden">Confidence: </span>
      {value}
    </span>
  );
}
