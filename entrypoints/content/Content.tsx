import { useAtomValue } from 'jotai'
import { memo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { PersistenceNotice } from '@/shared/components/PersistenceNotice'
import { CONTENT_UI_LAYER } from '@/shared/constants/zIndex'
import { effectiveProfileAtom, themeModeAtom, ytdLiveChatEnabledAtom } from '@/shared/state'
import { useResolvedThemeMode } from '@/shared/theme'
import { YTDLiveChatSwitch } from './features/YTDLiveChatSwitch'
import { useChatRuntime, useChatRuntimeInstance } from './runtime/ChatRuntimeContext'
import { YTDLiveChat } from './YTDLiveChat'

const OVERLAY_STYLE = {
  pointerEvents: 'none',
  zIndex: CONTENT_UI_LAYER.overlay,
} as const

export const Content = () => {
  const enabled = useAtomValue(ytdLiveChatEnabledAtom)
  const effectiveProfile = useAtomValue(effectiveProfileAtom)
  const chatRuntime = useChatRuntimeInstance()

  useEffect(() => {
    chatRuntime.start()
    return () => chatRuntime.stop()
  }, [chatRuntime])

  useEffect(() => {
    chatRuntime.setEnabled(enabled)
  }, [chatRuntime, enabled])

  useEffect(() => {
    chatRuntime.setProfile(effectiveProfile)
  }, [chatRuntime, effectiveProfile])

  return <ContentView />
}

// The runtime needs every preview. The portals subscribe to their own visual inputs.
const ContentView = memo(function ContentView() {
  const themeMode = useAtomValue(themeModeAtom)
  const resolvedThemeMode = useResolvedThemeMode(themeMode)
  const runtimeView = useChatRuntime()

  const liveChatPortal =
    runtimeView.showOverlay && runtimeView.overlayRoot
      ? createPortal(
          <div
            data-ylc-theme={resolvedThemeMode}
            data-ylc-overlay-container
            className='fixed top-0 right-0 w-full h-full'
            style={OVERLAY_STYLE}
          >
            <YTDLiveChat loading={runtimeView.loading} />
          </div>,
          runtimeView.overlayRoot,
        )
      : null

  const switchPortal =
    runtimeView.showSwitch && runtimeView.switchContainer ? createPortal(<YTDLiveChatSwitch />, runtimeView.switchContainer) : null

  return (
    <>
      <PersistenceNotice compact />
      {liveChatPortal}
      {switchPortal}
    </>
  )
})
