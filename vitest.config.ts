import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: ['tooling/**/*.test.ts', 'src/core/**/*.test.ts', 'src/lib/**/*.test.ts', 'src/themes/registry.test.ts', 'app/**/*.test.{ts,tsx}'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: {
          name: 'themes',
          include: ['src/themes/*/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['tooling/vitest.setup-dom.ts'],
        },
      },
    ],
  },
})
