import { getCurrentLiveChatHost, getCurrentLiveChatIframe, getNonBlankIframeHref } from '../chat/shared/iframeDom'
import { chatContainerProbe, nativeChatHostProbe, queryFirstProbe } from '../platform/youtube/selectorCatalog'

const isChatHiddenByAttribute = (chatContainer: HTMLElement | null, chatFrameHost: HTMLElement | null) =>
  chatContainer?.hasAttribute('hidden') ||
  chatFrameHost?.hasAttribute('hidden') ||
  chatContainer?.getAttribute('aria-hidden') === 'true' ||
  chatFrameHost?.getAttribute('aria-hidden') === 'true'

const isChatHiddenByStyle = (containerStyle: CSSStyleDeclaration, hostStyle: CSSStyleDeclaration) =>
  containerStyle.display === 'none' ||
  containerStyle.visibility === 'hidden' ||
  hostStyle.display === 'none' ||
  hostStyle.visibility === 'hidden'

/** Checks whether the current video's loaded native chat is visible, regardless of its interactive size. */
export const isNativeChatOpen = () => {
  const chatFrame = getCurrentLiveChatIframe()
  if (!chatFrame || !getNonBlankIframeHref(chatFrame)) return false

  const chatContainer = queryFirstProbe<HTMLElement>(document, chatContainerProbe).element
  const chatFrameHost = getCurrentLiveChatHost() ?? queryFirstProbe<HTMLElement>(document, nativeChatHostProbe).element

  if (chatContainer && chatFrameHost) {
    const isHiddenAttr = isChatHiddenByAttribute(chatContainer, chatFrameHost)
    const containerStyle = window.getComputedStyle(chatContainer)
    const hostStyle = window.getComputedStyle(chatFrameHost)
    const isHiddenStyle = isChatHiddenByStyle(containerStyle, hostStyle)
    return !isHiddenAttr && !isHiddenStyle
  }
  return false
}
