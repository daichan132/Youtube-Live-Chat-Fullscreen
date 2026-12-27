import { afterEach, describe, expect, it, vi } from 'vitest'
import { YLC_OWNED_ATTR, YLC_SOURCE_ATTR, YLC_SOURCE_LIVE } from '@/entrypoints/content/chat/shared/iframeDom'
import { collectPageObservation } from './collectPageObservation'
import {
  archivePlayerChatToggleProbe,
  archivePlayerControlGroups,
  archiveSidebarOpenControlProbe,
  nativeChatHostProbe,
  nativeChatIframeProbe,
  nativeChatOpenSlotProbe,
} from './selectorCatalog'

describe('collectPageObservation', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('shares channel-live identity and native probes within a pass, then reads them again after replacement', () => {
    window.history.replaceState({}, '', '/@channel/live')
    document.body.innerHTML = `
      <ytd-watch-flexy video-id="first">
        <div id="movie_player"></div>
        <ytd-live-chat-frame video-id="first">
          <iframe id="chatframe" src="/live_chat?v=first"></iframe>
          <div id="show-hide-button"><button>Chat</button></div>
        </ytd-live-chat-frame>
      </ytd-watch-flexy>`
    const player = document.getElementById('movie_player')
    const watch = document.querySelector('ytd-watch-flexy')
    if (!player || !watch) throw new Error('Missing player')
    const getVideoData = vi.fn(() => ({ video_id: watch.getAttribute('video-id'), isLive: true }))
    Object.assign(player, { getVideoData })
    const query = vi.spyOn(document, 'querySelectorAll')
    const first = collectPageObservation()
    expect(first.evidence).toMatchObject({ videoId: 'first', sourceKind: 'native-live' })
    expect(first.targets.archiveOpenControl).toBe(document.querySelector('button'))
    expect(getVideoData).toHaveBeenCalledOnce()
    for (const selector of [...nativeChatHostProbe.selectors, ...nativeChatIframeProbe.selectors]) {
      expect(query.mock.calls.filter(([value]) => value === selector)).toHaveLength(1)
    }

    watch.setAttribute('video-id', 'next')
    expect(collectPageObservation().evidence.videoId).toBeNull()
    watch.querySelector('ytd-live-chat-frame')?.remove()
    const next = collectPageObservation()
    expect(next.evidence).toMatchObject({ videoId: 'next', sourceKind: null })
    expect(next.targets.archiveOpenControl).toBeNull()
    expect(getVideoData).toHaveBeenCalledTimes(3)
  })

  it('skips archive button searches without a matching chat host, even with a stale replay button', () => {
    window.history.replaceState({}, '', '/watch?v=current')
    document.body.innerHTML = `
      <ytd-live-chat-frame video-id="previous">
        <div id="show-hide-button"><button aria-label="Show chat replay"></button></div>
      </ytd-live-chat-frame>`
    const query = vi.spyOn(document, 'querySelectorAll')
    expect(collectPageObservation().targets.archiveOpenControl).toBeNull()
    for (const selector of [
      ...nativeChatOpenSlotProbe.selectors,
      ...archivePlayerControlGroups.map(group => group.root),
      ...archiveSidebarOpenControlProbe.selectors,
      ...archivePlayerChatToggleProbe.selectors,
    ]) {
      expect(query).not.toHaveBeenCalledWith(selector)
    }
  })

  it('does not reuse a managed iframe from the previous video after SPA navigation', () => {
    window.history.replaceState({}, '', '/watch?v=video-2')
    const staleManagedIframe = document.createElement('iframe')
    staleManagedIframe.src = 'https://www.youtube.com/live_chat?v=video-1'
    staleManagedIframe.setAttribute(YLC_OWNED_ATTR, 'true')
    staleManagedIframe.setAttribute(YLC_SOURCE_ATTR, YLC_SOURCE_LIVE)
    document.body.appendChild(staleManagedIframe)

    const observation = collectPageObservation(staleManagedIframe, 4)

    expect(observation.evidence).toMatchObject({
      generation: 4,
      videoId: 'video-2',
      route: 'watch',
      sourceKind: null,
    })
    expect(observation.targets.chatIframe).toBeNull()
  })

  it('classifies ended live metadata as archive while replay DOM is still loading', () => {
    window.history.replaceState({}, '', '/watch?v=archive-1')
    const player = document.createElement('div') as unknown as HTMLElement & {
      getVideoData: () => {
        video_id: string
        isLive: boolean
        isLiveContent: boolean
      }
    }
    player.id = 'movie_player'
    player.getVideoData = () => ({
      video_id: 'archive-1',
      isLive: false,
      isLiveContent: true,
    })
    document.body.appendChild(player)

    const observation = collectPageObservation()

    expect(observation.evidence.videoMode).toBe('archive')
    expect(observation.evidence.chatAvailability).toBe('pending')
  })

  it('falls back to page signals when getVideoData throws during player replacement', () => {
    window.history.replaceState({}, '', '/watch?v=live-1')
    const player = document.createElement('div') as HTMLElement & { getVideoData?: () => never }
    player.id = 'movie_player'
    player.setAttribute('video-id', 'live-1')
    player.getVideoData = () => {
      throw new Error('player replacement in progress')
    }
    const watch = document.createElement('ytd-watch-flexy')
    watch.setAttribute('video-id', 'live-1')
    watch.setAttribute('is-live-now', '')
    document.body.append(player, watch)

    const observation = collectPageObservation()

    expect(observation.evidence.videoMode).toBe('live')
    expect(observation.evidence.chatAvailability).toBe('ready')
  })

  it('supersedes a managed live iframe when the same video exposes archive replay controls', () => {
    window.history.replaceState({}, '', '/watch?v=ending-live')
    const player = document.createElement('div') as unknown as HTMLElement & {
      getVideoData: () => {
        video_id: string
        isLive: boolean
        isLiveContent: boolean
      }
    }
    player.id = 'movie_player'
    player.setAttribute('video-id', 'ending-live')
    player.getVideoData = () => ({
      video_id: 'ending-live',
      isLive: false,
      isLiveContent: true,
    })
    const watch = document.createElement('ytd-watch-flexy')
    watch.setAttribute('video-id', 'ending-live')
    const managedIframe = document.createElement('iframe')
    managedIframe.src = 'https://www.youtube.com/live_chat?v=ending-live'
    managedIframe.setAttribute(YLC_OWNED_ATTR, 'true')
    managedIframe.setAttribute(YLC_SOURCE_ATTR, YLC_SOURCE_LIVE)
    const chatHost = document.createElement('ytd-live-chat-frame')
    chatHost.setAttribute('video-id', 'ending-live')
    const showHideButton = document.createElement('div')
    showHideButton.id = 'show-hide-button'
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-label', 'Show chat replay')
    showHideButton.append(button)
    chatHost.append(showHideButton)
    document.body.append(player, watch, managedIframe, chatHost)

    const observation = collectPageObservation(managedIframe)

    expect(observation.evidence).toMatchObject({
      videoId: 'ending-live',
      videoMode: 'archive',
      chatAvailability: 'pending',
      sourceKind: null,
      capabilities: { canOpenArchiveChat: true, canCreateManagedLiveChat: false },
    })
    expect(observation.targets.chatIframe).toBeNull()
    expect(observation.targets.archiveOpenControl).toBe(button)
  })

  it('keeps channel live routes active while the current video id is still ambiguous', () => {
    window.history.replaceState({}, '', '/@lofi/live')
    const firstWatch = document.createElement('ytd-watch-flexy')
    firstWatch.setAttribute('video-id', 'video-a')
    const secondWatch = document.createElement('ytd-watch-grid')
    secondWatch.setAttribute('video-id', 'video-b')
    document.body.append(firstWatch, secondWatch)

    const observation = collectPageObservation()

    expect(observation.evidence).toMatchObject({ route: 'live', videoId: null, videoMode: 'unknown', chatAvailability: 'pending' })
  })

  it.each(['live_chat', 'live_chat_replay'])('keeps %s ready when ordinary chat messages mention disabled chat', path => {
    window.history.replaceState({}, '', '/watch?v=video-1')
    const watch = document.createElement('ytd-watch-flexy')
    watch.setAttribute('video-id', 'video-1')
    const host = document.createElement('ytd-live-chat-frame')
    const iframe = document.createElement('iframe')
    iframe.id = 'chatframe'
    iframe.src = `https://www.youtube.com/${path}?v=video-1`
    const doc = document.implementation.createHTMLDocument('chat')
    doc.body.innerHTML = `
      <yt-live-chat-renderer>
        <yt-live-chat-item-list-renderer>
          <yt-live-chat-text-message-renderer>Chat is disabled on another video</yt-live-chat-text-message-renderer>
        </yt-live-chat-item-list-renderer>
      </yt-live-chat-renderer>
      <yt-live-chat-message-renderer>Live chat replay is not available elsewhere</yt-live-chat-message-renderer>
    `
    Object.defineProperty(iframe, 'contentDocument', {
      value: new Proxy(doc, {
        get(target, key) {
          if (key === 'location') return { href: iframe.src }
          const value = Reflect.get(target, key, target)
          return typeof value === 'function' ? value.bind(target) : value
        },
      }),
    })
    host.append(iframe)
    watch.append(host)
    document.body.append(watch)

    const observation = collectPageObservation()

    expect(observation.evidence).toMatchObject({
      sourceKind: path === 'live_chat' ? 'native-live' : 'native-replay',
      chatAvailability: 'ready',
      capabilities: { canBorrowNativeChat: true },
    })
    expect(observation.targets.chatIframe).toBe(iframe)
  })

  it('keeps DOM targets outside the serializable evidence payload', () => {
    window.history.replaceState({}, '', '/watch?v=video-1')
    const player = document.createElement('div')
    player.id = 'movie_player'
    const controls = document.createElement('div')
    controls.className = 'ytp-right-controls'
    player.appendChild(controls)
    document.body.appendChild(player)

    const observation = collectPageObservation()
    const serialized = JSON.parse(JSON.stringify(observation.evidence)) as Record<string, unknown>

    expect(serialized).not.toHaveProperty('player')
    expect(serialized).not.toHaveProperty('rightControls')
    expect(serialized).not.toHaveProperty('chatIframe')
    expect(observation.targets.player).toBe(player)
    expect(observation.evidence.probeIds).toEqual(expect.arrayContaining(['player.v1.1', 'controls.right.v1.1']))
  })
})
