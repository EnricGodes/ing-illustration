import { IMAGE } from '../config/matcherThresholds';
import { AnalysisError } from './types';

/**
 * In-memory working copy of an uploaded photo.
 *
 * Nothing here is ever persisted or uploaded. `dispose()` drops the pixels and
 * revokes the preview object URL.
 */
export interface WorkingImage {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  /** Object URL for showing the photo beside the proposal. */
  previewUrl: string;
  dispose: () => void;
}

export function validateFile(file: File): void {
  if (!(IMAGE.acceptedTypes as readonly string[]).includes(file.type)) {
    throw new AnalysisError(
      `${file.type || 'That file type'} is not supported.`,
      'Choose a JPG, PNG or WebP image.',
    );
  }
  if (file.size > IMAGE.maxFileBytes) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    throw new AnalysisError(
      `That image is ${mb} MB, above the ${IMAGE.maxFileBytes / 1024 / 1024} MB limit.`,
      'Choose a smaller image, or reduce its resolution first.',
    );
  }
}

/**
 * Decode, correct EXIF orientation and downscale into a canvas.
 *
 * createImageBitmap with `imageOrientation: 'from-image'` applies the EXIF
 * rotation, so portrait photos from phones are not analysed sideways.
 */
export async function prepareImage(file: File): Promise<WorkingImage> {
  validateFile(file);

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new AnalysisError(
      'That image could not be decoded.',
      'The file may be corrupt. Try a different photo.',
    );
  }

  const scale = Math.min(1, IMAGE.workingMaxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    bitmap.close();
    throw new AnalysisError(
      'This browser could not provide a 2D canvas context.',
      'Use Build manually instead.',
    );
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  // The full-resolution bitmap is not needed beyond this point.
  bitmap.close();

  const previewUrl = URL.createObjectURL(file);

  return {
    canvas,
    width,
    height,
    previewUrl,
    dispose: () => {
      URL.revokeObjectURL(previewUrl);
      // Zero the canvas so the pixels do not linger in memory.
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}

export function getPixels(image: WorkingImage): Uint8ClampedArray {
  const ctx = image.canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new AnalysisError(
      'The working image could not be read back.',
      'Try uploading the photo again, or use Build manually.',
    );
  }
  return ctx.getImageData(0, 0, image.width, image.height).data;
}
