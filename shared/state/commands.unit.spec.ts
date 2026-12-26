import { createStore } from 'jotai/vanilla'
import { describe, expect, it } from 'vitest'
import { chatSettingsStateAtom } from './atoms'
import { addPresetAtom, updatePresetNameAtom } from './commands'

describe('state commands', () => {
  it('rejects custom presets after the shared maximum is reached', () => {
    const store = createStore()
    const profile = store.get(chatSettingsStateAtom).profile
    const customPresets = Array.from({ length: 100 }, (_, index) => ({
      kind: 'custom' as const,
      id: `custom-${index}`,
      name: `Custom ${index}`,
      profile,
    }))
    store.set(chatSettingsStateAtom, { ...store.get(chatSettingsStateAtom), presets: customPresets })
    const before = store.get(chatSettingsStateAtom)

    expect(
      store.set(addPresetAtom, {
        kind: 'custom',
        id: 'over-limit',
        name: 'Over limit',
        profile,
      }),
    ).toBe(false)
    expect(store.get(chatSettingsStateAtom)).toBe(before)
  })

  it('updates a custom preset name once and skips the same value', () => {
    const store = createStore()
    const profile = store.get(chatSettingsStateAtom).profile
    store.set(chatSettingsStateAtom, {
      ...store.get(chatSettingsStateAtom),
      presets: [{ kind: 'custom', id: 'custom', name: 'Before', profile }],
    })

    expect(store.set(updatePresetNameAtom, { id: 'custom', name: 'After' })).toBe(true)
    const after = store.get(chatSettingsStateAtom)
    expect(after.presets[0]).toMatchObject({ name: 'After' })
    expect(store.set(updatePresetNameAtom, { id: 'custom', name: 'After' })).toBe(false)
    expect(store.get(chatSettingsStateAtom)).toBe(after)
  })
})
