import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isNativeChatToggleButton, openArchiveNativeChatPanel } from '../../utils/nativeChat'
import { collectArchiveChatControls, isChatControl } from './chatControls'

const VIDEO_ID = 'current-video'

const createHost = (videoId = VIDEO_ID) => {
  const host = document.createElement('ytd-live-chat-frame')
  host.setAttribute('data-ylc-observed-video-id', videoId)
  document.body.appendChild(host)
  return host
}

const sidebarButton = (host: HTMLElement, label: string) => {
  const slot = document.createElement('div')
  slot.id = 'show-hide-button'
  const button = document.createElement('button')
  button.setAttribute('aria-label', label)
  slot.appendChild(button)
  host.appendChild(slot)
  return button
}

const playerButton = (label: string) => {
  const player = document.createElement('div')
  player.id = 'movie_player'
  const controls = document.createElement('div')
  controls.className = 'ytp-right-controls'
  const model = document.createElement('toggle-button-view-model')
  const button = document.createElement('button')
  button.setAttribute('aria-pressed', 'false')
  button.setAttribute('aria-label', label)
  model.appendChild(button)
  controls.appendChild(model)
  player.appendChild(controls)
  document.body.appendChild(player)
  return { player, model, button }
}

const giveLayoutBox = (element: HTMLElement) => {
  const rect = new DOMRect(0, 0, 20, 20)
  const rects = Object.assign([rect], { item: (index: number) => (index === 0 ? rect : null) })
  vi.spyOn(element, 'getClientRects').mockReturnValue(rects)
}

beforeEach(() => {
  document.body.replaceChildren()
  window.history.replaceState({}, '', `/watch?v=${VIDEO_ID}`)
})

afterEach(() => {
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

describe('YouTube archive control observation', () => {
  it('checks each control area once without confusing document order and fallback priority', () => {
    const host = createHost()
    const container = document.createElement('div')
    container.id = 'chat-container'
    host.before(container)
    const early = sidebarButton(container, 'Show chat')
    const preferred = sidebarButton(host, 'Show chat')
    const { player, button } = playerButton('Show chat')
    player.insertAdjacentHTML(
      'afterbegin',
      '<button-view-model><button aria-pressed="false" aria-label="Chat replay"></button></button-view-model>',
    )
    const outside = player.firstElementChild?.firstElementChild
    const searches = vi.spyOn(document, 'querySelectorAll')

    const result = collectArchiveChatControls(host)
    expect(result.sidebar?.element).toBe(preferred)
    expect(result.sidebar?.probeId).toBe('chat.archive.sidebar.v1.1')
    expect(result.player?.element).toBe(button)
    expect(result.player?.probeId).toBe('chat.archive.player.v2.1')
    expect(result.replay?.element).toBe(outside)
    expect(result.replay?.probeId).toBe('chat.archive.player.v2.4')
    expect(searches.mock.calls.length).toBeLessThanOrEqual(3)

    preferred.remove()
    expect(collectArchiveChatControls(host).sidebar?.element).toBe(early)
  })

  it('prefers a laid-out control and carries provenance without losing separate replay evidence', () => {
    const host = createHost()
    const visible = sidebarButton(host, 'Show chat')
    const replay = document.createElement('button')
    replay.setAttribute('aria-label', 'Show chat replay')
    visible.parentElement?.appendChild(replay)
    giveLayoutBox(visible)

    const result = collectArchiveChatControls()

    expect(result.canOpen).toBe(true)
    expect(result.native?.element).toBe(visible)
    expect(result.native?.visible).toBe(true)
    expect(result.native?.probeId).toBe('chat.archive.sidebar.v1.1')
    expect(result.replay?.element).toBe(replay)
    expect(result.replay?.visible).toBe(false)
  })

  it('searches nested player controls once and keeps separate roots in fallback order', () => {
    const host = createHost()
    const { player, button } = playerButton('Show chat')
    const controls = player.querySelector('.ytp-right-controls')
    if (!controls) throw new Error('Missing player controls')
    const separate = controls.cloneNode(true) as HTMLElement
    const replay = separate.querySelector('button')
    if (!replay) throw new Error('Missing replay button')
    replay.setAttribute('aria-label', 'Chat replay')
    player.after(separate)
    const inPlayer = vi.spyOn(player, 'querySelectorAll')
    const nested = vi.spyOn(controls, 'querySelectorAll')
    const outside = vi.spyOn(separate, 'querySelectorAll')

    const result = collectArchiveChatControls(host)
    expect(result.player?.element).toBe(button)
    expect(result.replay?.element).toBe(replay)
    expect(result.replay?.probeId).toBe('chat.archive.player.v2.1')
    expect(inPlayer).toHaveBeenCalledOnce()
    expect(nested).not.toHaveBeenCalled()
    expect(outside).toHaveBeenCalledOnce()

    const replacement = player.cloneNode(true) as HTMLElement
    separate.before(replacement)
    button.setAttribute('aria-pressed', 'true')
    expect(collectArchiveChatControls(host).player?.element).toBe(replacement.querySelector('button'))

    player.classList.add('ytp-right-controls')
    inPlayer.mockClear()
    collectArchiveChatControls(host)
    expect(inPlayer).toHaveBeenCalledOnce()
  })

  it('recognizes a structurally linked localized control without English or Japanese labels', () => {
    const host = createHost()
    host.id = 'current-chat'
    const { button } = playerButton('显示实时聊天')
    button.setAttribute('aria-controls', host.id)

    const click = vi.spyOn(button, 'click')
    expect(collectArchiveChatControls().native?.element).toBe(button)
    expect(isNativeChatToggleButton(button)).toBe(true)
    expect(openArchiveNativeChatPanel()).toBe(true)
    expect(click).toHaveBeenCalledOnce()
  })

  it('does not use disabled or stale-video controls as replay evidence', () => {
    const stale = createHost('previous-video')
    sidebarButton(stale, 'Show chat replay')
    const current = createHost()
    sidebarButton(current, 'Show chat replay').disabled = true
    sidebarButton(current, 'Show chat replay').setAttribute('aria-disabled', 'true')

    expect(collectArchiveChatControls()).toMatchObject({ native: null, replay: null, canOpen: false })
  })

  it('re-observes the control replaced by revealing the player before clicking', () => {
    createHost()
    const { player, model, button } = playerButton('Live chat')
    const replacement = button.cloneNode(true) as HTMLButtonElement
    const oldClick = vi.spyOn(button, 'click')
    const newClick = vi.spyOn(replacement, 'click')
    player.addEventListener('mouseover', () => model.replaceChildren(replacement), { once: true })

    expect(openArchiveNativeChatPanel()).toBe(true)
    expect(oldClick).not.toHaveBeenCalled()
    expect(newClick).toHaveBeenCalledOnce()
  })

  it('retains replay labels on the icon wrapper while clicking its inner button', () => {
    const host = createHost()
    host.innerHTML = '<div id="show-hide-button"><yt-icon-button aria-label="Show chat replay"><button></button></yt-icon-button></div>'
    const button = host.querySelector('button')
    if (!button) throw new Error('Missing test button')
    const click = vi.spyOn(button, 'click')

    expect(isChatControl(button)).toBe(true)
    expect(collectArchiveChatControls().replay?.element).toBe(button)
    expect(openArchiveNativeChatPanel()).toBe(true)
    expect(click).toHaveBeenCalledOnce()
  })

  it('honors explicit relationships on the wrapper instead of its familiar label', () => {
    const stale = createHost('previous-video')
    stale.id = 'stale-chat'
    createHost()
    const { button } = playerButton('')
    const wrapper = document.createElement('yt-icon-button')
    wrapper.setAttribute('aria-controls', stale.id)
    wrapper.setAttribute('aria-label', 'Chat replay')
    button.replaceWith(wrapper)
    wrapper.appendChild(button)

    expect(isChatControl(button)).toBe(false)
    expect(collectArchiveChatControls()).toMatchObject({ native: null, replay: null, canOpen: false })
  })
})

it('uses wrapper metadata and rejects disabled ancestors without resurrecting a wrapper', () => {
  const host = createHost()
  host.id = 'current-chat'
  const { model, button } = playerButton('chat')
  model.setAttribute('aria-controls', 'unrelated-chat')
  expect(collectArchiveChatControls().player).toBeNull()
  model.setAttribute('aria-controls', host.id)
  model.setAttribute('disabled', '')
  expect(collectArchiveChatControls().player).toBeNull()
  model.removeAttribute('disabled')
  expect(collectArchiveChatControls().player?.element).toBe(button)
  button.disabled = true
  expect(collectArchiveChatControls().player).toBeNull()
})
