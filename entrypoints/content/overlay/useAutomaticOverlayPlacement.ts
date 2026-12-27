import { type RefObject, useCallback, useRef, useState } from 'react'
import type { GeometryReferenceSize, PixelChatGeometry } from '@/shared/settings/chatGeometry'
import { collectPlayerObstacles, type PlayerObstacle, queryPlayerObstacleTargets } from '../platform/youtube/collectPlayerObstacles'
import { playerObstacleBoundarySelector } from '../platform/youtube/selectorCatalog'
import { chooseAutoSafePlacement, shouldApplyAutoSafePlacement } from './autoSafeArea'
import type { OverlayInteractionState } from './useOverlayInteraction'

type ObstacleSnapshot = {
  player: HTMLElement
  viewport: GeometryReferenceSize
  settingsOpen: boolean
  obstacles: PlayerObstacle[]
}

type ObstacleTargets = ReturnType<typeof queryPlayerObstacleTargets>

const equalObstacles = (current: PlayerObstacle[], previous: PlayerObstacle[] | undefined) =>
  previous?.length === current.length &&
  current.every(({ kind, rect }, index) => {
    const other = previous[index]
    return (
      other?.kind === kind &&
      other.rect.x === rect.x &&
      other.rect.y === rect.y &&
      other.rect.width === rect.width &&
      other.rect.height === rect.height
    )
  })

const changedElementsInclude = (mutation: MutationRecord, matches?: (element: Element) => boolean) => {
  for (const nodes of [mutation.addedNodes, mutation.removedNodes]) {
    for (const node of nodes) if (node instanceof Element && (!matches || matches(node))) return true
  }
  return false
}

const matchesOrContainsPlayerObstacle = (element: Element) =>
  element.matches(playerObstacleBoundarySelector) || element.querySelector(playerObstacleBoundarySelector) !== null

// Every obstacle selector tests a descendant's own classes. Player state and
// replacement text can affect the bounds without changing the set of targets.
const changesObstacleTargets = (mutation: MutationRecord, player: HTMLElement) =>
  mutation.type === 'childList' ? changedElementsInclude(mutation) : mutation.attributeName === 'class' && mutation.target !== player

const mutationTargetTouchesPlayerObstacle = (target: Node, player: HTMLElement) => {
  const element = target instanceof Element ? target : target.parentElement
  if (!element) return false
  const obstacle = element.closest(playerObstacleBoundarySelector)
  return obstacle !== null && player.contains(obstacle)
}

export const mutationTouchesPlayerObstacle = (mutation: MutationRecord, player: HTMLElement) => {
  if (mutation.type === 'attributes') {
    return (
      mutation.target === player ||
      mutationTargetTouchesPlayerObstacle(mutation.target, player) ||
      (mutation.target instanceof Element &&
        mutation.target.childElementCount > 0 &&
        mutation.target.querySelector(playerObstacleBoundarySelector) !== null)
    )
  }
  if (mutationTargetTouchesPlayerObstacle(mutation.target, player)) return true
  return changedElementsInclude(mutation, matchesOrContainsPlayerObstacle)
}

export const useAutomaticOverlayPlacement = ({
  playerElement,
  referenceSize,
  viewport,
  pinned,
  settingsOpen,
  paused = false,
  interactionState,
  pointerActiveRef,
  draftGeometry,
  displayGeometry,
  viewportPadding,
  commitLayout,
}: {
  playerElement: HTMLElement | null
  referenceSize: GeometryReferenceSize | null
  viewport: GeometryReferenceSize
  pinned: boolean
  settingsOpen: boolean
  paused?: boolean
  interactionState: OverlayInteractionState
  pointerActiveRef: RefObject<boolean>
  draftGeometry: PixelChatGeometry | null
  displayGeometry: PixelChatGeometry
  viewportPadding: number
  commitLayout: (layout: PixelChatGeometry, pinned: boolean) => void
}) => {
  const [obstacleRevision, setObstacleRevision] = useState(0)
  const autoRepositionedRef = useRef(false)
  const [autoPlacementComplete, setAutoPlacementComplete] = useState(false)
  const obstacleSnapshotRef = useRef<ObstacleSnapshot | null>(null)

  const measureObstacles = useCallback(
    (targets?: ObstacleTargets): ObstacleSnapshot | null => {
      if (!playerElement) return null
      const obstacles = collectPlayerObstacles(playerElement, settingsOpen, targets)
      return { player: playerElement, viewport, settingsOpen, obstacles }
    },
    [playerElement, settingsOpen, viewport],
  )

  const reset = useCallback(() => {
    autoRepositionedRef.current = false
    setAutoPlacementComplete(false)
    obstacleSnapshotRef.current = null
  }, [pinned, playerElement])

  const observe = useCallback(() => {
    if (!playerElement || pinned || autoPlacementComplete || typeof MutationObserver === 'undefined') return
    let scheduledFrame: number | null = null
    let targets: ObstacleTargets | undefined
    const mutationObserver = new MutationObserver(mutations => {
      // Invalidate even when an earlier mutation already scheduled a frame.
      if (targets && mutations.some(mutation => changesObstacleTargets(mutation, playerElement))) targets = undefined
      if (scheduledFrame !== null || !mutations.some(mutation => mutationTouchesPlayerObstacle(mutation, playerElement))) return
      scheduledFrame = requestAnimationFrame(() => {
        scheduledFrame = null
        targets ??= queryPlayerObstacleTargets(playerElement)
        const snapshot = measureObstacles(targets)
        if (!snapshot) return
        const previous = obstacleSnapshotRef.current
        obstacleSnapshotRef.current = snapshot
        if (!equalObstacles(snapshot.obstacles, previous?.obstacles)) setObstacleRevision(revision => revision + 1)
      })
    })
    mutationObserver.observe(playerElement, {
      attributes: true,
      attributeFilter: ['aria-hidden', 'class', 'hidden', 'style'],
      characterData: true,
      childList: true,
      subtree: true,
    })
    return () => {
      mutationObserver.disconnect()
      if (scheduledFrame !== null) cancelAnimationFrame(scheduledFrame)
    }
  }, [pinned, playerElement, autoPlacementComplete, measureObstacles])

  const apply = useCallback(() => {
    if (paused) return
    if (!playerElement || !referenceSize || pinned || autoRepositionedRef.current || pointerActiveRef.current || draftGeometry) return
    if (interactionState === 'dragging' || interactionState === 'resizing') return
    const cached = obstacleSnapshotRef.current
    const snapshot =
      cached?.player === playerElement && cached.viewport === viewport && cached.settingsOpen === settingsOpen ? cached : measureObstacles()
    if (!snapshot) return
    obstacleSnapshotRef.current = snapshot
    const placement = chooseAutoSafePlacement(displayGeometry, referenceSize, snapshot.obstacles, viewportPadding)
    if (!shouldApplyAutoSafePlacement(placement)) return
    autoRepositionedRef.current = true
    setAutoPlacementComplete(true)
    commitLayout(placement.best.geometry, false)
  }, [
    commitLayout,
    displayGeometry,
    draftGeometry,
    interactionState,
    measureObstacles,
    obstacleRevision,
    pinned,
    paused,
    playerElement,
    pointerActiveRef,
    referenceSize,
    settingsOpen,
    viewport,
    viewportPadding,
  ])

  // The geometry hook schedules these layout effects around player measurement
  // and legacy migration. Keeping the phases separate preserves that order.
  return { reset, observe, apply }
}
