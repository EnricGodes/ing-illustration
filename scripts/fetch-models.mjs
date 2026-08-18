/**
 * One-time setup: place the MediaPipe model and WASM files locally.
 *
 * The application must never fetch models from a CDN at runtime, so this script
 * downloads the model bundles once and copies the WASM runtime out of the
 * installed @mediapipe/tasks-vision package. After this runs, the app works
 * with the network disabled.
 *
 * Run: npm run fetch-models
 */

import { createWriteStream, existsSync, mkdirSync, readdirSync, copyFileSync, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODELS_DIR = path.join(ROOT, 'public', 'models');
const WASM_DIR = path.join(ROOT, 'public', 'mediapipe', 'wasm');
const WASM_SOURCE = path.join(ROOT, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');

/**
 * Pinned model versions. Both are published by Google under Apache 2.0; see
 * README.md for the source URLs and licence notes.
 */
const MODELS = [
  {
    file: 'face_landmarker.task',
    url: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  },
  {
    file: 'selfie_multiclass_256x256.tflite',
    url: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite',
  },
];

async function download({ file, url }) {
  const target = path.join(MODELS_DIR, file);
  if (existsSync(target) && statSync(target).size > 0) {
    console.log(`  ${file} already present, skipping.`);
    return;
  }

  console.log(`  downloading ${file}…`);
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(`Failed to download ${file}: HTTP ${response.status}`);
  }
  await pipeline(Readable.fromWeb(response.body), createWriteStream(target));
  console.log(`  saved ${file} (${(statSync(target).size / 1024 / 1024).toFixed(1)} MB)`);
}

function copyWasm() {
  if (!existsSync(WASM_SOURCE)) {
    throw new Error(
      'node_modules/@mediapipe/tasks-vision/wasm is missing. Run `npm install` first.',
    );
  }
  mkdirSync(WASM_DIR, { recursive: true });
  let copied = 0;
  for (const entry of readdirSync(WASM_SOURCE)) {
    if (!/\.(wasm|js)$/.test(entry)) continue;
    copyFileSync(path.join(WASM_SOURCE, entry), path.join(WASM_DIR, entry));
    copied++;
  }
  console.log(`  copied ${copied} WASM runtime files.`);
}

mkdirSync(MODELS_DIR, { recursive: true });

console.log('Copying MediaPipe WASM runtime…');
copyWasm();

console.log('Fetching model bundles…');
for (const model of MODELS) {
  await download(model);
}

console.log('\nDone. The app now runs local inference with no network access.');
