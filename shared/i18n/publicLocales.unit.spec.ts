import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const assets = join(import.meta.dirname, 'assets')
const manifestLocales = join(import.meta.dirname, '../../public/_locales')
const englishFamily = new Set(['en', 'en_AU', 'en_GB', 'en_US'])

const readAsset = (file: string) =>
  JSON.parse(readFileSync(join(assets, file), 'utf8')) as {
    extensionName: string
    extensionDescription: string
    popup: { theme: string }
    content: { setting: { theme: string; themeMode: { system: string; light: string; dark: string } } }
  }

// locales:check covers file inventory and store:check covers source lengths.
// Check the output mapping independently of the compiler.
it('uses the authored name, localized description and theme labels in each manifest', () => {
  const englishDescription = readAsset('en.json').extensionDescription
  for (const file of readdirSync(assets).filter(name => name.endsWith('.json'))) {
    const locale = file.slice(0, -'.json'.length)
    const { extensionName, extensionDescription, popup, content } = readAsset(file)
    const { theme, themeMode } = content.setting
    if (!englishFamily.has(locale)) expect(extensionDescription, locale).not.toBe(englishDescription)
    const messages = JSON.parse(readFileSync(join(manifestLocales, locale, 'messages.json'), 'utf8'))
    expect(
      Object.keys(messages).filter(key => !/^[A-Za-z0-9_]+$/u.test(key)),
      locale,
    ).toEqual([])
    expect(messages, locale).toMatchObject({
      extensionName: { message: extensionName },
      extensionDescription: { message: extensionDescription },
      popup_theme: { message: popup.theme },
      content_setting_theme: { message: theme },
      content_setting_themeMode_system: { message: themeMode.system },
      content_setting_themeMode_light: { message: themeMode.light },
      content_setting_themeMode_dark: { message: themeMode.dark },
    })
  }
})
