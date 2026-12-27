import { getCurrentLiveChatHost, isChatHostForCurrentVideo } from '../../chat/shared/iframeDom'
import {
  archivePlayerButtonSelector,
  archivePlayerChatToggleProbe,
  archivePlayerRoots,
  archiveSidebarButtonSelector,
  archiveSidebarOpenControlProbe,
  chatControlMetadataBoundaryProbe,
  closestProbe,
  matchesProbe,
  nativeChatHostProbe,
  nativeChatOpenSlotProbe,
  queryAllProbes,
  type SelectorProbe,
} from './selectorCatalog'

export type YouTubeLiveChatFrameElement = HTMLElement & {
  onShowHideChat?: () => void
}

export type ArchiveChatControl = {
  element: HTMLElement
  probeId: string
  visible: boolean
  replay: boolean
}

const clickableSelector = 'button, yt-icon-button, [role="button"]'

const metadataElements = (element: HTMLElement) => {
  const elements = [element]
  let parent = element.parentElement
  while (parent && !matchesProbe(parent, chatControlMetadataBoundaryProbe)) {
    elements.push(parent)
    parent = parent.parentElement
  }
  return elements
}

const getControlMetadata = (element: HTMLElement) => {
  const elements = metadataElements(element)
  const owner = elements.find(target => target.getAttribute('aria-controls')?.trim())
  const controlledIds = (owner?.getAttribute('aria-controls') ?? '').split(/\s+/).filter(Boolean)
  const label = elements
    .map(target =>
      ['aria-label', 'title', 'data-title-no-tooltip', 'data-tooltip-text']
        .map(attribute => target.getAttribute(attribute) ?? '')
        .join(' '),
    )
    .join(' ')
    .toLowerCase()
  return { controlledIds, label }
}

const isChatLabel = (label: string) => label.includes('chat') || label.includes('チャット')
const isReplayLabel = (label: string) => label.includes('replay') || label.includes('リプレイ')

// An explicit relationship is authoritative. A familiar label must not turn
// a stale or unrelated aria-controls target into the current video's chat.
const matchesControl = (
  element: HTMLElement,
  host: HTMLElement | null,
  { controlledIds, label }: ReturnType<typeof getControlMetadata>,
  requireChatLabel: boolean,
) => {
  if (controlledIds.length === 0) return !requireChatLabel || isChatLabel(label)
  if (!host) return false
  return controlledIds.some(id => {
    const controlled = element.ownerDocument.getElementById(id)
    return Boolean(controlled && (controlled === host || controlled.contains(host) || host.contains(controlled)))
  })
}

export const isChatControl = (element: HTMLElement, host = getCurrentLiveChatHost()) =>
  matchesControl(element, host, getControlMetadata(element), true)

const isControlVisible = (element: HTMLElement) => {
  if (element.hasAttribute('hidden') || element.getAttribute('aria-hidden') === 'true') return false
  const style = window.getComputedStyle(element)
  return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length > 0
}

// Right controls are normally inside the player, but YouTube can retain
// separate roots during navigation. Search each subtree only once.
const playerRootSelector = archivePlayerRoots.join(', ')
const playerCandidates = () => {
  // Keep the document queries separate so the browser can use its ID and class indexes.
  const roots = archivePlayerRoots.flatMap(selector => [...document.querySelectorAll<HTMLElement>(selector)])
  const outer = [...new Set(roots)].filter(root => !root.parentElement?.closest(playerRootSelector))
  outer.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
  return outer.flatMap(root => [...root.querySelectorAll<HTMLElement>(archivePlayerButtonSelector)])
}

const collectControls = (probe: SelectorProbe, targets: HTMLElement[], host: HTMLElement, requireChatLabel: boolean) => {
  const seen = new Set<HTMLElement>()
  const controls: ArchiveChatControl[] = []
  let hasDisabledControl = false
  // The catalog's fallback order outranks document order.
  for (const [index, selector] of probe.selectors.entries()) {
    for (const target of targets) {
      if (seen.has(target) || !target.matches(selector)) continue
      // Resolve an icon-button wrapper to its actual control. Otherwise a
      // disabled child skipped by one selector could reappear as its wrapper.
      const buttons = target.matches('button') ? [target] : [...target.querySelectorAll<HTMLElement>('button')]
      const candidates = buttons.length ? buttons : [...target.querySelectorAll<HTMLElement>(clickableSelector)]
      const element = candidates.length === 1 ? candidates[0] : candidates.length === 0 && target.matches(clickableSelector) ? target : null
      if (!element || seen.has(element)) continue
      seen.add(element)
      const parentHost = closestProbe<HTMLElement>(element, nativeChatHostProbe)
      if (parentHost && parentHost !== host && !isChatHostForCurrentVideo(parentHost)) continue
      const metadata = getControlMetadata(element)
      if (!matchesControl(element, host, metadata, requireChatLabel)) continue
      if (element.matches(':disabled') || element.closest('[disabled], [aria-disabled="true"], [inert]')) {
        hasDisabledControl = true
        continue
      }
      controls.push({
        element,
        probeId: `${probe.probeId}.${index + 1}`,
        visible: isControlVisible(element),
        replay: isReplayLabel(metadata.label),
      })
    }
  }
  return { controls, hasDisabledControl }
}

const preferVisible = (controls: readonly ArchiveChatControl[]) => controls.find(control => control.visible) ?? controls[0] ?? null

/** One observation of controls, including selector provenance and replay evidence. Never cache across page signals. */
export const collectArchiveChatControls = (host: YouTubeLiveChatFrameElement | null = getCurrentLiveChatHost()) => {
  // Neither sidebar nor player controls are actionable without a current native host.
  if (!host) return { sidebar: null, player: null, native: null, replay: null, fallbackHost: null, canOpen: false }
  const slots = queryAllProbes<HTMLElement>(document, nativeChatOpenSlotProbe).elements
  const sidebarCandidates = slots.flatMap(slot => [slot, ...slot.querySelectorAll<HTMLElement>(archiveSidebarButtonSelector)])
  const sidebarResult = collectControls(archiveSidebarOpenControlProbe, sidebarCandidates, host, false)
  const playerResult = collectControls(archivePlayerChatToggleProbe, playerCandidates(), host, true)
  const sidebar = preferVisible(sidebarResult.controls)
  const player = preferVisible(playerResult.controls)
  const native = sidebar ?? player
  const replay =
    preferVisible(sidebarResult.controls.filter(control => control.replay)) ??
    preferVisible(playerResult.controls.filter(control => control.replay))
  const hasHostToggle = typeof host.onShowHideChat === 'function'
  const hostSlots = hasHostToggle ? queryAllProbes<HTMLElement>(host, nativeChatOpenSlotProbe).elements : []
  const hasSlotControl = hostSlots.some(slot => slot.matches(clickableSelector) || slot.querySelector(clickableSelector) !== null)
  // A host method supports text-only/unfinished YouTube UI. It is not a way
  // to bypass a known disabled control that the adapter deliberately rejected.
  const fallbackHost =
    hasHostToggle &&
    !hasSlotControl &&
    !sidebarResult.hasDisabledControl &&
    !playerResult.hasDisabledControl &&
    !host.closest('[disabled], [aria-disabled="true"], [inert]')
      ? host
      : null
  return {
    sidebar,
    player,
    native,
    replay,
    fallbackHost,
    canOpen: native !== null || Boolean(fallbackHost && hostSlots.some(slot => (slot.textContent?.trim().length ?? 0) > 0)),
  }
}
