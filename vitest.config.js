import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.{js,jsx}'],
      reporter: ['text', 'html'],
      thresholds: {
        'packages/core/src/**': { statements: 90, branches: 90, functions: 90, lines: 90 },
        'packages/anim/src/**': { statements: 90, branches: 90, functions: 90, lines: 90 },
        'packages/gltf/src/**': { statements: 90, branches: 90, functions: 90, lines: 90 },
        'packages/ik/src/**': { statements: 90, branches: 90, functions: 90, lines: 90 },
        'packages/three/src/**': { statements: 90, branches: 90, functions: 90, lines: 90 },
        'packages/react/src/**': { statements: 90, branches: 90, functions: 90, lines: 90 },
      },
    },
  },
});
