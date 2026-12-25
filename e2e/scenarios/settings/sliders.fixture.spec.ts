import { expect, test } from '@e2e/fixtures'
import { boundsOf, expectInside } from '@e2e/utils/bounds'
import { setRangeWithKeyboard } from '@e2e/utils/rangeInput'
import { savedAppearance } from '@e2e/utils/storageHelper'

// The browser's own sliders: it decides what a held key does and where the thumb is.
// Which edits make one step of Undo is covered beside `YLCNumberSlider.tsx`.

const SLIDERS = [
  { name: 'Text Size', key: 'fontSize', from: 13, to: 16, spoken: '16px', most: 40 },
  { name: 'Text Shadow', key: 'textShadow', from: 0, to: 3, spoken: '3%', most: 100 },
  { name: 'Blur', key: 'blur', from: 0, to: 3, spoken: '3px', most: 20 },
  { name: 'Message Spacing', key: 'spacing', from: 0, to: 3, spoken: '3px', most: 40 },
] as const

test('changes with a held key in one step of Undo, and keeps its value', async ({ page, extension, openSettingsPage }) => {
  const settings = await openSettingsPage({ appearance: { fontSize: 13, textShadow: 0, blur: 0, spacing: 0 } })
  for (const { name, from, to, spoken } of SLIDERS) {
    const slider = settings.slider(name)
    await setRangeWithKeyboard(slider, to)
    await expect(slider).toHaveAttribute('aria-valuetext', spoken)
    await settings.undo().click()
    await expect(slider).toHaveValue(String(from))
    await expect(settings.undo(), name).toBeDisabled()
  }
  for (const { name } of SLIDERS) await settings.slider(name).press('End')
  await expect
    .poll(async () => {
      const appearance = (await savedAppearance(extension))?.profile.appearance
      return SLIDERS.map(({ key }) => appearance?.[key])
    })
    .toEqual(SLIDERS.map(({ most }) => most))
  await page.reload()
  for (const { name, most } of SLIDERS) await expect(settings.slider(name)).toHaveValue(String(most))
})

for (const { language, end } of [
  { language: 'en', end: 'right' },
  { language: 'ar', end: 'left' },
]) {
  test(`shows the value above the thumb only while a key is held, with the largest at the ${end} in "${language}"`, async ({
    page,
    openSettingsPage,
  }) => {
    const settings = await openSettingsPage({ language })
    // Blur, beside the background color, comes before the text size.
    const slider = settings.body().getByRole('slider').nth(1)
    const value = settings.sliderValue()
    await slider.hover()
    await slider.focus()
    await expect(value).toHaveCount(0)
    for (const { key, text, side } of [
      { key: 'End', text: '40px', side: end },
      { key: 'Home', text: '10px', side: end === 'right' ? 'left' : 'right' },
    ]) {
      await page.keyboard.down(key)
      await expect(value).toHaveText(text)
      const track = await boundsOf(slider)
      const bubble = await boundsOf(value)
      const thumb = { x: side === 'right' ? track.x + track.width - 8 : track.x + 8, top: track.y + track.height / 2 - 8 }
      expect(Math.abs(bubble.x + bubble.width / 2 - thumb.x)).toBeLessThanOrEqual(2)
      expect(bubble.y + bubble.height).toBeLessThanOrEqual(thumb.top)
      await expectInside(value, { width: 1280, height: 720 })
      await page.keyboard.up(key)
      await expect(value).toHaveCount(0)
    }
    await page.keyboard.down('ArrowUp')
    await expect(value).toHaveText('11px')
    await page.keyboard.press('Tab')
    await expect(value, 'the viewer went on while the key was held').toHaveCount(0)
    await page.keyboard.up('ArrowUp')
  })
}

test('lines up with the font field, without a number beside it, and works in a small window', async ({ page, openSettingsPage }) => {
  const settings = await openSettingsPage()
  const field = await boundsOf(settings.font())
  expect(field.width).toBeGreaterThanOrEqual(170)
  for (const { name } of SLIDERS) {
    const slider = settings.slider(name)
    await slider.scrollIntoViewIfNeeded()
    const { x, width } = await boundsOf(slider)
    expect(Math.abs(x - field.x), name).toBeLessThanOrEqual(1)
    expect(Math.abs(width - field.width), name).toBeLessThanOrEqual(1)
    await expect(slider.locator('..')).toHaveText('')
  }
  const window = { width: 400, height: 300 }
  await page.setViewportSize(window)
  const slider = settings.slider('Text Size')
  await slider.scrollIntoViewIfNeeded()
  await expectInside(slider, window)
  await setRangeWithKeyboard(slider, 18)
  await expect(slider).toHaveValue('18')
})
