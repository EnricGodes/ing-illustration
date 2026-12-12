# ING Women Illustration Builder

A proof of concept for building front-facing illustrations of women from a fixed
set of supplied SVG assets. Two modes:

- **Build manually** — pick every feature and colour by hand.
- **Create from photo** — upload a portrait; local models running entirely in
  the browser propose a starting point that stays fully editable.

No backend, no account, no API key, no cloud inference, no LLM. Photos are
analysed on-device and are never uploaded or stored.

## Commands

```bash
npm install          # install dependencies
npm run setup        # normalise assets + fetch models and WASM (needs network, once)
npm run dev          # development server
npm run build        # normalise + typecheck + production build
npm run test         # unit tests
npm run typecheck    # tsc --noEmit
npm start            # serve the built dist/ behind the password gate (port 8080)
```

`npm install` may report that install scripts were blocked. esbuild needs its
postinstall to place a platform binary — approve it with
`npm approve-scripts esbuild` if Vite fails to start.

## Deployment and access password

The deployed app sits behind a single shared password (`rocbrand` by default).
`server.mjs` serves the built `dist/` folder and refuses to send the bundle,
models or WASM to a client that has not logged in. Set `ACCESS_PASSWORD` to
change the password and `SESSION_SECRET` to keep sessions alive across
redeploys.

See [DEPLOY.md](DEPLOY.md) for the Cloudflare deploy (https://ing-illustration.godes.org).

## Placing the illustration assets

The supplied SVGs live in `src/assets/source/`, with their **exact original
filenames** preserved: accents and `ñ` are part of the delivered artwork and
must not be renamed. The hair follows a different naming scheme (`NN_Mujer_Pelo_…`)
because it comes from a later re-export that fixed the fits; the rest is the
original delivery. `src/config/assetManifest.ts` maps each file to a stable id
and an English UI label.

To add or replace artwork:

1. Drop the `.svg` into `src/assets/source/`.
2. Add an entry to `assetManifest.ts` (and to `hairStyles.ts` if it is hair).
3. Map its source colours to roles in `src/config/colourRoles.ts`.
4. Run `npm run normalise`. Unmapped colours are reported, not guessed.

### Build-time normalisation

`scripts/normalise-assets.mjs` generates `src/assets/normalised.ts`. For each
asset it verifies the shared registration (`viewBox="0 0 160 <height>"`),
measures what the asset paints and reports anything that would fall outside the
composition frame, strips the XML declaration and the physical `cm` dimensions, removes scripts, event handlers
and external references, inlines `<style>` class rules as presentation
attributes, prefixes every internal `id` with the asset id, rewrites every
`url(#…)` / `href` / `clip-path` / `mask` reference, and rewrites paint values
into `var(--role, #sourceColour)`.

Normalising at build time rather than at runtime means ids are stable and
identical between the preview and the export, and no runtime-parsed markup ever
reaches `dangerouslySetInnerHTML`.

The prefixing is not optional: nearly every file declares `id="FACE"`, so
without it the inlined definitions collide.

### The composition frame

Source files do **not** all share one canvas. The artwork is authored in a
160×160 face space, but hair is not bound by it — a high bun reaches above the
top edge and long braids run well past the bottom — so the re-exported hair
carries a taller canvas per file, and a couple of files even clip themselves.

`src/config/frame.ts` resolves this. What must match across every file is the
*registration* — origin at `0,0`, 160 units wide — because that is what keeps a
nose on a nose. Each file's own height is discarded, and the compositor draws
everything into one frame:

```
CANONICAL_VIEW_BOX = "-24 -24 208 208"
```

The negative origin is the point: rather than move the artwork to fit — which
would invalidate the expression pivots, the accessory registration and every
coordinate in this codebase — the frame opens up *around* the existing
coordinate space, so every asset coordinate still means what it always did. It
stays square so the PNG export keeps its 1:1 ratio.

`npm run normalise` prints the painted extent and the margin on each side, and
fails the build on anything outside the frame, so widen `VIEW_BOX_BOUNDS` if new
artwork overflows.

### Asset adjustments

Two files in the hair re-export are drawn at the right size but sit too low on
their canvas. Both are styles whose bun rises above the top of the 160-unit
artboard, and both have their topmost ink at exactly `y = 0` — the fingerprint
of artwork pushed down until it cleared the artboard edge, with the canvas grown
at the bottom to compensate (hence their 183.98 and 165.48 heights).

`src/config/assetAdjustments.ts` puts them back with a pure translation:

| Asset | Offset | Symptom as delivered |
| --- | --- | --- |
| `hair-front-mono-alto` | `y -16.7` | the hair band crossed the eyes |
| `hair-front-suelto-mono` | `y -5.2` | a bald strip across the crown |

`-16.7` is measured against the *same hairstyle on page 38 of the guidelines*,
mapped into face space through that character's own base head: horizontally the
file matches the guide to within 0.4 units, but the hairline, the band and the
bun are each 16.4–17.7 too low, and `-16.7` lands all three within 0.15. There
is no guide reference for the loose bun, so `-5.2` matches it to its siblings —
every other front piece meets the vertical centre line at y 16.0–16.9 (median
16.375), this one met it at 21.6.

The artwork is never rewritten. The normaliser wraps the asset in a
`<g transform="translate(…)">`, so the correction is visible in the DOM and in
the exported SVG, and deleting the entry restores the file as delivered. When a
fixed re-export arrives, drop the entry rather than stacking a second correction
on top.

### Does the hair fit?

Nothing in the manifest can catch artwork registered a few units off: the file
is valid, its colours map, its ids are unique, and it still lands a hairline
across the eyes. So `src/test/fit.test.ts` rasterises every style and probes the
pixels — hair must cover the crown, and must never cover an eye or the nose.
That is what found both files above, and what stops a future re-export from
reintroducing the same class of bug silently.

## Facial expressions

Page 17 of the guidelines (*"A look says more than a thousand words"*) shows 21
named expressions. They are not 21 new drawings: the guide builds each one from
the same feature parts, **repositioned**. `ouch` is the serious mouth pushed down
and to one side; `considering` is the large mouth swung down-right.

The **Facial expression** tab reproduces all 21 as presets in
`src/config/facialExpressions.ts`. Each preset names an eyebrow, eye and mouth
asset and declares small `translate` / `rotate` offsets per feature. This is the
manifest-defined transform the brief permits — feature geometry is never
redrawn, resized or reinterpreted, only moved, and the transform lives on the
layer `<g>` so it survives into the exported SVG.

Editing any single feature by hand clears the preset and returns that feature to
its authored position, so manual mode stays fully in control.

**These are approximations.** The page-17 sheet is drawn with a richer feature
set than the SVGs supplied in `_resources` — thicker curved brows, lidded eyes,
full lips — so each preset picks the nearest available asset. Some pairs that the
guide separates by mouth shape (`shocked` vs `surprised`) end up close together
because the supplied set has no distinct mouth for them.

Render the whole sheet to compare against the guide:

```bash
npx vite-node scripts/render-expressions.mjs -- expressions.png
```

## Lip colour

`--lip-color` defaults to `null`, which keeps each mouth asset's own approved
colour. The **Lip colour** tab overrides it from `LIP_COLOURS` — the five colours
the supplied artwork already uses, plus approved reds and nudes — with an
explicit *Use the artwork's own colour* reset.

Only the lips change. Teeth are the separate `--teeth-color` role and stay white,
and the dark interior of an open mouth is `--facial-ink-color`; the build-time
normaliser assigns those roles per shape, so recolouring lips cannot leak into
either.

## Accessories

The **Accessories** tab adds glasses, earrings, a bindi, a beret and a cap. No
parts sheet was supplied for these: page 38 of the style guidelines draws them
on finished characters, so each shape was traced out of the PDF's vector content
and mapped back into the canonical 160×160 face space using that character's own
base head (`x 48.99..110.71`, `y 18.06..111.25`) as the reference frame. The
results live in `src/assets/source/09_Accesorios_Mujer_*.svg` alongside the
supplied artwork and go through the same normaliser.

Accessories occupy four exclusive slots — `eyewear`, `earrings`, `forehead` and
`hat` — so a beret and a cap can never be worn at once while glasses, earrings
and a bindi combine freely. Layer order follows page 38: the ear is drawn, then
the earring, then the head over the top, so a hoop hangs off the ear and is
clipped by the cheek rather than sitting on it. Glasses, the bindi and the hats
go over the front hair.

Every accessory paints with the single `--accessory-color` role, so the one
**Accessory colour** control from `ACCESSORY_COLOURS` recolours the whole worn
set. The colours the guidelines draw them in come first in the palette, then the
primary object palette.

## Randomize

The **Randomize** button beside Reset generates a complete character in
`src/state/randomiseCharacter.ts`. Every value comes from an approved palette or
the asset manifest, and the combination rules are the ones the guidelines state
outright:

- the neck is always the explicit darker `SKIN_TO_NECK` partner of the skin;
- hijabs take the primary object palette and hide the ears, hair styles take the
  hair palette and show them;
- ING orange is never a hair or headwear colour;
- the face is always a page-17 preset, because the guide composes expressions by
  pairing and repositioning the same parts rather than mixing them at random;
- a hijab rules out both a hat and earrings — there is nowhere to put them;
- accessories are exceptional, share one colour, and that colour has to read
  against the background and against whatever each accessory sits on.

White is the normal background and stays the default; a coloured one is rolled
about one time in five and only from swatches that clear `MIN_CONTRAST_RATIO`
against the skin and head colour. White itself is never filtered out — the guide
draws its palest characters on white, and the existing Low contrast warning is
what covers those.

The generator takes its randomness as a parameter, so `src/test/randomise.test.ts`
checks all of the above across 400 seeded characters.

## Models and WASM

`npm run fetch-models` copies the MediaPipe WASM runtime out of the installed
`@mediapipe/tasks-vision` package into `public/mediapipe/wasm/`, and downloads
two model bundles into `public/models/`:

| File | Source | Licence |
| --- | --- | --- |
| `face_landmarker.task` (3.6 MB) | `storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/` | Apache 2.0 |
| `selfie_multiclass_256x256.tflite` (15.6 MB) | `storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/` | Apache 2.0 |

This is the only step that touches the network, and it runs once at setup. At
runtime everything is served from the application's own origin — the CDN URLs
from the MediaPipe tutorials are deliberately not used. Photo analysis works
with the network disabled after the page has loaded.

If the model files are missing, `loadModels()` throws a labelled error, photo
mode explains how to fix it, and **manual mode remains fully usable**.

## How matching works

The models supply landmarks, blendshapes and segmentation masks. Everything
after that is deterministic and inspectable — there is no generative model.
Every threshold and weight lives in `src/config/matcherThresholds.ts`.

- **Pose validation** — yaw, pitch and roll are estimated from the mesh. Beyond
  the configured limits the photo is rejected with an explanation; near them the
  result is downgraded.
- **Colour** — skin is sampled from cheek and forehead regions only, excluding
  the eye band, the mouth, deep shadow, blown highlights and high-chroma pixels.
  Hair is sampled from the crown. Both take a robust interquartile median and
  snap to the nearest approved swatch by **OKLab** distance, never raw RGB.
- **Features** — normalised ratios (nose width over face width, eyelid gap over
  eye width, mouth corner lift over face height, and so on) plus blendshape
  scores feed per-asset scoring functions that return ranked matches with
  human-readable reasons.
- **Hair** — coarse silhouette descriptors from the hair mask (extent,
  symmetry, volume above the head, lobes, centre-parting evidence, edge
  irregularity) are compared against reference descriptors per style using a
  weighted distance.
- **Confidence** combines evidence quality with the margin between the top two
  candidates, and is reported only as High / Medium / Low. The UI says
  *Suggested match*, never *Exact match*, and never shows a percentage.

### Known limitations

- **Hairstyle matching is the weakest part of the pipeline.** Silhouette
  descriptors cannot reliably separate 25 styles, so hair is never reported as
  High confidence and always offers three alternatives.
- **Makeup cannot be determined from landmarks.** `With makeup` is proposed only
  from a conservative dark-pixel heuristic around the eyelids, is weighted so it
  can never win a category outright, and is always low confidence.
- **`Rounded` nose** is a weak visual heuristic and is explicitly penalised so it
  surfaces as an alternative rather than a confident answer.
- Reference hair descriptors are hand-derived from the artwork's geometry rather
  than measured from rasterised renders; they are a tuning surface, not ground
  truth.
- Pose estimation is a simple landmark heuristic, sufficient for accept/reject
  but not an accurate 3D pose.
- Nothing here has been validated against a labelled test set, which is why no
  accuracy figure is claimed anywhere in the UI.

## Privacy

- The photo is held only as an in-memory `File`, `ImageBitmap` and canvas.
- `Remove photo` revokes the object URL, zeroes the canvas and drops all
  analysis data immediately, keeping the illustration.
- Leaving photo mode or unmounting disposes the same resources.
- Nothing photo-derived is written to `localStorage` or any other store, so a
  refresh starts clean.
- No face recognition or identity matching is performed, and no ethnicity,
  health, personality or age inference is made or attempted.

## Export

`Download SVG` produces a standalone `<svg viewBox="0 0 160 160">` with every
layer inline, all CSS variables resolved to literal fills, collision-free ids,
valid internal references and no external asset, font or model reference. The
background rectangle is included only when the user wants a coloured background;
transparent export is an explicit option. `validateStandaloneSvg()` asserts
these invariants and reports any failure in the UI.

`Download PNG` rasterises that same document through canvas at 800, 1600
(default) or 3200 pixels square, preserving transparency when requested and
revoking its blob URL afterwards.

Filenames: `ing-woman-illustration-YYYYMMDD-HHmm.svg` / `.png`.

## Asset problems found

The normaliser reports problems rather than guessing, and currently reports
**none**. Issues found and resolved while building the manifest:

- **Eyebrow files are inconsistent.** Some (`Neutral`, `Preocupada`) carry no
  fill attribute at all — implicit black — while others (`Amable`, `Curiosa`,
  `Seria`) ship an arbitrary sample colour (`#a86554`, `#faa332`, `#ca542a`, …)
  exactly like the hair files. Eyebrows are therefore mapped by wildcard to the
  hair role; treating only black as recolourable would have left half the
  eyebrows stuck at their sample colour.
- **`06_Pelo_Front_Mujer_Colas.svg`** likewise has no fill attribute, unlike
  every other hair file.
- **`04_Boca_Mujer_Seria.svg`** is a black stroked line where black is the *lip*,
  not the mouth interior. It needs a per-asset override in `colourRoles.ts`;
  the category rule maps black to facial ink for every other mouth.
- **Widespread id collisions**: `id="FACE"` in 80 files, `id="Ref"` in 2,
  `id="clippath"` in 3. Handled by prefixing; the root ids are dropped entirely.
- **`stroke-width` values carry `px` units**, which browsers tolerate but is
  invalid on an SVG presentation attribute. Stripped during normalisation for
  vector-editor compatibility.
- **No body asset was supplied** — only `08_Cara_Base.svg` (face + neck) and
  `08_Orejas_Base.svg` (ears). The composition is head-only.
- **Ears and headwear conflict**: the hijab artwork does not draw over the ear
  positions, so ears protrude through it. Ears are a user-toggleable layer, and
  selecting a hijab turns them off automatically.
- **Several mouths use ING orange (`#ff6200`) as their lip colour.** This is the
  artwork as delivered and is preserved; the `--lip-color` role exists so it can
  be overridden later without touching the files.
- No missing front/back hair pairs. Fifteen styles legitimately have no back
  layer, which the manifest records as `back: null`.

## Verification

`npm run test` covers manifest resolution, canonical viewBoxes, cross-asset id
uniqueness, reference resolution after prefixing, all 25 hair pairings, palette
membership, OKLab nearest-swatch matching, deterministic matcher output against
fixed synthetic fixtures, reducer transitions, exported-SVG invariants and PNG
export dimensions.

`scripts/render-preview.mjs` rasterises a contact sheet of composed characters
through resvg — an independent, strict SVG renderer, not a browser — which
doubles as proof that the exported document is genuinely self-contained:

```bash
npx vite-node scripts/render-preview.mjs -- preview.png
```

## Source layout

```
src/
  app/App.tsx              application shell, mode switching, reset
  assets/source/           the supplied SVGs, filenames untouched
  assets/normalised.ts     GENERATED — do not edit
  components/              Composer, AssetPicker, ColourPicker, PhotoMode, …
  config/                  assetManifest, hairStyles, palettes, colourRoles,
                           matcherThresholds
  cv/                      modelLoader, imagePrep, faceAnalysis, segmentation,
                           colourExtraction, assetMatcher, analysePhoto
  export/                  exportSvg, exportPng
  state/                   characterReducer, types
  svg/                     compose, colourUtils, contrast
  test/
public/models/             face_landmarker.task, selfie_multiclass_256x256.tflite
public/mediapipe/wasm/     MediaPipe WASM runtime
scripts/                   normalise-assets, fetch-models, render-preview
```
