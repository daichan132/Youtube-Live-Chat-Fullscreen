import { fireEvent, type RenderResult, render } from '@testing-library/react'
import { Provider } from 'jotai'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CHAT_SETTINGS } from '@/shared/settings/migrateSettings'
import { chatSettingsStateAtom, editorSessionStateAtom } from '@/shared/state/atoms'
import { createTestStore, renderWithStore } from '@/shared/state/testUtils'
import { YLCColorPicker } from './YLCColorPicker'

const mouse = { pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 0 }

const pressAlphaSlider = (getByRole: RenderResult['getByRole'], label: string, clientX: number) => {
  fireEvent.click(getByRole('button', { name: (name: string) => name.startsWith(label) }))
  const slider = getByRole('slider', { name: 'Alpha' })
  vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue({
    bottom: 100,
    height: 100,
    left: 0,
    right: 200,
    top: 0,
    width: 200,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  })
  // jsdom doesn't register a synthetic pointer for capture. Real drags outside
  // the track are also exercised in the browser.
  const capture = vi.spyOn(slider, 'setPointerCapture').mockImplementation(() => {})
  vi.spyOn(slider, 'hasPointerCapture').mockImplementation(id => id === mouse.pointerId)
  fireEvent.pointerDown(slider, { ...mouse, buttons: 1, clientX, clientY: 50 })
  expect(capture).toHaveBeenCalledWith(mouse.pointerId)
  return slider
}

const store = createTestStore()
const resetStore = () => store.set(chatSettingsStateAtom, DEFAULT_CHAT_SETTINGS)

describe('YLCColorPicker', () => {
  beforeEach(() => {
    resetStore()
    store.set(editorSessionStateAtom, { draftProfile: null, past: [], future: [], activeGesture: null })
  })

  it('previews a color drag and saves it once when released outside the picker', () => {
    const profile = store.get(chatSettingsStateAtom).profile
    store.set(chatSettingsStateAtom, {
      ...store.get(chatSettingsStateAtom),
      profile: {
        ...profile,
        appearance: { ...profile.appearance, backgroundColor: { r: 0, g: 0, b: 0, a: 0.4 } },
      },
    })

    const { getByRole } = renderWithStore(<YLCColorPicker settingKey='backgroundColor' labelKey='content.setting.backgroundColor' />, store)
    const button = getByRole('button', { name: /content\.setting\.backgroundColor/ })

    expect(button).toHaveAccessibleName('content.setting.backgroundColor #000000 · 40%')
    expect(button).toHaveAccessibleDescription('rgba(0, 0, 0, 0.4)')
    const slider = pressAlphaSlider(getByRole, 'content.setting.backgroundColor', 40)
    expect(store.get(editorSessionStateAtom).draftProfile?.appearance.backgroundColor.a).toBe(0.2)
    fireEvent.pointerMove(slider, { ...mouse, buttons: 1, clientX: 150, clientY: -30 })

    expect(button).toHaveAccessibleName('content.setting.backgroundColor #000000 · 75%')
    expect(button).toHaveAccessibleDescription('rgba(0, 0, 0, 0.75)')
    expect(store.get(editorSessionStateAtom).draftProfile?.appearance.backgroundColor).toEqual({ r: 0, g: 0, b: 0, a: 0.75 })
    expect(store.get(chatSettingsStateAtom).profile.appearance.backgroundColor).toEqual({ r: 0, g: 0, b: 0, a: 0.4 })
    expect(store.get(editorSessionStateAtom).past).toHaveLength(0)

    fireEvent.pointerUp(slider, { ...mouse, clientX: 150, clientY: -30 })

    expect(store.get(chatSettingsStateAtom).profile.appearance.backgroundColor).toEqual({ r: 0, g: 0, b: 0, a: 0.75 })
    expect(store.get(editorSessionStateAtom).draftProfile).toBeNull()
    expect(store.get(editorSessionStateAtom).past).toHaveLength(1)
  })

  it('commits a color to the current store after the provider changes', () => {
    const first = createTestStore()
    const second = createTestStore()
    const original = first.get(chatSettingsStateAtom).profile.appearance.backgroundColor
    const view = render(
      <Provider store={first}>
        <YLCColorPicker settingKey='backgroundColor' labelKey='content.setting.backgroundColor' />
      </Provider>,
    )
    view.rerender(
      <Provider store={second}>
        <YLCColorPicker settingKey='backgroundColor' labelKey='content.setting.backgroundColor' />
      </Provider>,
    )
    const slider = pressAlphaSlider(view.getByRole, 'content.setting.backgroundColor', 40)
    fireEvent.pointerUp(slider, mouse)
    expect(second.get(chatSettingsStateAtom).profile.appearance.backgroundColor.a).toBe(0.2)
    expect(first.get(chatSettingsStateAtom).profile.appearance.backgroundColor).toEqual(original)
  })

  it('updates the font color setting without changing the background color setting', () => {
    const profile = store.get(chatSettingsStateAtom).profile
    store.set(chatSettingsStateAtom, {
      ...store.get(chatSettingsStateAtom),
      profile: {
        ...profile,
        appearance: {
          ...profile.appearance,
          backgroundColor: { r: 1, g: 2, b: 3, a: 0.4 },
          fontColor: { r: 4, g: 5, b: 6, a: 0.7 },
        },
      },
    })

    const { getByRole } = renderWithStore(<YLCColorPicker settingKey='fontColor' labelKey='content.setting.fontColor' />, store)
    expect(getByRole('button', { name: /content\.setting\.fontColor/ })).toHaveAccessibleDescription('rgba(4, 5, 6, 0.7)')

    const slider = pressAlphaSlider(getByRole, 'content.setting.fontColor', 150)
    fireEvent.pointerUp(slider, mouse)

    expect(store.get(chatSettingsStateAtom).profile.appearance.fontColor).toEqual({ r: 4, g: 5, b: 6, a: 0.75 })
    expect(store.get(chatSettingsStateAtom).profile.appearance.backgroundColor).toEqual({ r: 1, g: 2, b: 3, a: 0.4 })
  })

  it('updates the membership name color setting', () => {
    const { getByRole } = renderWithStore(
      <YLCColorPicker settingKey='membershipNameColor' labelKey='content.setting.membershipNameColor' />,
      store,
    )
    expect(getByRole('button', { name: /content\.setting\.membershipNameColor/ })).toHaveAccessibleDescription('rgba(15, 157, 88, 1)')

    const slider = pressAlphaSlider(getByRole, 'content.setting.membershipNameColor', 150)
    fireEvent.pointerUp(slider, mouse)

    expect(store.get(chatSettingsStateAtom).profile.appearance.membershipNameColor).toEqual({
      mode: 'custom',
      value: { r: 15, g: 157, b: 88, a: 0.75 },
    })
  })
})
