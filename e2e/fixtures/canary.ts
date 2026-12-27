import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fullscreenTest } from '@e2e/fixtures/fullscreen'
import { launchExtensionContext, registerConsentHandler } from '@e2e/support/extension/extensionContext'
import { selectArchiveReplayUrl } from '@e2e/support/urls/archiveReplay'
import { findLiveUrlWithChat } from '@e2e/utils/liveUrl'
import type { BrowserContext } from '@playwright/test'
import type { CompatibilityFingerprint } from '../../entrypoints/content/diagnostics/compatibilityFingerprint'
import { captureCompatibilityFingerprint } from '../support/compatibilityFingerprint'

type CanaryFixtures = {
  livePageUrl: string | null
  recordCompatibility: () => Promise<void>
}

type CanaryWorkerFixtures = {
  urlLookupContext: BrowserContext
  archiveReplayUrl: string | null
  compatibilityHistory: { previous: CompatibilityFingerprint | null }
}

export { expect } from '@playwright/test'

/** The `test` for the real YouTube: it also finds videos to watch, and records what YouTube looked like. */
export const test = fullscreenTest.extend<CanaryFixtures, CanaryWorkerFixtures>({
  urlLookupContext: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright fixture requires destructuring
    async ({}, use) => {
      const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-url-lookup-'))
      const context = await launchExtensionContext(userDataDir)
      try {
        await use(context)
      } finally {
        await context.close()
        fs.rmSync(userDataDir, { recursive: true, force: true })
      }
    },
    { scope: 'worker', timeout: 120000 },
  ],

  // A second browser can show a different player for the same live address.
  // Discovery already opens and validates the candidate, including cache hits.
  livePageUrl: [async ({ page }, use) => use(await findLiveUrlWithChat(page)), { timeout: 120000 }],

  archiveReplayUrl: [
    async ({ urlLookupContext }, use) => {
      const page = await urlLookupContext.newPage()
      await registerConsentHandler(page)
      try {
        await use(await selectArchiveReplayUrl(page))
      } finally {
        await page.close()
      }
    },
    { scope: 'worker', timeout: 120000 },
  ],

  compatibilityHistory: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright fixture requires destructuring
    async ({}, use) => use({ previous: null }),
    { scope: 'worker' },
  ],

  // A shared module's afterEach only registers in the first file that imports it.
  // Record earlier when a scenario intentionally leaves fullscreen before teardown.
  recordCompatibility: [
    async ({ page, compatibilityHistory }, use, testInfo) => {
      let recorded = false
      const record = async () => {
        if (recorded || page.isClosed()) return
        recorded = true
        const artifact = await captureCompatibilityFingerprint(page, testInfo, compatibilityHistory.previous)
        if (!artifact) return
        compatibilityHistory.previous = artifact.fingerprint
        await testInfo.attach('compatibility-screenshot', {
          body: await page.screenshot({ animations: 'disabled' }),
          contentType: 'image/png',
        })
      }
      await use(record)
      await record()
    },
    { auto: true },
  ],
})
