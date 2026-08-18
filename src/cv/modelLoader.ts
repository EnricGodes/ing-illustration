import {
  FilesetResolver,
  FaceLandmarker,
  ImageSegmenter,
  type FaceLandmarkerResult,
  type ImageSegmenterResult,
} from '@mediapipe/tasks-vision';
import { AnalysisError } from './types';

/**
 * Local asset paths. Everything is served from this origin: the brief forbids
 * loading models or WASM from a CDN at runtime.
 */
export const LOCAL_PATHS = {
  wasm: '/mediapipe/wasm',
  faceLandmarker: '/models/face_landmarker.task',
  imageSegmenter: '/models/selfie_multiclass_256x256.tflite',
} as const;

export interface LoadedModels {
  faceLandmarker: FaceLandmarker;
  imageSegmenter: ImageSegmenter;
}

let cached: Promise<LoadedModels> | null = null;

export function browserSupportsLocalInference(): { ok: boolean; reason?: string } {
  if (typeof WebAssembly === 'undefined') {
    return { ok: false, reason: 'This browser does not support WebAssembly.' };
  }
  if (typeof document === 'undefined' || !document.createElement('canvas').getContext('2d')) {
    return { ok: false, reason: 'This browser does not provide a 2D canvas context.' };
  }
  return { ok: true };
}

/**
 * Load both tasks once and reuse them.
 *
 * A failure here must never break the app: the caller falls back to manual
 * mode, which stays fully usable without any model files.
 */
export function loadModels(): Promise<LoadedModels> {
  if (cached) return cached;

  cached = (async () => {
    const support = browserSupportsLocalInference();
    if (!support.ok) {
      throw new AnalysisError(
        support.reason ?? 'This browser cannot run local analysis.',
        'Use Build manually instead — it does not need any models.',
      );
    }

    let vision;
    try {
      vision = await FilesetResolver.forVisionTasks(LOCAL_PATHS.wasm);
    } catch {
      throw new AnalysisError(
        'The local MediaPipe runtime could not be loaded.',
        'Run `npm run fetch-models` to place the WASM files in public/mediapipe/wasm, then reload.',
      );
    }

    try {
      const [faceLandmarker, imageSegmenter] = await Promise.all([
        FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: LOCAL_PATHS.faceLandmarker, delegate: 'GPU' },
          runningMode: 'IMAGE',
          numFaces: 2, // Detect a second face so we can reject group photos.
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: false,
        }),
        ImageSegmenter.createFromOptions(vision, {
          baseOptions: { modelAssetPath: LOCAL_PATHS.imageSegmenter, delegate: 'GPU' },
          runningMode: 'IMAGE',
          outputCategoryMask: true,
          outputConfidenceMasks: false,
        }),
      ]);
      return { faceLandmarker, imageSegmenter };
    } catch {
      cached = null;
      throw new AnalysisError(
        'The local model files could not be loaded.',
        'Run `npm run fetch-models` to place face_landmarker.task and ' +
          'selfie_multiclass_256x256.tflite in public/models, then reload.',
      );
    }
  })();

  return cached;
}

/** Release the loaded tasks; used when the user leaves photo mode. */
export function disposeModels(): void {
  const pending = cached;
  cached = null;
  void pending?.then(
    (models) => {
      models.faceLandmarker.close();
      models.imageSegmenter.close();
    },
    () => undefined,
  );
}

export type { FaceLandmarkerResult, ImageSegmenterResult };
