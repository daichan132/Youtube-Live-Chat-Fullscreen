import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSessionScope } from '../bootstrap/SessionScope'
import { createPlayerLayoutLease, type PlayerLayoutLease } from './resources/PlayerLayoutLease'

let lease: PlayerLayoutLease | null = null

const createLease = () => {
  const scope = createSessionScope(1)
  lease = createPlayerLayoutLease(scope)
  return { lease, scope }
}

describe('fullscreenChatLayout', () => {
  afterEach(() => {
    lease?.release()
    lease = null
    document.body.replaceChildren()
    vi.useRealTimers()
  })

  it.each(['ytd-watch-flexy', 'ytd-watch-grid'])('parks native chat and fills the player viewport on %s', tag => {
    vi.useFakeTimers()
    const watch = document.createElement(tag)
    watch.innerHTML = `
        <div id="columns"><div id="primary"><div id="primary-inner"></div></div></div>
        <div id="full-bleed-container"><div id="player"><div id="player-container-outer">
          <div id="player-container-inner"><div id="movie_player"></div></div>
        </div></div></div>
        <div id="secondary"><div id="secondary-inner"><div id="chat-container"><ytd-live-chat-frame></ytd-live-chat-frame></div></div></div>
        <div id="panels"></div>
        <div id="panels-full-bleed-container"><div id="chat-container"><ytd-live-chat-frame></ytd-live-chat-frame></div></div>
      `
    document.body.append(watch)
    const { lease } = createLease()
    lease.reconcile(true)

    for (const selector of ['#secondary', '#panels-full-bleed-container', '#panels']) {
      const area = watch.querySelector(selector)
      if (!area) throw new Error(`Missing native chat area: ${selector}`)
      const style = getComputedStyle(area)
      expect(style.position).toBe('fixed')
      expect(style.visibility).toBe('hidden')
      expect(style.pointerEvents).toBe('none')
      expect(Number.parseFloat(style.top)).toBeLessThan(0)
      for (const element of [area, ...area.querySelectorAll('#secondary-inner, #chat-container, ytd-live-chat-frame')]) {
        const size = getComputedStyle(element)
        expect(Number.parseFloat(size.width)).toBeGreaterThan(0)
        expect(Number.parseFloat(size.height)).toBeGreaterThan(0)
      }
    }

    const styleOf = (selector: string) => getComputedStyle(watch.querySelector(selector) as Element)
    expect(styleOf('#panels').overflow).toBe('hidden')
    for (const selector of ['#columns', '#primary', '#primary-inner']) expect(styleOf(selector).width).toBe('100%')
    for (const selector of ['#full-bleed-container', '#player', '#player-container-outer', '#player-container-inner', '#movie_player']) {
      expect(styleOf(selector).width).toBe(`${window.innerWidth}px`)
    }
    for (const selector of ['#player-container-outer', '#player-container-inner', '#movie_player']) {
      expect(styleOf(selector).height).toBe(`${window.innerHeight}px`)
    }

    lease.reconcile(false)
    expect(document.documentElement.classList.contains('ylc-fullscreen-chat-fix')).toBe(false)
    expect(styleOf('#secondary').position).not.toBe('fixed')
    expect(styleOf('#panels-full-bleed-container').visibility).not.toBe('hidden')
    expect(styleOf('#movie_player').height).not.toBe(`${window.innerHeight}px`)
  })

  it('cleans the injected style and pending timers on release', () => {
    vi.useFakeTimers()
    const resize = vi.fn()
    window.addEventListener('resize', resize)
    const { lease } = createLease()

    lease.reconcile(true)
    lease.release()
    vi.runAllTimers()

    expect(document.getElementById('ylc-fullscreen-chat-layout-fix')).toBeNull()
    expect(document.documentElement.classList.contains('ylc-fullscreen-chat-fix')).toBe(false)
    expect(resize).not.toHaveBeenCalled()
    window.removeEventListener('resize', resize)
  })

  it('retries YouTube layout recalculation after deactivation', () => {
    vi.useFakeTimers()
    const resize = vi.fn()
    window.addEventListener('resize', resize)
    const { lease } = createLease()

    lease.reconcile(true)
    lease.reconcile(false)
    vi.runAllTimers()

    expect(resize).toHaveBeenCalledTimes(3)
    window.removeEventListener('resize', resize)
  })
})
