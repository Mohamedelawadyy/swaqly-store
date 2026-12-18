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
    // The on-disk module cache (node_modules/.vitest-cache) made the first run after a test file changed fail with
    // "Vitest failed to find the current suite" in the jsdom setup file, then pass unchanged. Off: correct beats fast.
    // Off only stops new writes: entries already in that folder are still read and keep failing. Delete the folder once.
    fsModuleCache: false,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: [
            'proxy.test.ts',
            'tooling/**/*.test.ts',
            'src/core/**/*.test.ts',
            'src/lib/**/*.test.ts',
            'src/themes/registry.test.ts',
            'app/**/*.test.{ts,tsx}',
          ],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: {
          name: 'themes',
          include: ['src/themes/*/**/*.test.{ts,tsx}', 'src/platform-ui/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['tooling/vitest.setup-dom.ts'],
        },
      },
    ],
  },
})
