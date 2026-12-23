import { defineConfig } from 'vite';
// `vite build --mode solo` makes a copy that needs no server: single player only, any static host
export default defineConfig(({ mode }) => ({
  base: './',
  build: { outDir: mode === 'solo' ? 'dist/solo' : 'dist/client', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 2500, assetsInlineLimit: 0, rolldownOptions: { output: { advancedChunks: { groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }] } } } },
  server: { host: true, port: 5173 },
}));
