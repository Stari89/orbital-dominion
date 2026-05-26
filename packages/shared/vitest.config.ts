import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@the-game/shared': resolve(__dirname, 'src'),
    },
  },
  test: {
    globals: false,
  },
});
