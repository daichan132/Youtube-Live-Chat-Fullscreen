import { IFRAME_CHAT_ONLY_CLASS } from '@/entrypoints/content/features/YTDLiveChatIframe/constants/styleContract'
import { chatElementsByTag } from '@/entrypoints/content/platform/youtube/chatDocument'
import {
  chatChromeHeaderSelector,
  chatChromeInputFallbackSelector,
  chatChromeInputFallbackTags,
  chatChromeInputPanelId,
  chatChromeInputPanelSelector,
  chatDocumentTags,
} from '@/entrypoints/content/platform/youtube/selectorCatalog'

export const isChromeElement = (element: Element) => {
  const tag = element.localName
  return tag === chatChromeHeaderSelector || element.id === chatChromeInputPanelId || chatChromeInputFallbackTags.includes(tag)
}

const isVisible = (element: HTMLElement, body: HTMLElement, layoutOnly: boolean) => {
  if (element.hidden || element.getAttribute('aria-hidden') === 'true' || element.hasAttribute('inert')) return false
  const style = element.ownerDocument.defaultView?.getComputedStyle(element)
  if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse') return false
  // Collapsed inputs must be able to reopen. Invisible native offers, on the
  // other hand, must not keep the input expanded.
  return layoutOnly || style?.opacity !== '0' || (isChromeElement(element) && body.classList.contains(IFRAME_CHAT_ONLY_CLASS))
}

const hasVisibleAncestry = (element: HTMLElement, body: HTMLElement, check: (element: HTMLElement) => boolean) => {
  if (!body.contains(element)) return false
  for (let candidate: HTMLElement | null = element; candidate; candidate = candidate.parentElement) {
    if (!check(candidate)) return false
    if (candidate === body) break
  }
  return true
}

export const hasNativeVisibleAncestry = (element: HTMLElement, body: HTMLElement) =>
  hasVisibleAncestry(element, body, candidate => isVisible(candidate, body, false))

// The list, header and input often share most ancestors. Discard these reads
// before presentation writes and check purchase opacity independently.
const createLayoutCheck = (body: HTMLElement) => {
  const layout = new Map<HTMLElement, boolean>()
  const check = (element: HTMLElement) => {
    const cached = layout.get(element)
    if (cached !== undefined) return cached
    const visible = isVisible(element, body, true)
    layout.set(element, visible)
    return visible
  }
  return (element: HTMLElement) => hasVisibleAncestry(element, body, check)
}

// Native tag collections stay current even before the observer fires. Query by
// ID separately so two retained input panels are still considered in page order.
export const readChatChrome = (body: HTMLElement, visible = createLayoutCheck(body)) => {
  const headers = [...chatElementsByTag(body, chatChromeHeaderSelector)]
  const panels = [...body.querySelectorAll<HTMLElement>(chatChromeInputPanelSelector)]
  const fallbacks = chatChromeInputFallbackTags.flatMap(tag => [...chatElementsByTag(body, tag)])
  const header = headers.find(visible)
  const panel = panels.find(visible)
  const inputs = panel
    ? [panel]
    : fallbacks
        .filter(element => !element.parentElement?.closest(chatChromeInputFallbackSelector) && visible(element))
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
  return { candidates: [...headers, ...panels, ...fallbacks], visible: header ? [header, ...inputs] : inputs }
}

export const readChatLayout = (body: HTMLElement) => {
  const visible = createLayoutCheck(body)
  const lists = [...chatElementsByTag(body, chatDocumentTags.itemList)]
  const content = lists.find(visible)
  return { content: content ?? lists[0] ?? null, contentVisible: content !== undefined, chrome: readChatChrome(body, visible) }
}
