import { resolve } from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@the-game/shared': resolve(__dirname, '../shared/src'),
    },
  },
  test: {
    globals: false,
  },
});
