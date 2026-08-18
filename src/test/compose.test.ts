import { describe, expect, it } from 'vitest';

import { ASSETS_BY_ID } from '../config/assetManifest';
import { HAIR_STYLES } from '../config/hairStyles';
import { LIP_COLOURS } from '../config/palettes';
import { FACIAL_EXPRESSIONS, transformAttribute } from '../config/facialExpressions';
import {
  characterReducer,
  DEFAULT_CHARACTER,
  isDefaultCharacter,
  resolveColourRoles,
  usesHeadwearColour,
} from '../state/characterReducer';
import {
  buildLayers,
  composeSvg,
  inlineRoleVariables,
  CANONICAL_VIEW_BOX,
} from '../svg/compose';
import { buildStandaloneSvg, exportFilename, validateStandaloneSvg } from '../export/exportSvg';
import type { CharacterState } from '../state/types';

const colours = resolveColourRoles(DEFAULT_CHARACTER);

describe('layer composition', () => {
  it('orders layers back-to-front', () => {
    const names = buildLayers(DEFAULT_CHARACTER).map((l) => l.name);
    // Back hair behind the face; front hair in front of everything.
    expect(names[0]).toBe('hair-back');
    expect(names.at(-1)).toBe('hair-front');
    expect(names.indexOf('base')).toBeLessThan(names.indexOf('eyes'));
    expect(names.indexOf('eyes')).toBeLessThan(names.indexOf('eyebrows'));
    expect(names.indexOf('nose')).toBeLessThan(names.indexOf('mouth'));
  });

  it('omits the ears layer when ears are hidden', () => {
    const withEars = buildLayers(DEFAULT_CHARACTER).map((l) => l.name);
    const without = buildLayers({ ...DEFAULT_CHARACTER, showEars: false }).map((l) => l.name);
    expect(withEars).toContain('ears');
    expect(without).not.toContain('ears');
  });

  it('omits the expression layer when None is selected', () => {
    const none = buildLayers({ ...DEFAULT_CHARACTER, expressionId: null });
    expect(none.map((l) => l.name)).not.toContain('expression');
    const some = buildLayers({ ...DEFAULT_CHARACTER, expressionId: 'expression-sonrisa' });
    expect(some.map((l) => l.name)).toContain('expression');
  });

  it('renders every hair style, including those with no back layer', () => {
    for (const style of HAIR_STYLES) {
      const layers = buildLayers({ ...DEFAULT_CHARACTER, hairStyleId: style.id });
      const names = layers.map((l) => l.name);
      expect(names, style.id).toContain('hair-front');
      expect(names.includes('hair-back'), style.id).toBe(style.back !== null);
      if (style.back) {
        // The back layer must be drawn before the base face.
        expect(names.indexOf('hair-back')).toBeLessThan(names.indexOf('base'));
      }
    }
  });

  it('produces a single root svg with the canonical viewBox', () => {
    const svg = composeSvg(DEFAULT_CHARACTER, colours, {
      includeBackground: true,
      resolveVariables: true,
    });
    expect(svg.match(/<svg/g)).toHaveLength(1);
    expect(svg).toContain(`viewBox="${CANONICAL_VIEW_BOX}"`);
  });

  it('keeps ids unique across a full composition', () => {
    // Every source file declared id="FACE"; without prefixing this collides.
    const svg = composeSvg(DEFAULT_CHARACTER, colours, {
      includeBackground: true,
      resolveVariables: true,
    });
    const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('colour role resolution', () => {
  it('replaces variables with the chosen literal colours', () => {
    const out = inlineRoleVariables('fill="var(--skin-color, #9e3f39)"', colours);
    expect(out).toBe(`fill="${DEFAULT_CHARACTER.skinTone}"`);
  });

  it('falls back to the artwork colour for roles left unset', () => {
    // Lips are null by design: the approved source colour must survive.
    const out = inlineRoleVariables('fill="var(--lip-color, #e73245)"', colours);
    expect(out).toBe('fill="#e73245"');
  });

  it('gives the neck a different, darker tone than the face', () => {
    expect(DEFAULT_CHARACTER.neckTone).not.toBe(DEFAULT_CHARACTER.skinTone);
  });
});

describe('lip colour', () => {
  it('keeps each mouth asset\'s own colour by default', () => {
    expect(DEFAULT_CHARACTER.lipColour).toBeNull();
    const svg = composeSvg(DEFAULT_CHARACTER, colours, {
      includeBackground: false,
      resolveVariables: true,
    });
    // mouth-sonriente is authored in ING orange; that must survive untouched.
    expect(svg).toContain('#ff6200');
  });

  it('recolours only the lips, never the teeth', () => {
    const state: CharacterState = {
      ...DEFAULT_CHARACTER,
      mouthId: 'mouth-sonriente-dientes',
      lipColour: '#891229',
    };
    const svg = composeSvg(state, resolveColourRoles(state), {
      includeBackground: false,
      resolveVariables: true,
    });
    const mouth = svg.slice(svg.indexOf('data-layer="mouth"'));
    expect(mouth).toContain('#891229');
    // The two teeth rects must still be white.
    expect(mouth).toContain('fill="#ffffff"');
    expect(mouth).not.toContain('fill="#e73245"');
  });

  it('leaves the mouth interior as facial ink', () => {
    // The unfilled path inside an open mouth is ink, not lip.
    const state: CharacterState = {
      ...DEFAULT_CHARACTER,
      mouthId: 'mouth-abierta-dientes',
      lipColour: '#ed1e79',
    };
    const svg = composeSvg(state, resolveColourRoles(state), {
      includeBackground: false,
      resolveVariables: true,
    });
    const mouth = svg.slice(svg.indexOf('data-layer="mouth"'));
    expect(mouth).toContain('#ed1e79');
    expect(mouth).toContain('#000000');
  });

  it('only offers approved lip colours', () => {
    expect(new Set(LIP_COLOURS).size).toBe(LIP_COLOURS.length);
    for (const hex of LIP_COLOURS) expect(hex).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('facial expression presets', () => {
  it('covers all 21 presets from the style guide with unique ids', () => {
    expect(FACIAL_EXPRESSIONS).toHaveLength(21);
    expect(new Set(FACIAL_EXPRESSIONS.map((e) => e.id)).size).toBe(21);
  });

  it('references only assets that exist', () => {
    for (const preset of FACIAL_EXPRESSIONS) {
      expect(ASSETS_BY_ID.has(preset.eyebrowsId), preset.id).toBe(true);
      expect(ASSETS_BY_ID.has(preset.eyesId), preset.id).toBe(true);
      expect(ASSETS_BY_ID.has(preset.mouthId), preset.id).toBe(true);
      if (preset.expressionId) {
        expect(ASSETS_BY_ID.has(preset.expressionId), preset.id).toBe(true);
      }
    }
  });

  it('sets eyebrows, eyes and mouth together', () => {
    const next = characterReducer(DEFAULT_CHARACTER, {
      type: 'setFacialExpression',
      id: 'ouch',
    });
    expect(next.facialExpressionId).toBe('ouch');
    expect(next.eyebrowsId).toBe('eyebrows-preocupada');
    expect(next.eyesId).toBe('eyes-entrecerrados');
    expect(next.mouthId).toBe('mouth-seria');
  });

  it('displaces the mouth for Ouch without redrawing it', () => {
    // The guide's "ouch" is the serious mouth moved, not a different mouth.
    const state = characterReducer(DEFAULT_CHARACTER, {
      type: 'setFacialExpression',
      id: 'ouch',
    });
    const mouth = buildLayers(state).find((l) => l.name === 'mouth')!;
    expect(mouth.assetId).toBe('mouth-seria');
    expect(mouth.transform).toMatch(/translate\(3 2\.5\)/);
    expect(mouth.transform).toMatch(/rotate\(-5 80 92\)/);
    // The artwork itself is byte-identical to the untransformed asset.
    const plain = buildLayers({ ...DEFAULT_CHARACTER, mouthId: 'mouth-seria' }).find(
      (l) => l.name === 'mouth',
    )!;
    expect(mouth.markup).toBe(plain.markup);
  });

  it('emits no transform attribute when no preset is active', () => {
    for (const layer of buildLayers(DEFAULT_CHARACTER)) {
      expect(layer.transform, layer.name).toBeUndefined();
    }
  });

  it('applies transforms only to the features the preset moves', () => {
    const state = characterReducer(DEFAULT_CHARACTER, {
      type: 'setFacialExpression',
      id: 'considering',
    });
    const byName = Object.fromEntries(buildLayers(state).map((l) => [l.name, l]));
    expect(byName.mouth.transform).toBeDefined();
    expect(byName.eyes.transform).toBeUndefined();
    expect(byName.base.transform).toBeUndefined();
    expect(byName['hair-front'].transform).toBeUndefined();
  });

  it('clears the preset when a feature is edited by hand', () => {
    const preset = characterReducer(DEFAULT_CHARACTER, {
      type: 'setFacialExpression',
      id: 'ouch',
    });
    const edited = characterReducer(preset, { type: 'setMouth', id: 'mouth-sonriente' });
    expect(edited.facialExpressionId).toBeNull();
    // Transforms go with it: the feature returns to its authored position.
    expect(buildLayers(edited).find((l) => l.name === 'mouth')!.transform).toBeUndefined();
  });

  it('clears the preset when a photo proposal is applied', () => {
    const preset = characterReducer(DEFAULT_CHARACTER, {
      type: 'setFacialExpression',
      id: 'angry',
    });
    const proposed = characterReducer(preset, {
      type: 'applyProposal',
      patch: { mouthId: 'mouth-neutral' },
    });
    expect(proposed.facialExpressionId).toBeNull();
  });

  it('exports every preset as a valid standalone SVG', () => {
    for (const preset of FACIAL_EXPRESSIONS) {
      const state = characterReducer(DEFAULT_CHARACTER, {
        type: 'setFacialExpression',
        id: preset.id,
      });
      const svg = buildStandaloneSvg(state, resolveColourRoles(state), {
        transparent: false,
      });
      expect(validateStandaloneSvg(svg).errors, preset.id).toEqual([]);
    }
  });

  it('returns null for an identity transform', () => {
    expect(transformAttribute('mouth', undefined)).toBeNull();
    expect(transformAttribute('mouth', { x: 0, y: 0, rotate: 0 })).toBeNull();
    expect(transformAttribute('mouth', { y: 2 })).toBe('translate(0 2)');
  });
});

describe('SVG export', () => {
  const build = (state: CharacterState, transparent: boolean) =>
    buildStandaloneSvg(state, resolveColourRoles(state), { transparent });

  it('passes validation for every hair style', () => {
    for (const style of HAIR_STYLES) {
      const state = { ...DEFAULT_CHARACTER, hairStyleId: style.id };
      const result = validateStandaloneSvg(build(state, false));
      expect(result.errors, style.id).toEqual([]);
    }
  });

  it('contains no CSS custom properties', () => {
    expect(build(DEFAULT_CHARACTER, false)).not.toMatch(/var\(\s*--/);
  });

  it('includes the background rect only when not transparent', () => {
    expect(build(DEFAULT_CHARACTER, false)).toContain('id="layer-background"');
    expect(build(DEFAULT_CHARACTER, true)).not.toContain('id="layer-background"');
  });

  it('carries no photo, mask or object-URL data', () => {
    const svg = build(DEFAULT_CHARACTER, false);
    expect(svg).not.toMatch(/data:image\//);
    expect(svg).not.toMatch(/blob:/);
  });

  it('names files with a timestamp', () => {
    const name = exportFilename('svg', new Date(2026, 7, 17, 15, 30));
    expect(name).toBe('ing-woman-illustration-20260817-1530.svg');
  });

  it('rejects a document with a duplicate id', () => {
    const bad = '<svg><g id="a"/><g id="a"/></svg>';
    expect(validateStandaloneSvg(bad).ok).toBe(false);
  });

  it('rejects a document with an unresolved reference', () => {
    const bad = '<svg><g clip-path="url(#nope)"/></svg>';
    expect(validateStandaloneSvg(bad).errors).toContain('unresolved reference url(#nope)');
  });
});

describe('character reducer', () => {
  it('starts from a coherent, non-empty default', () => {
    const layers = buildLayers(DEFAULT_CHARACTER).map((l) => l.name);
    expect(layers).toEqual(
      expect.arrayContaining(['base', 'eyes', 'eyebrows', 'nose', 'mouth', 'hair-front']),
    );
    expect(isDefaultCharacter(DEFAULT_CHARACTER)).toBe(true);
  });

  it('changes only the targeted field', () => {
    const next = characterReducer(DEFAULT_CHARACTER, { type: 'setNose', id: 'nose-ancha' });
    expect(next.noseId).toBe('nose-ancha');
    expect({ ...next, noseId: DEFAULT_CHARACTER.noseId }).toEqual(DEFAULT_CHARACTER);
  });

  it('updates the neck tone with the skin tone', () => {
    const next = characterReducer(DEFAULT_CHARACTER, { type: 'setSkinTone', hex: '#420f0f' });
    expect(next.skinTone).toBe('#420f0f');
    expect(next.neckTone).toBe('#420f0f');
    const lighter = characterReducer(DEFAULT_CHARACTER, { type: 'setSkinTone', hex: '#ffd4a9' });
    expect(lighter.neckTone).toBe('#e3944f');
  });

  it('switches to the headwear palette for hijab styles', () => {
    const hijab = characterReducer(DEFAULT_CHARACTER, {
      type: 'setHairStyle',
      id: 'hiyab-recto',
    });
    expect(usesHeadwearColour(hijab)).toBe(true);
    expect(usesHeadwearColour(DEFAULT_CHARACTER)).toBe(false);
  });

  it('hides the ears for headwear and restores them afterwards', () => {
    // The supplied hijab artwork does not draw over the ears, so leaving them
    // on makes them protrude through the headwear.
    const hijab = characterReducer(DEFAULT_CHARACTER, {
      type: 'setHairStyle',
      id: 'hiyab-lateral',
    });
    expect(hijab.showEars).toBe(false);
    expect(characterReducer(hijab, { type: 'setHairStyle', id: 'medio' }).showEars).toBe(true);
  });

  it('leaves the ears alone when switching between two hair styles', () => {
    const hidden = { ...DEFAULT_CHARACTER, showEars: false };
    expect(characterReducer(hidden, { type: 'setHairStyle', id: 'afro' }).showEars).toBe(false);
  });

  it('applies a photo proposal as a single patch', () => {
    const next = characterReducer(DEFAULT_CHARACTER, {
      type: 'applyProposal',
      patch: { eyesId: 'eyes-cerrados', skinTone: '#f5b091' },
    });
    expect(next.eyesId).toBe('eyes-cerrados');
    expect(next.skinTone).toBe('#f5b091');
    expect(next.mouthId).toBe(DEFAULT_CHARACTER.mouthId);
  });

  it('resets back to the default', () => {
    const changed = characterReducer(DEFAULT_CHARACTER, { type: 'setEyes', id: 'eyes-guino' });
    expect(isDefaultCharacter(changed)).toBe(false);
    expect(characterReducer(changed, { type: 'reset' })).toEqual(DEFAULT_CHARACTER);
  });
});
