import { expect, test } from '@e2e/fixtures'
import { boundsOf, expectInside } from '@e2e/utils/bounds'
import type { Page } from '@playwright/test'

// On a touch screen, every control is at least 44 pixels wide and high.

test.use({ hasTouch: true, reducedMotion: 'reduce' })

// The themes in the popup are only 36 pixels high and the tabs in a narrow window 40, because the rules for these
// places win over the one for touch screens.
const KNOWN = '[type="radio"], [role="tab"]'

/** The controls that are smaller, with their sizes. A label is a part of its control. */
const tooSmall = async (page: Page) => {
  const controls = page
    .locator(`:is(button, a, select, input:not([type="file"]), [role="slider"], [role="option"]):not(${KNOWN})`)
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
