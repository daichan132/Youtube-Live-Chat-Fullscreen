import { expect, test } from '@e2e/fixtures'
import { boundsOf, expectInside } from '@e2e/utils/bounds'
import type { Page } from '@playwright/test'

// On a touch screen, every control is at least 44 pixels wide and high.

test.use({ touchScreen: true, reducedMotion: 'reduce' })

/** The controls that are smaller, with their sizes. A label is a part of its control. */
const tooSmall = async (page: Page) => {
  const controls = page
    .locator(':is(button, a, select, input:not([type="file"]), [role="slider"], [role="option"])')
    .filter({ visible: true })
  expect(await controls.count()).toBeGreaterThan(5)
  return controls.evaluateAll(found =>
    found.flatMap(control => {
      const target = control.closest('label') ?? control
      const { width, height } = target.getBoundingClientRect()
      const name = control.getAttribute('aria-label') ?? target.textContent
      return width >= 44 && height >= 44 ? [] : [`${name}: ${width} × ${height}`]
    }),
  )
}

test('has room for a finger in the popup and in the settings', async ({ page, openPopupPage, openSettingsPage }) => {
  const popup = await openPopupPage()
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
  await popup.failToSave()
  await popup.chat().click()
  await expect(popup.saveError()).toBeVisible()
  expect(await tooSmall(page), 'the popup').toEqual([])

  const settings = await openSettingsPage()
  expect(await tooSmall(page), 'the settings').toEqual([])
  await settings.font().click()
  await expect(settings.fontSearch()).toBeFocused()
  expect(await tooSmall(page), 'the fonts').toEqual([])
  await page.keyboard.press('Escape')
  await settings.color('Background Color').click()
  await expect(settings.colorPicker()).toBeVisible()
  expect(await tooSmall(page), 'the color picker').toEqual([])
})

test('keeps the selected font and a full touch target visible above a wrapped footer', async ({ openSettingsPage }) => {
  const settings = await openSettingsPage({
    viewport: { width: 320, height: 420 },
    language: 'ja',
    appearance: { fontFamily: 'M PLUS Rounded 1c' },
  })
  const trigger = settings.body().getByRole('button', { name: /M PLUS Rounded 1c/ })
  await trigger.tap()
  await expectInside(trigger, settings.body())
  await expectInside(settings.fonts(), settings.body())
  const current = settings.fonts().getByRole('option', { selected: true })
  await expectInside(current, settings.fonts())
  expect((await boundsOf(current)).height).toBeGreaterThanOrEqual(44)
  await settings.body().getByRole('combobox').fill('しっぽり')
  const result = settings.fonts().getByRole('option', { name: 'Shippori Mincho' })
  await expectInside(result, settings.fonts())
  await result.tap()
  await expect(settings.body().getByRole('button', { name: /Shippori Mincho/ })).toBeVisible()
})

test('keeps the member color, reset button and opacity control usable in a short window', async ({ openSettingsPage }) => {
  const settings = await openSettingsPage({
    viewport: { width: 320, height: 420 },
    appearance: { membershipNameColor: { mode: 'custom', value: { r: 15, g: 157, b: 88, a: 0.71 } } },
  })
  const trigger = settings.color('Member Name Color')
  const reset = settings.body().getByRole('button', { name: 'Reset to default color' })
  await trigger.tap()
  await expectInside(settings.colorPicker(), settings.body(), { tolerance: 1 })
  await expectInside(trigger, settings.body(), { tolerance: 1 })
  await expectInside(reset, settings.body(), { tolerance: 1 })
  const code = trigger.getByText('#0F9D58 · 71%', { exact: true })
  expect(await code.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  const alpha = settings.pickerSlider('Alpha')
  const { width, height } = await boundsOf(alpha)
  expect(height).toBeGreaterThanOrEqual(44)
  await alpha.tap({ position: { x: width / 2, y: height / 2 } })
  await expect(trigger).toHaveAccessibleName('Member Name Color #0F9D58 · 50%')
  await reset.tap()
  await expect(trigger).toHaveAccessibleName('Member Name Color #0F9D58')
  await expect(reset).toBeDisabled()
})

test('has room for a finger in the controls over the video', async ({ overlay, openOverlay }) => {
  await openOverlay({ layout: { x: 400, y: 200, width: 400, height: 400 } })
  await overlay.openPlacement()
  for (const button of await overlay.controls().or(overlay.placementPanel()).getByRole('button').all()) {
    const { width, height } = await boundsOf(button)
    expect(Math.min(width, height), `${button}`).toBeGreaterThanOrEqual(44)
  }
})

for (const language of ['uk', 'de', 'ar']) {
  test(`keeps the larger buttons of a preset inside its row in a narrow window (${language})`, async ({ page, openSettingsPage }) => {
    const settings = await openSettingsPage({ language, viewport: { width: 320, height: 640 } })
    await settings.presetsTab().click()
    expect(await tooSmall(page)).toEqual([])
    for (const row of await settings.presets().all()) {
      for (const button of await row.getByRole('button').all()) await expectInside(button, row)
    }
  })
}
