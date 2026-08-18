import { ASSETS_BY_ID } from '../config/assetManifest';
import { getHairStyle } from '../config/hairStyles';
import { activeExpression, usesHeadwearColour } from '../state/characterReducer';
import { wornAccessories } from '../svg/compose';
import type { PhotoProposal } from '../cv/types';
import type { CharacterState } from '../state/types';

interface SelectionSummaryProps {
  character: CharacterState;
  proposal: PhotoProposal | null;
}

/** Current selections in plain English, with the colours actually in use. */
export function SelectionSummary({ character, proposal }: SelectionSummaryProps) {
  const style = getHairStyle(character.hairStyleId);
  const headwear = usesHeadwearColour(character);
  const expression = activeExpression(character);
  const worn = wornAccessories(character);
  const label = (id: string | null) =>
    id ? (ASSETS_BY_ID.get(id)?.label ?? id) : 'None';

  const rows: { term: string; value: string; swatch?: string }[] = [
    { term: 'Skin tone', value: character.skinTone, swatch: character.skinTone },
    { term: 'Neck shade', value: character.neckTone, swatch: character.neckTone },
    { term: 'Hair style', value: style.label },
    {
      term: headwear ? 'Headwear colour' : 'Hair colour',
      value: headwear ? character.headwearColour : character.hairColour,
      swatch: headwear ? character.headwearColour : character.hairColour,
    },
    {
      term: 'Facial expression',
      value: expression ? expression.label : 'Custom',
    },
    { term: 'Eyebrows', value: label(character.eyebrowsId) },
    { term: 'Eyes', value: label(character.eyesId) },
    { term: 'Nose', value: label(character.noseId) },
    { term: 'Mouth', value: label(character.mouthId) },
    {
      term: 'Lip colour',
      value: character.lipColour ?? 'From artwork',
      ...(character.lipColour ? { swatch: character.lipColour } : {}),
    },
    { term: 'Expression detail', value: label(character.expressionId) },
    { term: 'Ears', value: character.showEars ? 'Shown' : 'Hidden' },
    {
      term: 'Accessories',
      value: worn.length ? worn.map((a) => a.label).join(', ') : 'None',
    },
    ...(worn.length
      ? [
          {
            term: 'Accessory colour',
            value: character.accessoryColour,
            swatch: character.accessoryColour,
          },
        ]
      : []),
    {
      term: 'Background',
      value: character.transparentBackground ? 'Transparent' : character.backgroundColour,
      swatch: character.transparentBackground ? undefined : character.backgroundColour,
    },
  ];

  return (
    <section className="summary" aria-labelledby="summary-heading">
      <h2 id="summary-heading" className="summary__heading">
        Current selection
      </h2>
      <dl className="summary__list">
        {rows.map((row) => (
          <div key={row.term} className="summary__row">
            <dt>{row.term}</dt>
            <dd>
              {row.swatch && (
                <span
                  className="swatch swatch--static"
                  style={{ backgroundColor: row.swatch }}
                  aria-hidden="true"
                />
              )}
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      {proposal && (
        <p className="hint">
          Suggested from your photo. Confidence: hair {proposal.confidence.hair}, eyes{' '}
          {proposal.confidence.eyes}, mouth {proposal.confidence.mouth}.
        </p>
      )}
    </section>
  );
}
