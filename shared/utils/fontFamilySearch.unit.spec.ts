import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { localeCodes, localeDisplayNames } from '@/shared/i18n/generated/localeMetadata'
import type { LocaleCode, TranslationKey } from '@/shared/i18n/generated/translationTypes'
import { ALLOWED_FONT_FAMILIES, normalizeFontFamily } from './fontFamilyPolicy'
import { createFontSearch } from './fontFamilySearch'
import { sampleCells } from './fontSamples'

const readLocale = (name: string): string[] =>
  JSON.parse(readFileSync(new URL(`../../public/locales/${name}.json`, import.meta.url), 'utf8'))
const keys = readLocale('_keys')
const searchIn = (code: LocaleCode) => {
  const messages = readLocale(code)
  const t = (key: TranslationKey) => messages[keys.indexOf(key)] ?? key
  return { search: createFontSearch(code, t), t }
}

describe('Localized font choices', () => {
  it('retains every canonical family once and offers usable native names and style keywords in every UI language', () => {
    const all = new Set(ALLOWED_FONT_FAMILIES)
    expect(all.size).toBe(ALLOWED_FONT_FAMILIES.length)
    for (const family of all) expect(normalizeFontFamily(family)).toBe(family)
    for (const code of localeCodes) {
      const { search, t } = searchIn(code)
      const [initial, ...choices] = search('')
      expect(initial?.value, code).toBe('')
      expect(new Set(choices.map(o => o.value)), code).toEqual(all)
      expect(
        choices.every(o => o.sample && o.maskPosition),
        code,
      ).toBe(true)
      const local = search(localeDisplayNames[code])
      expect(local.length, code).toBeGreaterThan(0)
      expect(local, code).toEqual(choices.slice(0, local.length))
      expect(
        local.every(o => o.sample === initial?.sample),
        code,
      ).toBe(true)
      for (const style of ['sans', 'serif', 'rounded', 'handwriting', 'mono'] as const) {
        const keyword = t(`content.setting.fontKeywords.${style}`)
        expect(search(keyword).length, `${code} ${keyword}`).toBeGreaterThan(0)
      }
    }
  })
  it('uses a different cell for each script and family, even when filtering', () => {
    const positions = new Set<string>()
    for (const code of localeCodes) {
      const options = searchIn(code).search('')
      for (const { maskPosition } of options) if (maskPosition) positions.add(maskPosition)
    }
    expect(positions.size).toBe(sampleCells.length)
    const { search } = searchIn('el')
    const greek = search('Roboto')[0]
    expect(greek).toMatchObject({ value: 'Roboto', sample: 'Ωω' })
    expect(search('Russian Roboto')[0]).toMatchObject({ value: 'Roboto', row: greek?.row, sample: 'Бб' })
    expect(search('Russian Roboto')[0]?.maskPosition).not.toBe(greek?.maskPosition)
    expect(search('Noto Sans JP')[0]?.sample).toBe('あア')
  })
  it.each([
    ['en', 'Japanese', 'Noto Sans JP', 'あア'],
    ['fr', 'japonais', 'Noto Sans JP', 'あア'],
    ['es_419', 'JAPONES', 'Noto Sans JP', 'あア'],
    ['hu', 'dán', 'Roboto', 'Aa'],
    ['ja', '韓国語', 'Noto Sans KR', '한글'],
    ['ko', '일본어', 'Noto Sans JP', 'あア'],
    ['zh_CN', '中文', 'Noto Sans SC', '汉字'],
    ['zh_TW', '中文', 'Noto Sans TC', '漢字'],
    ['zh_CN', '繁体中文', 'Noto Sans TC', '漢字'],
    ['en_GB', 'Simplified Chinese', 'Noto Sans SC', '汉字'],
    ['ar', 'اليابانية', 'Noto Sans JP', 'あア'],
    ['fa', 'فارسی', 'Vazirmatn', 'گپ'],
    ['vi', 'tiếng Việt', 'Roboto', 'Đđ'],
    ['hi', 'हिन्दी', 'Noto Sans Devanagari', 'अआ'],
  ] as const)('matches %s searches for %s', (code, input, value, sample) => {
    expect(searchIn(code).search(input)[0]).toMatchObject({ value, sample })
  })
  it('filters by a style, an alias or both a language and a style', () => {
    const { search } = searchIn('ja')
    expect(search('丸ゴシック').map(o => o.value)).toEqual(['Zen Maru Gothic', 'M PLUS Rounded 1c', 'Kosugi Maru'])
    expect(search('等幅').map(o => o.value)).toEqual(['M PLUS 1 Code'])
    expect(search('手書き').map(o => o.value)).toEqual(['Klee One', 'Yomogi'])
    expect(search('韓国語 明朝').map(o => o.value)).toEqual(['Noto Serif KR', 'Nanum Myeongjo'])
    expect(searchIn('ko').search('나눔명조')[0]?.value).toBe('Nanum Myeongjo')
    expect(searchIn('zh_TW').search('粉圓')[0]?.value).toBe('Huninn')
    expect(
      searchIn('ar')
        .search('نسخ')
        .map(o => o.value),
    ).toEqual(['Noto Naskh Arabic', 'Amiri'])
    expect(
      searchIn('en')
        .search('Japa')
        .map(o => o.value),
    ).toEqual(search('日本語').map(o => o.value))
    expect(search('Noto Sans JP')).toHaveLength(1)
    const rounded = searchIn('en').search('rounded')
    expect(rounded[0]?.value).toBe('Nunito')
    expect(rounded.map(option => option.value)).toContain('M PLUS Rounded 1c')
    expect(search('missing-family')).toEqual([])
  })
  it('keeps faces with incomplete alphabets selectable outside the recommended set', () => {
    const { search } = searchIn('tr')
    expect(search('Türkçe').map(o => o.value)).not.toContain('Lato')
    expect(search('Lato')[0]?.value).toBe('Lato')
    expect(search('English').map(o => o.value)).toContain('Lato')
  })
})
