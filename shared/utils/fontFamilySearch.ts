import { localeCodes, localeDisplayNames } from '@/shared/i18n/generated/localeMetadata'
import type { LocaleCode, TranslationKey } from '@/shared/i18n/generated/translationTypes'
import { ALLOWED_FONT_FAMILIES, FONT_FAMILIES, type FontFamily } from './fontFamilyPolicy'
import { type FontSampleKey, fontSamples, sampleCells, sampleColumns } from './fontSamples'

const nativeNames: Partial<Record<FontFamily, string>> = {
  'Noto Sans JP': 'Noto ゴシック',
  'Zen Maru Gothic': 'Zen 丸ゴシック',
  'LINE Seed JP': 'ラインシード ゴシック',
  'M PLUS 1p': 'M+ 1p ゴシック',
  'M PLUS 1 Code': 'M+ 1 Code 等幅',
  'BIZ UDPGothic': 'BIZ UDPゴシック',
  'Noto Serif JP': 'Noto 明朝',
  'Shippori Mincho': 'しっぽり明朝',
  'Zen Old Mincho': 'Zen オールド明朝',
  'BIZ UDMincho': 'BIZ UD明朝',
  'Sawarabi Mincho': 'さわらび明朝',
  'Hina Mincho': 'ひな明朝',
  'M PLUS Rounded 1c': 'M+ 丸ゴシック',
  'Zen Kaku Gothic New': 'Zen 角ゴシック New',
  'Klee One': 'クレー One 手書き',
  'Kosugi Maru': '小杉丸ゴシック',
  'Sawarabi Gothic': 'さわらびゴシック',
  Yomogi: 'よもぎ 手書き',
  'Dela Gothic One': 'デラゴシック One',
  DotGothic16: 'ドットゴシック16',
  'RocknRoll One': 'ロックンロール One',
  'Mochiy Pop One': 'モッチーポップ One',
  'Noto Sans SC': 'Noto 黑体',
  'Noto Serif SC': 'Noto 宋体',
  'Ma Shan Zheng': '马善政 毛笔',
  'ZCOOL XiaoWei': '站酷小薇',
  'Noto Sans TC': 'Noto 黑體',
  'Noto Serif TC': 'Noto 明體 宋體',
  Huninn: '粉圓 圓體',
  'LXGW WenKai TC': '霞鶩文楷 楷體',
  'Noto Sans KR': 'Noto 고딕 본고딕',
  'Noto Serif KR': 'Noto 명조 본명조',
  'Gowun Dodum': '고운돋움',
  'Nanum Gothic': '나눔고딕',
  'Nanum Myeongjo': '나눔명조',
  Gaegu: '개구',
  'Noto Naskh Arabic': 'نسخ نَسْخ',
  Cairo: 'القاهرة كايرو',
  Amiri: 'أميري نسخ',
  Vazirmatn: 'وزیرمتن',
  Sarabun: 'สารบรรณ',
  Mukta: 'मुक्ता',
}

const rounded = new Set<FontFamily>(['Quicksand', 'Nunito', 'Zen Maru Gothic', 'M PLUS Rounded 1c', 'Kosugi Maru', 'Huninn', 'Gowun Dodum'])
const handwriting = new Set<FontFamily>(['Dancing Script', 'Pacifico', 'Klee One', 'Yomogi', 'Gaegu', 'Ma Shan Zheng', 'LXGW WenKai TC'])
const mono = new Set<FontFamily>(['Inconsolata', 'Source Code Pro', 'JetBrains Mono', 'Fira Code', 'M PLUS 1 Code'])
const serif = new Set<FontFamily>(['Merriweather', 'Roboto Slab', 'Playfair Display', 'Nanum Myeongjo', 'Amiri', 'Noto Naskh Arabic'])

const fontStyle = (family: FontFamily) => {
  if (family.startsWith('Noto Serif') || family.endsWith('Mincho') || serif.has(family)) return 'serif'
  if (mono.has(family)) return 'mono'
  if (handwriting.has(family)) return 'handwriting'
  return family === 'Lobster' ? 'display' : 'sans'
}

type Style = 'serif' | 'sans' | 'mono' | 'handwriting' | 'rounded'
const englishStyles = new Map<string, Style>([
  ['sans', 'sans'],
  ['sansserif', 'sans'],
  ['serif', 'serif'],
  ['rounded', 'rounded'],
  ['handwriting', 'handwriting'],
  ['mono', 'mono'],
  ['monospace', 'mono'],
])

// Preserve the marks in scripts such as Devanagari, while accepting "japones" for "japonés".
const normalize = (value: string) =>
  value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .replace(/[\s-]+/g, '')

const sampleKey = (locale: LocaleCode): FontSampleKey => {
  if (locale === 'ru' || locale === 'bg') return 'cyrillic'
  return Object.hasOwn(fontSamples, locale) ? (locale as FontSampleKey) : 'latin'
}

// Some Latin faces are missing letters from these alphabets.
const preferredFamilies = (locale: LocaleCode): readonly FontFamily[] => {
  const key = sampleKey(locale)
  if (key !== 'latin') return fontSamples[key].families
  return FONT_FAMILIES.latin.filter(family => {
    if (family === 'Lato') return !['cs', 'hr', 'hu', 'lt', 'lv', 'ro', 'sk', 'sl', 'tr'].includes(locale)
    if (family === 'Atkinson Hyperlegible') return locale !== 'sk' && locale !== 'tr'
    return true
  })
}

const languageIndex = (locale: LocaleCode) => {
  const languages = new Map<string, LocaleCode[]>()
  const names = [new Intl.DisplayNames('en', { type: 'language' })]
  if (locale !== 'en') names.push(new Intl.DisplayNames(locale.replace('_', '-'), { type: 'language' }))
  for (const code of localeCodes) {
    const tag = code.replace('_', '-')
    const language = code === 'zh_CN' ? 'zh-Hans' : code === 'zh_TW' ? 'zh-Hant' : (tag.split('-')[0] ?? tag)
    languages.set(normalize(localeDisplayNames[code]), [code])
    for (const display of names) {
      languages.set(normalize(display.of(language) ?? language), [code])
      if (tag !== language) languages.set(normalize(display.of(tag) ?? tag), [code])
    }
  }
  for (const term of ['日文', '日語', '日语', 'ஜப்பானியம்']) languages.set(term, ['ja'])
  for (const term of ['한글', 'ハングル']) languages.set(term, ['ko'])
  for (const term of ['简体', '簡體', '简体中文', '簡體中文', '簡体字', 'Simplified Chinese']) languages.set(normalize(term), ['zh_CN'])
  for (const term of ['繁體', '繁体', '繁體中文', '繁体中文', '繁体字', 'Traditional Chinese']) languages.set(normalize(term), ['zh_TW'])
  for (const term of ['中文', '汉语', '漢語', ...names.map(display => display.of('zh') ?? 'Chinese')]) {
    languages.set(normalize(term), locale === 'zh_TW' ? ['zh_TW', 'zh_CN'] : ['zh_CN', 'zh_TW'])
  }
  return languages
}

const rows = Math.ceil(sampleCells.length / sampleColumns)
const samples = new Map(
  sampleCells.map(({ key, family, text }, index) => [
    `${key}:${family}`,
    {
      sample: text,
      maskPosition: `${((index % sampleColumns) * 100) / (sampleColumns - 1)}% ${(Math.floor(index / sampleColumns) * 100) / (rows - 1)}%`,
    },
  ]),
)

// Keep option IDs and fallback samples tied to the family, independent of list order.
const families = Object.entries(FONT_FAMILIES)
  .flatMap(([primary, group]) => group.map(value => ({ value, primary })))
  .map(({ value, primary }, row) => ({
    value,
    label: value,
    row,
    style: fontStyle(value),
    name: normalize(value),
    native: normalize(nativeNames[value] ?? ''),
    fallback: samples.get(`${primary}:${value}`),
  }))

const optionsFor = (locale: LocaleCode, includeOthers = false) => {
  const key = sampleKey(locale)
  const order = new Map(preferredFamilies(locale).map((value, index) => [value, index]))
  return families
    .filter(({ value }) => includeOthers || order.has(value))
    .map(({ fallback, ...option }) => ({
      ...option,
      ...(samples.get(`${key}:${option.value}`) ?? fallback),
      priority: order.get(option.value) ?? ALLOWED_FONT_FAMILIES.length,
      preferred: order.has(option.value),
    }))
    .sort((a, b) => a.priority - b.priority)
}

// A language may contain spaces or precede a style, as in "Tiếng Việt" and "Japanese serif".
const splitQuery = (query: string, languages: ReturnType<typeof languageIndex>) => {
  let language = ''
  for (const name of languages.keys()) {
    if (name.length > language.length && query.startsWith(name)) language = name
  }
  return { targets: languages.get(language), term: query.slice(language.length) }
}

export const createFontSearch = (locale: LocaleCode, t: (key: TranslationKey) => string) => {
  const choices = optionsFor(locale, true)
  const preferred = choices.filter(option => option.preferred)
  const label = t('content.setting.fontFamilyDefault')
  const defaultOption = {
    value: '',
    label,
    row: -1,
    preferred: false,
    sample: fontSamples[sampleKey(locale)].text,
    maskPosition: undefined,
  }
  const keywords = new Map(englishStyles)
  for (const style of ['sans', 'serif', 'rounded', 'handwriting', 'mono'] as const) {
    keywords.set(normalize(t(`content.setting.fontKeywords.${style}`)), style)
  }
  const localize = (code: LocaleCode) => (code === locale ? preferred : optionsFor(code))
  const filterChoices = (options: typeof choices, term: string) => {
    const style = keywords.get(term)
    if (!style) return options.filter(({ name, native }) => name.includes(term) || native.includes(term))
    return options.filter(option => (style === 'rounded' ? rounded.has(option.value) : option.style === style))
  }

  const all = [defaultOption, ...choices]
  const defaultName = normalize(label)
  let languages: ReturnType<typeof languageIndex> | undefined
  return (input: string) => {
    const query = normalize(input)
    if (!query) return all
    const matches = filterChoices(choices, query)
    if (keywords.has(query)) {
      // Use local faces for script-specific terms like 明朝. Shared terms such
      // as "rounded" should also find other families like M PLUS Rounded 1c.
      if (!englishStyles.has(query) && matches[0]?.preferred) return matches.filter(option => option.preferred)
      return matches
    }
    const results = defaultName.includes(query) ? [defaultOption, ...matches] : matches

    // Only skip language lookup for literal prefixes. For example, Hungarian
    // "dán" means Danish, even though it folds to the start of Dancing Script.
    const prefix = input.trim().toLowerCase()
    if (query.length === 1 || matches.some(({ value }) => value.toLowerCase().startsWith(prefix))) return results
    languages ??= languageIndex(locale)
    const { targets, term } = splitQuery(query, languages)
    if (targets) return filterChoices(targets.flatMap(localize), term)
    if (!results.length) {
      for (const [alias, codes] of languages) if (alias.startsWith(query)) return codes.flatMap(localize)
    }
    return results
  }
}
