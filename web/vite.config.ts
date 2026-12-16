import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// base './' so the build works on GitHub Pages under any repo name
export default defineConfig({
  base: './',
  plugins: [preact()],
  resolve: {
    alias: {
      'parachute-scan/dom': new URL('../packages/core/src/dom.ts', import.meta.url).pathname,
      'parachute-scan': new URL('../packages/core/src/index.ts', import.meta.url).pathname,
    },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
