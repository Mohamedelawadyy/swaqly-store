import { defineConfig } from 'vitest/config'

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    projects: [
      { test: { name: 'tooling', include: ['tooling/**/*.test.ts'], environment: 'node' } },
      { test: { name: 'core', include: ['packages/core/**/*.test.ts'], environment: 'node' } },
      {
        esbuild: { jsx: 'automatic' },
        test: { name: 'storefront', include: ['apps/storefront/**/*.test.{ts,tsx}'], exclude: ['apps/storefront/e2e/**', '**/node_modules/**'], environment: 'node' },
      },
      {
        esbuild: { jsx: 'automatic' },
        test: {
          name: 'naseem',
          include: ['themes/naseem/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['tooling/vitest.setup-dom.ts'],
        },
      },
    ],
  },
})
