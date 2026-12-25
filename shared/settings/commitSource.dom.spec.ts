import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_GLOBAL_SETTINGS } from './defaults'
import { DEFAULT_CHAT_SETTINGS } from './migrateSettings'
import { createSettingsRepository } from './repository'
import { APPEARANCE_STORAGE_KEY, LOCALE_STORAGE_KEY } from './storageKeys'

const unwatchers: (() => void)[] = []
const observe = () => {
  const repository = createSettingsRepository('local-writer', null, { waitBeforeRetry: async () => {} })
  const onLocale = vi.fn()
  const onAppearance = vi.fn()
  unwatchers.push(repository.watch({ onEnabled: vi.fn(), onTheme: vi.fn(), onAppearance, onGeometry: vi.fn(), onLocale }))
  return { repository, onLocale, onAppearance }
}

/** Another page saves the value right after the next save of this one, before that is read back. */
const saveFromAnotherPageNext = (key: string, value: unknown) => {
  const originalSet = chrome.storage.local.set.bind(chrome.storage.local)
  vi.spyOn(chrome.storage.local, 'set').mockImplementationOnce(async values => {
    await originalSet(values)
    await originalSet({ [key]: { schemaVersion: 1, writerId: 'another-writer', value } })
  })
}

beforeEach(async () => {
  await chrome.storage.local.clear()
})
afterEach(() => {
  for (const unwatch of unwatchers.splice(0)) unwatch()
  vi.restoreAllMocks()
})

describe('where a committed value came from', () => {
  it('labels an own committed envelope as a readback acknowledgement', async () => {
    const { repository, onLocale } = observe()
    await repository.saveLocale('ja')
    expect(onLocale).toHaveBeenLastCalledWith('ja', 'readback')
  })

  it('labels a foreign envelope read after our write as an external commit', async () => {
    const { repository, onLocale } = observe()
    saveFromAnotherPageNext(LOCALE_STORAGE_KEY, 'fr')
    await repository.saveLocale('ja')
    expect(onLocale).toHaveBeenLastCalledWith('fr', 'external')
  })

  it('labels imported values, but not one that another page saved right after the import', async () => {
    const { repository, onAppearance } = observe()
    const { profile, presets } = DEFAULT_CHAT_SETTINGS
    await repository.replaceSettings(DEFAULT_GLOBAL_SETTINGS, DEFAULT_CHAT_SETTINGS)
    expect(onAppearance).toHaveBeenLastCalledWith({ profile, presets }, 'import')

    const other = { profile: { ...profile, appearance: { ...profile.appearance, fontSize: 30 } }, presets }
    saveFromAnotherPageNext(APPEARANCE_STORAGE_KEY, other)
    await repository.replaceSettings(DEFAULT_GLOBAL_SETTINGS, DEFAULT_CHAT_SETTINGS)
    expect(onAppearance).toHaveBeenLastCalledWith(other, 'external')
  })
})
