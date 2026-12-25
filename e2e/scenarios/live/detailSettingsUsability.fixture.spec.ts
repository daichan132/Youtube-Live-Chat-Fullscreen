import { expect, test } from '@e2e/fixtures'
import { ExtensionOverlay } from '@e2e/pages/ExtensionOverlay'
import { YouTubeScenario, type YouTubeScenarioState } from '@e2e/support/youtubeScenario'
import { setRangeWithKeyboard } from '@e2e/utils/rangeInput'
import { patchOverlayStore } from '@e2e/utils/storageHelper'
import type { Locator } from '@playwright/test'
import { DEFAULT_CHAT_SETTINGS } from '../../../shared/settings/migrateSettings'
import { LOCALE_STORAGE_KEY } from '../../../shared/settings/storageKeys'

const scenarioState = {
  video: { id: 'localized-settings-header', title: 'Localized settings header fixture', mode: 'live' },
  page: { chatContainer: 'present', chatDimensions: 'standard' },
  fullscreen: false,
  chat: { mode: 'live', native: { state: 'absent' }, response: 'playable' },
} satisfies YouTubeScenarioState

const expectInside = async (element: Locator, container: Locator) => {
  const [inner, outer] = await Promise.all([element.boundingBox(), container.boundingBox()])
  expect(inner).not.toBeNull()
  expect(outer).not.toBeNull()
  if (!inner || !outer) throw new Error('Expected rendered settings controls')
  expect(inner.x).toBeGreaterThanOrEqual(outer.x - 1)
  expect(inner.y).toBeGreaterThanOrEqual(outer.y - 1)
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 1)
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height + 1)
}

test.describe('localized settings header and independent tab scrolling', { tag: '@fixture' }, () => {
  test.afterEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
  })

  for (const locale of ['de', 'fr', 'ru']) {
    for (const width of [320, 400]) {
      test(`keeps tabs, history and close usable in ${locale} at ${width}px`, async ({ page, extension }, testInfo) => {
        await page.setViewportSize({ width, height: 420 })
        await extension.storage.set({ [LOCALE_STORAGE_KEY]: { schemaVersion: 1, writerId: 'detail-settings', value: locale } })
        await patchOverlayStore(extension, {
          profile: { appearance: { fontSize: 13 }, display: { contentMode: 'full-chat', idleVisibility: 'always-visible' } },
          geometry: { reference: 'player', rect: { x: 0.05, y: 0.1, width: 0.65, height: 0.5 }, pinned: true },
        })
        const scenario = new YouTubeScenario(page)
        await scenario.load(scenarioState)
        await scenario.enterFullscreen()
        const overlay = new ExtensionOverlay(page)
        await overlay.expectChatLoaded({ timeout: 12000 })
        await overlay.frame().hover({ force: true })
        await expect(page.locator('[data-ylc-settings-btn]')).toBeVisible()
        await page.locator('[data-ylc-settings-btn]').click()
        const settingsFrame = overlay.settingsFrame()
        const panel = settingsFrame.locator('.ylc-setting-panel')
        const header = panel.locator('header')
        const footer = panel.locator('footer')
        const footerLinks = footer.getByRole('link')
        await expect(footerLinks).toHaveCount(3)
        await expect(footerLinks.nth(0)).toHaveAttribute('href', /chromewebstore\.google\.com\/.*\/reviews/)
        await expect(footerLinks.nth(1)).toHaveAttribute('href', /github\.com\/daichan132/)
        await expect(footerLinks.nth(2)).toHaveAttribute('href', 'https://ko-fi.com/daichan132')
        for (const link of await footerLinks.all()) await expectInside(link, panel)
        const tabs = settingsFrame.getByRole('tab')
        const undo = header.locator('.ylc-setting-history-button').nth(0)
        const redo = header.locator('.ylc-setting-history-button').nth(1)
        const close = settingsFrame.locator('[data-ylc-setting-close-button]')
        await expect(tabs).toHaveCount(2)
        for (const control of [tabs.nth(0), tabs.nth(1), undo, redo, close]) await expectInside(control, header)
        const actionsBounds = await header.locator('.ylc-setting-header-actions').boundingBox()
        const tabsBounds = await header.getByRole('tablist').boundingBox()
        if (!actionsBounds || !tabsBounds) throw new Error('Expected both rows of the compact header')
        expect(actionsBounds.y + actionsBounds.height).toBeLessThanOrEqual(tabsBounds.y - 2)
        const bounds = await panel.boundingBox()
        expect(bounds).not.toBeNull()
        if (!bounds) throw new Error('Expected rendered settings panel')
        expect(bounds.x).toBeGreaterThanOrEqual(0)
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
        expect(await panel.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1)
        for (const label of await tabs.locator('.ylc-setting-tab-label').all()) {
          expect(await label.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1)
        }

        await tabs.nth(0).click()
        await page.keyboard.press('ArrowRight')
        await expect(tabs.nth(1)).toBeFocused()
        await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
        await page.keyboard.press('ArrowLeft')
        await expect(tabs.nth(0)).toBeFocused()
        // Blur, beside the background color, precedes the text size slider.
        const fontSize = settingsFrame.getByRole('slider').nth(1)
        await setRangeWithKeyboard(fontSize, 18)
        await expect(undo).toBeEnabled()
        await tabs.nth(0).click()
        await page.keyboard.press('Tab')
        await expect(undo).toBeFocused()
        await undo.click()
        await expect(fontSize).toHaveValue('13')
        await expect(redo).toBeEnabled()
        await redo.click()
        await expect(fontSize).toHaveValue('18')
        await testInfo.attach(`settings-header-${locale}-${width}`, { body: await page.screenshot(), contentType: 'image/png' })
        await close.click()
        await expect(page.locator('iframe[data-ylc-settings-frame]')).toHaveCount(0)
      })
    }
  }

  for (const locale of ['de', 'no']) {
    test(`keeps long ${locale} tab names clear of the actions on their shared row`, async ({ page, extension }) => {
      await extension.storage.set({ [LOCALE_STORAGE_KEY]: { schemaVersion: 1, writerId: 'detail-settings', value: locale } })
      for (const width of [430, 464, 640]) {
        await page.setViewportSize({ width, height: 620 })
        await page.goto(extension.url('settings.html'))
        await expect(page.getByRole('tab')).toHaveCount(2)
        const { tabName, undo } = await page.locator('.ylc-theme-setting-header').evaluate(header => {
          const name = document.createRange()
          name.selectNodeContents(Array.from(header.querySelectorAll('.ylc-setting-tab-label')).at(-1) as Element)
          const button = header.querySelector('.ylc-setting-history-button') as Element
          return { tabName: name.getBoundingClientRect().toJSON(), undo: button.getBoundingClientRect().toJSON() } as {
            tabName: DOMRect
            undo: DOMRect
          }
        })
        expect(undo.top, `one row at ${width}px`).toBeLessThan(tabName.bottom)
        expect(undo.left, `clear at ${width}px`).toBeGreaterThanOrEqual(tabName.right)
      }
    })
  }

  test('names icon-only header actions on real hover and keyboard focus', async ({ page, extension }, testInfo) => {
    await extension.storage.set({ [LOCALE_STORAGE_KEY]: { schemaVersion: 1, writerId: 'detail-settings', value: 'en' } })
    await page.setViewportSize({ width: 640, height: 620 })
    await page.goto(extension.url('settings.html'))
    const help = (button: Locator) =>
      button.evaluate(element => {
        const style = getComputedStyle(element.parentElement as HTMLElement, '::after')
        return { shown: style.opacity === '1', text: style.content }
      })
    const undo = page.getByRole('button', { name: 'Undo style change', exact: true })
    const close = page.getByRole('button', { name: 'Close', exact: true })
    await expect(undo).toBeDisabled()
    expect((await help(undo)).shown).toBe(false)

    // A disabled action still explains itself to a real pointer.
    const bounds = await undo.boundingBox()
    if (!bounds) throw new Error('Expected a visible Undo action')
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
    await expect.poll(() => help(undo)).toMatchObject({ shown: true, text: expect.stringContaining('Undo style change') })
    await testInfo.attach('header-help-hover', { body: await page.screenshot(), contentType: 'image/png' })
    await page.mouse.move(2, 2)
    await expect.poll(async () => (await help(undo)).shown).toBe(false)

    await page.getByRole('tab', { name: 'Settings', exact: true }).click()
    await page.mouse.move(2, 2)
    await page.keyboard.press('Tab')
    await expect(close).toBeFocused()
    await expect.poll(() => help(close)).toMatchObject({ shown: true, text: expect.stringContaining('Close') })
    await testInfo.attach('header-help-focus', { body: await page.screenshot(), contentType: 'image/png' })
    expect(await page.locator('.ylc-setting-panel').evaluate(panel => panel.scrollWidth - panel.clientWidth)).toBeLessThanOrEqual(1)

    // Focus left behind by a click must not keep help over the controls below.
    await page.getByRole('switch', { name: 'Show Usernames', exact: true }).click()
    await undo.click()
    await page.mouse.move(2, 2)
    await expect.poll(async () => (await help(undo)).shown).toBe(false)
  })

  test('shades only the edges that still hide settings', async ({ page, extension }, testInfo) => {
    await page.setViewportSize({ width: 640, height: 620 })
    await page.goto(extension.url('settings.html'))
    const body = page.getByRole('tabpanel')
    const shaded = () =>
      body.evaluate(element => ({
        top: getComputedStyle(element, '::before').opacity === '1',
        bottom: getComputedStyle(element, '::after').opacity === '1',
      }))
    await expect.poll(shaded).toEqual({ top: false, bottom: true })
    await testInfo.attach('settings-more-below', { body: await page.screenshot(), contentType: 'image/png' })
    await body.hover()
    await page.mouse.wheel(0, 200)
    await expect.poll(shaded).toEqual({ top: true, bottom: true })
    await page.mouse.wheel(0, 5000)
    await expect.poll(shaded).toEqual({ top: true, bottom: false })

    // Nothing is hidden once the whole list fits.
    await page.setViewportSize({ width: 640, height: 1000 })
    await page.getByRole('tab', { name: 'Presets', exact: true }).click()
    await expect.poll(shaded).toEqual({ top: false, bottom: false })
  })

  test('restores separate Settings and Presets positions after real wheel scrolling', async ({ page, extension }, testInfo) => {
    await page.setViewportSize({ width: 400, height: 300 })
    await extension.storage.set({ [LOCALE_STORAGE_KEY]: { schemaVersion: 1, writerId: 'detail-settings', value: 'en' } })
    await patchOverlayStore(extension, {
      presets: [
        ...DEFAULT_CHAT_SETTINGS.presets,
        ...Array.from({ length: 8 }, (_, index) => ({
          kind: 'custom' as const,
          id: `scroll-profile-${index}`,
          name: `Scroll profile ${index + 1}`,
          profile: DEFAULT_CHAT_SETTINGS.profile,
        })),
      ],
    })
    await page.goto(extension.url('settings.html'))
    const content = page.getByRole('tabpanel')
    const settings = page.getByRole('tab', { name: 'Settings', exact: true })
    const presets = page.getByRole('tab', { name: 'Presets', exact: true })
    await expect(settings).toHaveAttribute('aria-selected', 'true')
    expect(await content.evaluate(element => element.scrollHeight - element.clientHeight)).toBeGreaterThan(330)
    await content.hover()
    await page.mouse.wheel(0, 330)
    await expect.poll(() => content.evaluate(element => element.scrollTop)).toBe(330)
    await presets.click()
    await expect(content).toHaveAttribute('aria-labelledby', 'ylc-tab-preset')
    await expect.poll(() => content.evaluate(element => element.scrollTop)).toBe(0)
    await testInfo.attach('presets-first-visit-top', { body: await page.screenshot(), contentType: 'image/png' })

    await content.hover()
    await page.mouse.wheel(0, 120)
    await expect.poll(() => content.evaluate(element => element.scrollTop)).toBe(120)
    await settings.click()
    await expect(content).toHaveAttribute('aria-labelledby', 'ylc-tab-setting')
    await expect.poll(() => content.evaluate(element => element.scrollTop)).toBe(330)
    await testInfo.attach('settings-restored-scroll', { body: await page.screenshot(), contentType: 'image/png' })
    await presets.click()
    await expect.poll(() => content.evaluate(element => element.scrollTop)).toBe(120)
    await testInfo.attach('presets-restored-scroll', { body: await page.screenshot(), contentType: 'image/png' })
  })
})
