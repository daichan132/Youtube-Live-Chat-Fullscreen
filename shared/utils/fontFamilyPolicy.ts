const collapseWhitespace = (value: string) => value.replace(/\s+/g, ' ').trim()

// Primary families for each writing system. Existing settings always store the canonical name.
export const FONT_FAMILIES = {
  latin: [
    'Roboto',
    'Noto Sans',
    'Open Sans',
    'Montserrat',
    'Atkinson Hyperlegible',
    'Lexend',
    'Poppins',
    'Inter',
    'Lato',
    'Nunito',
    'Work Sans',
    'Source Sans 3',
    'IBM Plex Sans',
    'Fira Sans',
    'Ubuntu',
    'Raleway',
    'Quicksand',
    'Cabin',
    'Barlow',
    'Archivo',
    'Oswald',
    'Bebas Neue',
    'Anton',
    'Merriweather',
    'Roboto Slab',
    'Noto Serif',
    'Playfair Display',
    'Inconsolata',
    'Source Code Pro',
    'JetBrains Mono',
    'Fira Code',
    'Dancing Script',
    'Lobster',
    'Pacifico',
  ],
  ja: [
    'Noto Sans JP',
    'Zen Maru Gothic',
    'LINE Seed JP',
    'BIZ UDPGothic',
    'Noto Serif JP',
    'Klee One',
    'M PLUS 1p',
    'M PLUS 1 Code',
    'Shippori Mincho',
    'Zen Old Mincho',
    'BIZ UDMincho',
    'Sawarabi Mincho',
    'Hina Mincho',
    'M PLUS Rounded 1c',
    'Zen Kaku Gothic New',
    'Yomogi',
    'Kosugi Maru',
    'Sawarabi Gothic',
    'DotGothic16',
    'Dela Gothic One',
    'RocknRoll One',
    'Mochiy Pop One',
  ],
  zh_CN: ['Noto Sans SC', 'Noto Serif SC', 'Ma Shan Zheng', 'ZCOOL XiaoWei'],
  zh_TW: ['Noto Sans TC', 'Noto Serif TC', 'Huninn', 'LXGW WenKai TC'],
  ko: ['Noto Sans KR', 'Noto Serif KR', 'Gowun Dodum', 'Nanum Gothic', 'Nanum Myeongjo', 'Gaegu'],
  ar: ['Noto Sans Arabic', 'Noto Naskh Arabic', 'Cairo', 'Amiri', 'Vazirmatn'],
  he: ['Noto Sans Hebrew', 'Noto Serif Hebrew', 'Assistant'],
  th: ['Noto Sans Thai', 'Noto Serif Thai', 'Sarabun'],
  am: ['Noto Sans Ethiopic', 'Noto Serif Ethiopic'],
  hi: ['Noto Sans Devanagari', 'Noto Serif Devanagari', 'Mukta'],
  bn: ['Noto Sans Bengali', 'Noto Serif Bengali', 'Hind Siliguri'],
  gu: ['Noto Sans Gujarati', 'Noto Serif Gujarati', 'Hind Vadodara'],
  kn: ['Noto Sans Kannada', 'Noto Serif Kannada', 'Hind Mysuru'],
  ml: ['Noto Sans Malayalam', 'Noto Serif Malayalam', 'Manjari'],
  ta: ['Noto Sans Tamil', 'Noto Serif Tamil', 'Hind Madurai'],
  te: ['Noto Sans Telugu', 'Noto Serif Telugu', 'Hind Guntur'],
} as const

export type FontFamily = (typeof FONT_FAMILIES)[keyof typeof FONT_FAMILIES][number]
export const ALLOWED_FONT_FAMILIES: readonly FontFamily[] = Object.values(FONT_FAMILIES).flat()

const canonicalFontFamilyByKey = new Map(
  ALLOWED_FONT_FAMILIES.map(fontFamily => [collapseWhitespace(fontFamily).toLowerCase(), fontFamily] as const),
)

export const normalizeFontFamily = (input: unknown): string => {
  if (typeof input !== 'string') return ''

  const normalizedInput = collapseWhitespace(input)
  if (!normalizedInput) return ''

  return canonicalFontFamilyByKey.get(normalizedInput.toLowerCase()) ?? ''
}
