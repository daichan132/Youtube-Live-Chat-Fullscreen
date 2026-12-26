import { useLayoutEffect } from 'react'
import { isTextInputType } from '@/shared/utils/isTextInputType'
import { isAccessibleNode } from '../chat/shared/isAccessibleNode'

const editorAttributes = ['contenteditable', 'disabled', 'readonly', 'aria-disabled', 'inert', 'type']

const focusedEditable = (active: Element | null) => {
  if (!active || active.closest('[inert], [aria-disabled="true"]')) return null
  if (active.localName === 'textarea' || active.localName === 'input') {
    const input = active as HTMLInputElement | HTMLTextAreaElement
    if (
      input.matches(':disabled') ||
      input.readOnly ||
      (input.localName === 'input' && !isTextInputType((input as HTMLInputElement).type))
    ) {
      return null
    }
    return input
  }
  const editable = active.closest<HTMLElement>('[contenteditable]')
  return editable && editable.getAttribute('contenteditable')?.toLowerCase() !== 'false' ? editable : null
}

/** Observe only the currently attached chat document; never inspect its draft. */
export const useChatInputFocus = (carrier: HTMLElement | null, onChange: (focused: boolean) => void) => {
  useLayoutEffect(() => {
    if (!carrier) return
    let iframe: HTMLIFrameElement | null = null
    let document: Document | null = null
    let body: HTMLElement | null = null
    let focused = false
    let release: (() => void) | undefined
    const update = (next: boolean) => {
      if (next === focused) return
      focused = next
      onChange(next)
    }
    const bind = () => {
      const nextIframe = carrier.querySelector('iframe')
      let nextDocument: Document | null = null
      try {
        nextDocument = nextIframe?.contentDocument ?? null
      } catch {
        // Native navigation can make the borrowed document inaccessible.
      }
      if (!isAccessibleNode(nextDocument)) nextDocument = null
      const nextBody = nextDocument?.body ?? null
      if (nextIframe === iframe && nextDocument === document && nextBody === body) return
      release?.()
      release = undefined
      iframe = nextIframe
      document = nextDocument
      body = nextBody
      update(false)
      if (!iframe || !document || !body) return

      const currentIframe = iframe
      const currentDocument = document
      const currentBody = body
      const chatWindow = document.defaultView
      let pendingFrame: number | null = null
      let disposed = false
      const stillOwned = () => !disposed && currentIframe === iframe && currentDocument === document && carrier.contains(currentIframe)
      const sync = () => {
        if (!stillOwned()) return
        if (!isAccessibleNode(currentDocument)) {
          update(false)
          return
        }
        const active = currentDocument.activeElement
        // Removal need not dispatch focusout. Watch only the focused branch:
        // an edit to an ancestor can disable the editor or detach it, while
        // incoming rows in the message list never need a focus check.
        focusObserver.disconnect()
        for (let node = active; node && node !== currentDocument.documentElement; node = node.parentElement) {
          focusObserver.observe(node, { childList: node !== active, attributes: true, attributeFilter: editorAttributes })
        }
        update(currentDocument.hasFocus() && Boolean(focusedEditable(active)))
      }
      const settle = () => {
        sync()
        if (disposed || pendingFrame !== null) return
        pendingFrame = requestAnimationFrame(() => {
          pendingFrame = null
          sync()
        })
      }
      const focusObserver = new MutationObserver(settle)
      currentDocument.addEventListener('focusin', settle)
      currentDocument.addEventListener('focusout', settle)
      chatWindow?.addEventListener('focus', settle)
      chatWindow?.addEventListener('blur', settle)
      window.addEventListener('focus', settle)
      window.addEventListener('blur', settle)

      const documentObserver = new MutationObserver(() => {
        if (!isAccessibleNode(currentDocument)) {
          if (stillOwned()) update(false)
          return
        }
        if (currentDocument.body !== currentBody) bind()
      })
      documentObserver.observe(currentDocument.documentElement, { childList: true })
      release = () => {
        disposed = true
        if (pendingFrame !== null) cancelAnimationFrame(pendingFrame)
        focusObserver.disconnect()
        documentObserver.disconnect()
        if (isAccessibleNode(currentDocument)) {
          currentDocument.removeEventListener('focusin', settle)
          currentDocument.removeEventListener('focusout', settle)
          chatWindow?.removeEventListener('focus', settle)
          chatWindow?.removeEventListener('blur', settle)
        }
        window.removeEventListener('focus', settle)
        window.removeEventListener('blur', settle)
      }
      sync()
    }
    const observer = new MutationObserver(bind)
    observer.observe(carrier, { childList: true, subtree: true })
    carrier.addEventListener('load', bind, true)
    bind()
    return () => {
      observer.disconnect()
      carrier.removeEventListener('load', bind, true)
      release?.()
      update(false)
    }
  }, [carrier, onChange])
}
