import { act, render } from '@testing-library/react'
import { Provider } from 'jotai'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CHAT_PROFILE } from '@/shared/settings/defaults'
import { chatSettingsStateAtom, editorSessionStateAtom } from '@/shared/state/atoms'
import { createTestStore, renderWithStore } from '@/shared/state/testUtils'
import { ChatViewport } from './ChatViewport'

vi.mock('../runtime/ChatRuntimeContext', () => ({
  useChatRuntimeInstance: () => ({
    setOverlayContainer: vi.fn(),
  }),
}))

describe('ChatViewport', () => {
  const store = createTestStore()
  beforeEach(() => {
    store.set(chatSettingsStateAtom, { ...store.get(chatSettingsStateAtom), profile: DEFAULT_CHAT_PROFILE })
    store.set(editorSessionStateAtom, { draftProfile: null, past: [], future: [], activeGesture: null })
  })

  it('previews the editor draft without persisting it first', () => {
    store.set(editorSessionStateAtom, {
      draftProfile: {
        ...DEFAULT_CHAT_PROFILE,
        appearance: {
          ...DEFAULT_CHAT_PROFILE.appearance,
          backgroundColor: { r: 10, g: 20, b: 30, a: 0.4 },
        },
      },
      past: [],
      future: [],
      activeGesture: null,
    })

    const { container } = renderWithStore(<ChatViewport loading={false} visible />, store)

    expect(container.querySelector<HTMLElement>('[data-ylc-chat-background]')?.style.backgroundColor).toBe('rgba(10, 20, 30, 0.4)')
    expect(store.get(chatSettingsStateAtom).profile.appearance.backgroundColor).toEqual(DEFAULT_CHAT_PROFILE.appearance.backgroundColor)
  })

  it('announces the wait as live-region content that outlives the spinner', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <Provider store={store}>{children}</Provider>
    const { container, rerender } = render(<ChatViewport loading={false} visible={false} />, { wrapper })
    const region = container.querySelector('output')

    expect(region).not.toBeNull()
    expect(region?.textContent).toBe('')
    expect(region?.getAttribute('aria-label')).toBeNull()

    rerender(<ChatViewport loading visible={false} />)

    expect(container.querySelector('output')).toBe(region)
    expect(region?.textContent).toBe('content.aria.loading')
    expect(container.querySelector('[data-ylc-loading-overlay]')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('applies configured blur only to the bounded chat background layer', () => {
    store.set(chatSettingsStateAtom, {
      ...store.get(chatSettingsStateAtom),
      profile: {
        ...DEFAULT_CHAT_PROFILE,
        appearance: {
          ...DEFAULT_CHAT_PROFILE.appearance,
          blur: 12,
        },
      },
    })

    const { container } = renderWithStore(<ChatViewport loading={false} visible />, store)
    const background = container.querySelector<HTMLElement>('[data-ylc-chat-background]')

    expect(background?.style.backdropFilter).toBe('blur(12px)')
  })

  it('releases the opacity hint when a preset restores Show When Idle', () => {
    const { container } = renderWithStore(<ChatViewport loading={false} visible />, store)
    const viewport = container.querySelector<HTMLElement>('[data-ylc-chat-viewport]')
    const settings = store.get(chatSettingsStateAtom)
    expect(viewport?.style.willChange).toBe('')
    act(() => {
      store.set(chatSettingsStateAtom, {
        ...settings,
        profile: { ...settings.profile, display: { ...settings.profile.display, idleVisibility: 'auto-hide' } },
      })
    })
    expect(viewport?.style.willChange).toBe('opacity')
    act(() => store.set(chatSettingsStateAtom, settings))
    expect(viewport?.style.willChange).toBe('')
  })

  it('keeps an open native offer visible without covering it with the loading overlay', () => {
    const { container, rerender } = renderWithStore(<ChatViewport loading visible purchaseActive />, store)
    expect(container.querySelector<HTMLElement>('[data-ylc-chat-viewport]')?.style.opacity).toBe('1')
    expect(container.querySelector('[data-ylc-loading-overlay]')).toBeNull()
    expect(container.querySelector('output')?.textContent).toBe('')

    rerender(<ChatViewport loading visible />)
    expect(container.querySelector<HTMLElement>('[data-ylc-chat-viewport]')?.style.opacity).toBe('0')
    expect(container.querySelector('[data-ylc-loading-overlay]')).not.toBeNull()
  })

  it('resolves a loaded iframe once for focus and offers, clearing only focus on inaccessible navigation', async () => {
    const focus = vi.fn()
    const purchase = vi.fn()
    const { container, unmount } = renderWithStore(
      <ChatViewport loading={false} visible onInputFocusChange={focus} onPurchaseActivityChange={purchase} />,
      store,
    )
    const carrier = container.querySelector<HTMLElement>('[data-ylc-iframe-carrier]')
    if (!carrier) throw new Error('Missing iframe carrier')
    const iframe = document.createElement('iframe')
    carrier.append(iframe)
    const chat = iframe.contentDocument
    if (!chat) throw new Error('Missing chat document')
    const offer = chat.createElement('ytd-sponsorships-gift-offer-renderer')
    const input = chat.createElement('input')
    chat.body.append(offer, input)
    vi.spyOn(chat, 'hasFocus').mockReturnValue(true)
    vi.spyOn(offer, 'getBoundingClientRect').mockReturnValue({ width: 360, height: 400 } as DOMRect)
    const findFrame = vi.spyOn(carrier, 'querySelector')
    act(() => {
      iframe.dispatchEvent(new Event('load'))
      input.focus()
    })
    expect(findFrame).toHaveBeenCalledOnce()
    expect(focus).toHaveBeenLastCalledWith(true)
    await act(async () => {
      await Promise.resolve()
    })
    expect(purchase).toHaveBeenLastCalledWith(true)

    Object.defineProperty(iframe, 'contentDocument', { configurable: true, get: () => null })
    act(() => iframe.dispatchEvent(new Event('load')))
    expect(focus).toHaveBeenLastCalledWith(false)
    expect(purchase).toHaveBeenLastCalledWith(true)
    unmount()
    expect(purchase).toHaveBeenLastCalledWith(false)
  })
})
