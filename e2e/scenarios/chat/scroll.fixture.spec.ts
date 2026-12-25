import { expect, test } from '@e2e/fixtures'
import { installScrollingChat } from '@e2e/support/nativeChatLayout'
import { liveStream } from '@e2e/support/youtubeScenario'
import type { Locator, Page } from '@playwright/test'

// The wheel over the chat belongs to the chat, also when there is nothing left to scroll in it.

/** YouTube scrolls to the details of the video in fullscreen: there, the whole page is in fullscreen, not only the player. */
const letPageScroll = (page: Page) =>
  page.evaluate(() => {
    document.body.style.minHeight = '3000px'
    const player = document.querySelector('#movie_player')
    if (!player) throw new Error('The local page has no player.')
    player.requestFullscreen = () => document.documentElement.requestFullscreen()
  })

const expectPageToStay = async (page: Page, list: Locator) => {
  await list.hover()
  for (const [direction, end] of [
    [400, 'bottom'],
    [-400, 'top'],
  ] as const) {
    for (let step = 0; step < 8; step++) {
      await page.mouse.wheel(0, direction)
      await list.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())))
    }
    const remaining = () =>
      list.evaluate((element, end) => {
        const { scrollTop, scrollHeight, clientHeight } = element
        return Math.round(end === 'bottom' ? scrollHeight - clientHeight - scrollTop : scrollTop)
      }, end)
    await expect.poll(remaining, end).toBeLessThanOrEqual(1)
    expect(await page.evaluate(() => scrollY), 'the page behind the player').toBe(0)
  }
}

test('scrolls the messages, and never the page behind the player', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout: { x: 100, y: 80, width: 400, height: 400 }, beforeFullscreen: () => letPageScroll(page) })
  await installScrollingChat(overlay.chat())
  await expectPageToStay(page, overlay.chat().locator('#item-scroller'))
  // Over the video, the same wheel moves the page.
  await page.mouse.move(1100, 600)
  await page.mouse.wheel(0, 400)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
})

test('scrolls an open form, and never the page behind the player', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ youtube: liveStream({ chat: 'standard-purchases' }), beforeFullscreen: () => letPageScroll(page) })
  await overlay.openPurchase('Super Stickers')
  await expectPageToStay(page, overlay.chat().locator('#panel-pages'))
})
