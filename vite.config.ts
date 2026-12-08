import { defineConfig } from 'vite';
// base './' so the same build works on GitHub Pages (subpath) and inside Capacitor.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1500 } });
