import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Builds the standalone offline edition: one self-contained HTML file that runs
// from a local disk with no server (src/offline/OfflineApp.tsx).
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist-offline',
    emptyOutDir: true,
    rollupOptions: {
      input: { offline: 'offline.html' },
      output: {
        inlineDynamicImports: true,
        entryFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
