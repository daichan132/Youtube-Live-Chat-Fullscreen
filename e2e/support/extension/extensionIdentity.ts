import type { BrowserContext } from '@playwright/test'

export type ExtensionStorage = {
  get(keys?: string | string[] | null): Promise<Record<string, unknown>>
  set(items: Record<string, unknown>): Promise<void>
  clear(): Promise<void>
}

export type Extension = {
  id: string
  url: (path: string) => string
  storage: ExtensionStorage
}

/**
 * Finds the loaded extension and opens its manifest in the first tab. Every page of an extension can reach
 * its storage, and this one runs no code of its own. The tab stays open behind the page under test: a tab
 * that opens in front for each look at the storage would take the focus and a held pointer away from it.
 */
export const resolveExtension = async (context: BrowserContext): Promise<Extension> => {
  const page = context.pages()[0] ?? (await context.newPage())
  await page.goto('chrome://extensions', { waitUntil: 'domcontentloaded', timeout: 20000 })
  const found = await page.waitForFunction(
    () =>
      document
        .querySelector('extensions-manager')
        ?.shadowRoot?.querySelector('extensions-item-list')
        ?.shadowRoot?.querySelector('extensions-item')?.id,
    undefined,
    { timeout: 20000 },
  )
  const id = await found.jsonValue()
  if (!id) throw new Error('Chrome lists no extension.')
  const url = (path: string) => `chrome-extension://${id}/${path}`
  await page.goto(url('manifest.json'))
  return {
    id,
    url,
    storage: {
      get: (keys = null) => page.evaluate(keys => chrome.storage.local.get(keys), keys),
      set: items => page.evaluate(items => chrome.storage.local.set(items), items),
      clear: () => page.evaluate(() => chrome.storage.local.clear()),
    },
  }
}
