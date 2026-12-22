import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 60000,   // first run downloads a MongoDB binary for tests
    hookTimeout: 120000,
  },
});
