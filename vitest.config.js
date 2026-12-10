import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['packages/*'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.{js,jsx}'],
      reporter: ['text', 'html'],
      thresholds: {
        'packages/core/src/**': { statements: 90, branches: 90, functions: 90, lines: 90 },
      },
    },
  },
});
