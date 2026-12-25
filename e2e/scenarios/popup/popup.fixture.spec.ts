import { expect, test } from '@e2e/fixtures'
import { boundsOf } from '@e2e/utils/bounds'
import { savedValue, saveLanguage } from '@e2e/utils/storageHelper'
import { expectStyles } from '@e2e/utils/styles'
import { localeCodes } from '../../../shared/i18n/generated/localeMetadata'
import { ENABLED_STORAGE_KEY, LOCALE_STORAGE_KEY, THEME_STORAGE_KEY } from '../../../shared/settings/storageKeys'

// The toolbar popup as the browser lays it out and saves it. What each control does, also when saving or loading
// a language fails, is covered beside the components and in `localeFallback.dom.spec.ts`.

const RIGHT_TO_LEFT = ['ar', 'fa', 'he', 'ur']

test('remembers every choice for the next time', async ({ page, extension, openPopupPage }) => {
  const popup = await openPopupPage()
  await expect(popup.chat()).toBeChecked()
  await popup.chat().click()
  await popup.theme('Auto').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(popup.theme('Dark')).toBeChecked()
  await popup.language().selectOption('ja')
  await expect.poll(() => savedValue(extension, ENABLED_STORAGE_KEY)).toBe(false)
  await expect.poll(() => savedValue(extension, THEME_STORAGE_KEY)).toBe('dark')
  await expect.poll(() => savedValue(extension, LOCALE_STORAGE_KEY)).toBe('ja')

  await page.reload()

  await expect(popup.language()).toHaveValue('ja')
  await expect(page.getByRole('switch')).not.toBeChecked()
  await expect(page.getByRole('radio', { name: 'ダーク', exact: true })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-ylc-theme', 'dark')
})

for (const width of [450, 320]) {
  test(`shows whole words and no cut-off text in every language, ${width} pixels wide`, async ({ page, extension, openPopupPage }) => {
    const popup = await openPopupPage({ viewport: { width, height: 650 } })
    const problems: Record<string, unknown> = {}
    for (const locale of localeCodes) {
      const language = locale.replaceAll('_', '-')
      await saveLanguage(extension, locale)
      await expect(page.locator('html')).toHaveAttribute('lang', language)
      await expect(page.locator('html')).toHaveAttribute('dir', RIGHT_TO_LEFT.includes(locale) ? 'rtl' : 'ltr')
      const found = await popup.card().evaluate((card, language) => {
        const { left, right } = card.getBoundingClientRect()
        const texts = [...card.querySelectorAll('p, span')].flatMap(element =>
          [...element.childNodes].filter((node): node is Text => node instanceof Text && node.data.trim() !== ''),
        )
        const broken: string[] = []
        for (const text of texts) {
          for (const { index, segment, isWordLike } of new Intl.Segmenter(language, { granularity: 'word' }).segment(text.data)) {
            // Fonts for other scripts vary too much in width between systems to compare.
            if (!isWordLike || !/^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{M}]+$/u.test(segment)) continue
            const range = document.createRange()
            range.setStart(text, index)
            range.setEnd(text, index + segment.length)
            const lines = new Set([...range.getClientRects()].filter(({ width }) => width > 0).map(({ top }) => Math.round(top)))
            if (lines.size > 1) broken.push(segment)
          }
        }
        const outside = [...card.querySelectorAll('a, button, select, label, p, span')]
          .filter(element => {
            const box = element.getBoundingClientRect()
            return box.width > 0 && (box.left < left - 1 || box.right > right + 1)
          })
          .map(element => element.textContent)
        const sideways = document.documentElement.scrollWidth - window.innerWidth
        return broken.length || outside.length || sideways > 0 ? { broken, outside, sideways } : null
      }, language)
      if (found) problems[locale] = found
    }
    expect(problems).toEqual({})
  })
}

test('breaks lines between words in Japanese and Korean', async ({ page, extension, openPopupPage }) => {
  await openPopupPage()
  for (const { locale, wordBreak } of [
    { locale: 'ko', wordBreak: 'keep-all' },
    { locale: 'ja', wordBreak: 'auto-phrase' },
  ]) {
    await saveLanguage(extension, locale)
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await expect(page.locator('.ylc-support-message')).toHaveCSS('word-break', wordBreak)
  }
})

test('names its buttons and links in words, with room for a finger', async ({ page, openPopupPage }) => {
  await openPopupPage()
  for (const width of [450, 320]) {
    await page.setViewportSize({ width, height: 650 })
    for (const name of ['Export', 'Import', 'Firefox edition', 'Write a review', 'Star on GitHub']) {
      const control = page.locator('a, button').filter({ has: page.getByText(name, { exact: true }) })
      await expect(control.getByText(name, { exact: true })).toBeVisible()
      const bounds = await boundsOf(control)
      expect(Math.min(bounds.width, bounds.height), `${name} at ${width} pixels`).toBeGreaterThanOrEqual(44)
    }
  }
  const address = (name: string) => page.getByRole('link', { name, exact: true }).getAttribute('href')
  expect(await address('Firefox edition')).toBe('https://addons.mozilla.org/firefox/addon/youtube-live-chat-fullscreen/')
  expect(await address('Write a review')).toMatch(/^https:\/\/chromewebstore\.google\.com\/detail\/.+\/reviews$/)
  expect(await address('Star on GitHub')).toBe('https://github.com/daichan132/Youtube-Live-Chat-Fullscreen')
  await expect(page.locator('a[href="https://ko-fi.com/daichan132"]')).toBeVisible()
})

test('uses one typeface, also in the controls and dialogs that browsers give their own', async ({
  page,
  openPopupPage,
  openSettingsPage,
}) => {
  const popup = await openPopupPage()
  const typeface = await page
    .locator('.ylc-row-title')
    .first()
    .evaluate(element => getComputedStyle(element).fontFamily)
  expect(typeface).toContain('Roboto')
  await expectStyles(page, 'font-family', typeface, ['.ylc-popup-action', '.ylc-theme-select', '.ylc-support-action'])
  await popup.chooseBackup({ version: 2, globalSetting: {}, chatSettings: {} })
  await expectStyles(page, 'font-family', typeface, ['[role="dialog"] h2', '[role="dialog"] p', '[role="dialog"] button'])

  const settings = await openSettingsPage()
  await settings.presetsTab().click()
  await expectStyles(page, 'font-family', typeface, ['[role="tab"]', '.ylc-preset-name', '.ylc-preset-apply', '[data-ylc-add-preset]'])
  await settings.preset('standard').remove.click()
  await expect(settings.deletion().dialog).toBeVisible()
  await expectStyles(page, 'font-family', typeface, ['[role="dialog"] h3', '[role="dialog"] p', '[role="dialog"] button'])
})
