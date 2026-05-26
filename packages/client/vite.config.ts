import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  root: __dirname,
  resolve: {
    alias: {
      '@the-game/shared': resolve(__dirname, '../shared/src'),
    },
  },
  server: {
    port: 3000,
    open: false,
  },
});
