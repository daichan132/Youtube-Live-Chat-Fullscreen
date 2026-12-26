import type { LocaleCode } from '@/shared/i18n/language'
import { isThemeMode } from '@/shared/theme/themeMode'
import type { ChatGeometry, ChatSettings, GlobalSettings } from './model'
import { isRecord, normalizeChatProfile, normalizePresets } from './normalizeSettings'
import { APPEARANCE_STORAGE_KEY, ENABLED_STORAGE_KEY, GEOMETRY_STORAGE_KEY, LOCALE_STORAGE_KEY, THEME_STORAGE_KEY } from './storageKeys'

export { DEFAULT_GLOBAL_SETTINGS } from './defaults'

export type StoredEnvelope<T> = {
  schemaVersion: 1
  writerId: string
  value: T
}

export type ChatAppearanceSettings = Pick<ChatSettings, 'profile' | 'presets'>

export type SettingsSnapshot = {
  global: GlobalSettings
  chat: ChatSettings
  locale: LocaleCode
}

export type SettingsDomainValues = {
  enabled: boolean
  theme: GlobalSettings['themeMode']
  appearance: ChatAppearanceSettings
  geometry: ChatGeometry
  locale: LocaleCode
}

export type PersistenceDomain = keyof SettingsDomainValues

// Content scripts also run on non-video pages. Defining keys must not read storage.
export const DOMAIN_KEYS = {
  enabled: ENABLED_STORAGE_KEY,
  theme: THEME_STORAGE_KEY,
  appearance: APPEARANCE_STORAGE_KEY,
  geometry: GEOMETRY_STORAGE_KEY,
  locale: LOCALE_STORAGE_KEY,
} as const satisfies Record<PersistenceDomain, string>

// The item order also determines the order in which failed domains are reported.
export const PERSISTENCE_DOMAINS = Object.keys(DOMAIN_KEYS) as readonly PersistenceDomain[]

// Only the envelope is known here. Each domain still validates its value.
export const isStoredEnvelope = (value: unknown): value is StoredEnvelope<unknown> =>
  isRecord(value) && value.schemaVersion === 1 && typeof value.writerId === 'string' && 'value' in value

export const normalizeTheme = (input: unknown, fallback: GlobalSettings['themeMode']): GlobalSettings['themeMode'] =>
  isThemeMode(input) ? input : fallback

export const normalizeAppearance = (input: unknown, fallback: ChatAppearanceSettings): ChatAppearanceSettings => {
  const raw = isRecord(input) ? input : {}
  return {
    profile: normalizeChatProfile(raw.profile, fallback.profile),
    presets: normalizePresets(raw.presets, fallback.presets),
  }
}
