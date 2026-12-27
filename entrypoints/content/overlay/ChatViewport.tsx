import { useAtomValue } from 'jotai'
import { type CSSProperties, useCallback, useId, useState } from 'react'
import { CHAT_PANEL_LAYER } from '@/shared/constants/zIndex'
import { useT } from '@/shared/i18n/react'
import { backgroundColorAtom, blurAtom, idleVisibilityAtom } from '@/shared/state/overlaySelectors'
import { useChatRuntimeInstance } from '../runtime/ChatRuntimeContext'
import { controlPaletteAtom } from './controlPalette'
import { type ChatActivityHandlers, useChatActivity } from './useChatActivity'

type ChatViewportProps = ChatActivityHandlers & {
  loading: boolean
  visible: boolean
  purchaseActive?: boolean
}

const LOADING_OVERLAY_STYLE = {
  zIndex: CHAT_PANEL_LAYER.interactionOverlay,
} as const

const LoadingBubble = () => {
  const palette = useAtomValue(controlPaletteAtom)
  return (
    <div className='ylc-loading-bubble' style={palette as CSSProperties}>
      <span />
      <span />
      <span />
    </div>
  )
}

export const ChatViewport = ({ loading, visible, purchaseActive = false, ...activity }: ChatViewportProps) => {
  const chatRuntime = useChatRuntimeInstance()
  const t = useT()
  const carrierId = useId()
  const [carrier, setCarrier] = useState<HTMLElement | null>(null)
  const setCarrierRef = useCallback(
    (node: HTMLDivElement | null) => {
      setCarrier(node)
      chatRuntime.setOverlayContainer(node)
    },
    [chatRuntime],
  )
  useChatActivity(carrier, activity)
  const backgroundColor = useAtomValue(backgroundColorAtom)
  const blur = useAtomValue(blurAtom)
  // An always-visible chat does not need a permanent opacity layer over the video.
  const autoHide = useAtomValue(idleVisibilityAtom) === 'auto-hide'
  const showLoading = loading && !purchaseActive
  const chatVisible = visible && !showLoading
  const backdropFilter = blur > 0 ? `blur(${blur}px)` : 'none'

  return (
    <>
      <div
        data-ylc-chat-background
        className='absolute inset-0 rounded-chat transition-[background-color,opacity] duration-200 ease-out'
        style={{
          backgroundColor: `rgba(${backgroundColor.r}, ${backgroundColor.g}, ${backgroundColor.b}, ${backgroundColor.a})`,
          backdropFilter,
          WebkitBackdropFilter: backdropFilter,
          opacity: chatVisible ? 1 : 0,
        }}
      />
      <div
        data-ylc-chat-viewport
        className='relative h-full w-full overflow-hidden rounded-chat transition-opacity duration-320 ease-[cubic-bezier(0.22,1,0.36,1)]'
        style={{ opacity: chatVisible ? 1 : 0, willChange: autoHide ? 'opacity' : undefined }}
      >
        <div id={carrierId} ref={setCarrierRef} data-ylc-iframe-carrier className='absolute inset-0' />
      </div>
      {showLoading ? (
        <div
          aria-hidden='true'
          data-ylc-loading-overlay
          className='absolute inset-0 flex items-center justify-center pointer-events-auto'
          style={LOADING_OVERLAY_STYLE}
        >
          {/* The chat's own colors may be see-through. Those of its controls stay readable over any video. */}
          <LoadingBubble />
        </div>
      ) : null}
      {/* <output> carries an implicit role=status. A live region announces its content, never its name, and
          only once it is already in the tree, so the wait is spoken as text in a region that always exists. */}
      <output className='ylc-visually-hidden'>{showLoading ? t('content.aria.loading') : ''}</output>
    </>
  )
}
