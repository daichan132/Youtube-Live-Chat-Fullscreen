import { expect, test } from '@e2e/fixtures'
import type { ExtensionOverlay } from '@e2e/pages/ExtensionOverlay'
import { type ChatStack, installScrollingChat, measureChat, measureFrames, measureMovement } from '@e2e/support/nativeChatLayout'
import { liveStream, replay } from '@e2e/support/youtubeScenario'
import { expectToStay } from '@e2e/utils/steady'
import { patchOverlayStore } from '@e2e/utils/storageHelper'
import type { FrameLocator, Page } from '@playwright/test'

// The mode that shows only messages, and the rest of the chat under the pointer. Which elements
// count as a header or a message box, and when they are let go, is covered without a browser, in
// `chatOnlyChrome.dom.spec.ts`.

const layout = { x: 100, y: 80, width: 400, height: 400 }
const display = { contentMode: 'messages-only' } as const
const appearance = { spacing: 0, fontSize: 14, showSuperChatBar: false }

const onlyMessages: ChatStack = { above: 12, header: 0, ticker: 0, list: 376, footer: 0, composer: 0, below: 12 }
const wholeChat: ChatStack = { above: 0, header: 56, ticker: 0, list: 280, footer: 0, composer: 64, below: 0 }

const pointAtChat = (overlay: ExtensionOverlay) => overlay.frame().hover({ position: { x: 100, y: 100 } })
const pointAtVideo = (page: Page) => page.mouse.move(1000, 600)
const expectStack = (overlay: ExtensionOverlay, stack: ChatStack) =>
  expect.poll(async () => (await measureChat(overlay.chat())).stack).toEqual(stack)

/**
 * Points at the chat or away from it, and checks the whole movement until the chat has settled: the
 * window keeps its size, the parts always fill it, and an edge that changes never goes too far.
 */
const expectSmoothChange = async (overlay: ExtensionOverlay, point: () => Promise<unknown>, from: ChatStack, to: ChatStack) => {
  const frames = await measureMovement(overlay.chat(), async () => {
    await point()
    await expectStack(overlay, to)
  })
  expect(frames.length).toBeGreaterThan(1)
  for (const { stack, sizes } of frames) {
    expect(sizes).toEqual({ iframe: '400x400', document: '400x400', renderer: '400x400' })
    expect(Object.values(stack).reduce((sum, height) => sum + height, 0)).toBeCloseTo(400, 0)
    for (const edge of ['above', 'below'] as const) {
      expect(stack[edge], edge).toBeGreaterThanOrEqual(Math.min(from[edge], to[edge]))
      expect(stack[edge], edge).toBeLessThanOrEqual(Math.max(from[edge], to[edge]))
    }
  }
  return frames.map(({ stack }) => stack)
}

const passedBetween = (stacks: ChatStack[], part: keyof ChatStack, from: ChatStack, to: ChatStack) =>
  stacks.some(stack => stack[part] > Math.min(from[part], to[part]) && stack[part] < Math.max(from[part], to[part]))

for (const { nested, spacing } of [
  { nested: true, spacing: 0 },
  { nested: false, spacing: 6 },
]) {
  test(`leaves 12 pixels around the messages of a ${nested ? 'nested' : 'direct'} chat, and none around the whole chat`, async ({
    page,
    extension,
    overlay,
    openOverlay,
  }) => {
    await openOverlay({ layout, appearance: { ...appearance, spacing } })
    const chat = overlay.chat()
    await installScrollingChat(chat, { nested })
    await expectStack(overlay, wholeChat)
    const rows = { height: 24, gap: spacing * 2 }
    expect((await measureChat(chat)).rows).toEqual(rows)

    await pointAtVideo(page)
    await patchOverlayStore(extension, { profile: { display } })
    await expectStack(overlay, onlyMessages)
    expect((await measureChat(chat)).rows).toEqual(rows)

    const opening = await expectSmoothChange(overlay, () => pointAtChat(overlay), onlyMessages, wholeChat)
    const closing = await expectSmoothChange(overlay, () => pointAtVideo(page), wholeChat, onlyMessages)
    for (const part of ['above', 'header', 'composer', 'below'] as const) {
      expect(passedBetween(opening, part, onlyMessages, wholeChat), `${part} while opening`).toBe(true)
      expect(passedBetween(closing, part, wholeChat, onlyMessages), `${part} while closing`).toBe(true)
    }

    await chat.locator('#fixture-footer').evaluate(footer => footer.removeAttribute('hidden'))
    await expectStack(overlay, { ...onlyMessages, list: 316, footer: 60 })
    await patchOverlayStore(extension, { profile: { appearance: { showSuperChatBar: true } } })
    await expectStack(overlay, { ...onlyMessages, ticker: 32, list: 284, footer: 60 })

    await patchOverlayStore(extension, { profile: { display: { contentMode: 'full-chat' } } })
    await expectStack(overlay, { ...wholeChat, ticker: 32, list: 188, footer: 60 })
  })
}

for (const { kind, header, reducedMotion } of [
  { kind: 'a replay', header: true, reducedMotion: false },
  { kind: 'a replay without a header', header: false, reducedMotion: false },
  { kind: 'a replay for a viewer who prefers less motion', header: true, reducedMotion: true },
]) {
  test(`changes only the edges that ${kind} has`, async ({ page, extension, overlay, openOverlay }) => {
    await page.emulateMedia({ reducedMotion: reducedMotion ? 'reduce' : 'no-preference' })
    await openOverlay({ youtube: replay(), layout, appearance, display })
    const chat = overlay.chat()
    await installScrollingChat(chat, { header, composer: false })
    await pointAtVideo(page)
    await expectStack(overlay, onlyMessages)
    await expect(chat.locator('yt-live-chat-renderer')).toHaveCSS('transition-duration', reducedMotion ? '0.001s' : '0.26s')

    const opened: ChatStack = header ? { ...onlyMessages, above: 0, header: 56, list: 332 } : onlyMessages
    const opening = await expectSmoothChange(
      overlay,
      async () => {
        await pointAtChat(overlay)
        await expect(chat.locator('body')).not.toHaveClass(/chat-only-display/)
      },
      onlyMessages,
      opened,
    )
    await expectSmoothChange(
      overlay,
      async () => {
        await pointAtVideo(page)
        await expect(chat.locator('body')).toHaveClass(/chat-only-display/)
      },
      opened,
      onlyMessages,
    )
    if (!reducedMotion) expect(passedBetween(opening, 'header', onlyMessages, opened)).toBe(header)

    await patchOverlayStore(extension, { profile: { display: { contentMode: 'full-chat' } } })
    await expectStack(overlay, { ...onlyMessages, above: 0, header: header ? 56 : 0, list: header ? 344 : 400, below: 0 })
  })
}

/** Keeps the browser busy when a movement starts, so that its first frame is painted late. */
const delayFirstFrame = (chat: FrameLocator) =>
  chat.locator('body').evaluate(body => {
    let moving = false
    new MutationObserver(() => {
      const starts = !moving && body.classList.contains('chat-only-transition-ready')
      moving = body.classList.contains('chat-only-transition-ready')
      const until = performance.now() + (starts ? 250 : 0)
      while (performance.now() < until);
    }).observe(body, { attributeFilter: ['class'] })
  })

for (const { place, scrollTo, busy } of [
  { place: 'an older message', scrollTo: 240, busy: false },
  { place: 'the newest message', scrollTo: 10_000, busy: false },
  { place: 'an older message', scrollTo: 240, busy: true },
  { place: 'the newest message', scrollTo: 10_000, busy: true },
]) {
  test(`keeps ${place} in view while the rest of the chat opens and closes${busy ? ' in a busy browser' : ''}`, async ({
    page,
    overlay,
    openOverlay,
  }) => {
    await openOverlay({ layout, appearance, display })
    const chat = overlay.chat()
    await installScrollingChat(chat)
    if (busy) await delayFirstFrame(chat)
    await pointAtVideo(page)
    const settled = async (stack: ChatStack) => {
      await expectStack(overlay, stack)
      await expect(chat.locator('body')).not.toHaveClass(/chat-only-transition-ready/)
    }
    await settled(onlyMessages)
    const scroller = chat.locator('#item-scroller')
    await expect.poll(() => scroller.evaluate(element => element.style.overflowAnchor)).toBe('')
    await scroller.evaluate((element, top) => {
      element.scrollTop = top
    }, scrollTo)
    const older = scrollTo === 240
    await expect(chat.locator('#show-more')).toHaveCSS('visibility', older ? 'visible' : 'hidden')

    const before = (await measureChat(chat)).scroll
    const expectSamePlace = async () => {
      const { sixteenthRow, toEnd } = (await measureChat(chat)).scroll
      if (older) expect(sixteenthRow).toBeCloseTo(before.sixteenthRow, 0)
      else expect(toEnd).toBeLessThanOrEqual(1)
    }
    const frames = await measureFrames(chat, async () => {
      await pointAtChat(overlay)
      await settled(wholeChat)
      await expectSamePlace()
      await chat.locator('#items').evaluate(items => {
        items.insertAdjacentHTML('beforeend', '<yt-live-chat-text-message-renderer>A new message</yt-live-chat-text-message-renderer>')
      })
      await expect(expectSamePlace).toPass({ timeout: 3000 })
      await pointAtVideo(page)
      await settled(onlyMessages)
      await expectSamePlace()
    })
    // YouTube's button to the newest message must not flash while the list changes its height.
    expect(frames.length).toBeGreaterThan(5)
    expect(new Set(frames.map(frame => frame.jumpButton))).toEqual(new Set([older ? 'visible' : 'hidden']))

    if (older) {
      await pointAtChat(overlay)
      await page.mouse.wheel(0, 100)
      await expect.poll(async () => (await measureChat(chat)).scroll.top).toBeGreaterThan(before.top + 75)
      await settled(wholeChat)
      await expectToStay(async () => (await measureChat(chat)).scroll.top, 200)
    }
  })
}
for (const { change, replacesChat } of [
  { change: 'opens the list of participants', replacesChat: false },
  { change: 'builds the hidden chat anew', replacesChat: true },
]) {
  test(`gives another page of the chat the whole window when YouTube ${change}`, async ({ page, overlay, openOverlay }) => {
    await openOverlay({ youtube: liveStream(), layout, display: { ...display, idleVisibility: 'always-visible' } })
    const chat = overlay.chat()
    await installScrollingChat(chat)
    await chat.locator('#content-pages').evaluate((pages, replacesChat) => {
      pages.style.position = 'relative'
      pages.insertAdjacentHTML(
        'beforeend',
        `<yt-live-chat-participant-list-renderer style="display: none; position: absolute; inset: 0">
          <button aria-label="Back to the chat">Back</button>
        </yt-live-chat-participant-list-renderer>`,
      )
      const participants = pages.querySelector<HTMLElement>('yt-live-chat-participant-list-renderer')
      const messages = () => pages.querySelector<HTMLElement>('#chat-messages')
      const show = (page: 'participants' | 'messages') => {
        if (!participants) return
        const before = messages()
        if (page === 'participants' && replacesChat) before?.replaceWith(before.cloneNode(true))
        messages()?.style.setProperty('display', page === 'messages' ? 'flex' : 'none')
        participants.style.display = page === 'messages' ? 'none' : 'block'
        participants.classList.toggle('iron-selected', page === 'participants')
      }
      const open = pages.ownerDocument.createElement('button')
      open.setAttribute('aria-label', 'Participants')
      open.onclick = () => show('participants')
      pages.querySelector('yt-live-chat-header-renderer')?.append(open)
      participants?.querySelector('button')?.addEventListener('click', () => show('messages'))
    }, replacesChat)

    await pointAtChat(overlay)
    await chat.getByRole('button', { name: 'Participants' }).click()
    const participants = chat.locator('yt-live-chat-participant-list-renderer')
    await expect(participants).toBeVisible()
    await pointAtVideo(page)
    const edges = () =>
      participants.evaluate(element => {
        const { top, bottom } = element.getBoundingClientRect()
        return { above: top, below: window.innerHeight - bottom }
      })
    await expect.poll(edges).toEqual({ above: 0, below: 0 })
    await expectToStay(edges, 400)

    await chat.getByRole('button', { name: 'Back to the chat' }).click()
    await expect.poll(async () => chat.locator('#input-panel').evaluate(element => element.getBoundingClientRect().height)).toBe(64)
    await expect
      .poll(async () => chat.locator('yt-live-chat-header-renderer').evaluate(element => element.getBoundingClientRect().height))
      .toBe(56)
    await pointAtVideo(page)
    await expect.poll(async () => chat.locator('#input-panel').evaluate(element => element.getBoundingClientRect().height)).toBe(0)
    await expect
      .poll(async () => chat.locator('yt-live-chat-header-renderer').evaluate(element => element.getBoundingClientRect().height))
      .toBe(0)
  })
}

test('lets the menu of the header and the reactions be used under the pointer', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout, appearance, display })
  const chat = overlay.chat()
  await installScrollingChat(chat)
  await chat.locator('yt-live-chat-renderer').evaluate(renderer => {
    renderer
      .querySelector('yt-live-chat-header-renderer')
      ?.insertAdjacentHTML(
        'beforeend',
        '<button id="fixture-menu" style="position: absolute; left: 20px; top: 48px; width: 180px; height: 96px">Menu</button>',
      )
    renderer.insertAdjacentHTML(
      'beforeend',
      `<yt-reaction-control-panel-view-model style="position: absolute; right: 16px; bottom: 16px">
        <button id="fixture-reaction" style="width: 44px; height: 44px">React</button>
      </yt-reaction-control-panel-view-model>`,
    )
  })
  await pointAtVideo(page)
  await expectStack(overlay, onlyMessages)
  await pointAtChat(overlay)
  await expectStack(overlay, wholeChat)
  // Every corner of them can be reached: the header does not cut off its menu.
  for (const [button, width, height] of [
    [chat.locator('#fixture-menu'), 180, 96],
    [chat.locator('#fixture-reaction'), 44, 44],
  ] as const) {
    for (const x of [4, width - 4]) for (const y of [4, height - 4]) await button.click({ position: { x, y } })
  }
})
