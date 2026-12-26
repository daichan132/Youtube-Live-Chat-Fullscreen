import {
  getChatIframeMode,
  getCurrentLiveChatHost,
  getIframeDocumentHref,
  getIframeVideoId,
  isChatHostForCurrentVideo,
  isManagedIframe,
  YLC_CHAT_ATTR,
  YLC_OWNED_ATTR,
  YLC_SOURCE_ATTR,
  YLC_SOURCE_LIVE,
} from '@/entrypoints/content/chat/shared/iframeDom'
import { isAccessibleNode } from '@/entrypoints/content/chat/shared/isAccessibleNode'
import {
  closestProbe,
  matchesProbe,
  nativeChatHostProbe,
  nativeChatIframeProbe,
} from '@/entrypoints/content/platform/youtube/selectorCatalog'
import type { PageTargets } from '@/entrypoints/content/platform/youtube/types'
import { getCurrentYouTubeVideoId } from '@/entrypoints/content/utils/getYouTubeVideoId'
import { openArchiveNativeChatPanel } from '@/entrypoints/content/utils/nativeChat'
import { isNativeChatOpen } from '@/entrypoints/content/utils/nativeChatState'
import { CHAT_PANEL_LAYER } from '@/shared/constants/zIndex'
import {
  IFRAME_CHAT_BODY_CLASS,
  IFRAME_CHAT_ONLY_BOTTOM_PADDING_VAR,
  IFRAME_CHAT_ONLY_CLASS,
  IFRAME_CHAT_ONLY_MEASURING_CLASS,
  IFRAME_CHAT_ONLY_MODE_CLASS,
  IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR,
  IFRAME_CHAT_ONLY_TOP_PADDING_VAR,
  IFRAME_CHAT_ONLY_TRANSITION_CLASS,
  IFRAME_CHAT_SCROLL_FOLLOWING_CLASS,
  IFRAME_HIDE_POLLS_AND_PINS_CLASS,
  IFRAME_HIDE_REGULAR_MESSAGES_CLASS,
  IFRAME_PURCHASE_ACTIVE_CLASS,
  IFRAME_STYLE_MARKER_ATTR,
} from '../constants/styleContract'
import {
  type BorrowedDocumentStyleSnapshot,
  type BorrowedIframeStyleSnapshot,
  captureBorrowedDocumentStyle,
  captureBorrowedIframeStyle,
  restoreBorrowedDocumentStyle,
  restoreBorrowedIframeStyle,
} from './borrowedIframeStyleSnapshot'

type BorrowedRestoreState = {
  originalParent: ParentNode | null
  originalNextSibling: ChildNode | null
  placeholder: Comment | null
  iframeStyle: BorrowedIframeStyleSnapshot
  sourceVideoId: string | null
  documentStyles: WeakMap<Document, BorrowedDocumentStyleSnapshot>
  loadListener: EventListener
}

export type IframeAttachmentState = 'created' | 'attached' | 'restoring' | 'released'

export type IframeAttachment = {
  readonly state: IframeAttachmentState
  attach(container: HTMLElement): void
  captureDocumentStyle(): boolean
  release(options?: { ensureNativeVisible?: boolean }, targets?: PageTargets | null): void
  reconcile(targets?: PageTargets | null): void
  abandonRestore(): void
}

const legacyChatOnlyHeightVariables = [
  '--extension-chat-only-header-height',
  '--extension-chat-only-input-panel-height',
  '--extension-chat-only-input-height',
  '--extension-chat-only-restricted-participation-height',
  '--extension-chat-only-sign-in-height',
] as const

const getIframeDocument = (iframe: HTMLIFrameElement) => {
  try {
    return iframe.contentDocument
  } catch {
    return null
  }
}

const captureDocumentStyle = (iframe: HTMLIFrameElement, restore: BorrowedRestoreState) => {
  const doc = getIframeDocument(iframe)
  if (!isAccessibleNode(doc) || !doc.documentElement || !doc.head || !doc.body || restore.documentStyles.has(doc)) return false
  restore.documentStyles.set(doc, captureBorrowedDocumentStyle(doc))
  return true
}

export const createManagedLiveIframe = (src: string) => {
  const iframe = document.createElement('iframe') as HTMLIFrameElement
  iframe.className = 'ytd-live-chat-frame'
  iframe.title = 'YouTube live chat'
  iframe.setAttribute(YLC_OWNED_ATTR, 'true')
  iframe.setAttribute(YLC_SOURCE_ATTR, YLC_SOURCE_LIVE)
  iframe.src = src
  return iframe
}

const applyChatIframeStyle = (iframe: HTMLIFrameElement) => {
  iframe.style.width = '100%'
  iframe.style.height = '100%'
  iframe.style.borderStyle = 'none'
  iframe.style.borderWidth = '0'
  iframe.style.outline = 'none'
  iframe.style.position = 'relative'
  iframe.style.zIndex = String(CHAT_PANEL_LAYER.iframe)
  iframe.style.backgroundColor = 'transparent'
}

const syncBorrowedIframeSrcWithDocumentHref = (iframe: HTMLIFrameElement) => {
  const docHref = getIframeDocumentHref(iframe)
  if (!docHref || docHref.includes('about:blank')) return
  const currentSrc = iframe.getAttribute('src') ?? iframe.src ?? ''
  if (!currentSrc || currentSrc.includes('about:blank')) iframe.src = docHref
}

const canPreserveIframeState = (iframe: HTMLIFrameElement, parent: ParentNode) => {
  const target = parent as ParentNode & Node & { moveBefore?: (node: Node, reference: Node | null) => void }
  return (
    iframe.isConnected && target.isConnected && iframe.ownerDocument === target.ownerDocument && typeof target.moveBefore === 'function'
  )
}

const moveBorrowedIframe = (iframe: HTMLIFrameElement, parent: ParentNode, reference: Node | null, syncBlankSrc = false) => {
  if (canPreserveIframeState(iframe, parent)) {
    // Ordinary reparenting reloads src. YouTube may have updated the loaded chat
    // by postMessage while leaving its original continuation URL unchanged.
    parent.moveBefore(iframe, reference)
  } else {
    if (syncBlankSrc) syncBorrowedIframeSrcWithDocumentHref(iframe)
    parent.insertBefore(iframe, reference)
  }
}

const cleanupBorrowedDocument = (iframe: HTMLIFrameElement, restore: BorrowedRestoreState) => {
  const doc = getIframeDocument(iframe)
  if (!isAccessibleNode(doc) || !doc.documentElement || !doc.head || !doc.body) return
  const snapshot = restore.documentStyles.get(doc)
  if (snapshot) restoreBorrowedDocumentStyle(doc, snapshot)
  doc.body.classList.remove(
    IFRAME_CHAT_BODY_CLASS,
    IFRAME_CHAT_SCROLL_FOLLOWING_CLASS,
    IFRAME_CHAT_ONLY_CLASS,
    IFRAME_CHAT_ONLY_MODE_CLASS,
    IFRAME_CHAT_ONLY_TRANSITION_CLASS,
    IFRAME_CHAT_ONLY_MEASURING_CLASS,
    IFRAME_HIDE_POLLS_AND_PINS_CLASS,
    IFRAME_HIDE_REGULAR_MESSAGES_CLASS,
    IFRAME_PURCHASE_ACTIVE_CLASS,
  )
  for (const target of doc.body.querySelectorAll<HTMLElement>(`[style*="${IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR}"]`)) {
    target.style.removeProperty(IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR)
  }
  for (const variable of legacyChatOnlyHeightVariables) doc.body.style.removeProperty(variable)
  doc.body.style.removeProperty(IFRAME_CHAT_ONLY_TOP_PADDING_VAR)
  doc.body.style.removeProperty(IFRAME_CHAT_ONLY_BOTTOM_PADDING_VAR)
  doc.head.querySelector(`style[${IFRAME_STYLE_MARKER_ATTR}="true"]`)?.remove()
}

const isVideoCurrent = (videoId: string | null | undefined) => {
  const currentVideoId = getCurrentYouTubeVideoId()
  return Boolean(videoId && currentVideoId && videoId === currentVideoId)
}

const resolveNativeHost = (targets?: PageTargets | null) => {
  const candidate = targets?.nativeChatHost
  if (candidate && isChatHostForCurrentVideo(candidate)) return candidate
  return getCurrentLiveChatHost()
}

const ensureNativeChatVisible = () => {
  if (!isNativeChatOpen()) openArchiveNativeChatPanel()
}

export const createIframeAttachment = (iframe: HTMLIFrameElement, videoId: string): IframeAttachment => {
  const managed = isManagedIframe(iframe)
  let state: IframeAttachmentState = 'created'
  let appliedStyle: string | null = null
  let restore: BorrowedRestoreState | null = null
  let parkingHost: HTMLElement | null = null

  const clearParking = () => {
    parkingHost?.remove()
    parkingHost = null
  }

  const parkBorrowedIframe = () => {
    const body = iframe.ownerDocument.body
    if (!body || !iframe.isConnected) return false
    const host = iframe.ownerDocument.createElement('div')
    host.hidden = true
    const parking = iframe.ownerDocument.createElement('div')
    host.attachShadow({ mode: 'closed' }).append(parking)
    body.append(host)
    try {
      if (!canPreserveIframeState(iframe, parking)) return false
      parking.moveBefore(iframe, null)
      parkingHost = host
      return true
    } catch {
      return false
    } finally {
      if (parkingHost !== host) host.remove()
    }
  }

  const finalizeBorrowedRestore = () => {
    if (!restore) return
    iframe.removeEventListener('load', restore.loadListener)
    restore.placeholder?.remove()
    restore = null
    clearParking()
    state = 'released'
  }

  const discardBorrowed = () => {
    iframe.removeAttribute(YLC_CHAT_ATTR)
    iframe.remove()
    finalizeBorrowedRestore()
  }

  const restoreBorrowedIframe = (parent: ParentNode, reference: Node | null) => {
    try {
      moveBorrowedIframe(iframe, parent, reference)
    } catch (error) {
      if (!canPreserveIframeState(iframe, parent)) throw error
      // Recovery clears presentation and unmounts its React-owned carrier.
      // Keep the document connected outside both owners for one restore retry.
      const parking = iframe.ownerDocument.createElement('div')
      parking.hidden = true
      try {
        iframe.ownerDocument.body.append(parking)
        if (!canPreserveIframeState(iframe, parking)) throw error
        parking.moveBefore(iframe, null)
        if (!canPreserveIframeState(iframe, parent)) throw error
        parent.moveBefore(iframe, reference)
      } catch {
        // A permanently failing move cannot preserve state and remove its DOM.
        // End ownership explicitly; never reload the old continuation as success.
        discardBorrowed()
        throw error
      } finally {
        parking.remove()
      }
    }
  }

  const hasOtherChatIframe = (parent: ParentNode) => {
    const host = parent instanceof Element ? closestProbe<HTMLElement>(parent, nativeChatHostProbe) : null
    const candidates = host ? host.querySelectorAll('iframe') : parent.children
    return Array.from(candidates).some(
      element =>
        element instanceof HTMLIFrameElement &&
        element !== iframe &&
        (matchesProbe(element, nativeChatIframeProbe) || getChatIframeMode(element) !== null),
    )
  }

  const restoreToAvailableTarget = (targets?: PageTargets | null) => {
    if (!restore) return false
    if (!isVideoCurrent(restore.sourceVideoId)) {
      discardBorrowed()
      return true
    }
    const placeholderParent = restore.placeholder?.parentNode
    if (placeholderParent && (placeholderParent as Node).isConnected) {
      if (hasOtherChatIframe(placeholderParent)) return false
      restoreBorrowedIframe(placeholderParent, restore.placeholder?.nextSibling ?? null)
      finalizeBorrowedRestore()
      return true
    }
    if (restore.originalParent && (restore.originalParent as Node).isConnected) {
      if (hasOtherChatIframe(restore.originalParent)) return false
      const sibling = restore.originalNextSibling
      restoreBorrowedIframe(restore.originalParent, sibling?.parentNode === restore.originalParent ? sibling : null)
      finalizeBorrowedRestore()
      return true
    }
    const host = resolveNativeHost(targets)
    if (!host || hasOtherChatIframe(host)) return false
    restoreBorrowedIframe(host, host.firstChild)
    finalizeBorrowedRestore()
    return true
  }

  const captureRestoreState = (nextContainer: HTMLElement) => {
    if (managed || restore) return
    const parent = iframe.parentNode
    const originalParent = parent && parent !== nextContainer ? parent : null
    const placeholder = originalParent ? document.createComment('ylc-borrowed-iframe-anchor') : null
    if (placeholder) originalParent?.insertBefore(placeholder, iframe)
    const nextRestore = {} as BorrowedRestoreState
    nextRestore.originalParent = originalParent
    nextRestore.originalNextSibling = iframe.nextSibling
    nextRestore.placeholder = placeholder
    nextRestore.iframeStyle = captureBorrowedIframeStyle(iframe)
    nextRestore.sourceVideoId = getIframeVideoId(iframe) ?? videoId
    nextRestore.documentStyles = new WeakMap()
    nextRestore.loadListener = () => captureDocumentStyle(iframe, nextRestore)
    restore = nextRestore
    iframe.addEventListener('load', nextRestore.loadListener)
    captureDocumentStyle(iframe, nextRestore)
  }

  return {
    get state() {
      return state
    },
    attach(nextContainer) {
      if (state === 'released' || state === 'restoring') return
      if (iframe.getAttribute(YLC_CHAT_ATTR) !== 'true') iframe.setAttribute(YLC_CHAT_ATTR, 'true')
      captureRestoreState(nextContainer)
      if (iframe.parentElement !== nextContainer) {
        if (managed) nextContainer.appendChild(iframe)
        else moveBorrowedIframe(iframe, nextContainer, null, true)
      }
      // An ordinary page signal revisits the same frame. Still repair native
      // edits, including changes to individual border longhands and priorities.
      if (state !== 'attached' || iframe.getAttribute('style') !== appliedStyle) {
        applyChatIframeStyle(iframe)
        appliedStyle = iframe.getAttribute('style')
      }
      if (iframe.getAttribute('allowtransparency') !== 'true') iframe.setAttribute('allowtransparency', 'true')
      state = 'attached'
    },
    captureDocumentStyle() {
      return restore ? captureDocumentStyle(iframe, restore) : false
    },
    release(options = {}, targets: PageTargets | null = null) {
      if (state === 'released' || state === 'restoring') return
      iframe.removeAttribute(YLC_CHAT_ATTR)
      if (managed) {
        iframe.remove()
        iframe.removeAttribute(YLC_OWNED_ATTR)
        iframe.removeAttribute(YLC_SOURCE_ATTR)
        state = 'released'
      } else if (restore) {
        restoreBorrowedIframeStyle(iframe, restore.iframeStyle)
        cleanupBorrowedDocument(iframe, restore)
        if (!restoreToAvailableTarget(targets)) {
          // Park only when the browser can move a connected iframe without
          // reloading its browsing context. A closed shadow keeps it out of
          // native chat discovery until a matching host returns.
          if (!parkBorrowedIframe()) iframe.remove()
          state = 'restoring'
        }
      } else {
        // A lease may be released before an overlay carrier exists. YouTube
        // still owns that iframe, so leave it in its original host.
        state = 'released'
      }
      if (options.ensureNativeVisible) ensureNativeChatVisible()
    },
    reconcile(targets) {
      if (state !== 'restoring') return
      restoreToAvailableTarget(targets)
    },
    abandonRestore() {
      if (state !== 'restoring') return
      discardBorrowed()
    },
  }
}
