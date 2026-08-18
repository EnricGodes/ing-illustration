import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { ALL_ASSETS, ASSETS_BY_ID } from '../config/assetManifest';
import { SOURCE_ORIGIN_X, SOURCE_ORIGIN_Y, SOURCE_WIDTH } from '../config/frame';
import { HAIR_STYLES } from '../config/hairStyles';
import { NORMALISED_ASSETS, ALL_ASSET_IDS, ASSET_PROBLEMS } from '../assets/normalised';

const SOURCE_DIR = path.resolve(__dirname, '..', 'assets', 'source');

describe('asset manifest', () => {
  it('resolves every manifest entry to a file on disk', () => {
    const missing = ALL_ASSETS.filter(
      (a) => !existsSync(path.join(SOURCE_DIR, a.file)),
    ).map((a) => `${a.id} -> ${a.file}`);
    expect(missing).toEqual([]);
  });

  it('uses unique asset ids', () => {
    expect(ASSETS_BY_ID.size).toBe(ALL_ASSETS.length);
  });

  // Source canvases differ in height — the re-exported hair gives a bun or a
  // braid the room it needs — but they must all share one coordinate system, or
  // features would land in the wrong place once composed into a single frame.
  it('registers every source SVG to the same origin and width', () => {
    const wrong: string[] = [];
    for (const asset of ALL_ASSETS) {
      const svg = readFileSync(path.join(SOURCE_DIR, asset.file), 'utf8');
      const viewBox = (/viewBox="([^"]+)"/.exec(svg) ?? [])[1] ?? '';
      const [x, y, width] = viewBox.split(/[\s,]+/).map(Number);
      if (x !== SOURCE_ORIGIN_X || y !== SOURCE_ORIGIN_Y || width !== SOURCE_WIDTH) {
        wrong.push(`${asset.file} (${viewBox})`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('normalises every manifest entry', () => {
    const missing = ALL_ASSETS.filter((a) => !NORMALISED_ASSETS[a.id]).map((a) => a.id);
    expect(missing).toEqual([]);
  });

  it('reports no asset problems from the last normalisation run', () => {
    expect(ASSET_PROBLEMS).toEqual([]);
  });

  it('preserves the accented filenames exactly as supplied', () => {
    // Renaming these to plain ASCII, or letting an editor swap the composed ñ
    // for a decomposed one, breaks the lookup on a case-sensitive filesystem
    // while still passing on Windows.
    expect(ASSETS_BY_ID.get('hair-back-monos')?.file).toBe('02_Mujer_Pelo_Back_Moños.svg');
    expect(ASSETS_BY_ID.get('nose-pequena')?.file).toBe('03_Nariz_Mujer_Pequeña.svg');
    const accented = ALL_ASSETS.filter((a) => /[^\x20-\x7e]/.test(a.file));
    expect(accented.length).toBeGreaterThan(0);
    for (const asset of accented) {
      expect(asset.file.normalize('NFC'), asset.id).toBe(asset.file);
    }
  });
});

describe('normalised markup', () => {
  it('strips physical dimensions and XML declarations', () => {
    for (const [id, asset] of Object.entries(NORMALISED_ASSETS)) {
      expect(asset.markup, id).not.toMatch(/<\?xml/);
      expect(asset.markup, id).not.toMatch(/\swidth="[\d.]+cm"/);
      expect(asset.markup, id).not.toMatch(/\sheight="[\d.]+cm"/);
    }
  });

  it('contains no scripts, event handlers or external references', () => {
    for (const [id, asset] of Object.entries(NORMALISED_ASSETS)) {
      expect(asset.markup, id).not.toMatch(/<script|\son[a-z]+=/i);
      expect(asset.markup, id).not.toMatch(/https?:\/\//);
    }
  });

  it('leaves no class attributes or style blocks behind', () => {
    // Classes would leak between inlined layers once every asset shares one root.
    for (const [id, asset] of Object.entries(NORMALISED_ASSETS)) {
      expect(asset.markup, id).not.toMatch(/<style/);
      expect(asset.markup, id).not.toMatch(/\sclass="/);
    }
  });

  it('gives every generated id a unique, asset-prefixed name', () => {
    expect(new Set(ALL_ASSET_IDS).size).toBe(ALL_ASSET_IDS.length);
    for (const id of ALL_ASSET_IDS) {
      expect(id).toMatch(/^[a-z0-9-]+--/);
    }
  });

  it('resolves every url(#...) reference after prefixing', () => {
    for (const [id, asset] of Object.entries(NORMALISED_ASSETS)) {
      const declared = new Set(
        [...asset.markup.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]),
      );
      for (const match of asset.markup.matchAll(/url\(#([^)]+)\)/g)) {
        expect(declared.has(match[1]), `${id} references ${match[1]}`).toBe(true);
      }
      for (const match of asset.markup.matchAll(/(?:xlink:)?href="#([^"]+)"/g)) {
        expect(declared.has(match[1]), `${id} references ${match[1]}`).toBe(true);
      }
    }
  });

  it('drives recolourable shapes through CSS variables', () => {
    // The base face and every hair style must be recolourable, or the whole
    // colour system is decorative only.
    expect(NORMALISED_ASSETS['base-face'].markup).toContain('var(--skin-color');
    expect(NORMALISED_ASSETS['base-face'].markup).toContain('var(--skin-shadow-color');
    for (const style of HAIR_STYLES) {
      const variable = style.isHeadwear ? '--headwear-color' : '--hair-color';
      for (const layer of [style.front, style.back]) {
        if (!layer) continue;
        expect(NORMALISED_ASSETS[layer].markup, `${style.id} ${layer}`).toContain(
          `var(${variable}`,
        );
      }
    }
  });

  it('recolours eyebrows with the hair colour', () => {
    // Several eyebrow files carry no fill at all; implicit black must still be
    // mapped, or eyebrows would stay black whatever the hair colour.
    for (const id of Object.keys(NORMALISED_ASSETS).filter((k) => k.startsWith('eyebrows-'))) {
      expect(NORMALISED_ASSETS[id].markup, id).toContain('var(--hair-color');
    }
  });

  it('keeps eye whites and teeth white', () => {
    expect(NORMALISED_ASSETS['eyes-neutros'].markup).toContain('var(--eye-white-color, #ffffff)');
    expect(NORMALISED_ASSETS['mouth-sonriente-dientes'].markup).toContain(
      'var(--teeth-color, #ffffff)',
    );
  });
});

describe('hair pairing', () => {
  it('resolves every style to assets that exist', () => {
    for (const style of HAIR_STYLES) {
      expect(ASSETS_BY_ID.has(style.front), `${style.id} front`).toBe(true);
      if (style.back !== null) {
        expect(ASSETS_BY_ID.has(style.back), `${style.id} back`).toBe(true);
      }
    }
  });

  it('pairs front and back layers from the matching categories', () => {
    for (const style of HAIR_STYLES) {
      expect(ASSETS_BY_ID.get(style.front)?.category).toBe('hairFront');
      if (style.back) expect(ASSETS_BY_ID.get(style.back)?.category).toBe('hairBack');
    }
  });

  it('covers all 25 supplied styles with unique ids', () => {
    expect(HAIR_STYLES).toHaveLength(25);
    expect(new Set(HAIR_STYLES.map((s) => s.id)).size).toBe(25);
  });

  it('marks both hijab styles as headwear', () => {
    const headwear = HAIR_STYLES.filter((s) => s.isHeadwear).map((s) => s.id);
    expect(headwear.sort()).toEqual(['hiyab-lateral', 'hiyab-recto']);
  });

  it('uses every supplied hair asset exactly once', () => {
    for (const category of ['hairFront', 'hairBack'] as const) {
      const key = category === 'hairFront' ? 'front' : 'back';
      const used = HAIR_STYLES.map((s) => s[key]).filter((x): x is string => x !== null);
      const declared = ALL_ASSETS.filter((a) => a.category === category).map((a) => a.id);
      expect(used.slice().sort(), category).toEqual(declared.slice().sort());
    }
  });
});
