import { describe, expect, it } from 'vitest'
import { buildSettingsBackup, normalizeSettingsBackup } from './backup'
import { DEFAULT_CHAT_SETTINGS } from './migrateSettings'
import type { ChatProfile, ChatSettings } from './model'

const current = {
  globalSetting: { ytdLiveChat: true, themeMode: 'system' },
  chatSettings: DEFAULT_CHAT_SETTINGS,
}

describe('settings backup', () => {
  it('imports boolean shadows in the active profile and saved presets without losing their appearance', () => {
    const result = normalizeSettingsBackup(
      {
        version: 2,
        globalSetting: {},
        chatSettings: {
          profile: { appearance: { textShadow: true } },
          presets: [{ kind: 'custom', id: 'old-shadow', name: 'Old shadow', profile: { appearance: { textShadow: false } } }],
        },
      },
      current,
    )
    expect(result?.chatSettings.profile.appearance.textShadow).toBe(100)
    expect(result?.chatSettings.presets[0]).toMatchObject({ profile: { appearance: { textShadow: 0 } } })
  })

  it('exports the complete chosen settings without language or private editing state', () => {
    const profile = {
      appearance: {
        backgroundColor: { r: 12, g: 34, b: 56, a: 0.4 },
        fontColor: { r: 240, g: 230, b: 220, a: 1 },
        membershipNameColor: { mode: 'custom', value: { r: 10, g: 90, b: 150, a: 0.8 } },
        fontFamily: 'Inter',
        fontSize: 27,
        textShadow: 65,
        blur: 6,
        spacing: 9,
        showUserName: false,
        showUserIcon: false,
        showSuperChatBar: false,
        showPollsAndPinnedMessages: false,
        hideRegularMessages: true,
      },
      display: { idleVisibility: 'auto-hide', contentMode: 'messages-only' },
    } satisfies ChatProfile
    const savedProfile = { ...profile, appearance: { ...profile.appearance, fontSize: 32, spacing: 3 } }
    const chatSettings = {
      profile,
      geometry: { reference: 'player', rect: { x: 0.2, y: 0.1, width: 0.3, height: 0.4 }, pinned: true },
      presets: [
        { kind: 'builtin', id: 'dark' },
        { kind: 'custom', id: 'reading', name: 'Reading', profile: savedProfile },
      ],
    } satisfies ChatSettings
    const input = {
      // Global compatibility input accepts unknown keys; the public backup must not expose them.
      globalSetting: {
        ytdLiveChat: false,
        themeMode: 'dark',
        locale: 'ja',
        editorSession: { draftProfile: savedProfile, past: [profile], future: [], activeGesture: null },
      },
      chatSettings: structuredClone(chatSettings),
    } satisfies Parameters<typeof buildSettingsBackup>[0]

    const json = JSON.parse(JSON.stringify(buildSettingsBackup(input, '2026-07-26T00:00:00.000Z')))

    expect(normalizeSettingsBackup(json, current)?.chatSettings).toStrictEqual(chatSettings)
    expect(json).toStrictEqual({
      version: 2,
      exportedAt: '2026-07-26T00:00:00.000Z',
      globalSetting: { ytdLiveChat: false, themeMode: 'dark' },
      chatSettings,
    })
  })

  it('normalizes a v2 backup', () => {
    const normalized = normalizeSettingsBackup(
      {
        version: 2,
        globalSetting: { themeMode: 'dark' },
        chatSettings: {
          profile: {
            appearance: { fontSize: 22 },
          },
        },
      },
      current,
    )

    expect(normalized?.globalSetting).toEqual({ ytdLiveChat: true, themeMode: 'dark' })
    expect(normalized?.chatSettings.profile.appearance.fontSize).toBe(22)
    expect(normalized?.chatSettings.profile.appearance.showPollsAndPinnedMessages).toBe(true)
    expect(normalized?.chatSettings.profile.appearance.hideRegularMessages).toBe(false)
  })

  it('imports a version 1 backup through the v6 to v7 migration', () => {
    const normalized = normalizeSettingsBackup(
      {
        version: 1,
        exportedAt: '',
        globalSetting: { ytdLiveChat: false },
        ytdLiveChat: {
          fontSize: 20,
          bgColor: { r: 10, g: 20, b: 30 },
          presetItemIds: [],
          presetItemStyles: {},
          presetItemTitles: {},
        },
      },
      current,
    )

    expect(normalized?.version).toBe(2)
    expect(normalized?.globalSetting).toEqual({ ytdLiveChat: false, themeMode: 'system' })
    expect(normalized?.chatSettings.profile.appearance).toMatchObject({
      fontSize: 20,
      backgroundColor: { r: 10, g: 20, b: 30, a: 1 },
    })
    expect(normalized?.chatSettings.presets).toEqual([])
  })

  it('accepts 100 custom presets plus built-ins and rejects a 101st custom preset', () => {
    const customPresets = Array.from({ length: 100 }, (_, index) => ({
      kind: 'custom' as const,
      id: `custom-${index}`,
      name: `Preset ${index}`,
      profile: {
        ...DEFAULT_CHAT_SETTINGS.profile,
        appearance: { ...DEFAULT_CHAT_SETTINGS.profile.appearance, fontSize: 24 },
      },
    }))
    const presets = [{ kind: 'builtin' as const, id: 'dark' as const }, ...customPresets]
    const backup = { version: 2, globalSetting: {}, chatSettings: { ...DEFAULT_CHAT_SETTINGS, presets } }

    expect(normalizeSettingsBackup(structuredClone(backup), current)?.chatSettings.presets).toEqual(presets)

    expect(
      normalizeSettingsBackup(
        {
          ...backup,
          chatSettings: { ...backup.chatSettings, presets: [...presets, { ...customPresets[0], id: 'custom-100' }] },
        },
        current,
      ),
    ).toBeNull()
  })

  it('rejects excessive legacy references before reading styles or allocating duplicate IDs', () => {
    const legacy = {
      presetItemIds: Array(8000).fill('a'),
      get presetItemStyles() {
        throw new Error('Oversized legacy input must not reach migration')
      },
    }

    expect(normalizeSettingsBackup({ version: 1, globalSetting: {}, ytdLiveChat: legacy }, current)).toBeNull()
  })

  it('rejects 101 duplicate legacy custom presets instead of silently truncating them', () => {
    expect(
      normalizeSettingsBackup(
        {
          version: 1,
          globalSetting: {},
          ytdLiveChat: { presetItemIds: Array(101).fill('a'), presetItemStyles: { a: {} } },
        },
        current,
      ),
    ).toBeNull()
  })

  it('preserves a valid legacy backup with 100 custom presets and all 7 built-ins', () => {
    const customIds = Array.from({ length: 100 }, (_, index) => `custom-${index}`)
    const normalized = normalizeSettingsBackup(
      {
        version: 1,
        globalSetting: {},
        ytdLiveChat: {
          presetItemIds: [...Array.from({ length: 7 }, (_, index) => `default${index + 1}`), ...customIds],
          presetItemStyles: Object.fromEntries(customIds.map(id => [id, { fontSize: 24 }])),
          presetItemTitles: { 'custom-0': 'Legacy style' },
        },
      },
      current,
    )

    expect(normalized?.chatSettings.presets.filter(preset => preset.kind === 'builtin')).toHaveLength(7)
    expect(normalized?.chatSettings.presets.filter(preset => preset.kind === 'custom').map(preset => preset.id)).toEqual(customIds)
    expect(normalized?.chatSettings.presets.find(preset => preset.id === 'custom-0')).toMatchObject({
      name: 'Legacy style',
      profile: { appearance: { fontSize: 24 } },
    })
  })

  it('rejects oversized current preset lists carried inside version 1 backups before normalization', () => {
    expect(
      normalizeSettingsBackup(
        {
          version: 1,
          globalSetting: {},
          ytdLiveChat: { presets: Array.from({ length: 101 }, (_, index) => ({ kind: 'custom', id: `custom-${index}`, profile: {} })) },
        },
        current,
      ),
    ).toBeNull()
  })

  it('rejects unknown versions', () => {
    expect(normalizeSettingsBackup({ version: 3, globalSetting: {}, chatSettings: {} }, current)).toBeNull()
  })
})
