import { type RefObject, useEffect } from 'react'

const SETTING_SCROLL_CONTAINER_SELECTOR = '[data-ylc-setting-scroll-container="true"]'
const DEFAULT_SCROLL_MARGIN = 8

type VerticalRange = {
  top: number
  bottom: number
}

const getCombinedVerticalRange = (elements: ReadonlyArray<HTMLElement | null>): VerticalRange | null => {
  let top = Number.POSITIVE_INFINITY
  let bottom = Number.NEGATIVE_INFINITY
  let count = 0

  for (const element of elements) {
    if (element === null) continue
    const rect = element.getBoundingClientRect()
    if (rect.top < top) top = rect.top
    if (rect.bottom > bottom) bottom = rect.bottom
    count++
  }

  return count === 0 ? null : { top, bottom }
}

export const getSettingScrollContainer = (anchor: HTMLElement | null): HTMLElement | null => {
  if (!anchor) return null

  const closestContainer = anchor.closest<HTMLElement>(SETTING_SCROLL_CONTAINER_SELECTOR)
  if (closestContainer) return closestContainer

  const rootNode = anchor.getRootNode()
  if (rootNode instanceof ShadowRoot) {
    return rootNode.querySelector<HTMLElement>(SETTING_SCROLL_CONTAINER_SELECTOR)
  }

  return document.querySelector<HTMLElement>(SETTING_SCROLL_CONTAINER_SELECTOR)
}

export const scrollSettingPanelRangeIntoView = (
  container: HTMLElement,
  range: VerticalRange,
  margin: number = DEFAULT_SCROLL_MARGIN,
): boolean => {
  const containerRect = container.getBoundingClientRect()
  const containerHeight = containerRect.bottom - containerRect.top
  const requestedVisibleHeight = containerHeight - margin * 2
  if (requestedVisibleHeight <= 0) return false
  const targetHeight = range.bottom - range.top
  // Keep a usable popup and its trigger intact when only the preferred margins do not fit.
  const fittingMargin =
    targetHeight > requestedVisibleHeight && targetHeight <= containerHeight ? (containerHeight - targetHeight) / 2 : margin
  const visibleTop = containerRect.top + fittingMargin
  const visibleBottom = containerRect.bottom - fittingMargin
  const visibleHeight = visibleBottom - visibleTop
  let delta = 0

  if (targetHeight > visibleHeight) {
    if (range.top < visibleTop) {
      delta = range.top - visibleTop
    } else if (range.bottom > visibleBottom) {
      // If target is taller than viewport, align its top to keep the opening context visible.
      delta = range.top - visibleTop
    }
  } else if (range.bottom > visibleBottom) {
    delta = range.bottom - visibleBottom
  } else if (range.top < visibleTop) {
    delta = range.top - visibleTop
  }

  if (delta === 0) return false

  const nextTop = Math.max(0, container.scrollTop + delta)
  if (typeof container.scrollTo === 'function') {
    try {
      const reducedMotion = container.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      container.scrollTo({ top: nextTop, behavior: reducedMotion ? 'instant' : 'smooth' })
      return true
    } catch {
      // Fall through to scrollTop assignment for non-supporting environments.
    }
  }

  container.scrollTop = nextTop
  return true
}

export const revealElementsInSettingPanel = (
  anchor: HTMLElement | null,
  popup: HTMLElement | null,
  margin: number = DEFAULT_SCROLL_MARGIN,
): boolean => {
  const container = getSettingScrollContainer(anchor)
  if (!container) return false

  const range = getCombinedVerticalRange([anchor, popup])
  if (!range) return false

  return scrollSettingPanelRangeIntoView(container, range, margin)
}

export const useEnsureSettingPanelVisibility = ({
  isOpen,
  anchorRef,
  popupRef,
  onResize,
}: {
  isOpen: boolean
  anchorRef: RefObject<HTMLElement | null>
  popupRef?: RefObject<HTMLElement | null>
  onResize?: () => void
}) => {
  useEffect(() => {
    if (!isOpen) return

    const container = getSettingScrollContainer(anchorRef.current)
    const popup = popupRef?.current
    const reveal = () => {
      onResize?.()
      revealElementsInSettingPanel(anchorRef.current, popup ?? null)
    }
    if (!container || typeof ResizeObserver === 'undefined') {
      const id = window.requestAnimationFrame(reveal)
      return () => window.cancelAnimationFrame(id)
    }

    // The first notification covers opening. The panel can shrink independently
    // of the popup, and filtering or clearing a search can resize just the popup.
    const observer = new ResizeObserver(reveal)
    observer.observe(container)
    if (popup) observer.observe(popup)
    return () => observer.disconnect()
  }, [anchorRef, isOpen, onResize, popupRef])
}
