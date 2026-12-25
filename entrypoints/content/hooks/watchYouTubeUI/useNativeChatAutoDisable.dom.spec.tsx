import { act, fireEvent, renderHook } from '@testing-library/react'
import { Provider } from 'jotai'
import { createStore } from 'jotai/vanilla'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SHADOW_HOST_ID } from '@/entrypoints/content/constants/domIds'
import { globalSettingsStateAtom } from '@/shared/state/atoms'
import { useNativeChatAutoDisable } from './useNativeChatAutoDisable'

const setup = (enabled = true) => {
  const add = vi.spyOn(document, 'addEventListener')
  const remove = vi.spyOn(document, 'removeEventListener')
  const store = createStore()
  store.set(globalSettingsStateAtom, { ytdLiveChat: true, themeMode: 'system' })
  const hook = renderHook(({ enabled }) => useNativeChatAutoDisable({ enabled }), {
    initialProps: { enabled },
    wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
  })
  // jsdom cannot originate trusted clicks. These controlled event properties
  // exercise intent/target decisions; the browser fixture owns real dispatch,
  // keyboard defaults, Shadow DOM retargeting and cancelled pointer gestures.
  const activate = (target: HTMLElement, properties: Partial<Pick<MouseEvent, 'isTrusted' | 'button'>> = {}) => {
    const listener = add.mock.calls.findLast(([type]) => type === 'click')?.[1]
    if (typeof listener !== 'function') throw new Error('Missing native click listener.')
    act(() => listener.call(document, { target, isTrusted: true, button: 0, ...properties } as unknown as MouseEvent))
  }
  return { ...hook, store, activate, add, remove }
}

const createPlayerChatControl = () => {
  const controls = document.createElement('div')
  controls.className = 'ytp-right-controls'
  controls.innerHTML = '<button aria-label="Open chat"><span>Chat icon</span></button>'
  document.body.append(controls)
  return controls.querySelector('span') as HTMLSpanElement
}

describe('useNativeChatAutoDisable', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('turns off extension chat when a native player chat control is activated beside the overlay', () => {
    const { store, activate } = setup()
    const overlay = document.createElement('div')
    overlay.id = SHADOW_HOST_ID
    document.body.append(overlay)
    const icon = createPlayerChatControl()

    activate(icon)

    expect(store.get(globalSettingsStateAtom).ytdLiveChat).toBe(false)
  })

  it('turns off extension chat for a non-button native chat trigger', () => {
    const { store, activate } = setup()
    const trigger = document.createElement('div')
    trigger.id = 'chat-container'
    document.body.append(trigger)

    activate(trigger)

    expect(store.get(globalSettingsStateAtom).ytdLiveChat).toBe(false)
  })

  it('ignores unrelated controls and native-looking controls inside the extension shadow root', () => {
    const { store, activate } = setup()
    const unrelated = document.createElement('button')
    unrelated.setAttribute('aria-label', 'Play')
    document.body.append(unrelated)
    activate(unrelated)
    expect(store.get(globalSettingsStateAtom).ytdLiveChat).toBe(true)

    const shadowHost = document.createElement('div')
    shadowHost.id = SHADOW_HOST_ID
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' })
    const extensionTrigger = document.createElement('div')
    extensionTrigger.id = 'chat-container'
    shadowRoot.append(extensionTrigger)
    document.body.append(shadowHost)
    activate(extensionTrigger)

    expect(store.get(globalSettingsStateAtom).ytdLiveChat).toBe(true)
  })

  it('listens only while enabled and stops after unmount', () => {
    const { store, rerender, unmount, activate, add, remove } = setup(false)
    const icon = createPlayerChatControl()
    fireEvent.click(icon)
    expect(add.mock.calls.filter(([type]) => type === 'click')).toHaveLength(0)
    expect(store.get(globalSettingsStateAtom).ytdLiveChat).toBe(true)

    rerender({ enabled: true })
    activate(icon)
    expect(store.get(globalSettingsStateAtom).ytdLiveChat).toBe(false)

    act(() => store.set(globalSettingsStateAtom, { ytdLiveChat: true, themeMode: 'system' }))
    const listener = add.mock.calls.findLast(([type]) => type === 'click')?.[1]
    unmount()
    expect(remove).toHaveBeenCalledWith('click', listener, true)
    fireEvent.click(icon)
    expect(store.get(globalSettingsStateAtom).ytdLiveChat).toBe(true)
  })

  it('ignores script-generated clicks and non-primary activations on a native control', () => {
    const { store, activate } = setup()
    const icon = createPlayerChatControl()
    icon.closest('button')?.click()
    fireEvent.click(icon)
    activate(icon, { isTrusted: false })
    activate(icon, { button: 1 })
    activate(icon, { button: 2 })
    expect(store.get(globalSettingsStateAtom).ytdLiveChat).toBe(true)
    activate(icon)
    expect(store.get(globalSettingsStateAtom).ytdLiveChat).toBe(false)
  })
})
