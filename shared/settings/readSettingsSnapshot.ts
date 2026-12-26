import { browser } from 'wxt/browser'
import { type LocaleCode, resolveLanguageCode } from '@/shared/i18n/language'
import { migrateSettings } from './migrateSettings'
import type { ChatSettings, GlobalSettings } from './model'
import { isRecord, normalizeChatGeometry, normalizeChatSettings, normalizeGlobalSetting } from './normalizeSettings'
import {
  type ChatAppearanceSettings,
  DEFAULT_GLOBAL_SETTINGS,
  DOMAIN_KEYS,
  isStoredEnvelope,
  normalizeAppearance,
  normalizeTheme,
  type SettingsSnapshot,
} from './storageDomains'
import { LEGACY_CHAT_STORAGE_KEY, LEGACY_GLOBAL_STORAGE_KEY } from './storageKeys'

export type LegacyLocaleStorage = Pick<Storage, 'getItem'>

type SnapshotRead = {
  snapshot: SettingsSnapshot
  compatibilityLocaleToCopy: LocaleCode | null
}

// Compatibility inputs are read-only. Startup never rewrites or removes them.
const snapshotKeys = [
  ...Object.values(DOMAIN_KEYS),
  LEGACY_GLOBAL_STORAGE_KEY,
  LEGACY_CHAT_STORAGE_KEY,
  'globalSettingStore',
  'ytdLiveChatStore',
  'i18nextLng',
]

const parseLegacy = (value: unknown): Record<string, unknown> => {
  if (typeof value !== 'string') return isRecord(value) ? value : {}
  try {
    const parsed: unknown = JSON.parse(value)
    return isRecord(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

const legacyState = (value: unknown) => {
  const parsed = parseLegacy(value)
  return isRecord(parsed.state) ? parsed.state : parsed
}

const normalizeCurrentGlobal = (input: unknown, fallback: GlobalSettings): GlobalSettings => {
  const value = isStoredEnvelope(input) ? input.value : input
  const normalized = normalizeGlobalSetting(value)
  return {
    ytdLiveChat: normalized.ytdLiveChat ?? fallback.ytdLiveChat,
    themeMode: normalized.themeMode ?? fallback.themeMode,
  }
}

const normalizeLegacyGlobal = (input: unknown): GlobalSettings => {
  const parsed = parseLegacy(input)
  const normalized = normalizeGlobalSetting(legacyState(parsed))
  return {
    ytdLiveChat: normalized.ytdLiveChat ?? DEFAULT_GLOBAL_SETTINGS.ytdLiveChat,
    themeMode: normalized.themeMode ?? (parsed.version === 0 ? 'light' : DEFAULT_GLOBAL_SETTINGS.themeMode),
  }
}

const normalizeCurrentChat = (input: unknown, fallback: ChatSettings): ChatSettings => {
  const value = isStoredEnvelope(input) ? input.value : input
  return normalizeChatSettings(value, fallback)
}

const readLegacyLocale = (legacyLocaleStorage: LegacyLocaleStorage | null) => {
  try {
    return legacyLocaleStorage?.getItem('i18nextLng') ?? undefined
  } catch {
    return undefined
  }
}

export const getExtensionPageLegacyLocaleStorage = (): LegacyLocaleStorage | null => {
  if (typeof globalThis.location === 'undefined') return null
  try {
    const currentUrl = new URL(globalThis.location.href)
    const extensionUrl = new URL(browser.runtime.getURL('/'))
    if (currentUrl.protocol !== extensionUrl.protocol || currentUrl.host !== extensionUrl.host) return null
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

const getDefaultLocale = () => {
  if (typeof browser.i18n?.getUILanguage !== 'function') return resolveLanguageCode(undefined)
  try {
    return resolveLanguageCode(browser.i18n.getUILanguage())
  } catch {
    return resolveLanguageCode(undefined)
  }
}

const readLocale = (current: unknown, legacy: unknown, legacyLocaleStorage: LegacyLocaleStorage | null) => {
  if (isStoredEnvelope(current) && typeof current.value === 'string') {
    return { locale: resolveLanguageCode(current.value), compatibilityLocaleToCopy: null }
  }
  const stored = readLegacyLocale(legacyLocaleStorage) ?? (typeof legacy === 'string' ? legacy : undefined)
  if (stored === undefined) return { locale: getDefaultLocale(), compatibilityLocaleToCopy: null }
  const locale = resolveLanguageCode(stored)
  return { locale, compatibilityLocaleToCopy: locale }
}

export const readSettingsSnapshot = async (legacyLocaleStorage: LegacyLocaleStorage | null): Promise<SnapshotRead> => {
  // Missing values come from successful reads. Storage failures must abort
  // initialization rather than authorizing fallback writes or deletion.
  const stored = await browser.storage.local.get(snapshotKeys)
  const legacyGlobal = normalizeLegacyGlobal(stored.globalSettingStore)
  const legacyChat = migrateSettings(legacyState(stored.ytdLiveChatStore))
  const currentGlobal = normalizeCurrentGlobal(stored[LEGACY_GLOBAL_STORAGE_KEY], legacyGlobal)
  const currentChat = normalizeCurrentChat(stored[LEGACY_CHAT_STORAGE_KEY], legacyChat)

  const enabledEnvelope = stored[DOMAIN_KEYS.enabled]
  const themeEnvelope = stored[DOMAIN_KEYS.theme]
  const appearanceEnvelope = stored[DOMAIN_KEYS.appearance]
  const geometryEnvelope = stored[DOMAIN_KEYS.geometry]
  const { locale, compatibilityLocaleToCopy } = readLocale(stored[DOMAIN_KEYS.locale], stored.i18nextLng, legacyLocaleStorage)

  const fallbackAppearance: ChatAppearanceSettings = {
    profile: currentChat.profile,
    presets: currentChat.presets,
  }
  const appearance = isStoredEnvelope(appearanceEnvelope)
    ? normalizeAppearance(appearanceEnvelope.value, fallbackAppearance)
    : fallbackAppearance
  const geometry = isStoredEnvelope(geometryEnvelope)
    ? normalizeChatGeometry(geometryEnvelope.value, currentChat.geometry)
    : currentChat.geometry

  return {
    snapshot: {
      global: {
        ytdLiveChat:
          isStoredEnvelope(enabledEnvelope) && typeof enabledEnvelope.value === 'boolean'
            ? enabledEnvelope.value
            : currentGlobal.ytdLiveChat,
        themeMode: isStoredEnvelope(themeEnvelope) ? normalizeTheme(themeEnvelope.value, currentGlobal.themeMode) : currentGlobal.themeMode,
      },
      chat: {
        profile: appearance.profile,
        presets: appearance.presets,
        geometry,
      },
      locale,
    },
    // The repository may copy this locale non-destructively, so content
    // scripts can converge with extension-page-only localStorage settings.
    compatibilityLocaleToCopy,
  }
}
