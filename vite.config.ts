import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { outDir: 'dist/client', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 2500, assetsInlineLimit: 0, rolldownOptions: { output: { advancedChunks: { groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }] } } } },
  server: { host: true, port: 5173 },
});
