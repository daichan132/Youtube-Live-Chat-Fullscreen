import type { SessionScope } from '../../bootstrap/SessionScope'
import { fullscreenLayoutSelectors as layout } from '../../platform/youtube/selectorCatalog'

const styleId = 'ylc-fullscreen-chat-layout-fix'
const className = 'ylc-fullscreen-chat-fix'
const hiddenChatWidthPx = 400
const hiddenChatHeightPx = 600
const fullscreenPlayerLayer = 1
const parkedNativeChatLayer = -9999
const watch = `html.${className} ${layout.watch}`
const fullscreenFixCss = `
html.${className} ${layout.player} {
  width: 100vw !important;
  height: 100vh !important;
  z-index: ${fullscreenPlayerLayer} !important;
}
${watch} {
  width: 100vw !important;
  max-width: 100vw !important;
  margin: 0 !important;
}
${watch} ${layout.parkedAreas} {
  position: fixed !important;
  top: -200vh !important;
  left: 0 !important;
  width: ${hiddenChatWidthPx}px !important;
  height: ${hiddenChatHeightPx}px !important;
  visibility: hidden !important;
  pointer-events: none !important;
  z-index: ${parkedNativeChatLayer} !important;
}
${watch} ${layout.secondary} {
  min-height: ${hiddenChatHeightPx}px !important;
}
${watch} ${layout.chatContainers},
${watch} ${layout.chatHost},
${watch} ${layout.fullBleedChatContainer},
${watch} ${layout.fullBleedChatHost} {
  width: ${hiddenChatWidthPx}px !important;
  min-width: ${hiddenChatWidthPx}px !important;
  max-width: ${hiddenChatWidthPx}px !important;
  height: ${hiddenChatHeightPx}px !important;
  min-height: ${hiddenChatHeightPx}px !important;
}
${watch} ${layout.panels} {
  min-width: ${hiddenChatWidthPx}px !important;
  max-width: ${hiddenChatWidthPx}px !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow: hidden !important;
}
${watch} ${layout.primaryAreas} {
  width: 100% !important;
  max-width: 100% !important;
  flex: 1 1 auto !important;
  margin: 0 !important;
  padding: 0 !important;
}
${watch} ${layout.columns} {
  display: block !important;
}
${watch} ${layout.fullWidth} {
  width: 100vw !important;
  max-width: 100vw !important;
  margin: 0 !important;
  padding: 0 !important;
}
${watch} ${layout.fullHeight} {
  height: 100vh !important;
  max-height: 100vh !important;
}
${watch} ${layout.fullBleed} {
  left: 0 !important;
  right: 0 !important;
}
`

export type PlayerLayoutLease = {
  reconcile(active: boolean): void
  release(): void
}

export const createPlayerLayoutLease = (scope: SessionScope): PlayerLayoutLease => {
  let resizeTimeouts: number[] = []
  let applied = false

  const clearResizeTimeouts = () => {
    for (const id of resizeTimeouts) scope.clearTimeout(id)
    resizeTimeouts = []
  }

  const scheduleResizes = () => {
    clearResizeTimeouts()
    resizeTimeouts = [0, 150, 500].map(delay =>
      scope.setTimeout(() => {
        window.dispatchEvent(new Event('resize'))
      }, delay),
    )
  }

  const removeLayout = () => {
    document.documentElement.classList.remove(className)
    document.getElementById(styleId)?.remove()
  }

  return {
    reconcile(active) {
      if (applied === active) return
      applied = active
      clearResizeTimeouts()
      if (!active) {
        removeLayout()
        // YouTube can recalculate the fullscreen player/chat split on a later
        // layout tick. Mirror the activation cadence when returning native chat.
        scheduleResizes()
        return
      }

      document.documentElement.classList.add(className)
      let styleElement = document.getElementById(styleId) as HTMLStyleElement | null
      if (!styleElement) {
        styleElement = document.createElement('style')
        styleElement.id = styleId
        styleElement.textContent = fullscreenFixCss
        document.head?.appendChild(styleElement)
      }
      scheduleResizes()
    },
    release() {
      clearResizeTimeouts()
      applied = false
      removeLayout()
    },
  }
}
