import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: __dirname,
  resolve: {
    alias: {
      '@orbital-dominion/shared': resolve(__dirname, '../shared/src'),
      '@orbital-dominion/render': resolve(__dirname, '../render/src'),
    },
  },
  server: {
    port: 3000,
    open: false,
  },
});
