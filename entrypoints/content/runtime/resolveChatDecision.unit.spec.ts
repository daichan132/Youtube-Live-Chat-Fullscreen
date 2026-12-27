import { describe, expect, it } from 'vitest'
import type { PageEvidence } from '../platform/youtube/types'
import { resolveChatDecision } from './resolveChatDecision'

const live: PageEvidence = {
  generation: 1,
  videoId: 'video-1',
  route: 'watch',
  fullscreen: true,
  videoMode: 'live',
  chatAvailability: 'ready',
  capabilities: {
    canBorrowNativeChat: true,
    canCreateManagedLiveChat: true,
    canOpenArchiveChat: false,
    canRestoreNativeChat: true,
    canMountOverlay: true,
    canMountPlayerSwitch: true,
  },
  sourceKind: 'native-live',
  probeIds: [],
}

const replay: PageEvidence = {
  ...live,
  videoMode: 'archive',
  sourceKind: 'native-replay',
  chatAvailability: 'pending',
  capabilities: {
    ...live.capabilities,
    canBorrowNativeChat: false,
    canCreateManagedLiveChat: false,
    canOpenArchiveChat: true,
  },
}

describe('resolveChatDecision', () => {
  it('keeps non-fullscreen pages inactive', () => {
    expect(resolveChatDecision({ ...live, fullscreen: false }, true)).toEqual({
      kind: 'inactive',
      reason: 'not-fullscreen',
    })
  })

  it('keeps unsupported pages inactive even while a live source remains in the DOM', () => {
    expect(resolveChatDecision({ ...live, route: 'other' }, true)).toEqual({ kind: 'inactive', reason: 'not-watch-page' })
  })

  it('waits for a current video identity before exposing a live source or switch', () => {
    expect(resolveChatDecision({ ...live, videoId: null }, true)).toEqual({ kind: 'pending', videoId: null, mode: null, canToggle: false })
  })

  it('uses the current native live iframe before managed fallback', () => {
    expect(resolveChatDecision(live, true)).toEqual({
      kind: 'available',
      videoId: 'video-1',
      mode: 'live',
      ownership: 'borrowed',
    })
  })

  it('creates a managed iframe only for a strong live signal', () => {
    const evidence = {
      ...live,
      sourceKind: null,
      capabilities: { ...live.capabilities, canBorrowNativeChat: false, canRestoreNativeChat: false },
    }
    expect(resolveChatDecision(evidence, false)).toEqual({
      kind: 'available',
      videoId: 'video-1',
      mode: 'live',
      ownership: 'managed',
    })
    expect(resolveChatDecision({ ...evidence, videoMode: 'unknown' }, false).kind).toBe('pending')
  })

  it('keeps an existing managed live iframe even when the player signal is temporarily absent', () => {
    const capabilities = { ...live.capabilities, canBorrowNativeChat: false, canCreateManagedLiveChat: false, canRestoreNativeChat: false }
    expect(resolveChatDecision({ ...live, sourceKind: 'managed-live', capabilities }, true)).toEqual({
      kind: 'available',
      videoId: 'video-1',
      mode: 'live',
      ownership: 'managed',
    })
  })

  it('keeps archive pending until the replay document is ready', () => {
    expect(resolveChatDecision(replay, true)).toEqual({
      kind: 'pending',
      videoId: 'video-1',
      mode: 'archive',
      canToggle: true,
    })
  })

  it('keeps the switch available while an observed Opera replay iframe is temporarily blank', () => {
    const capabilities = { ...replay.capabilities, canOpenArchiveChat: false }
    expect(resolveChatDecision({ ...replay, capabilities }, true)).toEqual({
      kind: 'pending',
      videoId: 'video-1',
      mode: 'archive',
      canToggle: true,
    })
  })

  it('keeps the switch unavailable when an archive has neither an observed iframe nor an open control', () => {
    const capabilities = { ...replay.capabilities, canOpenArchiveChat: false, canRestoreNativeChat: false }
    expect(resolveChatDecision({ ...replay, capabilities }, false)).toEqual({
      kind: 'pending',
      videoId: 'video-1',
      mode: 'archive',
      canToggle: false,
    })
  })

  it('borrows a playable archive only while its iframe is present', () => {
    const ready: PageEvidence = {
      ...replay,
      chatAvailability: 'ready',
      capabilities: { ...replay.capabilities, canBorrowNativeChat: true },
    }
    expect(resolveChatDecision(ready, true)).toEqual({
      kind: 'available',
      videoId: 'video-1',
      mode: 'archive',
      ownership: 'borrowed',
    })
    expect(resolveChatDecision(ready, false)).toMatchObject({ kind: 'pending', mode: 'archive', canToggle: true })
  })

  it.each([live, replay])('keeps an explicit unavailable document terminal despite a remaining $videoMode iframe', evidence => {
    const capabilities = { ...evidence.capabilities, canCreateManagedLiveChat: true, canOpenArchiveChat: true }
    expect(resolveChatDecision({ ...evidence, chatAvailability: 'unavailable', capabilities }, true)).toEqual({
      kind: 'unavailable',
      videoId: 'video-1',
    })
  })

  it('does not expose a switch for a confirmed ordinary video', () => {
    const capabilities = { ...replay.capabilities, canOpenArchiveChat: false, canRestoreNativeChat: false }
    expect(resolveChatDecision({ ...replay, sourceKind: null, videoMode: 'vod', capabilities }, false)).toEqual({
      kind: 'unavailable',
      videoId: 'video-1',
    })
  })
})
