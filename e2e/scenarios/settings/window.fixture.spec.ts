import { expect, test } from '@e2e/fixtures'
import { type Box, boundsOf, centerOf, expectInside } from '@e2e/utils/bounds'
import type { Locator } from '@playwright/test'
import { DEFAULT_CHAT_SETTINGS } from '../../../shared/settings/migrateSettings'

// The frame around the settings: its header, its footer and the part that scrolls between them.
// The logic of the tabs, the history and the dialog is covered beside `YTDLiveChatSetting.tsx` and `Modal.tsx`.

const overflow = (element: Locator) => element.evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth)
const scrolled = (element: Locator) => element.evaluate(({ scrollTop }) => scrollTop)
const overlap = (one: Box, other: Box) =>
  one.x < other.x + other.width && other.x < one.x + one.width && one.y < other.y + other.height && other.y < one.y + one.height

for (const { language, name } of [
  { language: 'de', name: 'German' },
  { language: 'fr', name: 'French' },
  { language: 'ru', name: 'Russian' },
  { language: 'no', name: 'Norwegian' },
  { language: 'ar', name: 'Arabic' },
]) {
  test(`fits the long names of the tabs in ${name} in windows of every width`, async ({ page, openSettingsPage }) => {
    const settings = await openSettingsPage({ language })
    const labels = settings.header().locator('.ylc-setting-tab-label')
    const buttons = settings.header().locator('.ylc-setting-header-actions button')
    const links = settings.footer().getByRole('link')
    const rows = () =>
      settings
        .body()
        .locator('.ylc-row')
        .evaluateAll(found =>
          found.map(row => {
            const box = (part: string) => row.querySelector(part)?.getBoundingClientRect().toJSON() as DOMRect
            return [box('.ylc-row-label'), box('.ylc-row-action')] as const
          }),
        )
    await expect(labels).toHaveCount(2)
    await expect(buttons).toHaveCount(3)
    await expect(links).toHaveCount(3)
    for (const width of [320, 400, 430, 464, 640]) {
      await test.step(`${width} pixels`, async () => {
        await page.setViewportSize({ width, height: 420 })
        await expectInside(settings.panel(), { width, height: 420 })
        expect(await overflow(settings.panel()), 'the window does not scroll sideways').toBeLessThanOrEqual(1)
        expect(await overflow(settings.body()), 'the settings do not scroll sideways').toBe(0)
        for (const button of await buttons.all()) await expectInside(button, settings.header(), { tolerance: 1 })
        for (const link of await links.all()) await expectInside(link, settings.footer(), { tolerance: 1 })
        for (const [name, control] of await rows()) expect(overlap(name, control), 'the name of a setting under its control').toBe(false)
        for (const label of await labels.all()) {
          await expectInside(label, settings.header(), { tolerance: 1 })
          expect(await overflow(label), 'the name is not cut off').toBeLessThanOrEqual(1)
          // The words themselves, which can be wider than the element that holds them.
          const words = await label.evaluate(element => {
            const range = document.createRange()
            range.selectNodeContents(element)
            return range.getBoundingClientRect().toJSON() as DOMRect
          })
          for (const button of await buttons.all()) expect(overlap(words, await boundsOf(button)), 'words under a button').toBe(false)
        }
      })
    }
  })
}

test('has the direction of its own language, and leaves the one of YouTube alone', async ({ page, overlay, openOverlay }) => {
  const youtube = page.locator('html')
  await openOverlay({ language: 'ar', beforeFullscreen: () => youtube.evaluate(html => Object.assign(html, { lang: 'en', dir: 'ltr' })) })

  const settings = await overlay.openSettings()

  await expect(settings.panel()).toHaveAttribute('dir', 'rtl')
  await expect(overlay.settingsFrame().locator('html[lang="ar"][dir="rtl"]')).toBeAttached()
  await expect(settings.panel().locator('.ylc-color-value').first(), 'a color code reads from left to right').toHaveCSS('direction', 'ltr')
  await expect(page.locator('html[lang="en"][dir="ltr"]')).toBeAttached()
})

test('links to the reviews, the source and the donations', async ({ openSettingsPage }) => {
  const settings = await openSettingsPage()
  const links = settings.footer().getByRole('link')
  await expect(links.nth(0)).toHaveAttribute('href', /^https:\/\/chromewebstore\.google\.com\/detail\/.+\/reviews$/)
  await expect(links.nth(1)).toHaveAttribute('href', 'https://github.com/daichan132/Youtube-Live-Chat-Fullscreen')
  await expect(links.nth(2)).toHaveAttribute('href', 'https://ko-fi.com/daichan132')
})

test('names the icons in the header for the pointer and the keyboard, but not after a click', async ({ page, openSettingsPage }) => {
  const settings = await openSettingsPage()
  const help = (button: Locator) =>
    button.evaluate(element => {
      const { opacity, content } = getComputedStyle(element.parentElement as Element, '::after')
      return opacity === '1' ? content : null
    })
  const helpDelay = (button: Locator) =>
    button.evaluate(element => getComputedStyle(element.parentElement as Element, '::after').transitionDelay)
  const undo = settings.undo()
  await expect(undo).toBeDisabled()
  expect(await help(undo)).toBeNull()
  const { x, y } = await centerOf(undo)
  await page.mouse.move(x, y)
  await expect.poll(() => helpDelay(undo)).toBe('0.5s')
  await expect.poll(() => help(undo), 'also of a button that is not available').toContain('Undo style change')
  await page.mouse.move(2, 2)
  await expect.poll(() => help(undo)).toBeNull()

  await settings.settingsTab().focus()
  await page.keyboard.press('Tab')
  await expect(settings.closeButton()).toBeFocused()
  expect(await helpDelay(settings.closeButton())).toBe('0s')
  await expect.poll(() => help(settings.closeButton())).toContain('Close')

  await settings.switch('Show Usernames').click()
  await undo.click()
  await page.mouse.move(2, 2)
  await expect.poll(() => help(undo), 'a click leaves the focus, but no help').toBeNull()
})

test('keeps the header and the footer in place while the settings scroll', async ({ page, openSettingsPage }) => {
  const settings = await openSettingsPage()
  for (const window of [
    { width: 400, height: 300 },
    { width: 400, height: 720 },
    { width: 1280, height: 300 },
  ]) {
    await test.step(`${window.width}×${window.height}`, async () => {
      await page.setViewportSize(window)
      await settings.body().evaluate(body => body.scrollTo(0, 0))
      const fixed = [settings.header(), settings.footer(), settings.closeButton()]
      for (const part of fixed) await expectInside(part, window)
      const before = await Promise.all(fixed.map(boundsOf))
      await settings.body().hover()
      await page.mouse.wheel(0, 400)
      await expect.poll(() => scrolled(settings.body())).toBeGreaterThan(0)
      expect(await Promise.all(fixed.map(boundsOf))).toEqual(before)
    })
  }
})

test('shades the edges where more settings are hidden', async ({ page, openSettingsPage }) => {
  const settings = await openSettingsPage({ viewport: { width: 640, height: 620 } })
  const shaded = () =>
    settings.body().evaluate(body => ({
      above: getComputedStyle(body, '::before').opacity === '1',
      below: getComputedStyle(body, '::after').opacity === '1',
    }))
  await expect.poll(shaded).toEqual({ above: false, below: true })
  await settings.body().hover()
  await page.mouse.wheel(0, 200)
  await expect.poll(shaded).toEqual({ above: true, below: true })
  await page.mouse.wheel(0, 5000)
  await expect.poll(shaded).toEqual({ above: true, below: false })
  await page.setViewportSize({ width: 640, height: 1000 })
  await settings.presetsTab().click()
  await expect.poll(shaded, 'the whole list is visible').toEqual({ above: false, below: false })
})

test('returns to where each tab was scrolled', async ({ page, openSettingsPage }) => {
  const more = Array.from({ length: 8 }, (_, index) => ({
    kind: 'custom' as const,
    id: `more-${index}`,
    name: `Preset ${index}`,
    profile: DEFAULT_CHAT_SETTINGS.profile,
  }))
  const settings = await openSettingsPage({
    viewport: { width: 400, height: 300 },
    presets: [...DEFAULT_CHAT_SETTINGS.presets, ...more],
  })
  const scrollBy = async (distance: number) => {
    await settings.body().hover()
    await page.mouse.wheel(0, distance)
    await expect.poll(() => scrolled(settings.body())).toBe(distance)
  }
  await scrollBy(330)
  await settings.presetsTab().click()
  await expect.poll(() => scrolled(settings.body())).toBe(0)
  await scrollBy(120)
  await settings.settingsTab().click()
  await expect.poll(() => scrolled(settings.body())).toBe(330)
  await settings.presetsTab().click()
  await expect.poll(() => scrolled(settings.body())).toBe(120)
})

test('closes what is open inside it first with Escape, then itself, and stays in fullscreen', async ({
  page,
  scenario,
  overlay,
  openOverlay,
}) => {
  await openOverlay()
  const settings = await overlay.openSettings()
  await expect(settings.panel()).toBeFocused()

  await settings.color('Text Color').click()
  await settings.pickerSlider('Hue').focus()
  await page.keyboard.press('Escape')
  await expect(settings.colorPicker()).toHaveCount(0)
  await expect(settings.color('Text Color')).toBeFocused()

  await settings.font().click()
  await expect(settings.fontSearch()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(settings.fontSearch()).toHaveCount(0)
  await expect(settings.font()).toBeFocused()

  await settings.presetsTab().click()
  const { remove } = settings.preset('standard')
  await remove.click()
  await expect(settings.deletion().dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(settings.deletion().dialog).toHaveCount(0)
  await expect(remove).toBeFocused()

  await expect(settings.panel()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(overlay.settingsWindow()).toHaveCount(0)
  await expect(overlay.settingsButton()).toBeFocused()
  expect(await scenario.isFullscreen()).toBe(true)
})

test('closes with a click beside it, but not when a selection of text ends there', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ presets: [{ kind: 'custom', id: 'mine', name: 'My preset', profile: DEFAULT_CHAT_SETTINGS.profile }] })
  const settings = await overlay.openSettings()
  await settings.presetsTab().click()
  const name = settings.preset('mine').name
  const { x, y } = await centerOf(name)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(2, 2, { steps: 10 })
  await page.mouse.up()
  await expect(name).toBeFocused()
  await expect(settings.panel()).toBeVisible()
  await page.mouse.click(2, 2)
  await expect(overlay.settingsWindow()).toHaveCount(0)
})
