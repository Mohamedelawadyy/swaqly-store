import { defineConfig, devices } from '@playwright/test'

const PORT = 3210

/** Runs against the production build (`pnpm build` first), with the backend answered from the demo fixtures. */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `node node_modules/next/dist/bin/next start -p ${PORT}`,
    url: `http://localhost:${PORT}/icon.svg`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      API_MOCKING: 'true',
      DEV_STORE: 'demo',
      NEXT_PUBLIC_API_URL: 'https://mock.invalid/api/v1',
      STOREFRONT_REVALIDATE_SECRET: 'e2e-secret-e2e-secret-e2e-secret-0001',
    },
  },
})
