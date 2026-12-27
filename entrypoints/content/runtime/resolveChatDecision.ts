import type { PageEvidence } from '../platform/youtube/types'
import type { AvailableDecision } from './types'

export type ChatDecision =
  | {
      kind: 'inactive'
      reason: 'not-watch-page' | 'not-fullscreen'
    }
  | {
      kind: 'pending'
      videoId: string | null
      mode: 'live' | 'archive' | null
      canToggle: boolean
    }
  | AvailableDecision
  | {
      kind: 'unavailable'
      videoId: string
    }

export const resolveChatDecision = (evidence: PageEvidence, hasChatIframe: boolean): ChatDecision => {
  if (evidence.route === 'other') return { kind: 'inactive', reason: 'not-watch-page' }
  if (!evidence.fullscreen) return { kind: 'inactive', reason: 'not-fullscreen' }
  if (!evidence.videoId) return { kind: 'pending', videoId: null, mode: null, canToggle: false }
  if (evidence.chatAvailability === 'unavailable') return { kind: 'unavailable', videoId: evidence.videoId }

  if (evidence.sourceKind === 'native-replay') {
    if (!hasChatIframe || evidence.chatAvailability !== 'ready') {
      return {
        kind: 'pending',
        videoId: evidence.videoId,
        mode: 'archive',
        canToggle: hasChatIframe || evidence.capabilities.canOpenArchiveChat,
      }
    }
    return {
      kind: 'available',
      videoId: evidence.videoId,
      mode: 'archive',
      ownership: 'borrowed',
    }
  }

  if (evidence.sourceKind === 'native-live' && hasChatIframe) {
    return { kind: 'available', videoId: evidence.videoId, mode: 'live', ownership: 'borrowed' }
  }

  if (
    (evidence.sourceKind === 'managed-live' && hasChatIframe) ||
    (evidence.videoMode === 'live' && evidence.capabilities.canCreateManagedLiveChat)
  ) {
    return { kind: 'available', videoId: evidence.videoId, mode: 'live', ownership: 'managed' }
  }

  if (evidence.capabilities.canOpenArchiveChat) {
    return {
      kind: 'pending',
      videoId: evidence.videoId,
      mode: 'archive',
      canToggle: true,
    }
  }

  if (evidence.videoMode === 'archive' && evidence.chatAvailability === 'pending') {
    return {
      kind: 'pending',
      videoId: evidence.videoId,
      mode: 'archive',
      canToggle: false,
    }
  }

  if (evidence.videoMode === 'unknown') {
    return {
      kind: 'pending',
      videoId: evidence.videoId,
      mode: null,
      canToggle: false,
    }
  }

  return { kind: 'unavailable', videoId: evidence.videoId }
}
