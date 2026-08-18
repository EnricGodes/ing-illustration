import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // MediaPipe ships its WASM loader as a prebuilt bundle; keep it out of the
  // dependency optimiser so the local .wasm files resolve from /mediapipe/wasm.
  optimizeDeps: { exclude: ['@mediapipe/tasks-vision'] },
  build: { target: 'es2022' },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
