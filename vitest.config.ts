import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Tests run server code outside React's server build, where server-only would throw: use its server-side no-op.
      'server-only': fileURLToPath(new URL('./node_modules/server-only/empty.js', import.meta.url)),
    },
  },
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
