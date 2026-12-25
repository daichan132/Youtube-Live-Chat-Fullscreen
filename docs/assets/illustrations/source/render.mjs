// Writes the words in words.mjs onto the art and saves one WebP for each picture and language.
//   node docs/assets/illustrations/source/render.mjs            all pictures
//   node docs/assets/illustrations/source/render.mjs move style  only these
// Needs macOS, because the lettering uses fonts that come with it.
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { checks, controls, languages, posters } from './words.mjs'

const fonts = { en: 'ArialRoundedMTBold', ja: 'TsukuARdGothic-Bold', 'zh-TW': 'STYuanti-TC-Bold' }
const art = async name => `data:image/webp;base64,${(await readFile(new URL(`art/${name}.webp`, import.meta.url))).toString('base64')}`
const markup = words => words.replaceAll(/\{(.*?)\}/g, '<b>$1</b>').replaceAll('|', '<br>')

const sharedStyle = language => `
@font-face { font-family: Lettering; src: local("${fonts[language]}"); }
* { box-sizing: border-box; }
html, body { margin: 0; background: none; }
main { position: relative; overflow: hidden; border-radius: 40px; background-size: 100% 100%; color: #fff; font-family: Lettering; font-feature-settings: "palt"; }
h1, h1 b, p { margin: 0; font-weight: 400; }
b { font-weight: 400; color: #cbc7ff; }
h1, .strong { -webkit-text-stroke: ${language === 'zh-TW' ? 0.006 : 0.02}em currentColor; paint-order: stroke fill; stroke-linejoin: round; }`

const posterStyle = `
h1 { position: absolute; inset: 58px 0 auto; text-align: center; white-space: nowrap; line-height: 1.16; text-shadow: 0 6px 28px rgb(8 16 74 / .45); }
.label { position: absolute; transform: translate(-50%, -50%); padding: .42em .8em .44em; border-radius: 99px; background: #fff; color: #22379c; line-height: 1; text-align: center; white-space: nowrap; box-shadow: 0 .12em .5em rgb(8 16 74 / .22); }
.quiet { background: #1c2f86; color: #c3cdf6; box-shadow: none; }
.plain, .note, .row { padding: 0 .12em; background: none; box-shadow: none; }
.plain { color: #fff; text-shadow: 0 3px 16px rgb(8 16 74 / .55); }
.note { line-height: 1.15; }
.row { transform: translate(0, -50%); }
.number { padding-left: 1.95em; }
.number i { position: absolute; inset: 0 auto 0 .26em; margin: auto 0; display: grid; place-items: center; width: 1.36em; height: 1.36em; border-radius: 50%; background: #f6494a; color: #fff; font-style: normal; }`

const poster = async (name, language) => {
  const { height = 960, title, labels } = posters[name]
  const titleSize = { en: 98, ja: 104, 'zh-TW': 102 }[language]
  const labelSize = { en: 40, ja: 44, 'zh-TW': 45 }[language]
  const label = ({ x, y, look = '', size, number, words }) =>
    `<div data-fit class="label strong ${look} ${number ? 'number' : ''}" style="left:${x}px;top:${y}px;font-size:${size?.[language] ?? labelSize}px">${number ? `<i>${number}</i>` : ''}${markup(words[language])}</div>`
  return {
    width: 1680,
    height,
    background: `url(${await art(name)})`,
    body: `<style>${posterStyle}</style><h1 data-fit style="font-size:${titleSize}px">${markup(title[language])}</h1>${labels.map(label).join('')}`,
  }
}

// The art is a capture of the real panel, so these positions follow its layout.
const controlsPicture = async language => {
  const words = controls[language]
  const panel = { x: 700, y: 52.5, size: 577.5 }
  const line = points => `<path d="M${points}"/>`
  const resizeArrow = (x, y, angle) =>
    `<path transform="translate(${x} ${y}) rotate(${angle})" stroke-width="7" d="M-22 0H22M-22 0l10-10M-22 0l10 10M22 0l-10-10M22 0l-10 10"/>`
  const label = (key, position) => `<div data-fit class="label strong" style="${position}">${markup(words[key])}</div>`
  return {
    width: 1680,
    height: 945,
    background: `url(${await art('controls')})`,
    body: `<style>
h1 { position: absolute; left: 44px; top: 52px; font-size: ${{ en: 50, ja: 56, 'zh-TW': 62 }[language]}px; line-height: 1.26; white-space: nowrap; text-shadow: 0 4px 20px rgb(5 9 34 / .6); }
.label { position: absolute; padding: .36em .78em .4em; border-radius: .95em; background: #fff; color: #22379c; font-size: ${{ en: 38, ja: 42, 'zh-TW': 43 }[language]}px; line-height: 1.22; text-align: center; white-space: nowrap; box-shadow: 0 6px 24px rgb(5 9 34 / .35); }
svg { position: absolute; inset: 0; fill: none; stroke: #fff; stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }
</style>
<svg width="1680" height="945">
<rect x="${panel.x}" y="${panel.y}" width="${panel.size}" height="${panel.size}" rx="18" stroke="#f6494a" stroke-width="6" stroke-dasharray="17 13"/>
${resizeArrow(panel.x - 42, 430, 0)}${resizeArrow(panel.x - 30, panel.y + panel.size + 30, -45)}
${line('1036 681H1004')}${line('1164 724V762')}${line('1284 681H1316')}${line('1538 876V846')}
</svg>
<h1 data-fit>${markup(words.title)}</h1>
${label('resize', 'right:1056px;top:430px;transform:translateY(-50%)')}
${label('settings', 'right:676px;top:681px;transform:translateY(-50%)')}
${label('move', 'right:480px;top:762px')}
${label('adjust', 'left:1316px;top:668px;transform:translateY(-50%)')}
${label('toggle', 'right:36px;top:846px;transform:translateY(-100%)')}`,
  }
}

const checksPicture = async language => {
  const { title, intro, no, steps, end } = checks[language]
  const size = {
    en: { title: 92, intro: 37, question: 41, answer: 34, end: 48 },
    ja: { title: 96, intro: 38, question: 42, answer: 35, end: 46 },
    'zh-TW': { title: 100, intro: 38, question: 44, answer: 36, end: 50 },
  }[language]
  const step = async ([question, answer], index) => `<section>
<img src="${await art(`check-${index + 1}`)}"><i>${index + 1}</i>
<div><p data-fit class="question strong">${markup(question)}</p><p data-fit class="answer"><em>${no}</em><span>${markup(answer)}</span></p></div>
</section>`
  return {
    width: 1200,
    height: 1944,
    background: 'linear-gradient(#2c45b8, #4467ee)',
    body: `<style>
h1 { padding-top: 56px; font-size: ${size.title}px; line-height: 1.15; text-align: center; }
.intro { margin: 18px 0 34px; color: #dfe4ff; font-size: ${size.intro}px; line-height: 1.3; text-align: center; }
section { position: relative; display: flex; align-items: center; height: 256px; margin: 0 44px 24px; overflow: hidden; border-radius: 44px; background: #fff; color: #22379c; box-shadow: 0 10px 34px rgb(8 16 74 / .22); }
section img { width: 256px; height: 256px; }
section i { position: absolute; left: 184px; top: 12px; display: grid; place-items: center; width: 60px; height: 60px; border-radius: 50%; background: #fff; color: #f6494a; font-size: 38px; font-style: normal; line-height: 1; }
section div { flex: 1; padding: 0 34px; text-wrap: pretty; line-break: strict; word-break: ${language === 'ja' ? 'auto-phrase' : 'normal'}; }
.question { font-size: ${size.question}px; line-height: 1.26; }
.answer { display: flex; align-items: flex-start; gap: 16px; margin-top: 16px; color: #55629c; font-size: ${size.answer}px; line-height: 1.32; }
.answer em { flex: none; padding: .02em .62em .06em; border-radius: 99px; background: #f6494a; color: #fff; font-size: .9em; font-style: normal; }
footer { display: flex; align-items: center; gap: 34px; margin: 30px 44px 0; font-size: ${size.end}px; line-height: 1.25; }
footer img { width: 230px; height: 230px; border-radius: 44px; }
footer p + p { margin-top: 14px; color: #dfe4ff; font-size: .86em; }
</style>
<h1 data-fit>${markup(title)}</h1><p data-fit class="intro">${intro}</p>
${(await Promise.all(steps.map(step))).join('')}
<footer><img src="${await art('check-6')}"><div><p data-fit class="strong">${markup(end[0])}</p><p data-fit>${end[1]}</p></div></footer>`,
  }
}

const pictures = [
  ...Object.keys(posters).flatMap(name =>
    languages.filter(language => posters[name].title[language]).map(language => ({ name, language, layout: poster })),
  ),
  ...languages.map(language => ({ name: 'controls', language, layout: (_, chosen) => controlsPicture(chosen) })),
  ...languages.map(language => ({ name: 'checks', language, layout: (_, chosen) => checksPicture(chosen) })),
]
const requested = process.argv.slice(2)
for (const name of requested)
  assert(
    pictures.some(picture => picture.name === name),
    `Unknown picture: ${name}`,
  )

const browser = await chromium.launch()
const render = async ({ name, language, layout }) => {
  const { width, height, background, body } = await layout(name, language)
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(
    `<!doctype html><html lang="${language}"><meta charset="utf-8"><style>${sharedStyle(language)}main { width: ${width}px; height: ${height}px; background-image: ${background}; }</style><main>${body}</main></html>`,
  )
  const problems = await page.evaluate(async () => {
    const [font] = document.fonts
    await font.load().catch(() => {})
    if (font.status !== 'loaded') return ['The font is not on this Mac. Font Book can download it.']
    await Promise.all([...document.images].map(image => image.decode()))
    const canvas = document.querySelector('main').getBoundingClientRect()
    const texts = [...document.querySelectorAll('[data-fit]')]
    const outside = texts.filter(element => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const box = range.getBoundingClientRect()
      return box.left < 20 || box.right > canvas.right - 20 || box.top < 0 || box.bottom > canvas.bottom
    })
    const boxes = texts.map(element => ({ words: element.textContent, box: element.getBoundingClientRect() }))
    const overlaps = boxes.flatMap((first, index) =>
      boxes
        .slice(index + 1)
        .filter(
          ({ box }) =>
            box.left < first.box.right - 1 &&
            first.box.left < box.right - 1 &&
            box.top < first.box.bottom - 1 &&
            first.box.top < box.bottom - 1,
        )
        .map(second => `Overlaps: ${first.words} / ${second.words}`),
    )
    return [...outside.map(element => `Does not fit: ${element.textContent}`), ...overlaps]
  })
  assert.deepEqual(problems, [], `${name}.${language}`)
  const screenshot = await page.screenshot({ omitBackground: true })
  const webp = await page.evaluate(
    async source => {
      const image = new Image()
      image.src = source
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      canvas.getContext('2d').drawImage(image, 0, 0)
      return canvas.toDataURL('image/webp', 0.88)
    },
    `data:image/png;base64,${screenshot.toString('base64')}`,
  )
  assert(webp.startsWith('data:image/webp'), 'This browser cannot write WebP')
  await writeFile(new URL(`../${name}.${language}.webp`, import.meta.url), Buffer.from(webp.split(',')[1], 'base64'))
  await page.close()
}
try {
  await Promise.all(pictures.filter(({ name }) => requested.length === 0 || requested.includes(name)).map(render))
} finally {
  await browser.close()
}
