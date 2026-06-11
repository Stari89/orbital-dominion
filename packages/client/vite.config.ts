import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: __dirname,
  resolve: {
    alias: {
      '@the-game/shared': resolve(__dirname, '../shared/src'),
      '@the-game/render': resolve(__dirname, '../render/src'),
    },
  },
  server: {
    port: 3000,
    open: false,
  },
});
