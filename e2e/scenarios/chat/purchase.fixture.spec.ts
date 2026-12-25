import { expect, test } from '@e2e/fixtures'
import { liveStream, purchaseEvents } from '@e2e/support/youtubeScenario'
import { expectInside } from '@e2e/utils/bounds'
import { expectToStay } from '@e2e/utils/steady'
import { savedLayout } from '@e2e/utils/storageHelper'
import { expectStyles } from '@e2e/utils/styles'
import type { Page } from '@playwright/test'

// Buying something from YouTube inside the chat. The local pages only look and react like YouTube's:
// nothing can be bought. Which of YouTube's elements count as an open purchase, also when YouTube
// builds them anew, is covered without a browser, in `chatPurchaseChrome.dom.spec.ts` and
// `useChatPurchaseActivity.dom.spec.tsx`.

const purchases = liveStream({ chat: 'purchases' })
const small = { x: 100, y: 80, width: 320, height: 240 }
const enlarged = { width: 360, height: 480 }
const pointAtVideo = (page: Page) => page.mouse.move(1100, 600)

test('makes room for a purchase and keeps it open, however long the pointer is away', async ({
  page,
  extension,
  scenario,
  overlay,
  openOverlay,
}) => {
  await openOverlay({ youtube: purchases, layout: small, display: { contentMode: 'messages-only', idleVisibility: 'auto-hide' } })
  await overlay.expectLayout(small)
  const chat = overlay.chat()
  await overlay.openPurchase('Super Chat')
  await overlay.expectLayout(enlarged)
  await expect(overlay.controls()).toHaveCount(0)
  const amount = chat.getByRole('textbox', { name: 'Super Chat amount' })
  const draft = chat.getByRole('textbox', { name: 'Super Chat draft' })
  await amount.fill('500')
  await draft.fill('not sent yet')

  // Without a purchase, the chat fades after one second.
  await expect(overlay.chatViewport()).toHaveCSS('opacity', '1')
  await pointAtVideo(page)
  const purchase = async () => ({
    opacity: await overlay.chatViewport().evaluate(element => getComputedStyle(element).opacity),
    onlyMessages: await chat.locator('body').evaluate(body => body.classList.contains('chat-only-display')),
    typing: await draft.evaluate(element => element.ownerDocument.activeElement === element),
    texts: [await amount.inputValue(), await draft.inputValue()],
  })
  expect(await expectToStay(purchase, 1400)).toEqual({ opacity: '1', onlyMessages: false, typing: true, texts: ['500', 'not sent yet'] })
  expect(await savedLayout(extension)).toEqual({ ...small, pinned: true })

  await chat.getByRole('button', { name: 'Close Super Chat' }).click()
  await overlay.expectLayout(small)
  await pointAtVideo(page)
  await expect(overlay.chatViewport()).toHaveCSS('opacity', '0')
  expect(await savedLayout(extension)).toEqual({ ...small, pinned: true })
  expect(await scenario.isFullscreen()).toBe(true)
  expect(await purchaseEvents(chat)).toEqual({ opened: ['support menu', 'Super Chat'], alteredClicks: 0, newWindows: 0, confirmed: 0 })
})

test('goes back to showing only messages when the purchase is closed', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ youtube: purchases, layout: small, display: { contentMode: 'messages-only' } })
  const chat = overlay.chat()
  const onlyMessages = () => chat.locator('body').evaluate(body => body.classList.contains('chat-only-display'))
  await pointAtVideo(page)
  await expect.poll(onlyMessages).toBe(true)
  await overlay.openPurchase('Super Chat')
  await pointAtVideo(page)
  expect(await expectToStay(onlyMessages, 400)).toBe(false)
  await chat.getByRole('button', { name: 'Close Super Chat' }).click()
  await pointAtVideo(page)
  await expect.poll(onlyMessages).toBe(true)
  await expect(overlay.chatViewport()).toHaveCSS('opacity', '1')
})

test('follows an open purchase when YouTube replaces the page around it', async ({ overlay, openOverlay }) => {
  await openOverlay({ youtube: purchases, layout: small })
  const chat = overlay.chat()
  await overlay.openPurchase('Super Chat')
  await overlay.expectLayout(enlarged)
  // The same elements in a new body: no document is loaded, so nothing announces the change.
  await chat.locator('body').evaluate(body => {
    const replacement = body.cloneNode(false) as HTMLElement
    replacement.append(...body.childNodes)
    body.replaceWith(replacement)
  })
  await chat.getByRole('textbox', { name: 'Super Chat draft' }).fill('not sent yet')
  await overlay.expectLayout(enlarged)
  await chat.getByRole('button', { name: 'Close Super Chat' }).click()
  await overlay.expectLayout(small)
  await overlay.openPurchase('Super Chat')
  await overlay.expectLayout(enlarged)
})

test('leaves the membership to YouTube, without another window', async ({ page, scenario, overlay, openOverlay }) => {
  await openOverlay({ youtube: purchases, layout: small })
  const chat = overlay.chat()
  const windows = page.context().pages().length
  await overlay.openPurchase('membership')
  const dialog = chat.getByRole('dialog', { name: 'Native membership dialog' })
  await expect(dialog).toBeVisible()
  expect(await scenario.isFullscreen()).toBe(true)
  expect(page.context().pages()).toHaveLength(windows)
  await chat.getByRole('button', { name: 'Close membership' }).click()
  await expect(dialog).not.toBeVisible()
  await overlay.expectLayout(small)
  expect(await purchaseEvents(chat)).toEqual({ opened: ['support menu', 'membership'], alteredClicks: 0, newWindows: 0, confirmed: 0 })
})

for (const { player, viewport, layout, room } of [
  {
    player: 'an ordinary',
    viewport: { width: 1280, height: 720 },
    layout: { x: 10, y: 10, width: 320, height: 240 },
    room: { width: 360, height: 480 },
  },
  {
    player: 'a very small',
    viewport: { width: 320, height: 240 },
    layout: { x: 10, y: 10, width: 208, height: 200 },
    room: { width: 300, height: 220 },
  },
]) {
  test(`lets the viewer choose Jewels and reach the last button in ${player} player`, async ({
    page,
    extension,
    scenario,
    overlay,
    openOverlay,
  }) => {
    await openOverlay({
      youtube: purchases,
      viewport,
      layout,
      appearance: { backgroundColor: { r: 12, g: 16, b: 24, a: 0.8 }, fontColor: { r: 245, g: 240, b: 230, a: 1 } },
    })
    const chat = overlay.chat()
    const before = await overlay.getGeometry()
    const saved = await savedLayout(extension, viewport)
    await overlay.openPurchase('Buy Jewels')
    await overlay.expectLayout(room)
    await expect(overlay.controls()).toHaveCount(0)
    expect(await overlay.getResizeDirections()).toEqual([])

    const offer = chat.locator('#fixture-jewels-page')
    const header = offer.locator('ytd-engagement-panel-title-header-renderer')
    const list = offer.locator(':scope > #content')
    const lastChoice = chat.getByRole('radio', { name: 'Jewels package 8' })
    const buy = chat.getByRole('button', { name: 'Buy fixture Jewels' })
    await expectInside(header, overlay.chatIframe())
    await expectStyles(chat, 'color', 'rgb(245, 240, 230)', ['#fixture-jewels-page #title-text', '#fixture-jewels-page #header button'])
    await expectStyles(chat, 'fill', 'rgb(245, 240, 230)', ['#fixture-jewels-page #header path'])
    await expectStyles(chat, 'background-color', 'rgb(255, 255, 255)', ['.fixture-jewels-choice'])
    await expectStyles(chat, 'color', 'rgb(15, 15, 15)', ['.fixture-jewels-choice span'])
    await expectStyles(chat, 'background-color', 'rgb(6, 95, 212)', ['[data-jewels-checkout]'])
    const wide = offer.evaluate(element =>
      [element, ...element.querySelectorAll('.ytPdpViewModelColumnContainer, .ytPdpViewModelColumn')].filter(
        part => part.scrollWidth > part.clientWidth,
      ),
    )
    expect(await wide, 'parts that are cut off at the side').toEqual([])

    await list.hover({ position: { x: 24, y: 24 } })
    await page.mouse.wheel(0, 1400)
    await expect.poll(() => list.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
    await lastChoice.click()
    await expect(lastChoice).toBeChecked()
    await expectInside(lastChoice, list)
    await page.keyboard.press('Tab')
    await expect(buy).toBeFocused()
    await expectInside(buy, list)

    // A button that is almost in view: the browser alone would leave its last pixels cut off.
    await page.keyboard.press('Shift+Tab')
    await expect(lastChoice).toBeFocused()
    await list.hover({ position: { x: 24, y: 24 } })
    const hidden = () =>
      buy.evaluate(element => {
        const list = element.closest('ytd-engagement-panel-section-list-renderer')?.querySelector(':scope > #content')
        return element.getBoundingClientRect().bottom - (list?.getBoundingClientRect().bottom ?? Number.NaN)
      })
    await page.mouse.wheel(0, (await hidden()) - 6)
    await expect.poll(async () => Math.round(await hidden())).toBe(6)
    await page.keyboard.press('Tab')
    await expect(buy).toBeFocused()
    await expectInside(buy, list)
    await expectInside(header, overlay.chatIframe())

    await chat.getByRole('button', { name: 'Close Buy Jewels' }).click()
    await overlay.expectLayout(before)
    expect(await savedLayout(extension, viewport)).toEqual(saved)
    expect(await scenario.isFullscreen()).toBe(true)
    expect(await purchaseEvents(chat)).toEqual({ opened: ['support menu', 'Buy Jewels'], alteredClicks: 0, newWindows: 0, confirmed: 0 })
  })
}
