import { YouTubeWatchPage } from '@e2e/pages/YouTubeWatchPage'
import type { Box } from '@e2e/utils/bounds'
import type { Page } from '@playwright/test'
import { compileYouTubePage, nativeChatSrc } from './compiler'
import { replay, type YouTubePage } from './pages'

const NATIVE_CHAT = 'ytd-live-chat-frame'

/** YouTube, played by local pages. Tests say here what YouTube does, and look at the result through the overlay. */
export class YouTubeScenario {
  private readonly watchPage: YouTubeWatchPage
  private shown: YouTubePage | null = null

  constructor(private readonly page: Page) {
    this.watchPage = new YouTubeWatchPage(page)
  }

  async load(youtube: YouTubePage) {
    const { url, html } = await this.show(youtube)
    await this.page.route(url, route => route.fulfill({ contentType: 'text/html', body: html }), { times: 1 })
    await this.page.goto(url, { waitUntil: 'domcontentloaded' })
  }

  enterFullscreen() {
    return this.watchPage.enterFullscreen()
  }

  exitFullscreen() {
    return this.watchPage.expectFullscreenExited()
  }

  isFullscreen() {
    return this.page.evaluate(() => document.fullscreenElement !== null)
  }

  /** YouTube's own chat beside the video. The extension shows this iframe where it can, and puts it back afterwards. */
  nativeChatIframe() {
    return this.page.locator(`${NATIVE_CHAT} > #chatframe`)
  }

  /** The inside of YouTube's own chat, while it is beside the video. */
  nativeChat() {
    return this.page.frameLocator(`${NATIVE_CHAT} > #chatframe`)
  }

  /** The viewer goes on to another video. YouTube replaces the page's content without loading a new page. */
  async spaNavigate(youtube: YouTubePage) {
    await this.page.evaluate(
      async ({ url, title, bodyHtml, startScript }) => {
        if (document.fullscreenElement) await document.exitFullscreen()
        document.dispatchEvent(new Event('yt-navigate-start'))
        history.pushState({}, '', url)
        document.title = title
        document.body.innerHTML = bodyHtml
        new Function(startScript)()
        document.dispatchEvent(new Event('yt-page-data-updated'))
        document.dispatchEvent(new Event('yt-navigate-finish'))
      },
      await this.show(youtube),
    )
  }

  /** YouTube is about to go to another address and then does not. */
  async cancelMoveTo(path: string) {
    const cancelled = await this.page.evaluate(destination => {
      let prevented = false
      navigation.addEventListener(
        'navigate',
        event => {
          event.preventDefault()
          prevented = event.defaultPrevented
        },
        { once: true },
      )
      const before = location.href
      history.pushState({}, '', destination)
      return prevented && location.href === before
    }, path)
    if (!cancelled) throw new Error('The browser went to the other address.')
  }

  async moveTo(path: string) {
    await this.page.evaluate(destination => history.pushState({}, '', destination), path)
  }

  async replaceAddress(path: string) {
    await this.page.evaluate(destination => history.replaceState({}, '', destination), path)
  }

  async goBack() {
    await this.page.evaluate(() => history.back())
  }

  /** Captions, or other parts of the player that the chat makes room for. */
  async addCaptionObstacle(bounds: Box, parentHidden = false) {
    await this.page.evaluate(
      ({ bounds, parentHidden }) => {
        const player = document.getElementById('movie_player')
        if (!player) throw new Error('The fixture player is unavailable.')
        const parent = document.createElement('div')
        parent.dataset.fixtureCaptionParent = 'true'
        parent.hidden = parentHidden
        const caption = document.createElement('div')
        caption.className = 'ytp-caption-window-container'
        caption.dataset.fixtureCaption = 'true'
        Object.assign(caption.style, {
          position: 'absolute',
          left: `${bounds.x}px`,
          top: `${bounds.y}px`,
          width: `${bounds.width}px`,
          height: `${bounds.height}px`,
        })
        parent.append(caption)
        player.append(parent)
      },
      { bounds, parentHidden },
    )
  }

  async setCaptionParentHidden(hidden: boolean) {
    await this.page.evaluate(value => {
      const parent = document.querySelector<HTMLElement>('[data-fixture-caption-parent]')
      if (!parent) throw new Error('The fixture caption parent is unavailable.')
      parent.hidden = value
    }, hidden)
  }

  /** YouTube has its own button for the chat in the player's controls. It counts how often it was used. */
  async addPlayerChatButton() {
    await this.page.evaluate(() => {
      const button = document.createElement('button')
      button.type = 'button'
      button.setAttribute('aria-label', 'Open chat')
      button.innerHTML = '<span>Chat</span>'
      button.dataset.uses = '0'
      button.addEventListener('click', () => {
        button.dataset.uses = String(Number(button.dataset.uses) + 1)
      })
      document.querySelector('.ytp-right-controls')?.prepend(button)
    })
    return this.page.getByRole('button', { name: 'Open chat' })
  }

  /** YouTube takes its chat off the page, with the place where it was. */
  async removeNativeChat() {
    await this.page.locator(NATIVE_CHAT).evaluate(host => host.remove())
  }

  /** YouTube makes a place for its chat, with nothing in it yet. */
  async addNativeChatPlace() {
    await this.addNativeChatHtml('')
  }

  /** YouTube opens its own chat beside the video. */
  async openNativeChat(src = this.nativeChatSrc()) {
    await this.addNativeChatHtml(`<iframe id="chatframe" class="ytd-live-chat-frame" src="${src}"></iframe>`)
  }

  /** The address of the chat that YouTube opens beside the video. */
  nativeChatSrc() {
    return nativeChatSrc(this.current())
  }

  /** The chat that the viewer has open breaks, and YouTube says that something on the page is new. */
  async breakOpenChat() {
    await this.page.evaluate(() => {
      const chat = window.__ylcHelpers.getExtensionIframe()?.contentDocument
      if (!chat) throw new Error('No chat is open.')
      const unavailable = chat.createElement('yt-live-chat-unavailable-message-renderer')
      unavailable.textContent = 'Chat is disabled'
      chat.body.replaceChildren(unavailable)
      document.dispatchEvent(new Event('yt-page-data-updated'))
    })
  }

  /** YouTube loads the replay into the chat that the viewer has open. */
  async loadReplayInOpenChat() {
    await this.becomeReplay()
    await this.page.evaluate(
      src =>
        new Promise<void>((resolve, reject) => {
          const iframe = window.__ylcHelpers.getExtensionIframe()
          if (!iframe?.contentWindow) return reject(new Error('No chat is open.'))
          iframe.addEventListener('load', () => resolve(), { once: true })
          iframe.contentWindow.location.assign(src)
        }),
      this.nativeChatSrc(),
    )
  }

  /** YouTube keeps the replay closed behind a button that opens it beside the video. */
  async offerReplay() {
    await this.becomeReplay()
    await this.addNativeChatHtml(`
      <template><iframe id="chatframe" class="ytd-live-chat-frame" src="${this.nativeChatSrc()}"></iframe></template>
      <div id="show-hide-button"><button type="button" aria-label="Show chat replay">Show chat replay</button></div>
    `)
    await this.page.locator(`${NATIVE_CHAT} #show-hide-button button`).evaluate(button => {
      const template = button.closest('ytd-live-chat-frame')?.querySelector('template')
      button.addEventListener('click', () => {
        document.querySelector('ytd-watch-flexy')?.setAttribute('live-chat-present-and-expanded', '')
        template?.replaceWith(template.content)
      })
    })
  }

  /** The stream is over. YouTube says so in the page's data, and the address stays the same. */
  async endStream() {
    await this.page.evaluate(id => {
      document.querySelector('ytd-watch-flexy')?.removeAttribute('is-live-now')
      Object.assign(document.getElementById('movie_player') ?? {}, {
        getVideoData: () => ({ isLive: false, isLiveContent: true, video_id: id }),
      })
      document.dispatchEvent(new Event('yt-page-data-updated'))
    }, this.current().id)
  }

  /** YouTube puts its player together again on the way out of fullscreen. An iframe in the player loses its page. */
  async rebuildPlayerOnFullscreenExit() {
    await this.page.evaluate(() => {
      document.addEventListener('fullscreenchange', () => {
        const player = document.getElementById('movie_player')
        if (document.fullscreenElement || !player) return
        const place = document.createComment('player')
        player.replaceWith(place)
        place.replaceWith(player)
      })
    })
  }

  /** From here on, the chat of the same video is its replay. */
  private async becomeReplay() {
    const { id, title } = this.current()
    await this.show(replay({ id, title }))
  }

  private async addNativeChatHtml(html: string) {
    await this.page.evaluate(
      ({ id, html }) => {
        const container = document.getElementById('chat-container')
        if (!container) throw new Error('The page has no room for a chat.')
        container.insertAdjacentHTML('beforeend', `<ytd-live-chat-frame video-id="${id}">${html}</ytd-live-chat-frame>`)
      },
      { id: this.current().id, html },
    )
  }

  /** Answers with the chat of this video from now on, whoever asks for it. */
  private async show(youtube: YouTubePage) {
    this.shown = youtube
    const compiled = compileYouTubePage(youtube)
    const { chat } = compiled
    if (chat) await this.page.route(chat.pattern, route => route.fulfill({ contentType: 'text/html', body: chat.html }))
    return compiled
  }

  private current() {
    if (!this.shown) throw new Error('Load a page first.')
    return this.shown
  }
}
