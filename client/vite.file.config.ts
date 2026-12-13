import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Builds the plain web client so it can be opened straight from the filesystem
// (file://index.html) like the Ridgeline MX client: relative asset paths, and the
// server address comes from public/config.js at runtime.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist-file',
    emptyOutDir: true,
  },
});
