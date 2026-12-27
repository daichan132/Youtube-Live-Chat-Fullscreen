import { chatElementsByTag } from '@/entrypoints/content/platform/youtube/chatDocument'
import {
  chatPurchaseBoundarySelector,
  chatPurchaseBoundaryTags,
  chatPurchaseControlSelector,
  chatPurchaseInputProbe,
  chatPurchaseLoadingProbe,
  chatPurchasePickerOpenAttribute,
  isChatPurchaseBoundary,
  matchesProbe,
} from '@/entrypoints/content/platform/youtube/selectorCatalog'
import { hasNativeVisibleAncestry } from './chatChromeVisibility'
import { hasChatMutation } from './chatMutations'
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
  // The browser maintains live tag collections. Check attributes and visibility
  // on the current candidates even before their mutation records are delivered.
  for (const tag of chatPurchaseBoundaryTags) {
    for (const element of chatElementsByTag(body, tag)) {
      if (!element.matches(chatPurchaseControlSelector)) continue
      if (element.hasAttribute(chatPurchasePickerOpenAttribute) && matchesProbe(element, chatPurchaseInputProbe)) {
        if (hasNativeVisibleAncestry(element, body)) return true
      } else if (isRenderedPurchasePanel(element, body)) return true
    }
  }
  // Only an open offer can continue through a loading spinner.
  if (previouslyOpen) {
    for (const element of body.querySelectorAll<HTMLElement>(chatPurchaseLoadingProbe.selectors[0])) {
      if (isRenderedPurchasePanel(element, body)) return true
    }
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

const insidePurchaseUI = (node: Node) => {
  const target = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement
  for (let candidate = target; candidate; candidate = candidate.parentElement) {
    if (isChatPurchaseBoundary(candidate)) return true
  }
  return false
}

const mutationMayChangePurchaseUI = (mutation: MutationRecord) => {
  if (mutation.type === 'attributes') return touchesPurchaseBoundary(mutation.target)
  for (const node of mutation.addedNodes) if (touchesPurchaseBoundary(node)) return true
  for (const node of mutation.removedNodes) if (touchesPurchaseBoundary(node)) return true
  return false
}

type Subscription = { open: boolean; onChange: (open: boolean) => void }

// The overlay and chat chrome have separate lifetimes but watch the same native UI.
const observers = new WeakMap<HTMLElement, ReturnType<typeof observeBody>>()

const observeBody = (body: HTMLElement) => {
  const subscriptions = new Set<Subscription>()
  const refresh = () => {
    if (!isAccessibleNode(body)) return
    // Share measurements within this delivery only. A spinner can keep a
    // previous offer open, but cannot start one for a new subscriber.
    const measured: { ongoing?: boolean; fresh?: boolean } = {}
    let failure: { error: unknown } | undefined
    for (const subscription of subscriptions) {
      const key = subscription.open ? 'ongoing' : 'fresh'
      measured[key] ??= hasOpenChatPurchaseUI(body, subscription.open)
      const next = measured[key]
      if (next === subscription.open) continue
      subscription.open = next
      try {
        subscription.onChange(next)
      } catch (error) {
        // Finish notifying the other consumer before surfacing the error.
        failure ??= { error }
      }
    }
    if (failure) throw failure.error
  }
  const observer = new MutationObserver(mutations => {
    if (hasChatMutation(mutations, insidePurchaseUI, mutationMayChangePurchaseUI)) refresh()
  })
  const onTransitionEnd = (event: Event) => {
    if (event.target && touchesPurchaseBoundary(event.target as Node)) refresh()
  }
  observer.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: PURCHASE_STATE_ATTRIBUTES })
  body.addEventListener('transitionend', onTransitionEnd)
  body.addEventListener('animationend', onTransitionEnd)
  const disconnect = () => {
    observer.disconnect()
    if (!isAccessibleNode(body)) return
    body.removeEventListener('transitionend', onTransitionEnd)
    body.removeEventListener('animationend', onTransitionEnd)
  }
  return { subscriptions, disconnect }
}

/** Observe only native purchase presentation, emitting the initial state and changes. */
export const observeChatPurchaseUI = (body: HTMLElement, onChange: (open: boolean) => void, previouslyOpen = false) => {
  const subscription = { onChange, open: hasOpenChatPurchaseUI(body, previouslyOpen) }
  // Establish the initial presentation before observing its own body class writes.
  onChange(subscription.open)
  let shared = observers.get(body)
  if (!shared) {
    shared = observeBody(body)
    observers.set(body, shared)
  }
  shared.subscriptions.add(subscription)
  return () => {
    if (!shared.subscriptions.delete(subscription) || shared.subscriptions.size > 0) return
    observers.delete(body)
    shared.disconnect()
  }
}
