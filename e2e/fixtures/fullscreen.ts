import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { blockExternalNetwork, isDeterministicProject, resetPage } from '@e2e/fixtures/deterministic'
import { ExtensionOverlay } from '@e2e/pages/ExtensionOverlay'
import { Popup } from '@e2e/pages/Popup'
import { launchExtensionContext, registerConsentHandler } from '@e2e/support/extension/extensionContext'
import { attachFailureDiagnostics, observeBrowserLogs } from '@e2e/support/extension/extensionDiagnostics'
import { type Extension, resolveExtension } from '@e2e/support/extension/extensionIdentity'
import { type BrowserContext, test as base, type Page } from '@playwright/test'
import type { ContentStatusRequest, ContentStatusResponse } from '../../shared/messaging/contentStatus'

export type ExtensionTestFixtures = {
  context: BrowserContext
  extension: Extension
  overlay: ExtensionOverlay
  /** Opens the toolbar popup in a tab behind the video. It closes after the test. */
  openPopupBehind: () => Promise<Popup>
  /**
   * Asks the extension on the page in front how the chat is doing. Tests that expect to see nothing need the
   * answer: a page looks the same where the extension has not started or has not looked yet.
   */
  askPage: (request: ContentStatusRequest) => Promise<ContentStatusResponse | null>
  _extensionDiagnostics: undefined
}

export type FullscreenWorkerFixtures = {
  sharedContext: BrowserContext
  sharedExtension: Extension
  sharedPage: Page
}

export const fullscreenTest = base.extend<ExtensionTestFixtures, FullscreenWorkerFixtures>({
  sharedContext: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright fixture requires destructuring
    async ({}, use, workerInfo) => {
      const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-ext-'))
      const context = await launchExtensionContext(userDataDir)
      if (isDeterministicProject(workerInfo.project.name)) await blockExternalNetwork(context)
      try {
        await use(context)
      } finally {
        await context.close()
        fs.rmSync(userDataDir, { recursive: true, force: true })
      }
    },
    { scope: 'worker', timeout: 120000 },
  ],

  sharedExtension: [
    async ({ sharedContext }, use) => {
      await use(await resolveExtension(sharedContext))
    },
    { scope: 'worker', timeout: 120000 },
  ],

  sharedPage: [
    // The extension comes first, so that its own tab is behind this one.
    async ({ sharedContext, sharedExtension: _ }, use) => {
      const page = await sharedContext.newPage()
      await registerConsentHandler(page)
      await use(page)
      // Never close this page: closing a fullscreen-capable page breaks fullscreen
      // for every later page in the persistent Chromium context.
    },
    { scope: 'worker', timeout: 120000 },
  ],

  context: async ({ sharedContext }, use) => {
    await use(sharedContext)
  },

  extension: [
    async ({ sharedExtension }, use) => {
      await use(sharedExtension)
    },
    { timeout: 60000 },
  ],

  // The tests of a worker share one browser, so Playwright's options for a new one have to be applied to its page.
  page: async ({ sharedPage, sharedExtension, colorScheme, forcedColors, reducedMotion, hasTouch }, use) => {
    await resetPage(sharedPage, sharedExtension)
    await sharedPage.emulateMedia({ colorScheme, forcedColors, reducedMotion })
    if (!hasTouch) return use(sharedPage)
    const devtools = await sharedPage.context().newCDPSession(sharedPage)
    await devtools.send('Emulation.setTouchEmulationEnabled', { enabled: true })
    await use(sharedPage)
    await devtools.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    await devtools.detach()
  },

  overlay: async ({ page }, use) => {
    await use(new ExtensionOverlay(page))
  },

  openPopupBehind: async ({ page, context, extension }, use) => {
    const tabs: Page[] = []
    await use(async () => {
      const tab = await context.newPage()
      tabs.push(tab)
      await tab.goto(extension.url('popup.html'))
      await page.bringToFront()
      return new Popup(tab)
    })
    for (const tab of tabs) await tab.close()
  },

  askPage: async ({ openPopupBehind }, use) => {
    const { page: popup } = await openPopupBehind()
    // The extension answers no other page than its popup. `null` where nobody answers: it has not started there.
    await use(request =>
      popup.evaluate(async request => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
        if (tab?.id === undefined) return null
        return chrome.tabs.sendMessage(tab.id, request, { frameId: 0 }).catch(() => null)
      }, request),
    )
  },

  _extensionDiagnostics: [
    async ({ page }, use, testInfo) => {
      const logs = observeBrowserLogs(page)
      try {
        await use(undefined)
      } finally {
        try {
          await attachFailureDiagnostics(page, testInfo, logs.counts)
        } finally {
          logs.dispose()
        }
      }
    },
    { auto: true },
  ],
})
