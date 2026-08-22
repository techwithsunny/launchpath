import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    clearMocks: true,
    environment: 'node',
    hookTimeout: 180_000,
    include: ['tests/**/*.test.ts'],
    restoreMocks: true,
    testTimeout: 30_000,
  },
});
