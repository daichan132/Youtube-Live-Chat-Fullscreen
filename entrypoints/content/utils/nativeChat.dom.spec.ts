import { beforeEach, describe, expect, it, vi } from 'vitest'
import { collectArchiveChatControls } from '../platform/youtube/chatControls'
import { isNativeChatToggleButton, openArchiveNativeChatPanel } from './nativeChat'

const CURRENT_VIDEO_ID = 'current-video'

const createChatHost = (videoId = CURRENT_VIDEO_ID) => {
  const host = document.createElement('ytd-live-chat-frame')
  host.setAttribute('data-ylc-observed-video-id', videoId)
  document.body.appendChild(host)
  return host
}

const createUnmarkedCurrentChatHost = () => {
  const host = document.createElement('ytd-live-chat-frame')
  const iframe = document.createElement('iframe')
  iframe.src = `https://www.youtube.com/live_chat_replay?v=${CURRENT_VIDEO_ID}`
  host.appendChild(iframe)
  document.body.appendChild(host)
  return host
}

const createPlayerChatToggle = (label: string, { controls, pressed }: { controls?: string; pressed?: boolean } = {}) => {
  const playerControls = document.createElement('div')
  playerControls.className = 'ytp-right-controls'
  const toggle = document.createElement('toggle-button-view-model')
  const button = document.createElement('button')
  button.setAttribute('aria-label', label)
  if (pressed !== undefined) button.setAttribute('aria-pressed', String(pressed))
  if (controls) button.setAttribute('aria-controls', controls)
  toggle.appendChild(button)
  playerControls.appendChild(toggle)
  document.body.appendChild(playerControls)
  return button
}

const createSidebarShowHideButton = (host: HTMLElement) => {
  const showHide = document.createElement('div')
  showHide.id = 'show-hide-button'
  const button = document.createElement('button')
  showHide.appendChild(button)
  host.appendChild(showHide)
  return button
}

const listenForClick = (button: HTMLElement) => {
  const click = vi.fn()
  button.addEventListener('click', click)
  return click
}

beforeEach(() => {
  document.body.replaceChildren()
  window.history.replaceState({}, '', `/watch?v=${CURRENT_VIDEO_ID}`)
})

describe('openArchiveNativeChatPanel', () => {
  it('opens the current player chat even when a stale host appears first', () => {
    createChatHost('stale-video')
    createChatHost()
    const button = createPlayerChatToggle('Live chat', { pressed: false })
    const click = listenForClick(button)

    expect(openArchiveNativeChatPanel()).toBe(true)
    expect(click).toHaveBeenCalledOnce()
  })

  it('can identify a player toggle through the host iframe alone', () => {
    createUnmarkedCurrentChatHost()
    const button = createPlayerChatToggle('Live chat', { pressed: false })
    const click = listenForClick(button)

    expect(openArchiveNativeChatPanel()).toBe(true)
    expect(click).toHaveBeenCalledOnce()
  })

  it('does not click non-chat player toggles even with a current chat host', () => {
    createChatHost()
    const button = createPlayerChatToggle('Settings', { pressed: false })
    const click = listenForClick(button)

    expect(openArchiveNativeChatPanel()).toBe(false)
    expect(click).not.toHaveBeenCalled()
  })

  it('offers the sidebar button on an unmarked host and opens it before the player toggle', () => {
    const sidebar = createSidebarShowHideButton(createUnmarkedCurrentChatHost())
    const player = createPlayerChatToggle('Live chat', { pressed: false })
    const clickSidebar = listenForClick(sidebar)
    const clickPlayer = listenForClick(player)

    expect(collectArchiveChatControls().canOpen).toBe(true)
    expect(openArchiveNativeChatPanel()).toBe(true)
    expect(clickSidebar).toHaveBeenCalledOnce()
    expect(clickPlayer).not.toHaveBeenCalled()
  })

  const replay = `https://www.youtube.com/live_chat_replay?v=${CURRENT_VIDEO_ID}`
  it.each([
    { state: 'already visible', src: replay, hidden: false, open: false },
    { state: 'hidden', src: replay, hidden: true, open: true },
    { state: 'blank', src: 'about:blank', hidden: false, open: true },
    { state: 'stale', src: 'https://www.youtube.com/live_chat_replay?v=stale-video', hidden: false, open: true },
  ])('handles an expanded marker when chat is $state', ({ src, hidden, open }) => {
    const watch = document.createElement('ytd-watch-flexy')
    watch.setAttribute('live-chat-present-and-expanded', '')
    const iframe = document.createElement('iframe')
    iframe.id = 'chatframe'
    iframe.src = src
    document.body.append(watch, iframe)
    const host = createChatHost()
    if (hidden) host.style.display = 'none'
    const click = listenForClick(createSidebarShowHideButton(host))

    expect(openArchiveNativeChatPanel()).toBe(open)
    expect(click).toHaveBeenCalledTimes(open ? 1 : 0)
  })

  it('can request the host method before YouTube provides visible replay evidence', () => {
    const toggle = vi.fn()
    Object.assign(createChatHost(), { onShowHideChat: toggle })

    expect(collectArchiveChatControls().canOpen).toBe(false)
    expect(openArchiveNativeChatPanel()).toBe(true)
    expect(toggle).toHaveBeenCalledOnce()
  })

  it('finds no opening control without a host or in an empty slot', () => {
    expect(collectArchiveChatControls().canOpen).toBe(false)
    createChatHost().innerHTML = '<div id="show-hide-button"></div>'
    expect(collectArchiveChatControls().canOpen).toBe(false)
  })
})

describe('isNativeChatToggleButton', () => {
  it('recognizes only chat among unlinked player buttons', () => {
    expect(isNativeChatToggleButton(createPlayerChatToggle('Subtitles'))).toBe(false)
    expect(isNativeChatToggleButton(createPlayerChatToggle('Chat'))).toBe(true)
  })
})
