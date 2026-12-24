import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@merge-cafe/core': path.resolve(__dirname, 'packages/core/src/index.ts'),
      '@merge-cafe/github': path.resolve(__dirname, 'packages/github/src/index.ts'),
      '@merge-cafe/cli': path.resolve(__dirname, 'packages/cli/src/index.ts'),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
