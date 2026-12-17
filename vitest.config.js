import { defineConfig } from 'vitest/config';

// Separate from vite.config.js so tests run from the project root, not client/.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
});
