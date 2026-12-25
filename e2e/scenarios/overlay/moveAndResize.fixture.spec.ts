import { expect, test } from '@e2e/fixtures'
import type { ExtensionOverlay } from '@e2e/pages/ExtensionOverlay'
import { liveStream } from '@e2e/support/youtubeScenario'
import { type Box, boundsOf, centerOf, type Point } from '@e2e/utils/bounds'
import { expectToStay } from '@e2e/utils/steady'
import { savedLayout } from '@e2e/utils/storageHelper'
import type { Page } from '@playwright/test'

// Moving and resizing the chat with a real pointer, over a real chat document. The arithmetic of
// limits and edges, and Escape during a gesture, are covered without a browser, in
// `useOverlayGeometry` and `usePointerSession`.

const roomy = { x: 100, y: 80, width: 400, height: 300 }

/** Presses the button that moves the chat, and returns where the pointer is. */
const grab = async (page: Page, overlay: ExtensionOverlay): Promise<Point> => {
  await overlay.revealControls()
  const center = await centerOf(overlay.moveButton())
  // Whole pixels, because the browser rounds the pointer and the expected places have to be exact.
  const start = { x: Math.round(center.x), y: Math.round(center.y) }
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  return start
}

const moveTo = (page: Page, x: number, y: number) => page.mouse.move(x, y, { steps: 5 })

const releaseCapture = (overlay: ExtensionOverlay) => overlay.moveButton().evaluate(button => button.releasePointerCapture(1))

const expectToStayAt = async (page: Page, overlay: ExtensionOverlay, layout: Box) => {
  await overlay.expectLayout(layout)
  await expectToStay(() => overlay.getGeometry(), 300)
  await expect(page.locator('[data-ylc-drag-shield]')).toHaveCount(0)
}

test('follows the pointer, and is saved where it is dropped', async ({ page, extension, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy })
  const start = await grab(page, overlay)
  await moveTo(page, 1, 1)
  await overlay.expectLayout({ ...roomy, x: 0, y: 0 })
  await moveTo(page, start.x + 120, start.y - 40)
  const dropped = { ...roomy, x: 220, y: 40 }
  await overlay.expectLayout(dropped)
  expect(await savedLayout(extension), 'while the button is held').toEqual({ ...roomy, pinned: true })

  await page.mouse.up()

  await expectToStayAt(page, overlay, dropped)
  await expect.poll(() => savedLayout(extension)).toEqual({ ...dropped, pinned: true })
})

test('reaches the right edge of the player exactly', async ({ page, extension, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy })
  const start = await grab(page, overlay)
  await moveTo(page, 1279, start.y)
  await page.mouse.up()
  const dropped = { ...roomy, x: 880 }
  await expectToStayAt(page, overlay, dropped)
  const chat = await boundsOf(overlay.chatIframe())
  expect(chat.x + chat.width).toBe(1280)
  await expect.poll(() => savedLayout(extension)).toEqual({ ...dropped, pinned: true })
})

test('reaches the corner of a small player, where the buttons stand beside the chat', async ({ page, extension, overlay, openOverlay }) => {
  const player = { width: 320, height: 240 }
  await openOverlay({ viewport: player, layout: { x: 10, y: 10, width: 240, height: 180 } })
  await grab(page, overlay)
  await moveTo(page, 319, 239)
  await page.mouse.up()
  await expectToStayAt(page, overlay, { x: 80, y: 60, width: 240, height: 180 })
  // At most 65% of the width is saved, although the chat is never drawn narrower than 240 pixels.
  await expect.poll(() => savedLayout(extension, player)).toEqual({ x: 80, y: 60, width: 208, height: 180, pinned: true })
})

for (const capture of ['kept', 'lost']) {
  test(`does not click into the chat when it is dropped on it with the pointer capture ${capture}`, async ({
    page,
    extension,
    overlay,
    openOverlay,
  }) => {
    await openOverlay({ layout: roomy })
    const chatDocument = overlay.chat().locator('html')
    await chatDocument.evaluate(html => {
      html.dataset.clicks = '0'
      html.addEventListener('click', () => (html.dataset.clicks = String(Number(html.dataset.clicks) + 1)), true)
    })
    await grab(page, overlay)
    // The chat stops at the corner of the player, but the pointer goes on over the chat.
    await moveTo(page, 250, 280)
    if (capture === 'lost') {
      await releaseCapture(overlay)
      await page.mouse.move(250, 280)
    }
    await page.mouse.up()
    const dropped = { ...roomy, x: 0, y: 0 }
    await expectToStayAt(page, overlay, dropped)
    await expect.poll(() => savedLayout(extension)).toEqual({ ...dropped, pinned: true })
    await expect(chatDocument).toHaveAttribute('data-clicks', '0')
    await page.mouse.click(250, 280)
    await expect(chatDocument).toHaveAttribute('data-clicks', '1')
  })
}

test('keeps following the pointer after its capture was lost', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy })
  const start = await grab(page, overlay)
  await moveTo(page, start.x + 120, start.y - 40)
  await overlay.expectLayout({ ...roomy, x: 220, y: 40 })
  await releaseCapture(overlay)
  await moveTo(page, start.x + 100, start.y - 20)
  await overlay.expectLayout({ ...roomy, x: 200, y: 60 })
  await page.mouse.up()
  await expectToStayAt(page, overlay, { ...roomy, x: 200, y: 60 })
})

test('can be dropped on a player that keeps the event to itself', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy })
  await page.locator('#movie_player').evaluate(player => {
    player.addEventListener('pointerup', event => event.stopPropagation())
  })
  const start = await grab(page, overlay)
  await moveTo(page, start.x + 120, start.y - 40)
  await page.mouse.up()
  await expectToStayAt(page, overlay, { ...roomy, x: 220, y: 40 })
})

test('can be moved while the message box has the focus', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy, youtube: liveStream({ chat: 'purchases' }) })
  const composer = overlay.chat().locator('[aria-label="Chat draft"]')
  await composer.click()
  await expect(composer).toBeFocused()
  const start = await grab(page, overlay)
  await moveTo(page, start.x + 80, start.y - 40)
  await page.mouse.up()
  await expectToStayAt(page, overlay, { ...roomy, x: 180, y: 40 })
})

/** From the middle of the chat to one of its edges or corners. */
type Side = readonly [x: -1 | 0 | 1, y: -1 | 0 | 1]

const pointOnBorder = ({ x, y, width, height }: Box, [sideX, sideY]: Side, outside: number): Point => ({
  x: x + (width / 2) * (sideX + 1) + sideX * outside,
  y: y + (height / 2) * (sideY + 1) + sideY * outside,
})

test('can be resized from every edge and corner, inside and outside its border', async ({ page, extension, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy })
  for (const [name, side] of [
    ['top', [0, -1]],
    ['right', [1, 0]],
    ['bottom', [0, 1]],
    ['left', [-1, 0]],
    ['top right', [1, -1]],
    ['bottom right', [1, 1]],
    ['bottom left', [-1, 1]],
    ['top left', [-1, -1]],
  ] satisfies [string, Side][]) {
    const [sideX, sideY] = side
    const larger = {
      x: sideX < 0 ? 80 : 100,
      y: sideY < 0 ? 60 : 80,
      width: sideX === 0 ? 400 : 420,
      height: sideY === 0 ? 300 : 320,
    }
    for (const { from, to, outside, by } of [
      { from: roomy, to: larger, outside: -1, by: 20 },
      { from: larger, to: roomy, outside: 20, by: -20 },
    ]) {
      const step = `${name}, ${outside} pixels outside`
      const grip = pointOnBorder(from, side, outside)
      await page.mouse.move(grip.x, grip.y)
      await page.mouse.down()
      // An edge ignores the other direction. A corner next to it would not.
      await page.mouse.move(grip.x + (sideX * by || 15), grip.y + (sideY * by || 15), { steps: 3 })
      await overlay.expectLayout(to, step)
      await overlay.expectControlsUnder(to)
      expect(await savedLayout(extension), step).toEqual({ ...from, pinned: true })
      await page.mouse.up()
      await expect.poll(() => savedLayout(extension), { message: step }).toEqual({ ...to, pinned: true })
    }
  }
})

for (const { limit, side, from, by, to } of [
  {
    limit: '65% of the width',
    side: [1, 0],
    from: { x: 100, y: 80, width: 800, height: 300 },
    by: { x: 200, y: 45 },
    to: { x: 100, y: 80, width: 832, height: 300 },
  },
  {
    limit: '90% of the height',
    side: [0, 1],
    from: { x: 100, y: 10, width: 400, height: 640 },
    by: { x: 80, y: 60 },
    to: { x: 100, y: 10, width: 400, height: 648 },
  },
  {
    limit: '65% of the width, from the left with the right edge in place',
    side: [-1, 0],
    from: { x: 400, y: 80, width: 700, height: 300 },
    by: { x: -200, y: 40 },
    to: { x: 268, y: 80, width: 832, height: 300 },
  },
  {
    limit: '90% of the height, from above with the lower edge in place',
    side: [0, -1],
    from: { x: 100, y: 300, width: 400, height: 360 },
    by: { x: 40, y: -290 },
    to: { x: 100, y: 12, width: 400, height: 648 },
  },
  {
    limit: 'the right edge of the player',
    side: [1, 0],
    from: { x: 700, y: 80, width: 400, height: 300 },
    by: { x: 180, y: 20 },
    to: { x: 700, y: 80, width: 580, height: 300 },
  },
  {
    limit: 'the corner of the player',
    side: [-1, -1],
    from: { x: 200, y: 200, width: 400, height: 300 },
    by: { x: -200, y: -200 },
    to: { x: 0, y: 0, width: 600, height: 500 },
  },
] satisfies { limit: string; side: Side; from: Box; by: Point; to: Box }[]) {
  test(`grows up to ${limit}, and keeps that size`, async ({ page, extension, overlay, openOverlay }) => {
    await openOverlay({ layout: from })
    const grip = pointOnBorder(from, side, -1)
    await page.mouse.move(grip.x, grip.y)
    await page.mouse.down()
    await page.mouse.move(grip.x + by.x, grip.y + by.y)
    await overlay.expectLayout(to)
    await page.mouse.up()
    await expect.poll(() => savedLayout(extension)).toEqual({ ...to, pinned: true })
    // The pointer may be let go beyond the edge. Its way back over the chat to the video changes nothing.
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2)
    await page.mouse.move(1200, 30)
    await expectToStayAt(page, overlay, to)
    expect(await savedLayout(extension)).toEqual({ ...to, pinned: true })
  })
}

test('leaves what the chat shows near its edges to the chat', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy })
  await overlay
    .chat()
    .locator('body')
    .evaluate(body => {
      body.insertAdjacentHTML(
        'beforeend',
        `<button style="position: fixed; top: 16px; right: 16px; width: 28px; height: 28px; z-index: 9999" onclick="this.dataset.clicked = 'yes'">Native action</button>
        <div data-scroller style="position: fixed; left: 16px; bottom: 16px; width: 140px; height: 80px; overflow: auto; z-index: 9999"><div style="height: 1000px"></div></div>`,
      )
    })
  const action = overlay.chat().getByRole('button', { name: 'Native action' })
  await action.click()
  await expect(action).toHaveAttribute('data-clicked', 'yes')
  const scroller = overlay.chat().locator('[data-scroller]')
  await scroller.hover()
  await page.mouse.wheel(0, 100)
  await expect.poll(() => scroller.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
})
