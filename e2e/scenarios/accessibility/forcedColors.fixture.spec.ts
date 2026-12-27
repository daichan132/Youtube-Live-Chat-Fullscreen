import { expect, test } from '@e2e/fixtures'
import { contrastInside } from '@e2e/utils/styles'

// With "forced colors", the viewer's own few colors replace those of every page. What was told by a color alone would
// disappear. The line around the control in use is covered in `keyboard`.

test.use({ forcedColors: 'active', reducedMotion: 'reduce' })

test('still shows the colors that are being chosen', async ({ page, openSettingsPage }) => {
  const settings = await openSettingsPage({ appearance: { fontColor: { r: 200, g: 40, b: 90, a: 1 } } })
  const swatch = settings.color('Text Color').locator('.ylc-color-swatch-fill')
  await expect(swatch).toHaveCSS('background-color', 'rgb(200, 40, 90)')
  await settings.color('Text Color').click()
  for (const part of ['plane', 'hue', 'alpha-gradient']) {
    await expect(settings.colorPicker().locator(`.ylc-color-${part}`)).toHaveCSS('background-image', /gradient/)
  }

  await page.keyboard.press('Escape')
  await settings.presetsTab().click()
  await expect(page.locator('[data-ylc-preset-sample]').first()).toHaveCSS('forced-color-adjust', 'none')
})

test('still shows what is chosen', async ({ page, openPopupPage, openSettingsPage }) => {
  const popup = await openPopupPage({ theme: 'dark' })
  const option = (name: string) => page.locator('label').filter({ hasText: name })
  await expect(option('Dark')).toHaveCSS('outline-style', 'solid')
  await expect(option('Light')).toHaveCSS('outline-style', 'none')
  await popup.chat().setChecked(true)
  expect(await contrastInside(popup.chat(), 'background-color', '::before')).toBeGreaterThan(3)
  await popup.chat().setChecked(false)
  expect(await contrastInside(popup.chat(), 'background-color', '::before')).toBeGreaterThan(3)

  const settings = await openSettingsPage()
  await expect(settings.settingsTab()).toHaveCSS('outline-style', 'solid')
  await expect(settings.presetsTab()).toHaveCSS('outline-style', 'none')
  await settings.presetsTab().click()
  await expect(settings.preset('standard').apply).toHaveCSS('outline-style', 'solid')
  await expect(settings.preset('dark').apply).toHaveCSS('outline-style', 'none')
})
