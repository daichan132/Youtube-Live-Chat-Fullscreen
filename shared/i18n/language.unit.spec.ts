import { describe, expect, it } from 'vitest'
import { localeCodes } from './generated/localeMetadata'
import { resolveLanguageCode } from './language'

describe('resolveLanguageCode', () => {
  it('recognizes every bundled locale across tag separators and casing', () => {
    for (const code of localeCodes) {
      const variants = [code, code.replace('_', '-')].flatMap(tag => [tag, tag.toLowerCase(), tag.toUpperCase()])
      for (const input of new Set(variants)) expect(resolveLanguageCode(input), input).toBe(code)
    }
  })

  it('falls back to base language when region is unsupported', () => {
    expect(resolveLanguageCode('fr-CA')).toBe('fr')
  })

  it('falls back to a regional variant when only regional variants exist', () => {
    expect(resolveLanguageCode('pt')).toBe('pt_BR')
  })

  it('falls back to English for missing or unsupported languages', () => {
    expect(resolveLanguageCode()).toBe('en')
    expect(resolveLanguageCode(null)).toBe('en')
    expect(resolveLanguageCode('xx-YY')).toBe('en')
  })

  it('falls back safely when Intl rejects a malformed tag', () => {
    expect(resolveLanguageCode('zh_Hant_BAD!')).toBe('zh_TW')
    expect(resolveLanguageCode('_')).toBe('en')
  })

  // Browser tags without an exact bundle exercise alias, script and regional fallback rules.
  it.each([
    ['nb', 'no'],
    ['nb-NO', 'no'],
    ['nn', 'no'],
    ['iw', 'he'],
    ['in', 'id'],
    ['tl', 'fil'],
    ['mo', 'ro'],
    ['sh', 'sr'],
    ['zh-HK', 'zh_TW'],
    ['zh-MO', 'zh_TW'],
    ['zh-Hant', 'zh_TW'],
    ['zh-Hant-HK', 'zh_TW'],
    ['zh-Hans', 'zh_CN'],
    ['zh-SG', 'zh_CN'],
    ['zh', 'zh_CN'],
    ['es-ES', 'es'],
    ['es-GQ', 'es'],
    ['es-MX', 'es_419'],
    ['es-AR', 'es_419'],
    ['es-CO', 'es_419'],
    ['es-US', 'es_419'],
    ['pt-AO', 'pt_PT'],
    ['pt-MZ', 'pt_PT'],
    ['en-NZ', 'en_GB'],
    ['en-IE', 'en_GB'],
    ['en-ZA', 'en_GB'],
    ['en-CA', 'en'],
  ])('maps the browser code %s onto the bundled locale %s', (input, expected) => {
    expect(resolveLanguageCode(input)).toBe(expected)
  })

  it('does not reach Object.prototype for tags that name its members', () => {
    expect(resolveLanguageCode('toString')).toBe('en')
    expect(resolveLanguageCode('constructor')).toBe('en')
  })
})
