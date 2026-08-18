import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderPng, PNG_SIZES, DEFAULT_PNG_SIZE } from '../export/exportPng';
import { DEFAULT_CHARACTER, resolveColourRoles } from '../state/characterReducer';

/**
 * jsdom has no canvas rasteriser, so the drawing surface is stubbed. The point
 * of these tests is that the exporter requests the right dimensions, honours
 * transparency and always releases its object URL — not that pixels are correct.
 */
describe('PNG export', () => {
  const colours = resolveColourRoles(DEFAULT_CHARACTER);
  let canvas: { width: number; height: number };
  let fillRect: ReturnType<typeof vi.fn>;
  let drawImage: ReturnType<typeof vi.fn>;
  let revoked: string[];

  beforeEach(() => {
    revoked = [];
    fillRect = vi.fn();
    drawImage = vi.fn();
    canvas = { width: 0, height: 0 };

    // jsdom implements neither of these, so they are defined rather than spied.
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn((url: string) => {
      revoked.push(url);
    });

    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag !== 'canvas') return document.createElementNS('http://www.w3.org/1999/xhtml', tag);
      return {
        set width(v: number) {
          canvas.width = v;
        },
        get width() {
          return canvas.width;
        },
        set height(v: number) {
          canvas.height = v;
        },
        get height() {
          return canvas.height;
        },
        getContext: () => ({ fillRect, drawImage, fillStyle: '' }),
        toBlob: (cb: (b: Blob) => void) => cb(new Blob(['png'], { type: 'image/png' })),
      } as unknown as HTMLElement;
    });

    // Image.src assignment must resolve the load promise synchronously enough.
    Object.defineProperty(globalThis.Image.prototype, 'src', {
      configurable: true,
      set(this: HTMLImageElement) {
        setTimeout(() => this.onload?.(new Event('load')), 0);
      },
    });
  });

  it.each(PNG_SIZES)('rasterises at %i × %i pixels', async (size) => {
    await renderPng(DEFAULT_CHARACTER, colours, size, false);
    expect(canvas.width).toBe(size);
    expect(canvas.height).toBe(size);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, size, size);
  });

  it('defaults to 1600 pixels', () => {
    expect(DEFAULT_PNG_SIZE).toBe(1600);
    expect(PNG_SIZES).toContain(DEFAULT_PNG_SIZE);
  });

  it('paints the background when not transparent', async () => {
    await renderPng(DEFAULT_CHARACTER, colours, 800, false);
    expect(fillRect).toHaveBeenCalledWith(0, 0, 800, 800);
  });

  it('leaves the canvas untouched for a transparent export', async () => {
    await renderPng(DEFAULT_CHARACTER, colours, 800, true);
    expect(fillRect).not.toHaveBeenCalled();
  });

  it('revokes the temporary object URL', async () => {
    await renderPng(DEFAULT_CHARACTER, colours, 800, false);
    expect(revoked).toContain('blob:test');
  });

  it('revokes the object URL even when rasterising fails', async () => {
    Object.defineProperty(globalThis.Image.prototype, 'src', {
      configurable: true,
      set(this: HTMLImageElement) {
        setTimeout(() => this.onerror?.(new Event('error')), 0);
      },
    });
    await expect(renderPng(DEFAULT_CHARACTER, colours, 800, false)).rejects.toThrow();
    expect(revoked).toContain('blob:test');
  });

  it('produces a PNG blob', async () => {
    const blob = await renderPng(DEFAULT_CHARACTER, colours, 800, false);
    expect(blob.type).toBe('image/png');
  });
});
