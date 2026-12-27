import { expect, test } from '@e2e/fixtures'
import { decodePng, edgeEnergy } from '@e2e/support/pixelMetrics'
import { boundsOf, expectInside } from '@e2e/utils/bounds'
import { setRangeWithKeyboard } from '@e2e/utils/rangeInput'
import { savedAppearance, saveLanguage } from '@e2e/utils/storageHelper'

// The color picker and the list of fonts, where the browser decides: what Tab reaches next, what fits
// in the window, and what Undo does in a text field. The rest is covered beside the components.

test('goes through a color picker with Tab, which closes it behind itself', async ({ page, openSettingsPage }) => {
  const settings = await openSettingsPage()
  const goThrough = async () => {
    await expect(settings.colorPicker()).toHaveCount(1)
    for (const name of ['Color', 'Hue', 'Alpha'] as const) {
      await page.keyboard.press('Tab')
      await expect(settings.pickerSlider(name)).toBeFocused()
      await expect(settings.pickerSlider(name)).toHaveCSS('outline-style', 'solid')
    }
    await page.keyboard.press('Tab')
    await expect(settings.colorPicker()).toHaveCount(0)
  }
  await settings.color('Background Color').click()
  await goThrough()
  await expect(settings.slider('Blur')).toBeFocused()

  await page.keyboard.press('Tab')
  await expect(settings.color('Text Color')).toBeFocused()
  await page.keyboard.press('Enter')
  await goThrough()
  await expect(settings.color('Member Name Color')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(settings.colorPicker()).toHaveCount(1)
})

test('saves the opacity at the clicked position, including after the picker reopens', async ({ page, extension, openSettingsPage }) => {
  const settings = await openSettingsPage()
  const trigger = settings.color('Text Color')
  for (const opacity of [0.25, 0.75]) {
    await trigger.click()
    const track = settings.pickerSlider('Alpha')
    const { width, height } = await boundsOf(track)
    await track.click({ position: { x: width * opacity, y: height / 2 } })
    await page.keyboard.press('Escape')
    await expect(settings.colorPicker()).toHaveCount(0)
    await expect.poll(async () => (await savedAppearance(extension))?.profile.appearance.fontColor.a).toBeCloseTo(opacity, 2)
  }
})

test('shows the hue and opacity while adjusting them by pointer and keyboard', async ({ openSettingsPage }) => {
  const settings = await openSettingsPage({ appearance: { fontColor: { r: 255, g: 0, b: 0, a: 0.64 } } })
  await settings.color('Text Color').click()
  const picker = settings.colorPicker()
  const hue = settings.pickerSlider('Hue')
  const alpha = settings.pickerSlider('Alpha')
  await expect(picker.getByText('0°', { exact: true })).toBeVisible()
  await expect(picker.getByText('64%', { exact: true })).toBeVisible()

  // The area above the visible strip also responds to a press.
  const { width, height } = await boundsOf(hue)
  expect(height).toBeGreaterThanOrEqual(32)
  await hue.click({ position: { x: width / 2, y: 3 } })
  await expect(picker.getByText('180°', { exact: true })).toBeVisible()
  await picker.getByText('180°', { exact: true }).click()
  await expect(hue).toBeFocused()
  await alpha.press('ArrowRight')
  await expect(picker.getByText('69%', { exact: true })).toBeVisible()
  await expect(settings.color('Text Color')).toHaveAccessibleName('Text Color #00FFFF · 69%')
})

test('previews an opacity drag outside the picker and undoes the whole drag in one step', async ({ page, extension, openSettingsPage }) => {
  const settings = await openSettingsPage({ appearance: { fontColor: { r: 31, g: 129, b: 212, a: 0.6 } } })
  const savedAlpha = async () => (await savedAppearance(extension))?.profile.appearance.fontColor.a
  const trigger = settings.color('Text Color')
  await trigger.click()
  const track = settings.pickerSlider('Alpha')
  await track.scrollIntoViewIfNeeded()
  const { x, y, width, height } = await boundsOf(track)
  await page.mouse.move(x + width / 4, y + height / 2)
  await page.mouse.down()
  try {
    await expect(track).toHaveAttribute('aria-valuenow', '25')
    await page.mouse.move(x + width + 30, y, { steps: 5 })
    await expect(track).toHaveAttribute('aria-valuenow', '100')
    await page.mouse.move(x + (3 * width) / 4, y + height + 30, { steps: 5 })
    await expect(trigger).toHaveAccessibleName('Text Color #1F81D4 · 75%')
    expect(await savedAlpha()).toBe(0.6)
  } finally {
    await page.mouse.up()
  }
  await expect.poll(savedAlpha).toBe(0.75)
  await page.keyboard.press('Escape')
  await settings.undo().click()
  await expect.poll(savedAlpha).toBe(0.6)
  await expect(settings.undo()).toBeDisabled()
  await settings.redo().click()
  await expect.poll(savedAlpha).toBe(0.75)
})

test('keeps every color picker and its trigger between the header and footer in a narrow window', async ({ page, openSettingsPage }) => {
  const window = { width: 320, height: 420 }
  const settings = await openSettingsPage({ viewport: window })
  for (const name of ['Background Color', 'Text Color', 'Member Name Color'] as const) {
    await settings.color(name).click()
    await expectInside(settings.colorPicker(), settings.body())
    await expectInside(settings.color(name), settings.body())
    await page.keyboard.press('Escape')
    await expect(settings.colorPicker()).toHaveCount(0)
  }
})

test('paints samples without contacting Google Fonts while browsing and searching', async ({ page, extension, openSettingsPage }) => {
  const settings = await openSettingsPage()
  const requests: string[] = []
  page.on('request', request => {
    const { hostname } = new URL(request.url())
    if (hostname === 'fonts.googleapis.com' || hostname === 'fonts.gstatic.com') requests.push(hostname)
  })
  await settings.font().click()
  const fonts = settings.fonts().getByRole('option')
  const total = await fonts.count()
  const search = settings.fontSearch()
  for (const [query, name] of [
    ['Roboto', 'Roboto'],
    ['明朝', 'Shippori Mincho'],
  ] as const) {
    await search.fill(query)
    await expect(settings.body().getByText(`${await fonts.count()} / ${total}`, { exact: true })).toBeVisible()
    const sample = settings.fonts().getByRole('option', { name, exact: true }).locator('.ylc-font-sample')
    const image = decodePng(await sample.screenshot({ animations: 'disabled' }))
    expect(edgeEnergy(image, { x: 0, y: 0, width: image.width, height: image.height }), name).toBeGreaterThan(5)
  }
  expect(requests).toEqual([])
  await settings.fonts().getByRole('option', { name: 'Shippori Mincho' }).click()
  await expect.poll(async () => (await savedAppearance(extension))?.profile.appearance.fontFamily).toBe('Shippori Mincho')
})

test('switches font suggestions and search examples with the display language and keeps the saved choice', async ({
  page,
  extension,
  openSettingsPage,
}) => {
  const settings = await openSettingsPage({ appearance: { fontFamily: null } })
  const savedFont = async () => (await savedAppearance(extension))?.profile.appearance.fontFamily
  const trigger = settings.body().locator('[data-ylc-font-combobox-trigger]')
  await trigger.click()
  const search = settings.body().getByRole('combobox')
  const options = settings.fonts().getByRole('option')
  await expect(search).toBeFocused()
  await search.fill('Japanese')
  await expect(options.first()).toHaveText('Noto Sans JP')
  await search.clear()
  for (const [language, hint, family, sample] of [
    ['zh_CN', '黑体', 'Noto Sans SC', '汉字'],
    ['zh_TW', '明體', 'Noto Sans TC', '漢字'],
    ['ar', 'نسخ', 'Noto Sans Arabic', 'أب'],
    ['ko', '명조', 'Noto Sans KR', '한글'],
  ] as const) {
    await saveLanguage(extension, language)
    await expect(search).toHaveAttribute('placeholder', new RegExp(hint))
    await expect(options.nth(1)).toHaveText(family)
    const glyph = options.nth(1).locator('.ylc-font-sample')
    await expect(glyph).toHaveAttribute('data-sample', sample)
    const image = decodePng(await glyph.screenshot({ animations: 'disabled' }))
    expect(edgeEnergy(image, { x: 0, y: 0, width: image.width, height: image.height }), family).toBeGreaterThan(5)
    await expect(search).toBeFocused()
  }
  expect(await savedFont()).toBeNull()
  await search.fill('명조')
  await expect(options).toHaveText(['Noto Serif KR', 'Nanum Myeongjo'])
  await page.keyboard.press('Enter')
  await expect.poll(savedFont).toBe('Noto Serif KR')
  await saveLanguage(extension, 'en')
  await expect(settings.font()).toHaveText('Noto Serif KR')
  await settings.font().click()
  await expect(settings.fonts().getByRole('option', { selected: true })).toHaveText('Noto Serif KR')
  await page.keyboard.press('Escape')
  await settings.undo().click()
  await expect.poll(savedFont).toBeNull()
})

for (const window of [
  { width: 1280, height: 720 },
  { width: 400, height: 300 },
]) {
  test(`keeps the font chosen with the arrow keys in view, in a window of ${window.width}×${window.height}`, async ({
    page,
    openSettingsPage,
  }) => {
    const settings = await openSettingsPage({ viewport: window, appearance: { fontFamily: 'Roboto' } })
    await settings.font().click()
    await expect(settings.fontSearch()).toBeFocused()
    await expectInside(page.locator('[data-ylc-font-combobox-menu]'), settings.body(), { tolerance: 1 })
    const fonts = settings.fonts().getByRole('option')
    const expectChosen = async (index: number) => {
      const font = fonts.nth(index)
      await expect(settings.fontSearch()).toHaveAttribute('aria-activedescendant', (await font.getAttribute('id')) ?? 'missing')
      await expectInside(font, settings.fonts(), { tolerance: 1 })
    }
    const count = await fonts.count()
    await expect(fonts.nth(1)).toHaveText('Roboto')
    for (let step = 0; step < 12; step++) await page.keyboard.press('ArrowDown')
    await expectChosen(13)
    for (let step = 0; step < 13; step++) await page.keyboard.press('ArrowUp')
    await expectChosen(0)
    await page.keyboard.press('ArrowUp')
    await expectChosen(count - 1)
    await page.keyboard.press('ArrowDown')
    await expectChosen(0)
  })
}

test('shows the whole font search hint in a tall, narrow window', async ({ openSettingsPage }) => {
  for (const language of ['ja', 'el']) {
    const settings = await openSettingsPage({ language, viewport: { width: 320, height: 582 } })
    await settings.body().locator('[data-ylc-font-combobox-trigger]').click()
    const remaining = await settings
      .body()
      .getByRole('combobox')
      .evaluate(input => {
        const context = document.createElement('canvas').getContext('2d')
        if (!context || !(input instanceof HTMLInputElement)) throw new Error('Cannot measure the search hint')
        const style = getComputedStyle(input, '::placeholder')
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        return input.clientWidth - context.measureText(input.placeholder).width
      })
    expect(remaining, language).toBeGreaterThanOrEqual(0)
  }
})

test('keeps the active font in view when the window shrinks and the search is cleared', async ({ page, openSettingsPage }) => {
  const settings = await openSettingsPage({ viewport: { width: 1024, height: 768 }, appearance: { fontFamily: 'M PLUS Rounded 1c' } })
  await settings.font().click()
  const fonts = settings.fonts()
  const search = settings.fontSearch()
  await expect(search).toBeFocused()
  for (const family of ['Hina Mincho', 'M PLUS Rounded 1c', 'Zen Kaku Gothic New']) {
    await expectInside(fonts.getByRole('option', { name: family }), fonts)
  }
  await search.press('ArrowDown')
  await page.setViewportSize({ width: 400, height: 300 })
  await expectInside(settings.font(), settings.body(), { tolerance: 1 })
  await expectInside(fonts, settings.body(), { tolerance: 1 })
  await expectInside(fonts.getByRole('option', { name: 'Zen Kaku Gothic New' }), fonts)
  await search.fill('zzz')
  await expect(fonts).toHaveCount(0)
  await search.clear()
  await expectInside(fonts.getByRole('option', { selected: true }), fonts)
  await expect(search).toBeFocused()
})

test('undoes typing in the search and a change of style separately', async ({ page, openSettingsPage }) => {
  const settings = await openSettingsPage({ appearance: { fontSize: 13 } })
  const size = settings.slider('Text Size')
  await setRangeWithKeyboard(size, 14)
  await settings.font().click()
  await expect(settings.fontSearch()).toBeFocused()
  await page.keyboard.type('Roboto')
  await page.keyboard.press('ControlOrMeta+Z')
  await expect(settings.fontSearch()).not.toHaveValue('Roboto')
  await expect(size).toHaveValue('14')
  await page.keyboard.press('Escape')
  await size.focus()
  await page.keyboard.press('ControlOrMeta+Z')
  await expect(size).toHaveValue('13')
})

test('finishes a word that an input method is still composing before it chooses a font', async ({ page, extension, openSettingsPage }) => {
  const settings = await openSettingsPage({ appearance: { fontFamily: 'Roboto' } })
  const savedFont = async () => (await savedAppearance(extension))?.profile.appearance.fontFamily
  await settings.font().click()
  await expect(settings.fontSearch()).toBeFocused()
  const keyboard = await page.context().newCDPSession(page)
  await keyboard.send('Input.imeSetComposition', { text: 'Roboto Slab', selectionStart: 11, selectionEnd: 11 })
  await expect(settings.fonts().getByRole('option', { name: 'Roboto Slab', exact: true })).toBeVisible()

  await page.keyboard.press('Enter')
  await expect(settings.fontSearch()).toBeVisible()
  expect(await savedFont()).toBe('Roboto')

  await keyboard.send('Input.insertText', { text: 'Roboto Slab' })
  await page.keyboard.press('Enter')
  await expect(settings.fontSearch()).toHaveCount(0)
  await expect(settings.font()).toHaveText('Roboto Slab')
  await expect.poll(savedFont).toBe('Roboto Slab')
  await keyboard.detach()
})
