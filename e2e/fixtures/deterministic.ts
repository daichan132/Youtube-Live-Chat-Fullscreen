import { DETERMINISTIC_PROJECT_NAMES } from '@e2e/config/projectNames'
import type { Extension } from '@e2e/support/extension/extensionIdentity'
import { saveLanguage } from '@e2e/utils/storageHelper'
import type { BrowserContext, Page } from '@playwright/test'

export const isDeterministicProject = (projectName: string) =>
  DETERMINISTIC_PROJECT_NAMES.includes(projectName as (typeof DETERMINISTIC_PROJECT_NAMES)[number])

export const blockExternalNetwork = (context: BrowserContext) => context.route(/^https?:\/\//, route => route.abort('blockedbyclient'))

/** All tests of a worker share one page. Each starts from a fresh install in English, in a window of the usual size. */
export const resetPage = async (page: Page, extension: Extension) => {
  await extension.storage.clear()
  await page.unrouteAll({ behavior: 'wait' })
  await page.evaluate(async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
  })
  await page.goto('about:blank', { waitUntil: 'domcontentloaded', timeout: 10000 })
  await page.setViewportSize({ width: 1280, height: 720 })
  await extension.storage.clear()
  await saveLanguage(extension, 'en')
  await page.bringToFront()
}
