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

/** Observe the focused branch without reading its draft. The viewport owns document replacement. */
export const observeChatInputFocus = (
  carrier: HTMLElement,
  iframe: HTMLIFrameElement,
  chatDocument: Document,
  update: (focused: boolean) => void,
) => {
  const chatWindow = chatDocument.defaultView
  let pendingFrame: number | null = null
  let disposed = false
  const stillOwned = () => !disposed && carrier.contains(iframe)
  const sync = () => {
    if (!stillOwned()) return
    if (!isAccessibleNode(chatDocument)) {
      update(false)
      return
    }
    const active = chatDocument.activeElement
    // Removal need not dispatch focusout. Watch only the focused branch:
    // an edit to an ancestor can disable the editor or detach it, while
    // incoming rows in the message list never need a focus check.
    focusObserver.disconnect()
    for (let node = active; node && node !== chatDocument.documentElement; node = node.parentElement) {
      focusObserver.observe(node, { childList: node !== active, attributes: true, attributeFilter: editorAttributes })
    }
    update(chatDocument.hasFocus() && Boolean(focusedEditable(active)))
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
  chatDocument.addEventListener('focusin', settle)
  chatDocument.addEventListener('focusout', settle)
  chatWindow?.addEventListener('focus', settle)
  chatWindow?.addEventListener('blur', settle)
  window.addEventListener('focus', settle)
  window.addEventListener('blur', settle)

  sync()
  return () => {
    disposed = true
    if (pendingFrame !== null) cancelAnimationFrame(pendingFrame)
    focusObserver.disconnect()
    if (isAccessibleNode(chatDocument)) {
      chatDocument.removeEventListener('focusin', settle)
      chatDocument.removeEventListener('focusout', settle)
      chatWindow?.removeEventListener('focus', settle)
      chatWindow?.removeEventListener('blur', settle)
    }
    window.removeEventListener('focus', settle)
    window.removeEventListener('blur', settle)
  }
}
