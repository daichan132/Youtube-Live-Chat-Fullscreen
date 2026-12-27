import { act, render } from '@testing-library/react'
import { Provider } from 'jotai'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CHAT_PROFILE } from '@/shared/settings/defaults'
import { globalSettingsStateAtom, settingsPreviewStateAtom } from '@/shared/state/atoms'
import { createTestStore, resetTestState } from '@/shared/state/testUtils'
import { Content } from './Content'
import type { ChatRuntime, RuntimeView } from './runtime/ChatRuntime'
import { ChatRuntimeProvider } from './runtime/ChatRuntimeContext'
import { YTDLiveChat } from './YTDLiveChat'

// The overlay and the switch have their own tests. Here only their place matters.
vi.mock('./YTDLiveChat', () => ({ YTDLiveChat: vi.fn(({ loading }: { loading: boolean }) => <p>chat {loading ? 'loading' : 'ready'}</p>) }))
vi.mock('./features/YTDLiveChatSwitch', () => ({ YTDLiveChatSwitch: () => <button type='button'>switch</button> }))

const hidden: RuntimeView = {
  status: 'inactive',
  mode: null,
  showSwitch: false,
  showOverlay: false,
  loading: false,
  overlayRoot: null,
  switchContainer: null,
}

const createRuntime = (view = hidden) =>
  ({
    start: vi.fn(),
    stop: vi.fn(),
    setEnabled: vi.fn(),
    setProfile: vi.fn(),
    subscribe: () => () => {},
    getSnapshot: () => view,
  }) as unknown as ChatRuntime

const renderContent = (runtime: ChatRuntime) => {
  const store = createTestStore()
  resetTestState(store)
  const tree = (current: ChatRuntime) => (
    <Provider store={store}>
      <ChatRuntimeProvider runtime={current}>
        <Content />
      </ChatRuntimeProvider>
    </Provider>
  )
  const { container, rerender, unmount } = render(tree(runtime))
  return { store, container, unmount, replaceRuntime: (next: ChatRuntime) => rerender(tree(next)) }
}

describe('Content', () => {
  afterEach(() => document.body.replaceChildren())

  it('runs the runtime with the saved settings until it is removed', () => {
    const runtime = createRuntime()
    const { store, unmount } = renderContent(runtime)
    expect(runtime.start).toHaveBeenCalledOnce()
    expect(runtime.setEnabled).toHaveBeenLastCalledWith(true)
    expect(runtime.setProfile).toHaveBeenLastCalledWith(DEFAULT_CHAT_PROFILE)

    act(() => store.set(globalSettingsStateAtom, { ytdLiveChat: false, themeMode: 'system' }))
    expect(runtime.setEnabled).toHaveBeenLastCalledWith(false)
    expect(runtime.stop).not.toHaveBeenCalled()

    unmount()
    expect(runtime.stop).toHaveBeenCalledOnce()
    expect(runtime.start).toHaveBeenCalledOnce()
  })

  it('stops the old runtime and sets up its replacement', () => {
    const first = createRuntime()
    const second = createRuntime()
    const { replaceRuntime } = renderContent(first)

    replaceRuntime(second)
    expect(first.stop).toHaveBeenCalledOnce()
    expect(second.start).toHaveBeenCalledOnce()
    expect(second.setEnabled).toHaveBeenLastCalledWith(true)
    expect(second.setProfile).toHaveBeenLastCalledWith(DEFAULT_CHAT_PROFILE)
  })

  it('sends font previews to the iframe without rendering the chat portal again', () => {
    const overlayRoot = document.createElement('div').attachShadow({ mode: 'open' })
    const runtime = createRuntime({ ...hidden, status: 'active', mode: 'live', showOverlay: true, overlayRoot })
    const { store } = renderContent(runtime)
    expect(overlayRoot.textContent).toBe('chat ready')
    const initialRenders = vi.mocked(YTDLiveChat).mock.calls.length
    for (const fontSize of [15, 18, 20]) {
      const profile = structuredClone(DEFAULT_CHAT_PROFILE)
      profile.appearance.fontSize = fontSize
      act(() => store.set(settingsPreviewStateAtom, { profile, active: true }))
      expect(runtime.setProfile).toHaveBeenLastCalledWith(profile)
    }
    act(() => store.set(settingsPreviewStateAtom, null))
    expect(runtime.setProfile).toHaveBeenLastCalledWith(DEFAULT_CHAT_PROFILE)
    expect(YTDLiveChat).toHaveBeenCalledTimes(initialRenders)
  })

  it('draws the chat and the switch only in the places that the runtime prepared', () => {
    const host = document.createElement('div')
    const overlayRoot = host.attachShadow({ mode: 'open' })
    const switchContainer = document.createElement('div')
    document.body.append(host, switchContainer)

    const { container } = renderContent(
      createRuntime({
        status: 'recovering',
        mode: 'live',
        showSwitch: true,
        showOverlay: true,
        loading: true,
        overlayRoot,
        switchContainer,
      }),
    )
    expect(overlayRoot.textContent).toBe('chat loading')
    expect(switchContainer.textContent).toBe('switch')
    expect(container).toBeEmptyDOMElement()
  })

  it.each([
    ['nothing is available', {}],
    ['the places are not prepared yet', { showSwitch: true, showOverlay: true }],
  ])('draws nothing while %s', (_, view: Partial<RuntimeView>) => {
    const { container } = renderContent(createRuntime({ ...hidden, status: 'unavailable', ...view }))
    expect(container).toBeEmptyDOMElement()
    expect(document.body).toHaveTextContent('')
  })
})
