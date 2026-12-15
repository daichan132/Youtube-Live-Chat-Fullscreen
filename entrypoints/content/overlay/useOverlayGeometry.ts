import { useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  isChatGeometryV2,
  layoutGeometryToV2,
  legacyGeometryToV2,
  MAX_CHAT_HEIGHT_RATIO,
  MAX_CHAT_WIDTH_RATIO,
  MIN_CHAT_HEIGHT_PX,
  MIN_CHAT_WIDTH_PX,
  type PixelChatGeometry,
  renderChatGeometry,
} from '@/shared/settings/chatGeometry'
import { areChatGeometriesEqual } from '@/shared/settings/equality'
import { fitGeometryToViewport } from '@/shared/settings/fitGeometryToViewport'
import type { ChatGeometry } from '@/shared/settings/model'
import { commitGeometryAtom, geometryAtom } from '@/shared/state'
import { deriveResizedLayout, type ResizeDirection, shiftsLeftEdge, shiftsTopEdge } from '../features/Draggable/hooks/clipGeometry'
import { useAutomaticOverlayPlacement } from './useAutomaticOverlayPlacement'
import type { OverlayInteractionState } from './useOverlayInteraction'
import { type Point, usePointerSession } from './usePointerSession'

const AUTO_PLACEMENT_PADDING = 10

type GeometrySession = {
  type: 'move' | 'resize'
  direction?: ResizeDirection
  startPoint: Point
  playerOrigin: Point
  startGeometry: PixelChatGeometry
}

// A handle outside the chat can reach the player edge before the chat does.
// Keep normal pointer deltas until the cursor reaches the last CSS pixel.
const dragPosition = (position: number, delta: number, pointer: number, extent: number, size: number) => {
  if (delta > 0 && pointer >= extent - 1) return extent - size
  if (delta < 0 && pointer <= 1) return 0
  return position + delta
}

const getResizeMaxSize = (geometry: PixelChatGeometry, direction: ResizeDirection, viewport: { width: number; height: number }) => {
  const fromLeft = shiftsLeftEdge(direction)
  const fromTop = shiftsTopEdge(direction)
  const availableWidth = fromLeft ? geometry.coordinates.x + geometry.size.width : viewport.width - geometry.coordinates.x
  const availableHeight = fromTop ? geometry.coordinates.y + geometry.size.height : viewport.height - geometry.coordinates.y
  return {
    width: Math.max(MIN_CHAT_WIDTH_PX, Math.min(viewport.width * MAX_CHAT_WIDTH_RATIO, availableWidth)),
    height: Math.max(MIN_CHAT_HEIGHT_PX, Math.min(viewport.height * MAX_CHAT_HEIGHT_RATIO, availableHeight)),
  }
}

const getPlayerElement = (referenceElement: HTMLElement | null) => {
  const root = referenceElement?.getRootNode()
  return typeof ShadowRoot !== 'undefined' && root instanceof ShadowRoot
    ? (root.host.parentElement as HTMLElement | null)
    : referenceElement
}

const readReferenceSize = (element: HTMLElement | null) => {
  if (!element) return null
  const rect = element.getBoundingClientRect()
  const width = rect.width || element.clientWidth
  const height = rect.height || element.clientHeight
  return width > 0 && height > 0 ? { width, height } : null
}

export const useOverlayGeometry = ({
  referenceElement,
  settingsOpen = false,
  automaticPlacementPaused = false,
  interactionState = 'idle',
  onGestureStart,
  onGestureEnd,
}: {
  referenceElement?: HTMLElement | null
  settingsOpen?: boolean
  automaticPlacementPaused?: boolean
  interactionState?: OverlayInteractionState
  onGestureStart?: (type: GeometrySession['type']) => void
  onGestureEnd?: () => void
} = {}) => {
  const geometry = useAtomValue(geometryAtom)
  const commitGeometry = useSetAtom(commitGeometryAtom)
  const playerElement = getPlayerElement(referenceElement ?? null)
  const [referenceSize, setReferenceSize] = useState(() => readReferenceSize(playerElement))
  const [draftGeometry, setDraftGeometry] = useState<PixelChatGeometry | null>(null)
  const pointerActiveRef = useRef(false)
  const currentGeometryRef = useRef(geometry)
  useLayoutEffect(() => {
    currentGeometryRef.current = geometry
  }, [geometry])
  const [adjustmentBaseline, setAdjustmentBaseline] = useState<ChatGeometry | null>(null)
  const onAdjustmentOpenChange = useCallback((open: boolean) => {
    setAdjustmentBaseline(open ? currentGeometryRef.current : null)
  }, [])
  const restoreAdjustment = useCallback(() => {
    if (!adjustmentBaseline || pointerActiveRef.current || settingsOpen) return
    commitGeometry(adjustmentBaseline)
  }, [adjustmentBaseline, commitGeometry, settingsOpen])
  const canRestoreAdjustment = adjustmentBaseline !== null && !areChatGeometriesEqual(adjustmentBaseline, geometry)
  const viewportWidth = referenceSize?.width ?? window.innerWidth
  const viewportHeight = referenceSize?.height ?? window.innerHeight
  const viewport = useMemo(() => ({ width: viewportWidth, height: viewportHeight }), [viewportWidth, viewportHeight])
  const storedLayout = useMemo(() => renderChatGeometry(geometry, viewport), [geometry, viewport])
  const pinned = isChatGeometryV2(geometry) ? geometry.pinned : true
  const fittedLayout = useMemo(
    () => fitGeometryToViewport(storedLayout, viewport, pinned ? 0 : AUTO_PLACEMENT_PADDING),
    [storedLayout, viewport, pinned],
  )
  const displayGeometry = draftGeometry ?? fittedLayout

  const commitLayout = useCallback(
    (layout: PixelChatGeometry, nextPinned: boolean) => {
      const fitted = fitGeometryToViewport(layout, viewport, nextPinned ? 0 : AUTO_PLACEMENT_PADDING)
      commitGeometry(layoutGeometryToV2(fitted, viewport, nextPinned))
    },
    [commitGeometry, viewport],
  )

  const beginSession = useCallback(
    (event: React.PointerEvent, point: Point): GeometrySession => {
      const direction = (event.currentTarget as HTMLElement).dataset.ylcResizeDirection as ResizeDirection | undefined
      pointerActiveRef.current = true
      setDraftGeometry(null)
      const bounds = playerElement?.getBoundingClientRect()
      return {
        type: direction ? 'resize' : 'move',
        direction,
        startPoint: point,
        playerOrigin: { x: bounds?.left ?? 0, y: bounds?.top ?? 0 },
        startGeometry: displayGeometry,
      }
    },
    [displayGeometry, playerElement],
  )

  const deriveSessionGeometry = useCallback(
    (session: GeometrySession, point: Point) => {
      const delta = { width: point.x - session.startPoint.x, height: point.y - session.startPoint.y }
      const { coordinates, size } = session.startGeometry
      const nextGeometry =
        session.type === 'resize' && session.direction
          ? deriveResizedLayout({
              startCoordinates: coordinates,
              currentSize: size,
              direction: session.direction,
              delta,
              maxSize: getResizeMaxSize(session.startGeometry, session.direction, viewport),
            })
          : {
              coordinates: {
                x: dragPosition(coordinates.x, delta.width, point.x - session.playerOrigin.x, viewport.width, size.width),
                y: dragPosition(coordinates.y, delta.height, point.y - session.playerOrigin.y, viewport.height, size.height),
              },
              size,
            }
      return fitGeometryToViewport(nextGeometry, viewport)
    },
    [viewport],
  )

  const updateSession = useCallback(
    (session: GeometrySession, point: Point) => {
      setDraftGeometry(deriveSessionGeometry(session, point))
    },
    [deriveSessionGeometry],
  )

  const finishSession = useCallback(
    (session: GeometrySession, point: Point) => {
      const next = deriveSessionGeometry(session, point)
      pointerActiveRef.current = false
      setDraftGeometry(null)
      commitLayout(next, true)
    },
    [commitLayout, deriveSessionGeometry],
  )

  const cancelSession = useCallback(() => {
    pointerActiveRef.current = false
    setDraftGeometry(null)
  }, [])

  const pointerSession = usePointerSession<GeometrySession>({
    begin: beginSession,
    move: updateSession,
    commit: finishSession,
    cancel: cancelSession,
    onStart: session => onGestureStart?.(session.type),
    onEnd: onGestureEnd,
  })

  const previewAdjustment = useCallback(
    (delta: Point, sizeDelta = { width: 0, height: 0 }) => {
      if (pointerActiveRef.current || settingsOpen) return null
      const current = fittedLayout
      const fitted = fitGeometryToViewport(
        {
          coordinates: { x: current.coordinates.x + delta.x, y: current.coordinates.y + delta.y },
          size: {
            width: Math.max(MIN_CHAT_WIDTH_PX, Math.min(current.size.width + sizeDelta.width, viewport.width * MAX_CHAT_WIDTH_RATIO)),
            height: Math.max(MIN_CHAT_HEIGHT_PX, Math.min(current.size.height + sizeDelta.height, viewport.height * MAX_CHAT_HEIGHT_RATIO)),
          },
        },
        viewport,
      )
      const next = layoutGeometryToV2(fitted, viewport, true)
      const rendered = renderChatGeometry(next, viewport)
      if (
        Math.abs(rendered.coordinates.x - current.coordinates.x) < 0.001 &&
        Math.abs(rendered.coordinates.y - current.coordinates.y) < 0.001 &&
        Math.abs(rendered.size.width - current.size.width) < 0.001 &&
        Math.abs(rendered.size.height - current.size.height) < 0.001
      )
        return null
      return next
    },
    [fittedLayout, viewport, settingsOpen],
  )
  const adjustBy = useCallback(
    (delta: Point, sizeDelta?: { width: number; height: number }) => {
      const next = previewAdjustment(delta, sizeDelta)
      if (next) commitGeometry(next)
    },
    [commitGeometry, previewAdjustment],
  )
  const canMoveBy = useCallback((delta: Point) => previewAdjustment(delta) !== null, [previewAdjustment])
  const canResizeBy = useCallback(
    (delta: { width: number; height: number }) => previewAdjustment({ x: 0, y: 0 }, delta) !== null,
    [previewAdjustment],
  )
  const moveBy = useCallback((delta: Point) => adjustBy(delta), [adjustBy])
  const resizeBy = useCallback((delta: { width: number; height: number }) => adjustBy({ x: 0, y: 0 }, delta), [adjustBy])

  const automaticPlacement = useAutomaticOverlayPlacement({
    playerElement,
    referenceSize,
    viewport,
    pinned,
    settingsOpen,
    paused: automaticPlacementPaused,
    interactionState,
    pointerActiveRef,
    draftGeometry,
    displayGeometry,
    viewportPadding: AUTO_PLACEMENT_PADDING,
    commitLayout,
  })

  useLayoutEffect(automaticPlacement.reset, [automaticPlacement.reset])

  useLayoutEffect(() => {
    if (!playerElement) return
    const updateSize = () => {
      const next = readReferenceSize(playerElement)
      if (!next) return
      setReferenceSize(current => (current?.width === next.width && current.height === next.height ? current : next))
    }
    updateSize()
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateSize)
    resizeObserver?.observe(playerElement)
    window.addEventListener('resize', updateSize, { passive: true })

    return () => {
      resizeObserver?.disconnect()
      window.removeEventListener('resize', updateSize)
    }
  }, [playerElement])

  useLayoutEffect(automaticPlacement.observe, [automaticPlacement.observe])

  useLayoutEffect(() => {
    if (!referenceSize || isChatGeometryV2(geometry)) return
    commitGeometry(legacyGeometryToV2(geometry, referenceSize))
  }, [commitGeometry, geometry, referenceSize])

  useLayoutEffect(automaticPlacement.apply, [automaticPlacement.apply])

  return {
    displayGeometry,
    draftGeometry,
    viewport,
    onAdjustmentOpenChange,
    restoreAdjustment,
    canRestoreAdjustment,
    canMoveBy,
    canResizeBy,
    onPointerDown: pointerSession.onPointerDown,
    moveBy,
    resizeBy,
  }
}
