// Run manually after changing families or samples. Builds use the checked-in sheet.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { ALLOWED_FONT_FAMILIES } from '../shared/utils/fontFamilyPolicy.ts'
import { sampleColumns, sampleCells as samples } from '../shared/utils/fontSamples.ts'

const output = new URL('../entrypoints/settings/font-samples.webp', import.meta.url)
const letters = [...new Set(samples.flatMap(({ text }) => [...text]))].join('')

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.route('**/*', route => {
    const { origin } = new URL(route.request().url())
    return origin === 'https://fonts.googleapis.com' || origin === 'https://fonts.gstatic.com' ? route.continue() : route.abort()
  })

  // Keep each URL short. Every family is fetched once, with only the fixed sample characters.
  for (let i = 0; i < ALLOWED_FONT_FAMILIES.length; i += 25) {
    const query = new URLSearchParams(ALLOWED_FONT_FAMILIES.slice(i, i + 25).map(family => ['family', family]))
    query.set('text', letters)
    await page.addStyleTag({ url: `https://fonts.googleapis.com/css2?${query}` })
  }

  // A loaded face can still borrow glyphs from a system fallback.
  await page.evaluate(async samples => {
    for (const { family, text } of samples) {
      const span = document.createElement('span')
      span.style.font = `18px "${family}"`
      span.textContent = text
      document.body.append(span)
    }
    await document.fonts.ready
  }, samples)
  const session = await page.context().newCDPSession(page)
  await session.send('DOM.enable')
  await session.send('CSS.enable')
  const { root } = await session.send('DOM.getDocument')
  const { nodeIds } = await session.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'span' })
  if (nodeIds.length !== samples.length) throw new Error('Missing sample elements')
  for (const [index, nodeId] of nodeIds.entries()) {
    const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId })
    if (!fonts.length || fonts.some(font => !font.isCustomFont)) throw new Error(`Missing glyphs: ${JSON.stringify(samples[index])}`)
  }

  const image = await page.evaluate(
    ({ samples, columns }) => {
      // Match .ylc-font-sample in font-picker.css.
      const width = 40
      const height = 24
      const scale = 2
      const canvas = document.createElement('canvas')
      canvas.width = width * scale * columns
      canvas.height = height * scale * Math.ceil(samples.length / columns)
      const context = canvas.getContext('2d')
      context.scale(scale, scale)
      for (const [index, { family, text }] of samples.entries()) {
        const x = ((index % columns) + 0.5) * width
        const y = (Math.floor(index / columns) + 0.5) * height
        for (let size = text === 'Aa' ? 21 : 18; size > 0; size--) {
          context.font = `${size}px "${family}"`
          const metrics = context.measureText(text)
          const {
            actualBoundingBoxAscent: top,
            actualBoundingBoxDescent: bottom,
            actualBoundingBoxLeft: left,
            actualBoundingBoxRight: right,
          } = metrics
          if (left + right > width - 2 || top + bottom > height - 2) continue
          context.fillText(text, x + (left - right) / 2, y + (top - bottom) / 2)
          break
        }
      }

      // Only alpha is used by the CSS mask. Four levels keep fine strokes and compress well.
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
      for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = Math.round(pixels.data[i] / 85) * 85
      context.putImageData(pixels, 0, 0)
      return canvas.toDataURL('image/webp', 1).split(',')[1]
    },
    { samples, columns: sampleColumns },
  )
  const bytes = Buffer.from(image, 'base64')
  await writeFile(output, bytes)
  console.log(`Wrote ${samples.length} samples (${bytes.length} bytes) to ${output.pathname}`)
} finally {
  await browser.close()
}
