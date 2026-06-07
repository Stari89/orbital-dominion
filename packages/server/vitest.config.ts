import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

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
