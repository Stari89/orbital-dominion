import { resolve } from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@orbital-dominion/shared': resolve(__dirname, 'src'),
    },
  },
  test: {
    globals: false,
  },
});
