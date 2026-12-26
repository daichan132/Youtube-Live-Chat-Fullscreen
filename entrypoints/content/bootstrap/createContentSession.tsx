import { createRoot } from 'react-dom/client'
import type { ContentScriptContext } from 'wxt/utils/content-script-context'
import { AppProvider } from '@/shared/runtime/AppProvider'
import { createAppRuntime } from '@/shared/runtime/createAppRuntime'
import { loadContentStyles } from '@/shared/runtime/extensionAssets'
import { Content } from '../Content'
import { ChatRuntimeImpl } from '../runtime/ChatRuntime'
import { ChatRuntimeProvider } from '../runtime/ChatRuntimeContext'
import { createPresentationLease } from '../runtime/resources/PresentationLease'
import type { ContentSession } from './ContentBootstrap'

// The packaged stylesheet is immutable for this content script. Only the
// text is shared across SPA activations. Each session owns its own UI.
const stylesByContext = new WeakMap<ContentScriptContext, Promise<string>>()

const getContentStyles = (ctx: ContentScriptContext) => {
  const cached = stylesByContext.get(ctx)
  if (cached) return cached
  const styles = loadContentStyles().catch(error => {
    stylesByContext.delete(ctx)
    throw error
  })
  stylesByContext.set(ctx, styles)
  return styles
}

export const createContentSession = async (ctx: ContentScriptContext): Promise<ContentSession> => {
  const contentStyles = await getContentStyles(ctx)
  const runtime = await createAppRuntime()
  let chatRuntime: ChatRuntimeImpl | null = null
  let root: ReturnType<typeof createRoot> | null = null
  let ui: Awaited<ReturnType<typeof createShadowRootUi>> | null = null
  let cleaned = false
  let cleanupFailed = false
  let cleanupError: unknown
  const uiInvalidationSubscriptions = new Set<() => void>()
  // WXT registers its UI removal on the page-lifetime context. Scope those
  // subscriptions to this session so removed shadow trees can be collected.
  const uiContext = Object.create(ctx) as ContentScriptContext
  uiContext.onInvalidated = callback => {
    const unsubscribe = ctx.onInvalidated(callback)
    uiInvalidationSubscriptions.add(unsubscribe)
    return () => {
      uiInvalidationSubscriptions.delete(unsubscribe)
      unsubscribe()
    }
  }
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    const releaseUiInvalidation = () => {
      for (const unsubscribe of uiInvalidationSubscriptions) unsubscribe()
      uiInvalidationSubscriptions.clear()
    }
    for (const release of [releaseUiInvalidation, () => root?.unmount(), () => chatRuntime?.stop(), () => runtime.dispose()]) {
      try {
        release()
      } catch (error) {
        if (!cleanupFailed) cleanupError = error
        cleanupFailed = true
      }
    }
    root = null
  }
  try {
    const activeChatRuntime = new ChatRuntimeImpl({ portalHost: createPresentationLease(contentStyles) })
    chatRuntime = activeChatRuntime
    ui = await createShadowRootUi(uiContext, {
      name: 'wxt-react-content',
      css: contentStyles.replaceAll(':root', ':host'),
      position: 'inline',
      anchor: 'body',
      append: 'first',
      onMount: container => {
        container.id = 'wxt-react-content'
        container.dataset.ylcRoot = ''

        root = createRoot(container)
        root.render(
          <AppProvider runtime={runtime}>
            <ChatRuntimeProvider runtime={activeChatRuntime}>
              <Content />
            </ChatRuntimeProvider>
          </AppProvider>,
        )
        return root
      },
      onRemove: cleanup,
    })

    const mountedUi = ui
    mountedUi.mount()
    let disposed = false
    return {
      getDiagnosticReport: activeChatRuntime.getDiagnosticReport,
      restart: () => activeChatRuntime.restart(),
      dispose() {
        if (disposed) return
        disposed = true
        try {
          mountedUi.remove()
        } finally {
          cleanup()
        }
        if (cleanupFailed) throw cleanupError
      },
    }
  } catch (error) {
    // WXT inserts the host before onMount completes. Its remove path calls
    // onRemove before removing the host and document styles.
    try {
      ui?.remove()
    } catch {
      // Preserve the startup failure while attempting the remaining owners.
      try {
        ui?.shadowHost.remove()
      } catch {
        // The page may already have destroyed the host.
      }
    }
    cleanup()
    throw error
  }
}
