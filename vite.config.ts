import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { version } from './package.json';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'application-version',
      transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'application-version', content: version } }],
    },
  ],
  base: './',
  build: {
    // Libraries change less often than the app, so returning visitors keep them cached across releases.
    // three.js ships as a single module of about 554 kB, above the default 500 kB warning.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          return undefined;
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
