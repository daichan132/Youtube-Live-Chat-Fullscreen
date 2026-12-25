import { afterEach, describe, expect, it, vi } from 'vitest'
import { SHADOW_HOST_ID, SWITCH_BUTTON_CONTAINER_ID } from '@/entrypoints/content/constants/domIds'
import { createPresentationLease } from './resources/PresentationLease'

vi.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      getURL: (path: string) => `chrome-extension://test/${path}`,
    },
  },
}))

describe('portalHost', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('owns overlay and switch targets independently', () => {
    const player = document.createElement('div')
    const controls = document.createElement('div')
    document.body.append(player, controls)
    const host = createPresentationLease()

    const initial = host.sync({
      player,
      rightControls: controls,
      overlayEnabled: true,
      switchEnabled: true,
    })
    expect(initial.overlayRoot?.host.id).toBe(SHADOW_HOST_ID)
    expect(initial.switchContainer?.id).toBe(SWITCH_BUTTON_CONTAINER_ID)

    const overlayOnly = host.sync({
      player,
      rightControls: controls,
      overlayEnabled: true,
      switchEnabled: false,
    })
    expect(overlayOnly.overlayRoot).toBe(initial.overlayRoot)
    expect(overlayOnly.switchContainer).toBeNull()
    expect(document.getElementById(SWITCH_BUTTON_CONTAINER_ID)).toBeNull()

    const switchOnly = host.sync({
      player,
      rightControls: controls,
      overlayEnabled: false,
      switchEnabled: true,
    })
    expect(switchOnly.overlayRoot).toBeNull()
    expect(document.getElementById(SHADOW_HOST_ID)).toBeNull()
    expect(switchOnly.switchContainer?.parentElement).toBe(controls)
  })

  it('takes over what an earlier copy of the extension left in the same player', () => {
    const player = document.createElement('div')
    const controls = document.createElement('div')
    document.body.append(player, controls)
    const input = { player, rightControls: controls, overlayEnabled: true, switchEnabled: true }
    const left = createPresentationLease().sync(input)

    const current = createPresentationLease().sync(input)

    expect(current).toEqual(left)
    expect(document.querySelectorAll(`#${SHADOW_HOST_ID}`)).toHaveLength(1)
    expect(document.querySelectorAll(`#${SWITCH_BUTTON_CONTAINER_ID}`)).toHaveLength(1)
  })

  it('recreates disconnected targets and clears every owned node', () => {
    const firstPlayer = document.createElement('div')
    const secondPlayer = document.createElement('div')
    const firstControls = document.createElement('div')
    const secondControls = document.createElement('div')
    document.body.append(firstPlayer, secondPlayer, firstControls, secondControls)
    const host = createPresentationLease()

    const first = host.sync({
      player: firstPlayer,
      rightControls: firstControls,
      overlayEnabled: true,
      switchEnabled: true,
    })
    const second = host.sync({
      player: secondPlayer,
      rightControls: secondControls,
      overlayEnabled: true,
      switchEnabled: true,
    })

    expect(first.overlayRoot?.host.isConnected).toBe(false)
    expect(second.overlayRoot?.host.parentElement).toBe(secondPlayer)
    expect(second.switchContainer?.parentElement).toBe(secondControls)
    expect(document.querySelectorAll(`#${SHADOW_HOST_ID}`)).toHaveLength(1)
    expect(document.querySelectorAll(`#${SWITCH_BUTTON_CONTAINER_ID}`)).toHaveLength(1)

    host.clear()
    expect(document.getElementById(SHADOW_HOST_ID)).toBeNull()
    expect(document.getElementById(SWITCH_BUTTON_CONTAINER_ID)).toBeNull()
  })
  it('installs the supplied stylesheet without page-origin extension resource requests', () => {
    const player = document.createElement('div')
    document.body.append(player)
    const host = createPresentationLease('.overlay { color: red; }')
    const targets = host.sync({ player, rightControls: null, overlayEnabled: true, switchEnabled: false })
    expect(targets.overlayRoot?.querySelector('link')).toBeNull()
    expect(targets.overlayRoot?.textContent).toContain('.overlay { color: red; }')
    host.clear()
  })
})
