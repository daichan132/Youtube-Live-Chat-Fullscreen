import { describe, expect, it } from 'vitest'
import { LEGACY_DEFAULT_MEMBERSHIP_NAME_COLOR } from './defaults'
import { migrateSettings, migrateV6ToV7 } from './migrateSettings'
import { MAX_PRESET_ID_LENGTH } from './persistConfig'

describe('migrateV6ToV7', () => {
  it('preserves profile, geometry, and custom presets while removing parallel collections', () => {
    const migrated = migrateV6ToV7({
      bgColor: { r: 10, g: 20, b: 30, a: 0.4 },
      fontColor: { r: 240, g: 230, b: 220, a: 1 },
      membershipNameColor: { r: 1, g: 2, b: 3, a: 0.5 },
      fontFamily: 'Inter',
      fontSize: 19,
      blur: 7,
      space: 9,
      alwaysOnDisplay: false,
      chatOnlyDisplay: true,
      userNameDisplay: false,
      userIconDisplay: true,
      superChatBarDisplay: false,
      coordinates: { x: 72, y: 48 },
      size: { width: 640, height: 480 },
      presetItemIds: ['default1', 'custom'],
      presetItemTitles: { custom: '配信用' },
      presetItemStyles: {
        custom: {
          fontSize: 20,
          membershipNameColor: LEGACY_DEFAULT_MEMBERSHIP_NAME_COLOR,
        },
      },
      addPresetEnabled: false,
    })

    expect(migrated.profile).toEqual({
      appearance: {
        backgroundColor: { r: 10, g: 20, b: 30, a: 0.4 },
        fontColor: { r: 240, g: 230, b: 220, a: 1 },
        membershipNameColor: { mode: 'custom', value: { r: 1, g: 2, b: 3, a: 0.5 } },
        fontFamily: 'Inter',
        fontSize: 19,
        textShadow: 0,
        blur: 7,
        spacing: 9,
        showUserName: false,
        showUserIcon: true,
        showSuperChatBar: false,
        showPollsAndPinnedMessages: true,
        hideRegularMessages: false,
      },
      display: {
        idleVisibility: 'auto-hide',
        contentMode: 'messages-only',
      },
    })
    expect(migrated.geometry).toEqual({
      reference: 'legacy-viewport-px',
      coordinates: { x: 72, y: 48 },
      size: { width: 640, height: 480 },
    })
    expect(migrated.presets).toEqual([
      { kind: 'builtin', id: 'standard' },
      {
        kind: 'custom',
        id: 'custom',
        name: '配信用',
        profile: expect.objectContaining({
          appearance: expect.objectContaining({
            fontSize: 20,
            membershipNameColor: { mode: 'youtube-default' },
          }),
        }),
      },
      { kind: 'builtin', id: 'dark' },
      { kind: 'builtin', id: 'readable' },
      { kind: 'builtin', id: 'compact' },
      { kind: 'builtin', id: 'neon' },
    ])
    expect(migrated).not.toHaveProperty('addPresetEnabled')
    expect(migrated).not.toHaveProperty('presetItemIds')
  })

  it('preserves a custom-only preset list, including IDs inherited by plain objects', () => {
    expect(
      migrateV6ToV7({
        presetItemIds: ['custom', 'toString', '__proto__'],
        presetItemTitles: { custom: 'Custom', toString: 'Method', ['__proto__']: 'Prototype' },
        presetItemStyles: { custom: { fontSize: 18 }, toString: { fontSize: 20 }, ['__proto__']: { fontSize: 22 } },
      }).presets,
    ).toMatchObject([
      { kind: 'custom', id: 'custom', name: 'Custom', profile: { appearance: { fontSize: 18 } } },
      { kind: 'custom', id: 'toString', name: 'Method', profile: { appearance: { fontSize: 20 } } },
      { kind: 'custom', id: '__proto__', name: 'Prototype', profile: { appearance: { fontSize: 22 } } },
    ])
    expect(
      migrateV6ToV7({
        presetItemIds: ['toString', '__proto__', 'constructor'],
        presetItemStyles: {},
        presetItemTitles: {},
      }).presets,
    ).toEqual([])
  })

  it('uses the YouTube default mode for the old sentinel membership color', () => {
    expect(
      migrateV6ToV7({
        membershipNameColor: LEGACY_DEFAULT_MEMBERSHIP_NAME_COLOR,
      }).profile.appearance.membershipNameColor,
    ).toEqual({ mode: 'youtube-default' })
  })

  it('keeps duplicate and colliding legacy IDs unique after normalization', () => {
    const longId = 'a'.repeat(MAX_PRESET_ID_LENGTH)
    const occupied = `${'a'.repeat(MAX_PRESET_ID_LENGTH - 2)}-2`
    const padded = ` ${'b'.repeat(MAX_PRESET_ID_LENGTH - 3)} x`
    const prefixCollision = `${'b'.repeat(MAX_PRESET_ID_LENGTH - 3)}-2`
    const presets = migrateV6ToV7({
      presetItemIds: [occupied, longId, longId, prefixCollision, padded, padded, 'custom', 'custom', ' custom '],
      presetItemStyles: {
        [occupied]: {},
        [longId]: {},
        [prefixCollision]: {},
        [padded]: {},
        custom: {},
        ' custom ': {},
      },
    }).presets

    expect(presets.map(preset => preset.id)).toEqual([
      occupied,
      longId,
      `${'a'.repeat(MAX_PRESET_ID_LENGTH - 2)}-3`,
      prefixCollision,
      padded.trim(),
      `${'b'.repeat(MAX_PRESET_ID_LENGTH - 3)}-3`,
      'custom',
      'custom-2',
      'custom-3',
    ])
    expect(presets.every(preset => preset.id.length <= MAX_PRESET_ID_LENGTH && preset.id === preset.id.trim())).toBe(true)
  })
})

describe('migrateSettings', () => {
  it('normalizes v7 without retaining unknown or legacy fields', () => {
    const migrated = migrateSettings({
      profile: {
        appearance: { fontSize: 18 },
        display: { idleVisibility: 'auto-hide' },
      },
      geometry: {},
      presets: [],
      bgColor: { r: 1, g: 2, b: 3 },
    })

    expect(migrated.profile.appearance.fontSize).toBe(18)
    expect(migrated.profile.display.idleVisibility).toBe('auto-hide')
    expect(migrated).not.toHaveProperty('bgColor')
  })
})
