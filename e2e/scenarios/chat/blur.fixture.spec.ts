import { expect, test } from '@e2e/fixtures'
import { decodePng, edgeEnergy, meanPixelDifference } from '@e2e/support/pixelMetrics'
import { type Box, boundsOf } from '@e2e/utils/bounds'
import { patchOverlayStore } from '@e2e/utils/storageHelper'

// The blur has to be measured in pictures: a browser can compute the right style and still paint nothing.

/** A part of a picture in whole pixels, a little inside a box so that its edges do not count. */
const insideOf = ({ x, y, width, height }: Box, margin: number) => ({
  x: Math.round(x + margin),
  y: Math.round(y + margin),
  width: Math.round(width - margin * 2),
  height: Math.round(height - margin * 2),
})

test('softens the video behind the chat, but neither the text nor the rest of the video', async ({
  page,
  extension,
  overlay,
  openOverlay,
}) => {
  await openOverlay({
    layout: { x: 40, y: 40, width: 400, height: 400 },
    appearance: { blur: 0, backgroundColor: { r: 255, g: 255, b: 255, a: 0.12 } },
  })
  await page.locator('#movie_player').evaluate(player => {
    player.style.background = 'conic-gradient(from 90deg, #101010 0 25%, #f0f0f0 0 50%, #101010 0 75%, #f0f0f0 0) 0 0 / 8px 8px'
  })
  // The text lies on paper of its own, above the part of the chat where the blur is measured.
  await overlay
    .chat()
    .locator('body')
    .evaluate(body => {
      body.insertAdjacentHTML(
        'beforeend',
        `<div id="fixture-text" style="position: fixed; top: 4px; left: 12px; width: 180px; height: 24px; z-index: 1000;
        background: white; color: black; font: 700 16px/24px sans-serif; white-space: nowrap">Readable chat 123</div>`,
      )
    })
  await page.mouse.move(1100, 600)
  await expect(overlay.controls()).toHaveCSS('opacity', '0')
  const background = page.locator('[data-ylc-chat-background]')
  const text = insideOf(await boundsOf(overlay.chat().locator('#fixture-text')), 2)
  const chat = insideOf(await boundsOf(background), 32)
  const video = { x: 1100, y: 500, width: 96, height: 96 }

  await expect(background).toHaveCSS('backdrop-filter', 'none')
  const sharp = decodePng(await page.screenshot({ animations: 'disabled' }))
  await patchOverlayStore(extension, { profile: { appearance: { blur: 16 } } })
  await expect(background).toHaveCSS('backdrop-filter', 'blur(16px)')
  const blurred = decodePng(await page.screenshot({ animations: 'disabled' }))

  expect(edgeEnergy(sharp, chat)).toBeGreaterThan(12)
  expect(edgeEnergy(blurred, chat)).toBeLessThan(edgeEnergy(sharp, chat) * 0.65)
  expect(meanPixelDifference(sharp, blurred, video)).toBeLessThan(0.1)
  // Linux smooths the letters differently over a blurred layer, so the edges are compared, not the pixels.
  expect(edgeEnergy(sharp, text)).toBeGreaterThan(2)
  expect(edgeEnergy(blurred, text) / edgeEnergy(sharp, text)).toBeCloseTo(1, 1)
})

test('softens the messages behind the open reactions', async ({ extension, overlay, openOverlay }) => {
  await openOverlay({ appearance: { blur: 0 } })
  const chat = overlay.chat()
  await chat.locator('body').evaluate(body => {
    body.insertAdjacentHTML(
      'beforeend',
      `<div style="position: fixed; left: 30px; top: 50px; width: 160px; height: 100px; z-index: 1000;
        background: repeating-linear-gradient(90deg, black 0 8px, white 8px 16px)">
        <yt-reaction-control-panel-view-model reaction-control-panel-expanded>
          <div id="fab-container" style="position: absolute; inset: 0"></div>
        </yt-reaction-control-panel-view-model>
      </div>`,
    )
  })
  const reactions = chat.locator('#fab-container')
  const middle = { x: 20, y: 20, width: 120, height: 60 }
  await expect(reactions).toHaveCSS('backdrop-filter', 'none')
  const sharp = edgeEnergy(decodePng(await reactions.screenshot({ animations: 'disabled' })), middle)
  await patchOverlayStore(extension, { profile: { appearance: { blur: 16 } } })
  await expect(reactions).toHaveCSS('backdrop-filter', 'blur(16px)')
  const blurred = edgeEnergy(decodePng(await reactions.screenshot({ animations: 'disabled' })), middle)
  expect(sharp).toBeGreaterThan(5)
  expect(blurred).toBeLessThan(sharp * 0.65)
})
