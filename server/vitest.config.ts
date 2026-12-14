import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'src/**/__tests__/**/*.test.ts'],
    globals: false,
    fileParallelism: false,
    testTimeout: 25000,
    hookTimeout: 25000,
  },
});
