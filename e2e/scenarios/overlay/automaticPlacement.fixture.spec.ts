import { expect, test } from '@e2e/fixtures'
import { type Box, boundsOf } from '@e2e/utils/bounds'
import { expectToStay } from '@e2e/utils/steady'
import { savedLayout } from '@e2e/utils/storageHelper'

// A chat that the viewer has not placed makes room for what YouTube shows over the video.

const overlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

test('makes room for a caption that a window resize brings under the chat', async ({ page, extension, scenario, overlay, openOverlay }) => {
  await openOverlay({
    viewport: { width: 500, height: 500 },
    layout: { x: 50, y: 50, width: 240, height: 180 },
    pinned: false,
    beforeFullscreen: () => scenario.addCaptionObstacle({ x: 300, y: 50, width: 200, height: 200 }),
  })
  await overlay.expectLayout({ x: 50, y: 50, width: 240, height: 180 })
  const caption = page.locator('[data-fixture-caption]')
  const captionBounds = await boundsOf(caption)
  expect(captionBounds).toMatchObject({ x: 300, y: 50, width: 200, height: 200 })

  await page.setViewportSize({ width: 800, height: 800 })

  await expect.poll(() => caption.boundingBox()).toEqual(captionBounds)
  await overlay.expectLayout({ x: 10, y: 502, width: 384, height: 288 })
  await expect.poll(async () => (await savedLayout(extension))?.pinned).toBe(false)
})

test('makes room for a caption whose hidden parent becomes visible', async ({ page, extension, scenario, overlay, openOverlay }) => {
  await openOverlay({
    layout: { x: 10, y: 10, width: 300, height: 200 },
    pinned: false,
    beforeFullscreen: () => scenario.addCaptionObstacle({ x: 0, y: 0, width: 500, height: 400 }, true),
  })
  const caption = page.locator('[data-fixture-caption]')
  await expect(caption).toBeHidden()
  await overlay.expectLayout({ x: 10, y: 10, width: 300, height: 200 })

  await scenario.setCaptionParentHidden(false)

  await expect(caption).toBeVisible()
  const captionBounds = await boundsOf(caption)
  expect(captionBounds).toMatchObject({ x: 0, y: 0, width: 500, height: 400 })
  await expect.poll(async () => overlap(await boundsOf(overlay.frame()), captionBounds)).toBe(false)
  expect((await savedLayout(extension))?.pinned).toBe(false)
})

test('makes room for a player menu that appears, then stays there', async ({ page, extension, overlay, openOverlay }) => {
  const layout = { x: 10, y: 10, width: 300, height: 200 }
  await openOverlay({
    layout,
    pinned: false,
    beforeFullscreen: () =>
      page.locator('#movie_player').evaluate(player => {
        player.insertAdjacentHTML(
          'beforeend',
          `<style>.ytp-settings-menu-hidden { display: none; }</style>
          <div class="ytp-popup ytp-settings-menu-hidden" data-fixture-menu style="position: absolute; left: 0; top: 0; width: 500px; height: 400px"></div>`,
        )
      }),
  })
  const menu = page.locator('[data-fixture-menu]')
  await expect(menu).toBeHidden()
  await overlay.expectLayout(layout)
  expect(await savedLayout(extension)).toEqual({ ...layout, pinned: false })

  await menu.evaluate(element => element.classList.remove('ytp-settings-menu-hidden'))

  await expect(menu).toBeVisible()
  const menuBounds = await boundsOf(menu)
  expect(menuBounds).toMatchObject({ x: 0, y: 0, width: 500, height: 400 })
  expect(overlap(layout, menuBounds)).toBe(true)
  await expect.poll(async () => overlap(await boundsOf(overlay.frame()), menuBounds)).toBe(false)

  await expectToStay(() => overlay.getGeometry(), 450)
  const chat = await boundsOf(overlay.frame())
  expect(chat.y).toBeGreaterThan(10)
  await expect(async () => {
    const saved = await savedLayout(extension)
    expect(saved?.pinned).toBe(false)
    expect(saved?.x).toBeCloseTo(chat.x, 1)
    expect(saved?.y).toBeCloseTo(chat.y, 1)
  }).toPass({ timeout: 5000 })
})
