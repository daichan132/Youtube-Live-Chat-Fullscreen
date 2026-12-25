import { IFRAME_HIDE_REGULAR_MESSAGES_CLASS } from '@/entrypoints/content/features/YTDLiveChatIframe/constants/styleContract'
import { chatAuthorHandleSelector, chatComposerSelector, chatTextRowSelector } from '@/entrypoints/content/platform/youtube/selectorCatalog'

const ownMessage = 'data-ylc-own-message'
const readHandle = (root: Element | null) => {
  const name = root?.querySelector(chatAuthorHandleSelector)?.textContent?.trim()
  return name?.startsWith('@') && name.length > 1 ? name : null
}

// Hides regular viewer rows in the attached chat and keeps the viewer's own messages visible.
export class MemberFilter {
  private body: HTMLElement | null = null
  private observer: MutationObserver | null = null

  release() {
    this.observer?.disconnect()
    this.observer = null
    this.body?.classList.remove(IFRAME_HIDE_REGULAR_MESSAGES_CLASS)
    for (const row of this.body?.querySelectorAll(`[${ownMessage}]`) ?? []) row.removeAttribute(ownMessage)
    this.body = null
  }

  sync(body: HTMLElement, enabled: boolean) {
    if (enabled && this.body === body) return
    this.release()
    if (!enabled) return
    this.body = body
    body.classList.add(IFRAME_HIDE_REGULAR_MESSAGES_CLASS)

    const currentViewer = () => readHandle(body.querySelector(chatComposerSelector))
    let viewer = currentViewer()
    const update = (rows: Iterable<Element>) => {
      for (const row of rows) row.toggleAttribute(ownMessage, !!viewer && readHandle(row) === viewer)
    }

    this.observer = new MutationObserver(records => {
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
    this.observer.observe(body, { childList: true, subtree: true, characterData: true })
    update(body.querySelectorAll(chatTextRowSelector))
  }
}
