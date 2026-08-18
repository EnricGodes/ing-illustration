# Build brief: ING Women Illustration Builder PoC

## Context and role

Act as a senior frontend engineer, interaction designer and browser-based computer-vision engineer. Build a polished proof of concept for an English-language web application that lets users create front-facing illustrations of women by combining a fixed set of SVG assets.

The illustration system is modular. Every character shares the same base head/body geometry. Eyebrows, eyes, nose, mouth, optional expression details, front hair and back hair are separate SVG layers. Users must be able to choose each feature manually or upload a portrait and receive an automatically generated, fully editable proposal.

Use the supplied `ING_illustration_style_guidelines_2025.pdf` as the visual source of truth. Do not redraw, distort or reinterpret supplied illustration assets.

## Primary task

Create a working React + TypeScript + Vite application with two creation modes:

1. **Build manually**: the user selects every facial feature and colour using the interface.
2. **Create from photo**: the user uploads a portrait. Local models running entirely in the browser analyse the image and rank the closest available assets and approved colours. The photo must never be sent to a server or third-party API, and the application must not use an LLM, a generative model or any token-consuming service.

The result must remain editable after photo analysis. The tool proposes; the user decides.

## Non-negotiable constraints

- Stack: React, TypeScript and Vite.
- Interface language: English.
- Scope: one adult woman, facing forwards. No male, child, profile, three-quarter or full-scene modes.
- No backend, database, account, API key, cloud inference or token consumption.
- All photo processing and model inference must happen locally in the browser.
- Package the model files and MediaPipe WASM files with the application. Do not load them from a CDN at runtime.
- Do not store or upload the source portrait. Use an in-memory `File`, `ImageBitmap`, canvas and/or object URL, then revoke and dispose of these resources when the image is removed or the session ends.
- Do not perform face recognition or identity matching. Do not infer ethnicity, health, personality, age or other sensitive attributes.
- Use only the supplied SVG artwork for the final illustration. A temporary clearly labelled placeholder may be used only when the supplied base face/body SVG has not yet been added.
- Preserve the original geometry and relative placement of all SVG artwork.
- Export the completed illustration as standalone SVG and PNG.

## Definition of the PoC

The PoC is successful when a user can:

1. Open the application without signing in.
2. Create a character manually by changing each available category.
3. Upload a single front-facing portrait and receive a plausible initial proposal generated locally.
4. Review the proposal, see alternative matches and understand when confidence is low.
5. Override any proposed asset or colour.
6. Download a correct, self-contained SVG and a high-resolution PNG.
7. Refresh the page without any portrait or biometric data having been uploaded or persisted.

## Recommended application structure

Use a single-page responsive application with this layout:

- **Header**: product title, short privacy statement and reset action.
- **Mode switch**: `Build manually` and `Create from photo`.
- **Preview area**: large, fixed-ratio illustration preview with background controls and zoom-to-fit.
- **Controls panel**: category navigation and asset thumbnails.
- **Selection summary**: current asset names and colour swatches; in photo mode, include confidence and alternatives.
- **Export actions**: `Download SVG` and `Download PNG`.

On desktop, use a controls panel beside the preview. On smaller screens, place the preview first and controls below it. Keep the preview visible while browsing long lists when screen space permits.

Use concise English UI labels. Suggested category order:

1. Skin tone
2. Hair style
3. Hair colour or headwear colour
4. Eyebrows
5. Eyes
6. Nose
7. Mouth
8. Expression detail
9. Background

Every selector must show a visual thumbnail, a human-readable English label and an obvious selected state. Add keyboard navigation, visible focus styles, semantic buttons, accessible names and adequate contrast. Do not rely on colour alone to communicate selection.

## Illustration compositor

### Shared coordinate system

The supplied examples use:

```xml
viewBox="0 0 160 160"
```

Treat `0 0 160 160` as the canonical coordinate system. Remove physical `cm` dimensions from composed output and use a responsive SVG with the canonical `viewBox`. Do not scale, translate or reposition individual feature assets unless a later asset manifest explicitly defines a transform.

### Layer order

Use this default back-to-front order:

1. Background
2. Back hair or back headwear
3. Base body/neck/head asset
4. Eyes
5. Eyebrows
6. Nose
7. Mouth
8. Optional expression detail
9. Front hair or front headwear

Represent each layer as a named `<g>` so it can be debugged and exported. Allow the asset manifest to override the order if a supplied base asset requires it.

### Do not compose with stacked `<img>` elements

Load and inline SVG markup into one root SVG. This is necessary for reliable recolouring and standalone export.

Create an asset normalisation step that:

- verifies the `viewBox`;
- strips XML declarations, `width` and `height` from nested SVGs;
- removes scripts, event handlers and external references;
- prefixes every internal `id` with a stable asset-specific prefix;
- rewrites all corresponding `url(#...)`, `href`, `xlink:href`, clip-path, mask, filter and gradient references;
- preserves paths, groups, clipping paths, masks and strokes;
- assigns semantic colour roles instead of blindly replacing every fill;
- reports malformed or incompatible assets during development.

The ID-prefixing requirement is critical. Some supplied SVGs use generic identifiers such as `clippath`; without prefixing, definitions from different inline SVGs can collide.

Use either a small build-time normalisation script or a carefully tested runtime parser based on `DOMParser`. Prefer build-time normalisation for predictable exports. Do not use `dangerouslySetInnerHTML` with unsanitised user content.

### Semantic colour roles

Support at least these CSS variables or equivalent typed colour roles:

```css
--skin-color
--skin-shadow-color
--hair-color
--headwear-color
--facial-ink-color
--eye-white-color
--lip-color
--teeth-color
--background-color
```

Suggested rules:

- Base face/body skin shapes: `--skin-color`.
- Neck and intended skin shadows: `--skin-shadow-color`.
- Hair and eyebrows: `--hair-color`, unless the source asset explicitly uses another semantic role.
- Hijab assets: `--headwear-color`, selected from the primary object palette, not the hair palette.
- Nose and expression strokes: preserve black facial ink unless the supplied source metadata says otherwise.
- Eye whites and teeth: preserve white.
- Lips: preserve their approved source colour by default, but implement the role so it can be configured later.
- Never recolour all black or all white shapes globally.

The base SVG files supplied later should ideally use `data-color-role` attributes. If they do not, define source-colour-to-role mappings in the asset manifest rather than guessing at runtime.

## Asset manifest

Create a typed manifest rather than deriving all behaviour from filenames at runtime. Each asset should have:

```ts
type AssetCategory =
  | 'base'
  | 'eyebrows'
  | 'eyes'
  | 'nose'
  | 'mouth'
  | 'expression'
  | 'hairFront'
  | 'hairBack';

interface IllustrationAsset {
  id: string;
  category: AssetCategory;
  label: string;
  file: string;
  viewBox: '0 0 160 160';
  colourRoles: string[];
  pairedAssetId?: string;
  layerOrder?: number;
  tags?: string[];
}
```

Preserve exact filenames on disk but use English labels in the UI.

### Eyebrows

| File | English label |
| --- | --- |
| `01_Cejas_Mujer_Amable.svg` | Friendly |
| `01_Cejas_Mujer_Confundida.svg` | Confused |
| `01_Cejas_Mujer_Contenta.svg` | Happy |
| `01_Cejas_Mujer_Curiosa.svg` | Curious |
| `01_Cejas_Mujer_Enfadada.svg` | Angry |
| `01_Cejas_Mujer_Neutral.svg` | Neutral |
| `01_Cejas_Mujer_Preocupada.svg` | Worried |
| `01_Cejas_Mujer_Seria.svg` | Serious |
| `01_Cejas_Mujer_Tranquila.svg` | Calm |

### Eyes

| File | English label |
| --- | --- |
| `02_Ojos_Mujer_Arriba.svg` | Looking up |
| `02_Ojos_Mujer_Centrados.svg` | Centred |
| `02_Ojos_Mujer_Cerrados.svg` | Closed |
| `02_Ojos_Mujer_Entrecerrados.svg` | Narrowed |
| `02_Ojos_Mujer_Guiño.svg` | Wink |
| `02_Ojos_Mujer_Laterales.svg` | Looking sideways |
| `02_Ojos_Mujer_Maquillados.svg` | With makeup |
| `02_Ojos_Mujer_Neutros.svg` | Neutral |
| `02_Ojos_Mujer_Pensativos.svg` | Thoughtful |

### Noses

| File | English label |
| --- | --- |
| `03_Nariz_Mujer_Ancha.svg` | Wide |
| `03_Nariz_Mujer_Diminuta.svg` | Tiny |
| `03_Nariz_Mujer_Mediana.svg` | Medium |
| `03_Nariz_Mujer_Pequeña.svg` | Small |
| `03_Nariz_Mujer_Redondeada.svg` | Rounded |

### Mouths

| File | English label |
| --- | --- |
| `04_Boca_Mujer_Abierta_Dientes.svg` | Open, showing teeth |
| `04_Boca_Mujer_Abierta_Dientes_Separados.svg` | Open, spaced teeth |
| `04_Boca_Mujer_Cerrada.svg` | Closed |
| `04_Boca_Mujer_Confundida.svg` | Confused |
| `04_Boca_Mujer_Grande.svg` | Large |
| `04_Boca_Mujer_Ladeada.svg` | Sideways |
| `04_Boca_Mujer_Mediana.svg` | Medium |
| `04_Boca_Mujer_Neutral.svg` | Neutral |
| `04_Boca_Mujer_Redondeada.svg` | Rounded |
| `04_Boca_Mujer_Seria.svg` | Serious |
| `04_Boca_Mujer_Sonriente.svg` | Smiling |
| `04_Boca_Mujer_Sonriente_Dientes.svg` | Smiling, showing teeth |

### Expression details

Include an explicit `None` option.

| File | English label |
| --- | --- |
| `05_Expresiones_Mujer_Barbilla.svg` | Chin detail |
| `05_Expresiones_Mujer_Sonrisa.svg` | Smile lines |

### Hair and headwear

Hair must appear as one option in the UI even when it uses separate front and back files. Selecting a style updates both layers atomically. A missing back asset means `back: null`; it is not an error.

Use this initial pairing map and keep it easy to edit in `hairStyles.ts`:

| English label | Front asset | Back asset |
| --- | --- | --- |
| Afro | `06_Pelo_Front_Mujer_Afro.svg` | `07_Pelo_Back_Mujer_Afro.svg` |
| Pigtails | `06_Pelo_Front_Mujer_Colas.svg` | `07_Pelo_Back_Mujer_Colas.svg` |
| Long pigtails | `06_Pelo_Front_Mujer_Colas_Largas.svg` | `07_Pelo_Back_Mujer_Colas_Largas.svg` |
| Curly ponytail | `06_Pelo_Front_Mujer_Cola_Rizada.svg` | `07_Pelo_Back_Mujer_Cola_Rizada.svg` |
| Short | `06_Pelo_Front_Mujer_Corto.svg` | None |
| Short asymmetric | `06_Pelo_Front_Mujer_Corto_Asimetrico.svg` | None |
| Short with fringe | `06_Pelo_Front_Mujer_Corto_Flequillo.svg` | None |
| Fringe | `06_Pelo_Front_Mujer_Flequillo.svg` | None |
| Braids | `06_Pelo_Front_Mujer_Front_Trenzas.svg` | `07_Pelo_Back_Mujer_Trenzas.svg` |
| Side hijab | `06_Pelo_Front_Mujer_Hiyab_Lateral.svg` | `07_Pelo_Back_Mujer_Hiyab_Lateral.svg` |
| Straight hijab | `06_Pelo_Front_Mujer_Hiyab_Recto.svg` | `07_Pelo_Back_Mujer_Hiyab_Recto.svg` |
| Long straight | `06_Pelo_Front_Mujer_Largo_Liso.svg` | `07_Pelo_Back_Mujer_Largo_Liso.svg` |
| Long, centre-parted | `06_Pelo_Front_Mujer_Largo_Repartido.svg` | `07_Pelo_Back_Mujer_Largo_Repartido.svg` |
| Long and loose | `06_Pelo_Front_Mujer_Largo_Suelto.svg` | `07_Pelo_Back_Mujer_Largo_Suelto.svg` |
| Medium length | `06_Pelo_Front_Mujer_Medio.svg` | `07_Pelo_Back_Mujer_Medio.svg` |
| High mini buns | `06_Pelo_Front_Mujer_Moñitos_Altos.svg` | None |
| Low mini buns | `06_Pelo_Front_Mujer_Moñitos_Bajos.svg` | `07_Pelo_Back_Mujer_Moñitos_Bajos.svg` |
| Double buns | `06_Pelo_Front_Mujer_Moños.svg` | `07_Pelo_Back_Mujer__Moños.svg` |
| High bun | `06_Pelo_Front_Mujer_Moño_Alto.svg` | None |
| Side bun | `06_Pelo_Front_Mujer_Moño_Lateral.svg` | `07_Pelo_Back_Mujer_Moño_Lateral.svg` |
| Rounded | `06_Pelo_Front_Mujer_Redondo.svg` | `07_Pelo_Back_Mujer_Redondo.svg` |
| Curly | `06_Pelo_Front_Mujer_Rizado.svg` | `07_Pelo_Back_Mujer_Rizado.svg` |
| Short curly | `06_Pelo_Front_Mujer_Rizado_Corto.svg` | `07_Pelo_Back_Mujer_Rizado_Corto.svg` |
| Loose with bun | `06_Pelo_Front_Mujer_Suelto_Moño.svg` | None |
| Voluminous | `06_Pelo_Front_Mujer_Voluminoso.svg` | `07_Pelo_Back_Mujer_Redondo_Voluminoso.svg` |

Do not silently rename the file `07_Pelo_Back_Mujer__Moños.svg`; its double underscore is part of the provided filename.

## Approved colour system

Create typed palette constants. Show only approved colours in manual controls and snap photo-derived colours to the closest approved swatch using CIE Lab or OKLab distance, not raw RGB distance.

### Skin tones

```ts
export const SKIN_TONES = [
  '#fce3ca', '#ffd4a9', '#ffbd7a', '#f0a86b', '#e3944f',
  '#ffe6db', '#ffd4c2', '#ffc6ad', '#f5b091', '#ff976b', '#d96b55',
  '#ffdbd9', '#ffc4b8', '#ffa28f', '#f5836d', '#fe5e57',
  '#bf7461', '#a86554', '#7d441c', '#693725', '#5d2b1a',
  '#9f5621', '#8f411f', '#9e3f39', '#7a2f37', '#420f0f'
] as const;
```

The neck must always use a darker tone than the main skin. Define an explicit, editable `skinTone -> neckTone` map whose values also belong to `SKIN_TONES`. Do not generate arbitrary off-palette colours at runtime.

### Hair colours

```ts
export const HAIR_COLOURS = [
  '#f2b062', '#faa332', '#dfa245', '#bf852e',
  '#30304a', '#232144', '#191c15', '#291028', '#171111',
  '#ca542a', '#a3422e',
  '#e6e6e6', '#c6c6c6', '#a8a8a8', '#797878', '#4f4f59',
  '#8b181d', '#572b20', '#76341e', '#5c1c13', '#420f0f'
] as const;
```

### Primary colours for headwear and future objects

```ts
export const PRIMARY_COLOURS = [
  '#232144', '#463ec5', '#3867c3', '#4b7cfe', '#7070ff',
  '#891229', '#e73245', '#ed1e79', '#f7931e', '#faa332', '#fbb03b',
  '#01464d', '#bac09a', '#abb8b9', '#006931', '#00401e',
  '#f7c7a1', '#f7e5cd', '#d8cbc5', '#e6e3da'
] as const;
```

Use as few colours as possible. The guideline limits clothing or carried items to three colours. ING orange `#ff6200` is not a hair or clothing colour.

### Background colours

White is the default. Background colours are exceptional and must maintain sufficient contrast and visual harmony with the illustration.

```ts
export const BACKGROUND_COLOURS = [
  '#ffffff',
  '#f1e9ff', '#e4f5ff', '#fbe6f5', '#fffce5',
  '#b487ff', '#bee8fe', '#ff9fc7', '#ff68d5', '#fabefe', '#ffee73',
  '#7724ff', '#89d6fd', '#4d0020', '#d40199', '#f689fd', '#ffe100',
  '#3c1280', '#185a7b', '#340016', '#8f096a', '#be08c9', '#aa9600',
  '#ff6200'
] as const;
```

Warn the user if the selected illustration has insufficient contrast against the background. Do not block export in the PoC, but show a clear `Low contrast` message and suggest compatible swatches. Avoid orange illustration elements on the orange background.

## Manual creation mode

Implement manual mode first so it is a complete fallback for every photo-analysis outcome.

Required behaviour:

- Default to a coherent, neutral character rather than empty layers.
- Show all options for the active category as SVG thumbnails.
- Apply a selected feature immediately to the preview.
- Treat front/back hair as one selection.
- When selecting a hijab, switch the colour control from `Hair colour` to `Headwear colour` and use `PRIMARY_COLOURS`.
- Include `None` only for optional expression details.
- Provide `Reset` with a confirmation only if the user has changed the default character.
- Keep selection state in a typed reducer or small state store. Avoid unnecessary global state complexity.
- Persistence of non-photo selections in `localStorage` is optional. Never persist an uploaded photo, pixels, masks, landmarks or inferred data.

## Create-from-photo mode

### User experience

Use this flow:

1. Explain before upload: `Your photo is analysed on this device and is never uploaded.`
2. Accept JPG, PNG and WebP through file selection and drag-and-drop.
3. Validate type and file size. Use a sensible PoC maximum such as 12 MB.
4. Correct EXIF orientation and downscale a working copy while retaining enough detail for facial analysis.
5. Require exactly one clearly visible, approximately front-facing face.
6. Display progress states: `Loading local models`, `Detecting face`, `Analysing features`, `Matching illustration`, `Ready to review`.
7. Present the photo beside the proposed illustration during review.
8. Show the selected match and up to two alternatives per feature.
9. Show confidence as `High`, `Medium` or `Low`, not as fake precision.
10. Let the user accept the complete proposal or edit any category before export.
11. Provide `Remove photo`, which immediately disposes of the photo, masks and analysis data while keeping the generated illustration unless the user chooses to reset it.

If the image cannot be analysed, explain why and offer direct continuation in manual mode. Never leave the user at a dead end.

### Local inference architecture

Use `@mediapipe/tasks-vision` with local model and WASM assets.

Recommended tasks:

- **Face Landmarker**, image mode, one face, with face blendshapes enabled. Use its 478 landmarks and blendshape scores for eye, eyebrow, nose and mouth geometry/expression.
- **Image Segmenter** with the local **SelfieMulticlass 256 x 256** model, which separates background, hair, body skin, face skin, clothes and accessories. If browser performance is poor, allow a configuration switch to the dedicated Hair Segmenter plus landmark-based skin sampling.

Place versioned files under paths similar to:

```text
public/models/face_landmarker.task
public/models/selfie_multiclass_256x256.tflite
public/mediapipe/wasm/...
```

Do not use the CDN URLs shown in MediaPipe tutorials. Copy required WASM files from the installed package as part of setup/build and serve them locally. Keep model filenames and licences documented in the README.

Run still-image inference away from expensive React render paths. MediaPipe calls are synchronous, so use a Web Worker where browser support and the selected MediaPipe build make this reliable. Otherwise, yield to the UI between tasks, show progress and process only a downscaled still image. Do not implement live camera or video in this PoC.

### Deterministic feature extraction and matching

The local models provide landmarks, blendshapes and segmentation masks. Do not add a generative model. Map measurements to supplied assets with deterministic, inspectable rules and scoring weights stored in configuration files.

Create a result shape similar to:

```ts
interface RankedMatch {
  assetId: string;
  score: number;
  reasons: string[];
}

interface PhotoProposal {
  skinTone: { hex: string; confidence: Confidence };
  hairColour: { hex: string; confidence: Confidence };
  hairStyle: RankedMatch[];
  eyebrows: RankedMatch[];
  eyes: RankedMatch[];
  nose: RankedMatch[];
  mouth: RankedMatch[];
  expression: RankedMatch[];
  warnings: string[];
}
```

Use normalised ratios so analysis is not dependent on photo resolution:

- **Pose validation**: estimate yaw, pitch and roll from the face mesh. If yaw or roll exceeds a conservative threshold, mark the result low-confidence or request a more frontal photo.
- **Skin colour**: sample robust median colours only from high-confidence face-skin pixels inside safe cheek/forehead regions. Exclude eyes, eyebrows, lips, hair, deep shadow, clipped highlights and high-chroma makeup. Convert the robust sample to Lab/OKLab and snap it to the nearest `SKIN_TONES` swatch.
- **Hair colour**: sample the central/high-confidence part of the hair mask, reject extreme highlights and shadows, find the robust dominant colour, then snap to `HAIR_COLOURS`. For hijab candidates, use the accessory/headwear palette instead.
- **Eyebrows**: use brow landmark slopes, inner/outer height, asymmetry and blendshapes such as brow-up and brow-down to rank Friendly, Confused, Happy, Curious, Angry, Neutral, Worried, Serious and Calm.
- **Eyes**: use eyelid openness, left/right asymmetry, squint/blink blendshapes and iris displacement to rank Closed, Narrowed, Wink, Looking up, Looking sideways, Centred, Neutral and Thoughtful. `With makeup` cannot be determined reliably from landmarks alone; use a conservative dark-pixel heuristic around the eyelids and return low confidence when proposed.
- **Nose**: use nose width relative to face width, nose length and tip/alar geometry to rank Wide, Tiny, Medium, Small and Rounded. Treat `Rounded` as a weak visual heuristic and expose alternatives.
- **Mouth**: use mouth width, opening, aspect ratio, corner elevation/asymmetry, smile/frown/jaw-open blendshapes and a conservative bright-teeth pixel test to rank the available mouth assets.
- **Expression detail**: propose Smile lines only when smile evidence is strong. Propose Chin detail only when its configured geometry rule is met; otherwise default to None.
- **Hair style**: derive simple silhouette descriptors from the hair mask: overall width/height, area above the head, side length, bottom extent, symmetry, connected components, centre-parting evidence, bun/ponytail lobes and curl/edge irregularity. Precompute comparable descriptors from rasterised front/back SVG pairs. Rank candidates using a weighted distance function. Because exact hairstyle recognition is the least reliable part of this PoC, always show the top three hair alternatives and mark ambiguous results as low confidence.

Keep thresholds and weights in named configuration objects, not scattered magic numbers. Add a development-only diagnostics panel that can show landmarks, segmentation overlays, measurements, raw scores and matching reasons. It must be off by default and excluded from exports.

### Confidence rules

Calibrate confidence from both model confidence and the margin between the first and second ranked candidates.

Suggested presentation:

- `High`: valid frontal photo, reliable segmentation/landmarks and a clear winning asset.
- `Medium`: valid analysis but two plausible assets are close.
- `Low`: weak mask, pose issue, occlusion, unusual lighting or no clear winner.

Do not display `92% accurate` or similar language unless it has been validated against a labelled test set. The UI should say `Suggested match`, never `Exact match`.

## Illustration-style rules from the supplied guide

Enforce or preserve these principles:

- Characters are built from simple, flat vector shapes.
- The style is bold, contemporary, adult, smart and approachable.
- Use almost no outlines and do not add gradients, shadows, textures or photographic effects.
- Facial expressions come from the relative placement and combination of eyes, nose, eyebrows and mouth.
- Expressions may be exaggerated but should remain relatable and self-confident.
- Do not change the head shape, face proportions or canonical view.
- Do not distort the supplied eye shapes or change eye colour arbitrarily.
- Do not resize individual facial elements.
- Use a limited, harmonious palette.
- White is the normal background; coloured backgrounds are exceptional.
- Maintain sufficient contrast between character and background.

## Export requirements

### SVG

`Download SVG` must create a standalone file that:

- contains one root `<svg viewBox="0 0 160 160">`;
- contains all selected paths, definitions and layers inline;
- has no external asset, CSS, font or model references;
- contains no portrait pixels, masks, landmarks, debugging data or object URLs;
- has collision-free IDs and valid internal references;
- resolves CSS variables to explicit final fill/stroke values or embeds complete self-contained styles;
- includes the selected background as a rectangle only when the user wants a coloured background; support transparent export as an explicit option;
- opens correctly in a browser and vector editor.

### PNG

`Download PNG` must rasterise the final composed SVG through canvas at a useful high resolution. Default to 1600 x 1600 pixels and make 800 x 800 and 3200 x 3200 available if simple to implement. Preserve transparency when requested. Revoke temporary blob URLs after download.

Use filenames such as:

```text
ing-woman-illustration-20260817-1530.svg
ing-woman-illustration-20260817-1530.png
```

## Suggested source structure

```text
src/
  app/
    App.tsx
  assets/
    base/
    eyebrows/
    eyes/
    nose/
    mouth/
    expressions/
    hair-front/
    hair-back/
  components/
    AssetPicker.tsx
    ColourPicker.tsx
    Composer.tsx
    ExportControls.tsx
    ModeSwitch.tsx
    PhotoAnalyser.tsx
    PhotoReview.tsx
  config/
    assetManifest.ts
    hairStyles.ts
    palettes.ts
    matcherThresholds.ts
  cv/
    modelLoader.ts
    faceAnalysis.ts
    segmentation.ts
    colourExtraction.ts
    featureMeasurements.ts
    assetMatcher.ts
    cv.worker.ts
  export/
    exportSvg.ts
    exportPng.ts
  svg/
    normaliseSvg.ts
    prefixSvgIds.ts
    colourRoles.ts
  state/
    characterReducer.ts
    types.ts
  styles/
  test/
public/
  models/
  mediapipe/wasm/
scripts/
  normalise-assets.mjs
```

Adapt this structure if there is a clear reason, but keep asset metadata, composition, computer vision and export logic separated.

## Error and edge-case handling

Handle at least:

- unsupported or oversized image;
- image decode failure;
- no face detected;
- more than one face detected;
- face too small;
- profile or heavily tilted face;
- face partly outside the image;
- hair cropped out of frame;
- strong occlusion, hat or sunglasses;
- poor lighting or colour cast;
- local model file missing or failing to load;
- browser without required WebAssembly/canvas capability;
- missing SVG asset or mismatched `viewBox`;
- SVG definition ID collisions;
- canvas export failure.

For each error, write useful English copy and offer a recovery action. If local models are unavailable, manual mode must remain fully usable.

## Verification and tests

Do not stop after scaffolding or describing the approach. Implement the working PoC and verify it.

Add automated tests for:

- every manifest file resolving to an asset;
- every SVG using the canonical `viewBox` or generating a clear validation error;
- every generated inline ID being unique;
- all `url(#...)` and href references resolving after prefixing;
- every hair style resolving to its correct front/back pair;
- every palette selection belonging to an approved palette;
- nearest-palette matching using Lab/OKLab distance;
- deterministic matcher output for fixed synthetic landmark/measurement fixtures;
- reducer transitions for manual and photo-generated selections;
- exported SVG containing no external references or photo data;
- PNG export producing the requested dimensions.

Manually verify:

1. A neutral character renders correctly with all layers aligned.
2. Changing each category affects only the intended layer.
3. Every hair pair renders in the correct front/back order.
4. Hijab selection uses headwear colours rather than hair colours.
5. Photo analysis works after the page has loaded with the network disabled.
6. Removing a photo clears all photo-related memory/state.
7. Low-confidence matches expose alternatives.
8. Exported SVG reopens independently and visually matches the preview.
9. Transparent and coloured PNG exports match the preview.
10. The UI works at desktop and mobile widths and is keyboard accessible.

Run the project's type-check, tests and production build. Fix all errors before handing over the result.

## Required handover

Provide:

1. The complete working source code.
2. A concise `README.md` containing install, development, build and test commands.
3. Exact instructions for placing the supplied SVG base and feature assets.
4. Exact instructions for obtaining and storing the local MediaPipe model files and WASM files, including source and licence information. Runtime must not depend on remote hosting.
5. A short explanation of the matching heuristics and known limitations, especially hairstyle and makeup matching.
6. A list of any asset problems found, including missing pairs, malformed SVGs or inconsistent colour-role definitions.

## Implementation approach

Work in this order:

1. Inspect all supplied SVGs and the guideline PDF.
2. Build and validate the typed asset manifest.
3. Implement SVG normalisation, ID prefixing and colour roles.
4. Implement the compositor and complete manual mode.
5. Implement self-contained SVG and PNG export.
6. Add local MediaPipe loading and photo validation.
7. Add deterministic measurement and asset-ranking logic.
8. Add review, alternatives, confidence and privacy controls.
9. Add tests, accessibility checks and production-build verification.

If any non-critical asset or model file is missing, build the rest of the application with a clearly documented placeholder or disabled state. Do not invent final illustration artwork. Ask only if a missing decision genuinely blocks implementation.

## Technical references

- MediaPipe Face Landmarker for Web: <https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker/web_js>
- MediaPipe Face Landmarker overview and model bundle: <https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker>
- MediaPipe Image Segmenter for Web: <https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter/web_js>
- MediaPipe Image Segmenter models, including SelfieMulticlass and Hair Segmenter: <https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter>

