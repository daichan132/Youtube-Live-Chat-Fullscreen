import { describe, expect, it } from 'vitest'
import {
  areChatAppearanceSettingsEqual,
  areChatGeometriesEqual,
  areChatProfilesEqual,
  areMembershipColorsEqual,
  areRGBAEqual,
} from './equality'
import { DEFAULT_CHAT_SETTINGS } from './migrateSettings'
import type {
  ChatAppearance,
  ChatDisplay,
  ChatGeometry,
  ChatGeometryV2,
  ChatProfile,
  ChatSettings,
  LegacyChatGeometry,
  RGBA,
} from './model'

const copySettings = (): ChatSettings => structuredClone(DEFAULT_CHAT_SETTINGS)

describe('settings equality', () => {
  it('compares each color channel', () => {
    const color: RGBA = { r: 1, g: 2, b: 3, a: 0.5 }
    for (const channel of ['r', 'g', 'b', 'a'] as const satisfies readonly (keyof RGBA)[]) {
      expect(areRGBAEqual(color, { ...color, [channel]: color[channel] + 1 })).toBe(false)
    }
    expect(areRGBAEqual(color, { ...color })).toBe(true)
  })

  it('compares the own colors for members, and no color when YouTube decides', () => {
    const value: RGBA = { r: 1, g: 2, b: 3, a: 1 }
    const own = { mode: 'custom', value } as const
    expect(areMembershipColorsEqual(own, { mode: 'custom', value: { ...value } })).toBe(true)
    expect(areMembershipColorsEqual(own, { mode: 'custom', value: { ...value, b: 4 } })).toBe(false)
    expect(areMembershipColorsEqual(own, { mode: 'youtube-default' })).toBe(false)
    expect(areMembershipColorsEqual({ mode: 'youtube-default' }, { mode: 'youtube-default' })).toBe(true)
  })

  it('detects a change to each appearance and display setting', () => {
    const changes = {
      backgroundColor: profile => {
        profile.appearance.backgroundColor.r = 0
      },
      fontColor: profile => {
        profile.appearance.fontColor.g = 255
      },
      membershipNameColor: profile => {
        profile.appearance.membershipNameColor = { mode: 'custom', value: { r: 0, g: 0, b: 0, a: 1 } }
      },
      fontFamily: profile => {
        profile.appearance.fontFamily = 'Arial'
      },
      fontSize: profile => {
        profile.appearance.fontSize += 1
      },
      textShadow: profile => {
        profile.appearance.textShadow += 1
      },
      blur: profile => {
        profile.appearance.blur += 1
      },
      spacing: profile => {
        profile.appearance.spacing += 1
      },
      showUserName: profile => {
        profile.appearance.showUserName = !profile.appearance.showUserName
      },
      showUserIcon: profile => {
        profile.appearance.showUserIcon = !profile.appearance.showUserIcon
      },
      showSuperChatBar: profile => {
        profile.appearance.showSuperChatBar = !profile.appearance.showSuperChatBar
      },
      showPollsAndPinnedMessages: profile => {
        profile.appearance.showPollsAndPinnedMessages = !profile.appearance.showPollsAndPinnedMessages
      },
      hideRegularMessages: profile => {
        profile.appearance.hideRegularMessages = !profile.appearance.hideRegularMessages
      },
      idleVisibility: profile => {
        profile.display.idleVisibility = 'auto-hide'
      },
      contentMode: profile => {
        profile.display.contentMode = 'messages-only'
      },
    } satisfies Record<keyof ChatAppearance | keyof ChatDisplay, (profile: ChatProfile) => void>

    for (const change of Object.values(changes)) {
      const left = copySettings().profile
      const right = structuredClone(left)
      change(right)
      expect(areChatProfilesEqual(left, right)).toBe(false)
      expect(areChatProfilesEqual(right, left)).toBe(false)
    }
  })

  it('compares every player geometry value and distinguishes legacy geometry', () => {
    const player: ChatGeometryV2 = { reference: 'player', rect: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 }, pinned: false }
    const legacy: LegacyChatGeometry = { reference: 'legacy-viewport-px', coordinates: { x: 10, y: 20 }, size: { width: 300, height: 200 } }
    expect(areChatGeometriesEqual(player, structuredClone(player))).toBe(true)
    expect(areChatGeometriesEqual(player, legacy)).toBe(false)
    expect(areChatGeometriesEqual(legacy, player)).toBe(false)
    for (const key of ['x', 'y', 'width', 'height'] as const satisfies readonly (keyof ChatGeometryV2['rect'])[]) {
      const changed = structuredClone(player)
      changed.rect[key] += 1
      expect(areChatGeometriesEqual(player, changed)).toBe(false)
    }
    expect(areChatGeometriesEqual(player, { ...player, pinned: true })).toBe(false)
  })

  it('compares every legacy geometry value', () => {
    const legacy: LegacyChatGeometry = { reference: 'legacy-viewport-px', coordinates: { x: 10, y: 20 }, size: { width: 300, height: 200 } }
    expect(areChatGeometriesEqual(legacy, structuredClone(legacy))).toBe(true)
    for (const key of ['x', 'y'] as const satisfies readonly (keyof LegacyChatGeometry['coordinates'])[]) {
      const changed = structuredClone(legacy)
      changed.coordinates[key] += 1
      expect(areChatGeometriesEqual(legacy, changed)).toBe(false)
    }
    for (const key of ['width', 'height'] as const satisfies readonly (keyof LegacyChatGeometry['size'])[]) {
      const changed = structuredClone(legacy)
      changed.size[key] += 1
      expect(areChatGeometriesEqual(legacy, changed)).toBe(false)
    }
  })

  it('treats an unrecognized runtime geometry reference as unequal', () => {
    const unknown = { reference: 'unrecognized' } as unknown as ChatGeometry
    expect(areChatGeometriesEqual(unknown, unknown)).toBe(false)
  })

  it('checks profile and preset order independently of the geometry storage domain', () => {
    const left = copySettings()
    const right = copySettings()
    right.geometry = { reference: 'legacy-viewport-px', coordinates: { x: 20, y: 10 }, size: { width: 300, height: 200 } }
    expect(areChatAppearanceSettingsEqual(left, right)).toBe(true)

    right.profile.appearance.backgroundColor.a = 0.25
    expect(areChatAppearanceSettingsEqual(left, right)).toBe(false)

    right.profile = structuredClone(left.profile)
    right.presets.reverse()
    expect(areChatAppearanceSettingsEqual(left, right)).toBe(false)
  })
})
