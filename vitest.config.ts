import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'tooling', include: ['tooling/**/*.test.ts'], environment: 'node' } },
      { test: { name: 'core', include: ['packages/core/**/*.test.ts'], environment: 'node' } },
      { test: { name: 'naseem', include: ['themes/naseem/**/*.test.{ts,tsx}'], environment: 'node' } },
    ],
  },
})
