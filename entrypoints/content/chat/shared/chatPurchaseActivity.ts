import {
  chatPurchaseBoundarySelector,
  chatPurchaseControlSelector,
  chatPurchaseInputProbe,
  chatPurchaseOrLoadingSelector,
  chatPurchasePickerOpenAttribute,
  isChatPurchaseBoundary,
  matchesProbe,
} from '@/entrypoints/content/platform/youtube/selectorCatalog'
import { hasNativeVisibleAncestry } from './chatChromeVisibility'
import { isAccessibleNode } from './isAccessibleNode'

const PURCHASE_STATE_ATTRIBUTES = [
  chatPurchasePickerOpenAttribute,
  'live-chat',
  'hidden',
  'aria-hidden',
  'inert',
  'style',
  'class',
  'selected',
  'aria-selected',
]

const isRenderedPurchasePanel = (element: HTMLElement, body: HTMLElement) => {
  if (!hasNativeVisibleAncestry(element, body)) return false
  const rect = element.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

/** Inspect native state only; this never activates a paid action or changes focus. */
export const hasOpenChatPurchaseUI = (body: HTMLElement, previouslyOpen = false) => {
  // Only an open offer can continue through a loading spinner. We need a
  // boolean, so scan the message history once without collecting probe IDs.
  const selector = previouslyOpen ? chatPurchaseOrLoadingSelector : chatPurchaseControlSelector
  for (const element of body.querySelectorAll<HTMLElement>(selector)) {
    if (element.hasAttribute(chatPurchasePickerOpenAttribute) && matchesProbe(element, chatPurchaseInputProbe)) {
      if (hasNativeVisibleAncestry(element, body)) return true
    } else if (isRenderedPurchasePanel(element, body)) return true
  }
  return false
}

const touchesPurchaseBoundary = (node: Node) => {
  if (node.nodeType !== Node.ELEMENT_NODE) return false
  const element = node as Element
  if (isChatPurchaseBoundary(element)) return true
  // Chat bursts are not purchase transitions. Avoid selector engines for both
  // text-only additions and ordinary message subtrees, including paid messages.
  if (!element.childElementCount || (element.localName.startsWith('yt-live-chat-') && element.localName.endsWith('-message-renderer'))) {
    return false
  }
  return element.querySelector(chatPurchaseBoundarySelector) !== null
}

const mutationMayChangePurchaseUI = (mutation: MutationRecord) => {
  const target = mutation.target.nodeType === Node.ELEMENT_NODE ? (mutation.target as Element) : mutation.target.parentElement
  for (let candidate = target; candidate; candidate = candidate.parentElement) {
    if (isChatPurchaseBoundary(candidate)) return true
  }
  if (mutation.type === 'attributes') return target ? touchesPurchaseBoundary(target) : false
  return [...mutation.addedNodes, ...mutation.removedNodes].some(touchesPurchaseBoundary)
}

/** Observe only native purchase presentation, emitting the initial state and changes. */
export const observeChatPurchaseUI = (body: HTMLElement, onChange: (open: boolean) => void, previouslyOpen = false) => {
  let open = hasOpenChatPurchaseUI(body, previouslyOpen)
  const refresh = () => {
    if (!isAccessibleNode(body)) return
    const nextOpen = hasOpenChatPurchaseUI(body, open)
    if (nextOpen === open) return
    open = nextOpen
    onChange(open)
  }
  const observer = new MutationObserver(mutations => {
    if (mutations.some(mutationMayChangePurchaseUI)) refresh()
  })
  const onTransitionEnd = (event: Event) => {
    if (event.target && touchesPurchaseBoundary(event.target as Node)) refresh()
  }
  // Establish the initial presentation before observing our callback's own
  // body classes and measurement writes as if they were native UI changes.
  onChange(open)
  observer.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: PURCHASE_STATE_ATTRIBUTES })
  body.addEventListener('transitionend', onTransitionEnd)
  body.addEventListener('animationend', onTransitionEnd)
  return () => {
    observer.disconnect()
    if (!isAccessibleNode(body)) return
    body.removeEventListener('transitionend', onTransitionEnd)
    body.removeEventListener('animationend', onTransitionEnd)
  }
}
