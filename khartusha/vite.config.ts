import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { outDir: 'dist/client', target: 'es2022', chunkSizeWarningLimit: 2500, assetsInlineLimit: 0 }, server: { host: '127.0.0.1', port: 5199, strictPort: true } });
