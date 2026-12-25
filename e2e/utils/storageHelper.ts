import { isDeepStrictEqual } from 'node:util'
import type { Extension } from '@e2e/support/extension/extensionIdentity'
import type { Box, Size } from '@e2e/utils/bounds'
import { DEFAULT_CHAT_SETTINGS } from '../../shared/settings/migrateSettings'
import type { ChatAppearance, ChatDisplay, ChatGeometry, ChatGeometryV2, ChatSettings, PresetEntry } from '../../shared/settings/model'
import { normalizeChatSettings } from '../../shared/settings/normalizeSettings'
import {
  APPEARANCE_STORAGE_KEY,
  GEOMETRY_STORAGE_KEY,
  LEGACY_CHAT_STORAGE_KEY,
  LOCALE_STORAGE_KEY,
  THEME_STORAGE_KEY,
} from '../../shared/settings/storageKeys'
import type { ThemeMode } from '../../shared/theme/themeMode'

/** The size of the player in tests that do not choose another. */
export const PLAYER: Size = { width: 1280, height: 720 }

type Store = Pick<Extension, 'storage'>
type StoreEntry<T> = { schemaVersion: 1; writerId: string; value: T }
type AppearanceValue = { profile: typeof DEFAULT_CHAT_SETTINGS.profile; presets: PresetEntry[] }

type OverlayStorePatch = {
  profile?: {
    appearance?: Partial<ChatAppearance>
    display?: Partial<ChatDisplay>
  }
  geometry?: ChatGeometry
  presets?: PresetEntry[]
}

const parseStoreValue = <T>(rawValue: unknown): StoreEntry<T> | null => {
  let parsed = rawValue
  if (typeof rawValue === 'string') {
    try {
      parsed = JSON.parse(rawValue)
    } catch {
      return null
    }
  }
  if (!parsed || typeof parsed !== 'object') return null
  const envelope = parsed as Partial<StoreEntry<T>>
  if (envelope.schemaVersion !== 1 || typeof envelope.writerId !== 'string' || !('value' in envelope)) return null
  return envelope as StoreEntry<T>
}

/** Reads one saved setting, or `null` when nothing valid is saved. */
export const savedValue = async <T>(extension: Store, key: string): Promise<T | null> =>
  parseStoreValue<T>((await extension.storage.get(key))[key])?.value ?? null

export const savedGeometry = (extension: Store) => savedValue<ChatGeometryV2>(extension, GEOMETRY_STORAGE_KEY)

/** The saved place and size in pixels of the player, to compare with what is on the screen. */
export const savedLayout = async (extension: Store, player: Size = PLAYER) => {
  const geometry = await savedGeometry(extension)
  if (!geometry) return null
  const pixels = (share: number, length: number) => Number((share * length).toFixed(3))
  const { x, y, width, height } = geometry.rect
  return {
    x: pixels(x, player.width),
    y: pixels(y, player.height),
    width: pixels(width, player.width),
    height: pixels(height, player.height),
    pinned: geometry.pinned,
  }
}

export const savedAppearance = (extension: Store) => savedValue<AppearanceValue>(extension, APPEARANCE_STORAGE_KEY)

const saveValue = (extension: Store, key: string, value: unknown) =>
  extension.storage.set({ [key]: { schemaVersion: 1, writerId: 'ylc-e2e', value } })

export const saveLanguage = (extension: Store, language: string) => saveValue(extension, LOCALE_STORAGE_KEY, language)

export const saveTheme = (extension: Store, theme: ThemeMode) => saveValue(extension, THEME_STORAGE_KEY, theme)

/**
 * A place and size as the extension saves it, written in pixels of the player.
 * A pinned chat stays where it is; an unpinned one makes room for captions and menus.
 */
export const geometryOf = ({ x, y, width, height }: Box, { player = PLAYER, pinned = true } = {}): ChatGeometryV2 => ({
  reference: 'player',
  rect: { x: x / player.width, y: y / player.height, width: width / player.width, height: height / player.height },
  pinned,
})

/**
 * Patch the current appearance and geometry ownership domains in chrome.storage.local.
 * The legacy combined chat key is read only as a compatibility fallback and is never written.
 *
 * Rejects if storage does not retain the complete requested settings, so callers
 * cannot continue a scenario with silently dropped setup writes.
 * @returns The combined chat state read back from storage.
 */
export const patchOverlayStore = async (extension: Store, overrides: OverlayStorePatch): Promise<ChatSettings> => {
  const raw = await extension.storage.get([APPEARANCE_STORAGE_KEY, GEOMETRY_STORAGE_KEY, LEGACY_CHAT_STORAGE_KEY])
  const storedAppearance = parseStoreValue<AppearanceValue>(raw[APPEARANCE_STORAGE_KEY])
  const storedGeometry = parseStoreValue<ChatGeometry>(raw[GEOMETRY_STORAGE_KEY])
  const legacyChat = parseStoreValue<Record<string, unknown>>(raw[LEGACY_CHAT_STORAGE_KEY])
  const compatibilityState = normalizeChatSettings(legacyChat?.value, DEFAULT_CHAT_SETTINGS)
  const current = normalizeChatSettings(
    {
      profile: storedAppearance?.value.profile ?? compatibilityState.profile,
      presets: storedAppearance?.value.presets ?? compatibilityState.presets,
      geometry: storedGeometry?.value ?? compatibilityState.geometry,
    },
    compatibilityState,
  )
  const state = normalizeChatSettings(
    {
      profile: {
        appearance: {
          ...current.profile.appearance,
          ...overrides.profile?.appearance,
        },
        display: {
          ...current.profile.display,
          ...overrides.profile?.display,
        },
      },
      geometry: overrides.geometry ?? current.geometry,
      presets: overrides.presets ?? current.presets,
    },
    current,
  )
  const writerId = 'ylc-e2e'
  const appearanceEntry: StoreEntry<AppearanceValue> = {
    schemaVersion: 1,
    writerId,
    value: { profile: state.profile, presets: state.presets },
  }
  const geometryEntry: StoreEntry<ChatGeometry> = {
    schemaVersion: 1,
    writerId,
    value: state.geometry,
  }

  await extension.storage.set({
    [APPEARANCE_STORAGE_KEY]: appearanceEntry,
    [GEOMETRY_STORAGE_KEY]: geometryEntry,
  })

  const verify = await extension.storage.get([APPEARANCE_STORAGE_KEY, GEOMETRY_STORAGE_KEY])
  const verifiedAppearance = parseStoreValue<AppearanceValue>(verify[APPEARANCE_STORAGE_KEY])
  const verifiedGeometry = parseStoreValue<ChatGeometry>(verify[GEOMETRY_STORAGE_KEY])
  if (
    !verifiedAppearance ||
    !verifiedGeometry ||
    !isDeepStrictEqual(verifiedAppearance.value, appearanceEntry.value) ||
    !isDeepStrictEqual(verifiedGeometry.value, geometryEntry.value)
  ) {
    throw new Error('[patchOverlayStore] Settings readback did not match the requested values')
  }

  return {
    profile: verifiedAppearance.value.profile,
    presets: verifiedAppearance.value.presets,
    geometry: verifiedGeometry.value,
  }
}
