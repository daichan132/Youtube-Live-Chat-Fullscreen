import { expect, it, vi } from 'vitest'
import { browser } from 'wxt/browser'
import { APPEARANCE_STORAGE_KEY, ENABLED_STORAGE_KEY, LOCALE_STORAGE_KEY, THEME_STORAGE_KEY } from './storageKeys'

const handlers = () => ({ onEnabled: vi.fn(), onTheme: vi.fn(), onAppearance: vi.fn(), onGeometry: vi.fn(), onLocale: vi.fn() })

it('leaves storage untouched until startup and reads the current and compatibility keys in one request', async () => {
  const get = vi.spyOn(browser.storage.local, 'get')
  const listen = vi.spyOn(browser.storage.local.onChanged, 'addListener')
  const { createSettingsRepository } = await import('./repository')
  const repository = createSettingsRepository('reader', null)
  expect(get).not.toHaveBeenCalled()
  expect(listen).not.toHaveBeenCalled()

  const snapshot = await repository.load()
  expect(snapshot.global).toEqual({ ytdLiveChat: true, themeMode: 'system' })
  expect(get).toHaveBeenCalledExactlyOnceWith(
    expect.arrayContaining([ENABLED_STORAGE_KEY, LOCALE_STORAGE_KEY, 'globalSettingStore', 'i18nextLng']),
  )
  expect(browser.storage.local.onChanged.hasListeners()).toBe(false)
})

it('does not access legacy locale storage when a current selection exists', async () => {
  const { createSettingsRepository } = await import('./repository')
  const legacy = { getItem: vi.fn(() => 'ja') }
  vi.spyOn(browser.storage.local, 'get').mockImplementationOnce(async () => ({
    [LOCALE_STORAGE_KEY]: { schemaVersion: 1, writerId: 'another', value: 'fr' },
  }))
  const snapshot = await createSettingsRepository('reader', legacy).load()
  expect(snapshot.locale).toBe('fr')
  expect(legacy.getItem).not.toHaveBeenCalled()
})

it('shares one local storage listener across subscribers and releases it with the last one', async () => {
  const { createSettingsRepository } = await import('./repository')
  const repository = createSettingsRepository('reader', null)
  const listen = vi.spyOn(browser.storage.local.onChanged, 'addListener')
  const first = handlers()
  const second = handlers()
  const stopFirst = repository.watch(first)
  const stopSecond = repository.watch(second)
  await repository.load()
  expect(listen).toHaveBeenCalledOnce()
  stopFirst()

  // A browser may include unchanged objects in the same event as a real edit.
  const previous = { schemaVersion: 1, writerId: 'another', value: { presets: [{ kind: 'builtin', id: 'standard' }] } }
  const changed = listen.mock.calls[0]?.[0]
  if (!changed) throw new Error('Missing storage listener')
  changed({
    [APPEARANCE_STORAGE_KEY]: { oldValue: previous, newValue: structuredClone(previous) },
    [THEME_STORAGE_KEY]: { newValue: { schemaVersion: 1, writerId: 'another', value: 'dark' } },
  })
  expect(first.onTheme).not.toHaveBeenCalled()
  expect(second.onTheme).toHaveBeenCalledExactlyOnceWith('dark')
  expect(second.onAppearance).not.toHaveBeenCalled()

  // An equal payload from a different writer is still a new commit.
  changed({ [APPEARANCE_STORAGE_KEY]: { oldValue: previous, newValue: { ...previous, writerId: 'third' } } })
  expect(second.onAppearance).toHaveBeenCalledOnce()
  stopSecond()
  expect(browser.storage.local.onChanged.hasListeners()).toBe(false)
})

it('ignores reordered object keys but detects ordered presets and changes to unknown stored fields', async () => {
  const { createSettingsRepository } = await import('./repository')
  const listen = vi.spyOn(browser.storage.local.onChanged, 'addListener')
  const subscriber = handlers()
  const stop = createSettingsRepository('reader', null).watch(subscriber)
  const changed = listen.mock.calls[0]?.[0]
  if (!changed) throw new Error('Missing storage listener')
  const presets = ['standard', 'dark'].map(id => ({ kind: 'builtin', id }))
  const oldValue = { schemaVersion: 1, writerId: 'other', value: { presets, extra: { flag: true, name: null } } }
  const notify = (value: unknown) =>
    changed({ [APPEARANCE_STORAGE_KEY]: { oldValue, newValue: { value, writerId: 'other', schemaVersion: 1 } } })

  notify({ extra: { name: null, flag: true }, presets: presets.map(({ id, kind }) => ({ id, kind })) })
  expect(subscriber.onAppearance).not.toHaveBeenCalled()
  notify({ ...oldValue.value, presets: [...presets].reverse() })
  expect(subscriber.onAppearance).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ presets: [...presets].reverse() }), 'external')

  // These edits normalize to the same profile, but are distinct storage commits.
  notify({ presets, extra: { flag: true, label: null } })
  notify({ presets })
  expect(subscriber.onAppearance).toHaveBeenCalledTimes(3)
  stop()
})

it('still delivers later domains of a bulk edit when a subscriber throws', async () => {
  const { createSettingsRepository } = await import('./repository')
  const listen = vi.spyOn(browser.storage.local.onChanged, 'addListener')
  const subscriber = handlers()
  subscriber.onEnabled.mockImplementation(() => {
    throw new Error('subscriber failed')
  })
  const stop = createSettingsRepository('reader', null).watch(subscriber)
  const changed = listen.mock.calls[0]?.[0]
  if (!changed) throw new Error('Missing storage listener')
  expect(() =>
    changed({
      [ENABLED_STORAGE_KEY]: { newValue: { schemaVersion: 1, writerId: 'another', value: false } },
      [THEME_STORAGE_KEY]: { newValue: { schemaVersion: 1, writerId: 'another', value: 'dark' } },
    }),
  ).toThrow('subscriber failed')
  expect(subscriber.onTheme).toHaveBeenCalledExactlyOnceWith('dark')
  stop()
})
