import type { FrameLocator } from '@playwright/test'

/** Heights in pixels of what the chat shows, from top to bottom. Together they fill the window of the chat. */
export type ChatStack = {
  above: number
  header: number
  ticker: number
  list: number
  footer: number
  composer: number
  below: number
}

type ChatMeasures = {
  stack: ChatStack
  /** The chat iframe on the page, its document, and YouTube's outermost element in it. */
  sizes: { iframe: string; document: string; renderer: string }
  rows: { height: number; gap: number }
  scroll: { top: number; toEnd: number; sixteenthRow: number }
  jumpButton: string
}

declare global {
  interface Window {
    /** Set in the chat document by `installScrollingChat`. */
    __ylcChatLayout?: { measure: () => ChatMeasures; startRecording: (movements: boolean) => void; stopRecording: () => ChatMeasures[] }
  }
}

type ChatParts = {
  /** YouTube nests the page of the chat in several elements now. Before, one element held everything. */
  nested: boolean
  header: boolean
  composer: boolean
}

/** Runs in the chat document, so it can use nothing from outside of itself. */
const fillWithScrollingChat = (body: HTMLElement | SVGElement, { nested, header, composer }: ChatParts) => {
  // The styles of the extension stay in the document. These are only YouTube's own, without any space
  // at the edges: that has to come from the extension.
  document.head.insertAdjacentHTML(
    'beforeend',
    `<style>
      html, body { height: 100%; margin: 0; overflow: hidden; }
      [hidden] { display: none !important; }
      yt-live-chat-renderer { display: block; position: relative; width: 100%; height: 100%; padding: 0; }
      .fixture-column { display: flex; flex-direction: column; flex: 1; min-height: 0; padding: 0; }
      yt-live-chat-renderer.fixture-column { height: 100%; }
      yt-live-chat-renderer > #contents.fixture-column { height: 100%; }
      #chat-messages > #contents { position: relative; overflow: hidden; }
      #chat { position: relative; }
      yt-live-chat-header-renderer { display: block; flex: none; height: 56px; }
      #ticker { display: block; flex: none; }
      yt-live-chat-ticker-renderer { display: block; height: 32px; line-height: 32px; }
      yt-live-chat-item-list-renderer { display: flex; flex-direction: column; position: relative; overflow: hidden; flex: 1; min-height: 0; }
      yt-live-chat-item-list-renderer > #contents { position: absolute; inset: 0; }
      #item-scroller { flex: 1; min-height: 0; overflow-y: scroll; overflow-anchor: none; padding: 0; }
      #items { display: flex; flex-direction: column; padding: 0; }
      yt-live-chat-text-message-renderer { display: block; flex: none; box-sizing: border-box; height: 24px; line-height: 24px; padding: 0 10px; }
      #fixture-footer { flex: none; height: 60px; }
      #show-more { position: absolute; bottom: 0; width: 32px; height: 32px; }
      #input-panel { display: block; flex: none; height: 64px; }
      yt-live-chat-message-input-renderer { display: block; height: 100%; }
    </style>`,
  )
  const messages = Array.from(
    { length: 30 },
    (_, index) => `<yt-live-chat-text-message-renderer>Message ${index + 1}</yt-live-chat-text-message-renderer>`,
  )
  const list = `
    <div id="item-scroller" class="yt-live-chat-item-list-renderer"><div id="items">${messages.join('')}</div></div>
    <button id="show-more" style="visibility: hidden" aria-label="Jump to latest">↓</button>
    <div id="fixture-footer" hidden>A message that YouTube keeps below the list</div>`
  const top = `
    ${header ? '<yt-live-chat-header-renderer>Live chat</yt-live-chat-header-renderer>' : ''}
    <div id="ticker"><yt-live-chat-ticker-renderer>Super Chat</yt-live-chat-ticker-renderer></div>`
  const bottom = composer
    ? '<div id="input-panel"><yt-live-chat-message-input-renderer>Say something</yt-live-chat-message-input-renderer></div>'
    : ''
  body.innerHTML = nested
    ? `<yt-live-chat-renderer class="fixture-column">
        <tp-yt-iron-pages id="content-pages" class="fixture-column"><div id="chat-messages" class="fixture-column"><div id="contents" class="fixture-column">
          ${top}
          <div id="chat" class="fixture-column">
            <div class="fixture-column"><yt-live-chat-item-list-renderer><div id="contents" class="fixture-column">${list}</div></yt-live-chat-item-list-renderer></div>
            ${bottom}
          </div>
        </div></div></tp-yt-iron-pages>
      </yt-live-chat-renderer>`
    : `<yt-live-chat-renderer>
        <div id="contents" class="fixture-column">${top}<yt-live-chat-item-list-renderer>${list}</yt-live-chat-item-list-renderer>${bottom}</div>
      </yt-live-chat-renderer>`

  const find = (selector: string) => {
    const element = body.querySelector<HTMLElement>(selector)
    if (!element) throw new Error(`The local chat has no ${selector}.`)
    return element
  }
  const [renderer, scroller, items, jump] = [
    find('yt-live-chat-renderer'),
    find('#item-scroller'),
    find('#items'),
    find('#show-more'),
  ] as const
  const toEnd = () => scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop

  // YouTube shows its button as soon as a resize leaves the end of the list, and hides it a moment later.
  let hideJump = 0
  const updateJumpSoon = () => {
    clearTimeout(hideJump)
    hideJump = window.setTimeout(() => {
      jump.style.visibility = toEnd() > 2 ? 'visible' : 'hidden'
    }, 150)
  }
  new ResizeObserver(() => {
    if (toEnd() <= 2) return
    jump.style.visibility = 'visible'
    updateJumpSoon()
  }).observe(scroller)
  scroller.addEventListener('scroll', updateJumpSoon)
  // It follows new messages only while the viewer is at the end.
  let height = scroller.scrollHeight
  new MutationObserver(() => {
    const following = height - scroller.clientHeight - scroller.scrollTop <= 2
    height = scroller.scrollHeight
    if (following) scroller.scrollTop = scroller.scrollHeight
  }).observe(items, { childList: true })

  const rounded = (value: number) => Number(value.toFixed(2))
  const heightOf = (selector: string) => rounded(body.querySelector(selector)?.getBoundingClientRect().height ?? 0)
  const measure = (): ChatMeasures => {
    const frame = window.frameElement?.getBoundingClientRect()
    const outer = renderer.getBoundingClientRect()
    const page = find('yt-live-chat-renderer > *').getBoundingClientRect()
    const [first, second] = [items.children[0], items.children[1]].map(row => row?.getBoundingClientRect())
    if (!frame || !first || !second) throw new Error('The local chat is not in the page.')
    return {
      stack: {
        above: rounded(page.top - outer.top),
        header: heightOf('yt-live-chat-header-renderer'),
        ticker: heightOf('yt-live-chat-ticker-renderer'),
        list: heightOf('#item-scroller'),
        footer: heightOf('#fixture-footer'),
        composer: heightOf('#input-panel'),
        below: rounded(outer.bottom - page.bottom),
      },
      sizes: {
        iframe: `${frame.width}x${frame.height}`,
        document: `${window.innerWidth}x${window.innerHeight}`,
        renderer: `${outer.width}x${outer.height}`,
      },
      rows: { height: rounded(first.height), gap: rounded(second.top - first.bottom) },
      scroll: { top: scroller.scrollTop, toEnd: toEnd(), sixteenthRow: items.children[15]?.getBoundingClientRect().top ?? Number.NaN },
      jumpButton: jump.style.visibility,
    }
  }

  let frames: ChatMeasures[] = []
  let recording = false
  let recordMovements = false
  // After the frame is painted, so that a correction before the painting does not count as a jump.
  const recordNextFrame = () => {
    requestAnimationFrame(() =>
      setTimeout(() => {
        if (!recording) return
        frames.push(measure())
        recordNextFrame()
      }, 0),
    )
  }
  // A slow computer paints hardly any frame of a short movement. So this measures it at fixed times:
  // all of it is moved there and back before the browser paints, and then it runs as usual.
  const measured = new WeakSet<Animation>()
  document.addEventListener('transitionrun', () => {
    const movements = document.getAnimations().filter(movement => !measured.has(movement))
    if (!recording || !recordMovements || movements.length === 0) return
    const { scrollTop } = scroller
    const starts = movements.map(movement => movement.currentTime)
    for (const share of [0.1, 0.3, 0.6]) {
      for (const movement of movements) movement.currentTime = Number(movement.effect?.getComputedTiming().duration) * share
      frames.push(measure())
    }
    for (const [index, movement] of movements.entries()) {
      movement.currentTime = starts[index] ?? 0
      measured.add(movement)
    }
    scroller.scrollTop = scrollTop
  })
  window.__ylcChatLayout = {
    measure,
    startRecording: movements => {
      frames = []
      recording = true
      recordMovements = movements
      recordNextFrame()
    },
    stopRecording: () => {
      recording = false
      return frames
    },
  }
}

/** Fills the chat with thirty messages in a layout like YouTube's: a header, a ticker, a list that scrolls, and a message box. */
export const installScrollingChat = (chat: FrameLocator, parts: Partial<ChatParts> = {}) =>
  chat.locator('body').evaluate(fillWithScrollingChat, { nested: true, header: true, composer: true, ...parts })

export const measureChat = (chat: FrameLocator) =>
  chat.locator('body').evaluate(() => {
    if (!window.__ylcChatLayout) throw new Error('Call installScrollingChat first.')
    return window.__ylcChatLayout.measure()
  })

const record = async (chat: FrameLocator, movements: boolean, action: () => Promise<unknown>) => {
  await chat.locator('body').evaluate((_, movements) => window.__ylcChatLayout?.startRecording(movements), movements)
  await action()
  return chat.locator('body').evaluate(() => window.__ylcChatLayout?.stopRecording() ?? [])
}

/** Measures the chat after every painted frame until the action is done. */
export const measureFrames = (chat: FrameLocator, action: () => Promise<unknown>) => record(chat, false, action)

/** Like `measureFrames`, and always in the middle of a movement too, also when the computer paints no frame there. */
export const measureMovement = (chat: FrameLocator, action: () => Promise<unknown>) => record(chat, true, action)
