import { IFRAME_HIDE_REGULAR_MESSAGES_CLASS } from '@/entrypoints/content/features/YTDLiveChatIframe/constants/styleContract'
import {
  chatAuthorHandleSelector,
  chatComposerSelector,
  chatItemsSelector,
  chatTextMessageTag,
  chatTextRowSelector,
} from '@/entrypoints/content/platform/youtube/selectorCatalog'

const ownMessage = 'data-ylc-own-message'
const readHandle = (root: Element | null) => {
  const name = root?.querySelector(chatAuthorHandleSelector)?.textContent?.trim()
  return name?.startsWith('@') && name.length > 1 ? name : null
}

const isTextMessage = (node: Node): node is Element =>
  node.nodeType === Node.ELEMENT_NODE && (node as Element).localName === chatTextMessageTag

// Normal chat traffic appends and trims text rows in a single list.
// A mixed batch can also change the composer or fill in a recycled row.
const directTextRows = (body: HTMLElement, records: MutationRecord[]) => {
  const items = records[0]?.target
  if (items?.nodeType !== Node.ELEMENT_NODE || !body.contains(items) || !(items as Element).matches(chatItemsSelector)) return null
  const rows = new Set<Element>()
  for (const record of records) {
    if (record.type !== 'childList' || record.target !== items) return null
    for (const node of record.removedNodes) if (!isTextMessage(node)) return null
    for (const node of record.addedNodes) {
      if (!isTextMessage(node)) return null
      if (node.parentNode === items) rows.add(node)
    }
  }
  return rows
}

// Hides regular viewer rows in the attached chat and keeps the viewer's own messages visible.
export class MemberFilter {
  #body: HTMLElement | null = null
  #observer: MutationObserver | null = null

  release() {
    if (!this.#body) return
    this.#observer?.disconnect()
    this.#observer = null
    this.#body.classList.remove(IFRAME_HIDE_REGULAR_MESSAGES_CLASS)
    for (const row of this.#body.querySelectorAll(`[${ownMessage}]`)) row.removeAttribute(ownMessage)
    this.#body = null
  }

  sync(body: HTMLElement, enabled: boolean) {
    if (this.#body === (enabled ? body : null)) return
    this.release()
    if (!enabled) return
    this.#body = body
    body.classList.add(IFRAME_HIDE_REGULAR_MESSAGES_CLASS)

    const currentViewer = () => readHandle(body.querySelector(chatComposerSelector))
    let viewer = currentViewer()
    const update = (rows: Iterable<Element>) => {
      for (const row of rows) row.toggleAttribute(ownMessage, !!viewer && readHandle(row) === viewer)
    }

    this.#observer = new MutationObserver(records => {
      const batch = directTextRows(body, records)
      if (batch) {
        update(batch)
        return
      }
      const nextViewer = currentViewer()
      if (viewer !== nextViewer) {
        viewer = nextViewer
        update(body.querySelectorAll(chatTextRowSelector))
        return
      }
      const rows = new Set<Element>()
      for (const record of records) {
        const target = record.target.nodeType === 1 ? (record.target as Element) : record.target.parentElement
        if (!target) continue
        const row = target.closest(chatTextRowSelector)
        if (row && body.contains(row)) {
          rows.add(row)
          continue
        }
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue
          const element = node as Element
          if (!body.contains(element)) continue
          if (element.matches(chatTextRowSelector)) rows.add(element)
          else for (const nested of element.querySelectorAll(chatTextRowSelector)) rows.add(nested)
        }
      }
      if (rows.size) update(rows)
    })
    // The composer can change which existing label has the author ID
    // without replacing its text. Invalidate the viewer in that case too.
    this.#observer.observe(body, { childList: true, subtree: true, characterData: true, attributeFilter: ['id'] })
    update(body.querySelectorAll(chatTextRowSelector))
  }
}
