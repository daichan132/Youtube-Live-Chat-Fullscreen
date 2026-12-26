import { SHADOW_HOST_ID, SWITCH_BUTTON_CONTAINER_ID } from '../../entrypoints/content/constants/domIds.ts'
import { youtubeSelectorCatalog as catalog } from '../../entrypoints/content/platform/youtube/selectorCatalog.ts'
import { getYouTubeContentSurface } from '../../entrypoints/content/platform/youtube/youtubeSurface.ts'

// Serialized by Playwright. Read one snapshot, without activating a tab, opening the popup or reading messages.
const observe = ({ hostId, switchId, selectors, videoId }) => {
  const host = document.getElementById(hostId)
  const slot = document.getElementById(switchId)
  const pressed = slot?.querySelector('button')?.getAttribute('aria-pressed')
  const root = host?.shadowRoot
  const overlay = root?.querySelector('[data-ylc-overlay-container]')

  const availability = () => {
    // A stale SPA subtree or an ambiguous source must not explain away a missing overlay.
    const native = document.querySelectorAll(selectors.frame)
    const mounted = root?.querySelectorAll('iframe[data-ylc-chat="true"]') ?? []
    const frames = [...native, ...mounted]
    if (frames.length !== 1) return 'unknown'
    const [frame] = frames
    const doc = frame.contentDocument
    if (!doc) return 'unknown'
    const url = new URL(doc.URL)
    if (url.origin !== 'https://www.youtube.com' || !['/live_chat', '/live_chat_replay'].includes(url.pathname)) return 'unknown'
    const owner = frame.closest(selectors.host)?.getAttribute('video-id')
    const observed = frame.getAttribute('data-ylc-observed-video-id')
    const sources = [url.searchParams.get('v'), owner, observed, frame.getAttribute('video-id')].filter(Boolean)
    const pageIds = [...document.querySelectorAll(selectors.surface)].map(node => node.getAttribute('video-id')).filter(Boolean)
    if (!sources.length || (!videoId && !pageIds.length) || new Set([videoId, ...pageIds, ...sources].filter(Boolean)).size !== 1) {
      return 'unknown'
    }
    if (doc.querySelector(selectors.unavailable)) return 'unavailable'
    return doc.querySelector(selectors.renderer) && doc.querySelector(selectors.list) ? 'ready' : 'unknown'
  }
  return {
    fullscreen: Boolean(document.fullscreenElement),
    extensionDomMounted: Boolean(host || slot),
    overlayMounted: Boolean(overlay),
    enabled: pressed === 'true' ? true : pressed === 'false' ? false : null,
    chatAvailability: availability(),
  }
}

const assessOverlay = ({ fullscreen, overlayMounted, enabled, chatAvailability }) => {
  if (!fullscreen || enabled === false || chatAvailability === 'unavailable') {
    return overlayMounted ? 'unknown' : 'expected-absence'
  }
  if (overlayMounted) return 'overlay-mounted'
  if (enabled === true && chatAvailability === 'ready') return 'missing-overlay'
  return 'unknown'
}

export const readOverlaySummary = async page => {
  const href = page.url()
  const surface = getYouTubeContentSurface(href)
  const observation = await page.evaluate(observe, {
    videoId: surface?.videoId,
    hostId: SHADOW_HOST_ID,
    switchId: SWITCH_BUTTON_CONTAINER_ID,
    selectors: {
      surface: [...catalog.watchSurface.selectors, ...catalog.player.selectors].join(','),
      frame: catalog.nativeChatIframe.selectors.join(','),
      host: catalog.nativeChatHost.selectors.join(','),
      unavailable: catalog.chatUnavailableMessage.selectors.join(','),
      renderer: catalog.chatRenderer.selectors.join(','),
      list: catalog.chatItemListRenderer.selectors.join(','),
    },
  })
  if (page.url() !== href) throw new Error('Inspection target changed')
  // Only allow booleans and fixed categories across the CLI boundary, even on an untrusted page.
  const summary = {
    fullscreen: observation.fullscreen === true,
    extensionDomMounted: observation.extensionDomMounted === true,
    overlayMounted: observation.overlayMounted === true,
    enabled: typeof observation.enabled === 'boolean' ? observation.enabled : null,
    chatAvailability: surface && ['ready', 'unavailable'].includes(observation.chatAvailability) ? observation.chatAvailability : 'unknown',
  }
  return { ...summary, assessment: surface ? assessOverlay(summary) : 'unknown' }
}
