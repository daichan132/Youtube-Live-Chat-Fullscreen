import { defineConfig } from '@playwright/test'
import {
  CANARY_PROJECT_NAME,
  FIXTURE_PROJECT_NAME,
  PRODUCTION_CHROME_PROJECT_NAME,
  STORE_ASSETS_PROJECT_NAME,
} from './e2e/config/projectNames'

// The word before `.spec` decides which project runs a test. `docs/testing/contracts.md` lists them.
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup',
  forbidOnly: process.env.YLC_ALLOW_ONLY !== '1',
  // Each worker has a browser of its own without a window, so tests on local pages do not disturb each other.
  fullyParallel: true,
  reporter: [['html', { open: 'never' }], ['./e2e/reporters/fixtureSummary.ts'], ['./e2e/reporters/canarySummary.ts']],
  use: {
    locale: 'en-US',
    timezoneId: 'Asia/Tokyo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: FIXTURE_PROJECT_NAME, testMatch: '**/*.fixture.spec.ts' },
    { name: PRODUCTION_CHROME_PROJECT_NAME, testMatch: '**/*.production.spec.ts' },
    {
      name: CANARY_PROJECT_NAME,
      testMatch: '**/*.canary.spec.ts',
      // The real YouTube meets one viewer at a time.
      workers: 1,
      retries: process.env.CI ? 2 : 0,
    },
    {
      name: STORE_ASSETS_PROJECT_NAME,
      testMatch: '**/*.capture.spec.ts',
      workers: 1,
      timeout: 300000,
      use: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, trace: 'off' },
    },
  ],
})
