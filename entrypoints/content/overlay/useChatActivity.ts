import { useLayoutEffect } from 'react'
import { observeChatPurchaseUI } from '../chat/shared/chatPurchaseActivity'
import { getAccessibleIframeDocument, isAccessibleNode } from '../chat/shared/isAccessibleNode'
import { observeChatInputFocus } from './observeChatInputFocus'

export type ChatActivityHandlers = {
  onPurchaseActivityChange?: (active: boolean) => void
  onInputFocusChange?: (focused: boolean) => void
}

/** The two visibility signals follow the same carrier, iframe, document and body. */
export const useChatActivity = (carrier: HTMLElement | null, { onPurchaseActivityChange, onInputFocusChange }: ChatActivityHandlers) => {
  useLayoutEffect(() => {
    if (!carrier) return
    let iframe: HTMLIFrameElement | null = null
    let chatDocument: Document | null = null
    let body: HTMLElement | null = null
    let purchaseActive = false
    let focused = false
    let release: (() => void) | undefined
    const updateFocus = (next: boolean) => {
      if (next === focused) return
      focused = next
      onInputFocusChange?.(next)
    }
    const updatePurchase = (next: boolean) => {
      purchaseActive = next
      onPurchaseActivityChange?.(next)
    }
    const bind = () => {
      const nextIframe = carrier.querySelector('iframe')
      const nextDocument = getAccessibleIframeDocument(nextIframe)
      const nextBody = nextDocument?.body ?? null
      const sameIframe = nextIframe === iframe
      const sameDocument = sameIframe && nextDocument === chatDocument
      if (sameDocument && nextBody === body) return
      release?.()
      iframe = nextIframe
      chatDocument = nextDocument
      body = nextBody
      updateFocus(false)

      let documentObserver: MutationObserver | undefined
      let stopPurchase: (() => void) | undefined
      let stopFocus: (() => void) | undefined
      release = () => {
        documentObserver?.disconnect()
        stopPurchase?.()
        stopFocus?.()
      }
      if (nextDocument?.documentElement) {
        documentObserver = new MutationObserver(() => {
          if (chatDocument !== nextDocument || iframe !== nextIframe) return
          if (!isAccessibleNode(nextDocument)) {
            updateFocus(false)
            return
          }
          if (nextDocument.body !== body) bind()
        })
        documentObserver.observe(nextDocument.documentElement, { childList: true })
      }
      if (!nextIframe || !nextDocument || !nextBody) {
        // Unlike focus, an open offer can survive an inaccessible payment
        // navigation or a temporarily missing body in the same document.
        if (nextIframe && sameIframe && purchaseActive && (!nextDocument || sameDocument)) return
        updatePurchase(false)
        return
      }
      if (onPurchaseActivityChange) stopPurchase = observeChatPurchaseUI(nextBody, updatePurchase, sameDocument && purchaseActive)
      if (onInputFocusChange) stopFocus = observeChatInputFocus(carrier, nextIframe, nextDocument, updateFocus)
    }
    const observer = new MutationObserver(bind)
    observer.observe(carrier, { childList: true, subtree: true })
    carrier.addEventListener('load', bind, true)
    bind()
    return () => {
      observer.disconnect()
      carrier.removeEventListener('load', bind, true)
      release?.()
      chatDocument = null
      updateFocus(false)
      updatePurchase(false)
    }
  }, [carrier, onPurchaseActivityChange, onInputFocusChange])
}
