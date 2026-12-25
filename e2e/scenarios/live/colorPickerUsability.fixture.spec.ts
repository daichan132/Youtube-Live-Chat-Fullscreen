import { type Extension, expect, test } from '@e2e/fixtures'
import { ExtensionOverlay } from '@e2e/pages/ExtensionOverlay'
import { YouTubeScenario } from '@e2e/support/youtubeScenario'
import { waitForFramePointerTarget } from '@e2e/utils/actions'
import { patchOverlayStore } from '@e2e/utils/storageHelper'
import type { Locator, Page } from '@playwright/test'
import type { ChatProfile } from '../../../shared/settings/model'
import { APPEARANCE_STORAGE_KEY, LOCALE_STORAGE_KEY } from '../../../shared/settings/storageKeys'

const tabTo = async (page: Page, target: Locator) => {
  for (let index = 0; index < 12; index += 1) {
    await page.keyboard.press('Tab')
    if (await target.evaluate(element => element === document.activeElement)) return
  }
  await expect(target).toBeFocused()
}

const readBackground = async (extension: Extension) => {
  const raw = await extension.storage.get([APPEARANCE_STORAGE_KEY])
  const entry = raw[APPEARANCE_STORAGE_KEY] as { value?: { profile?: ChatProfile } } | undefined
  if (!entry?.value?.profile) throw new Error('Expected persisted appearance settings')
  return entry.value.profile.appearance.backgroundColor
}

test.describe('color picker focus usability', { tag: '@fixture' }, () => {
  test.beforeEach(async ({ page, extension }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await extension.storage.set({ [LOCALE_STORAGE_KEY]: { schemaVersion: 1, writerId: 'color-focus', value: 'en' } })
    await patchOverlayStore(extension, {
      profile: { appearance: { backgroundColor: { r: 10, g: 20, b: 30, a: 0.4 }, membershipNameColor: { mode: 'youtube-default' } } },
    })
    await page.goto(extension.url('settings.html'))
    await expect(page.getByRole('button', { name: 'Background Color' })).toBeVisible()
  })

  test.afterEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
  })

  for (const exit of ['Escape', 'Shift+Tab'] as const) {
    test(`closes the font list locally on ${exit} after focus returns to its trigger`, async ({ page, extension }) => {
      const before = (await extension.storage.get(APPEARANCE_STORAGE_KEY))[APPEARANCE_STORAGE_KEY]
      const scenario = new YouTubeScenario(page)
      await scenario.load({
        video: { id: 'font-menu-focus', title: 'Font menu focus fixture', mode: 'live' },
        page: { chatContainer: 'present', chatDimensions: 'standard' },
        fullscreen: false,
        chat: { mode: 'live', native: { state: 'absent' }, response: 'playable' },
      })
      await scenario.enterFullscreen()
      const overlay = new ExtensionOverlay(page)
      await overlay.expectChatLoaded({ timeout: 12000 })
      await overlay.revealControls()
      await page.locator('[data-ylc-settings-btn]').click()
      const frame = page.frameLocator('[data-ylc-settings-frame]')
      const font = frame.getByRole('button', { name: 'Font' })
      await waitForFramePointerTarget(font)
      await font.click()
      const search = frame.getByRole('combobox', { name: 'Search fonts', exact: true })
      await expect(search).toBeFocused()
      await page.keyboard.type('Noto')
      await page.keyboard.press('Shift+Tab')
      await expect(font).toBeFocused()
      await expect(search).toBeVisible()

      await page.keyboard.press(exit)

      await expect(page.locator('[data-ylc-settings-frame]')).toHaveCount(1)
      await expect(search).toHaveCount(0)
      await expect(exit === 'Escape' ? font : frame.getByRole('button', { name: 'Member Name Color' })).toBeFocused()
      await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true)
      expect((await extension.storage.get(APPEARANCE_STORAGE_KEY))[APPEARANCE_STORAGE_KEY]).toEqual(before)
      await frame.getByRole('button', { name: 'Close', exact: true }).click()
      await scenario.exitFullscreen()
      await overlay.expectOverlayRemoved()
    })
  }

  test('keeps internal sliders open and replaces the active picker through real Tab and Enter', async ({ page }, testInfo) => {
    const background = page.getByRole('button', { name: 'Background Color' })
    const text = page.getByRole('button', { name: 'Text Color' })
    const membership = page.getByRole('button', { name: 'Member Name Color' })
    const picker = page.getByRole('dialog', { name: 'Color picker', exact: true })
    await background.click()
    for (const name of ['Color', 'Hue', 'Alpha']) {
      await page.keyboard.press('Tab')
      await expect(picker.getByRole('slider', { name, exact: true })).toBeFocused()
      await expect(picker).toHaveCount(1)
      await expect(background).toHaveAttribute('aria-expanded', 'true')
    }

    await page.keyboard.press('Tab')
    await expect(page.getByRole('slider', { name: 'Blur', exact: true })).toBeFocused()
    await expect(picker).toHaveCount(0)
    await expect(background).toHaveAttribute('aria-expanded', 'false')
    await tabTo(page, text)
    await page.keyboard.press('Enter')
    await expect(picker).toHaveCount(1)
    await expect(text).toHaveAttribute('aria-expanded', 'true')
    await tabTo(page, membership)
    await expect(picker).toHaveCount(0)
    await page.keyboard.press('Enter')
    await expect(picker).toHaveCount(1)
    await expect(membership).toHaveAttribute('aria-expanded', 'true')
    await expect(text).toHaveAttribute('aria-expanded', 'false')
    await testInfo.attach('single-color-picker', { body: await page.screenshot(), contentType: 'image/png' })
  })

  test('closes a picker while Tab continues to Font without stealing focus', async ({ page }) => {
    const background = page.getByRole('button', { name: 'Background Color' })
    const font = page.getByRole('button', { name: 'Font' })
    await background.click()

    await tabTo(page, font)

    await expect(page.getByRole('dialog', { name: 'Color picker', exact: true })).toHaveCount(0)
    await expect(background).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('combobox', { name: 'Search fonts', exact: true })).toBeFocused()
    await expect(page.getByRole('dialog', { name: 'Color picker', exact: true })).toHaveCount(0)
  })

  test('focuses a pointer-opened picker when the browser does not focus buttons on click', async ({ page }) => {
    const background = page.getByRole('button', { name: 'Background Color' })
    const font = page.getByRole('button', { name: 'Font' })
    const picker = page.getByRole('dialog', { name: 'Color picker', exact: true })
    await font.focus()
    // Emulate the native no-focus-on-click behavior while still using real input.
    await background.evaluate(element => element.addEventListener('mousedown', event => event.preventDefault(), { once: true }))
    await background.click()

    await expect(background).toBeFocused()
    await expect(picker).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(picker).toHaveCount(0)
    await expect(background).toBeFocused()
    await expect(page.locator('.ylc-setting-panel')).toBeVisible()
  })

  test('finishes a held color gesture once on focus exit and keeps Escape local to the reopened picker', async ({ page, extension }) => {
    const background = page.getByRole('button', { name: 'Background Color' })
    const picker = page.getByRole('dialog', { name: 'Color picker', exact: true })
    await background.click()
    await tabTo(page, picker.getByRole('slider', { name: 'Alpha', exact: true }))
    let held = false
    try {
      await page.keyboard.down('ArrowRight')
      held = true
      await expect(picker.getByRole('slider', { name: 'Alpha', exact: true })).toHaveAttribute('aria-valuenow', '45')
      expect((await readBackground(extension)).a).toBe(0.4)
      await page.keyboard.press('Tab')
      await expect(page.getByRole('slider', { name: 'Blur', exact: true })).toBeFocused()
      await expect(picker).toHaveCount(0)
      await page.keyboard.up('ArrowRight')
      held = false
      await expect.poll(async () => (await readBackground(extension)).a).toBe(0.45)
    } finally {
      if (held) await page.keyboard.up('ArrowRight')
    }
    const undo = page.getByRole('button', { name: 'Undo style change', exact: true })
    await undo.click()
    await expect.poll(async () => (await readBackground(extension)).a).toBe(0.4)
    await expect(undo).toBeDisabled()

    await background.click()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Escape')
    await expect(picker).toHaveCount(0)
    await expect(background).toBeFocused()
    await expect(page.locator('.ylc-setting-panel')).toBeVisible()
    await expect(undo).toBeDisabled()
  })
})
