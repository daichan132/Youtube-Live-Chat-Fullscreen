import { CHAT_CONTENT } from './chatContent.ts'
import type { YouTubePage } from './pages'

// The scripts in `scripts/verify` use these pages too, in plain Node. So the files here import each other with `.ts`.

const escapeHtml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

const chatHtml = ({ title, chat, native }: YouTubePage) => {
  // These two bring a whole chat with them, the others only what is added to an empty one.
  const whole = chat === 'purchases' || chat === 'standard-purchases'
  const content = `${whole ? '' : '<yt-live-chat-item-list-renderer></yt-live-chat-item-list-renderer>'}${chat ? CHAT_CONTENT[chat] : ''}`
  const renderer = `<yt-live-chat-renderer>${content}</yt-live-chat-renderer>`
  const stylesheet = native.baseStylesheet ? '<link id="base-css" rel="stylesheet" href="/ylc-fixture-native-base.css">' : ''
  return `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>${escapeHtml(title)} chat</title>${stylesheet}</head>
  <body>${whole ? `<yt-live-chat-app>${renderer}</yt-live-chat-app>` : renderer}</body>
</html>`
}

const unavailableChatHtml = `<!doctype html>
<html>
  <body>
    <yt-live-chat-unavailable-message-renderer>Live chat replay is not available</yt-live-chat-unavailable-message-renderer>
  </body>
</html>`

/** The address of the chat that YouTube opens beside a video. */
export const nativeChatSrc = ({ id, mode, native }: YouTubePage) => {
  const path = mode === 'archive' ? '/live_chat_replay' : '/live_chat'
  if (native.continuationVideoId) return `${path}?continuation=ylc-fixture-${native.continuationVideoId}`
  return mode === 'archive' ? `${path}?v=${id}&continuation=ylc-fixture` : `${path}?v=${id}&fixture=native`
}

const nativeChatHtml = (page: YouTubePage) => {
  const { id, mode, native } = page
  if (native.state === 'absent') return ''
  const opener = mode === 'archive' ? 'Show chat replay' : 'Show chat'
  return `
    <ytd-live-chat-frame${native.hostVideoId === false ? '' : ` video-id="${id}"`}>
      ${native.slot ? `<span id="${native.slot.beforeId}"></span>` : ''}
      <iframe
        id="chatframe"
        class="ytd-live-chat-frame"
        ${native.inlineStyle ? `style="${escapeHtml(native.inlineStyle)}"` : ''}
        ${native.navigateWithoutSrc ? '' : `src="${escapeHtml(nativeChatSrc(page))}"`}
      ></iframe>
      ${native.slot ? `<span id="${native.slot.afterId}"></span>` : ''}
      ${native.showHideControl ? `<div id="show-hide-button"><button type="button" aria-label="${opener}">${opener}</button></div>` : ''}
    </ytd-live-chat-frame>`
}

const bodyHtml = (page: YouTubePage) => `
    <ytd-watch-flexy video-id="${page.id}"${page.mode === 'live' ? ' is-live-now' : ''}></ytd-watch-flexy>
    <div id="movie_player" video-id="${page.id}">
      <button type="button" data-ylc-player-boundary-probe aria-label="Player boundary probe">Player boundary probe</button>
      <div class="ytp-right-controls">
        <button type="button" class="ytp-button ytp-fullscreen-button" aria-label="Full screen">Full screen</button>
      </div>
    </div>
    <div id="secondary">
      <div id="chat-container">${nativeChatHtml(page)}</div>
    </div>`

const watchHtml = (page: YouTubePage) => `<!doctype html>
<html>
  <head>
    <title>${escapeHtml(page.title)}</title>
    <style>
      html, body { margin: 0; width: 100%; height: 100%; background: #0f0f0f; }
      #movie_player { position: relative; width: 1280px; height: 720px; background: #111; color: white; }
      .ytp-right-controls { position: absolute; right: 0; bottom: 0; height: 48px; display: flex; align-items: stretch; }
      .ytp-button { width: 54px; height: 48px; }
      [data-ylc-player-boundary-probe] { position: absolute; left: 24px; bottom: 24px; width: 160px; height: 40px; }
      #secondary { width: 420px; height: 640px; }
      #chat-container, ytd-live-chat-frame, #chatframe { display: block; width: 400px; height: 600px; }
    </style>
  </head>
  <body>
    ${bodyHtml(page)}
    <script>${startScript(page)}</script>
  </body>
</html>`

/** What YouTube's scripts do on a page. It goes there as text, so it can use nothing from this file. */
const startPlayer = ({ id, live, chatAddress }: { id: string; live: boolean; chatAddress: string | null }) => {
  const player = document.getElementById('movie_player')
  const boundary = document.querySelector<HTMLElement>('[data-ylc-player-boundary-probe]')
  if (!player || !boundary) throw new Error('The page has no player.')

  if (chatAddress) document.querySelector<HTMLIFrameElement>('#chatframe')?.contentWindow?.location.assign(chatAddress)
  Object.assign(player, { getVideoData: () => ({ isLive: live, isLiveContent: live, video_id: id }) })
  document.querySelector('.ytp-fullscreen-button')?.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else player.requestFullscreen()
  })
  boundary.addEventListener('click', () => {
    boundary.dataset.ylcClicks = String(Number(boundary.dataset.ylcClicks ?? 0) + 1)
  })
}

const startScript = (page: YouTubePage) => {
  const { id, mode, native } = page
  const start = { id, live: mode === 'live', chatAddress: native.navigateWithoutSrc ? nativeChatSrc(page) : null }
  return `(${startPlayer.toString()})(${JSON.stringify(start)})`
}

const ADDRESSES: Record<YouTubePage['address'], (id: string) => string> = {
  watch: id => `/watch?v=${id}`,
  'direct-live': id => `/live/${id}`,
  'channel-live': () => '/@ylc-fixture/live',
  'legacy-channel-live': () => '/ylc-fixture/live',
}

/** What YouTube answers for a page. */
export const compileYouTubePage = (page: YouTubePage) => ({
  url: `https://www.youtube.com${ADDRESSES[page.address](page.id)}`,
  html: watchHtml(page),
  /** For a video that opens without a new page: YouTube replaces the content and starts its player again. */
  title: page.title,
  bodyHtml: bodyHtml(page),
  startScript: startScript(page),
  chat:
    page.mode === 'ordinary'
      ? null
      : {
          /** Every chat of this kind, in YouTube's own iframe or in one of the extension. */
          pattern: page.mode === 'archive' ? '**/live_chat_replay?*' : '**/live_chat?*',
          html: page.native.state === 'unavailable' ? unavailableChatHtml : chatHtml(page),
        },
})
