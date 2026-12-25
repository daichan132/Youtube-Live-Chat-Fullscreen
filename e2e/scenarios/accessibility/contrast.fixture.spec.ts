import { expect, test } from '@e2e/fixtures'
import { decodePng, lowestContrast, luminance } from '@e2e/support/pixelMetrics'
import { contrastInside } from '@e2e/utils/styles'
import { APPEARANCE_NUMBER_LIMITS } from '../../../shared/settings/appearanceLimits'
import { DEFAULT_CHAT_PROFILE } from '../../../shared/settings/defaults'

// The marks and icons that say something without words. The contrast of the words is in `rules`, the one of the line
// around a control in `keyboard`.

test.use({ reducedMotion: 'reduce' })

for (const theme of ['light', 'dark'] as const) {
  test(`keeps the marks and icons of the controls clear in the ${theme} theme`, async ({ openPopupPage, openSettingsPage }) => {
    const popup = await openPopupPage({ theme })
    for (const on of [true, false]) {
      await popup.chat().setChecked(on)
      const state = on ? 'on' : 'off'
      await expect
        .poll(() => contrastInside(popup.chat(), 'background-color', '::before'), `a large switch, ${state}`)
        .toBeGreaterThanOrEqual(3)
    }

    const settings = await openSettingsPage({ theme })
    const small = settings.switch('Show Usernames')
    for (const on of [true, false]) {
      await small.setChecked(on)
      const state = on ? 'on' : 'off'
      await expect.poll(() => contrastInside(small, 'background-color', '::before'), `a small switch, ${state}`).toBeGreaterThanOrEqual(3)
    }
    for (const list of [settings.font(), settings.color('Text Color')]) {
      expect(await contrastInside(list, 'border-right-color', '::after'), `the arrow of ${list}`).toBeGreaterThanOrEqual(3)
    }

    await settings.presetsTab().click()
    await settings.undo().click()
    const { row, grip, remove } = settings.preset('standard')
    for (const icon of [grip, remove, row.locator('.ylc-preset-apply svg')]) {
      expect(await contrastInside(icon, 'color'), `${icon}`).toBeGreaterThanOrEqual(3)
    }
  })
}

test('shows in the picture of the popup whether the chat is on', async ({ page, openPopupPage }) => {
  const popup = await openPopupPage()
  const chat = page.locator('.ylc-chat-picture-panel')
  await expect(chat).toHaveCSS('opacity', '1')
  await popup.chat().click()
  await expect(chat).toHaveCSS('opacity', '0')
})

for (const language of ['en', 'ar']) {
  test(`shows dark and light messages in the sample of a transparent preset (${language})`, async ({ openSettingsPage }) => {
    // The largest text reaches furthest towards the dark corner of the picture.
    const appearance = {
      ...DEFAULT_CHAT_PROFILE.appearance,
      backgroundColor: { r: 255, g: 255, b: 255, a: 0 },
      fontSize: APPEARANCE_NUMBER_LIMITS.fontSize.max,
    }
    const settings = await openSettingsPage({
      language,
      presets: [{ kind: 'custom', id: 'clear', name: 'My style', profile: { ...DEFAULT_CHAT_PROFILE, appearance } }],
    })
    await settings.presetsTab().click()
    const sample = settings.preset('clear').row.locator('[data-ylc-preset-sample]')
    await expect(sample).toBeVisible()
    const messages = await sample.evaluate(element => {
      const { x, y } = element.getBoundingClientRect()
      return Array.from(element.querySelectorAll('circle, rect'), mark => {
        const box = mark.getBoundingClientRect()
        const [left, top] = [Math.floor(box.x - x), Math.floor(box.y - y)]
        return { x: left, y: top, width: Math.ceil(box.right - x) - left, height: Math.ceil(box.bottom - y) - top }
      })
    })
    expect(messages).toHaveLength(9)
    // The messages are so small that their own pixels are mostly blurred edges, so what lies behind them is judged.
    await sample.locator('svg').evaluate(element => element.setAttribute('visibility', 'hidden'))
    const behind = decodePng(await sample.screenshot({ animations: 'disabled' }))
    for (const place of messages) {
      expect(lowestContrast(behind, place, luminance(0, 0, 0)), 'black').toBeGreaterThanOrEqual(4)
      expect(lowestContrast(behind, place, luminance(255, 255, 255)), 'white').toBeGreaterThanOrEqual(4)
    }
  })
}
