import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  // Three.js alone is about 700 kB minified, so the default 500 kB warning always fires.
  build: { chunkSizeWarningLimit: 1024 },
});
