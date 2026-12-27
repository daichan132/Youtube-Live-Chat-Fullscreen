import { getIframeDocumentHref } from '@/entrypoints/content/chat/shared/iframeDom'
import { IFRAME_CHAT_BODY_CLASS } from '@/entrypoints/content/features/YTDLiveChatIframe/constants/styleContract'
import { getIframeStyles } from '@/entrypoints/content/features/YTDLiveChatIframe/styles'
import {
  ensureNativeChatStylesReady,
  ensureStyleInjected,
  getStyleDocument,
} from '@/entrypoints/content/features/YTDLiveChatIframe/utils/iframeInitializer'
import { prepareChatProfile } from '@/entrypoints/content/style/applyStylePatch'
import type { ChatProfile } from '@/shared/settings/model'
import type { SessionScope } from '../bootstrap/SessionScope'
import type { PageTargets } from '../platform/youtube/types'
import { type ChatChromeLease, type ChatOnlyChromeIntent, createChatChromeLease } from './resources/ChatChromeLease'
import { type ChatIframeLease, createIframeLease } from './resources/ChatIframeLease'
import { MemberFilter } from './resources/MemberFilter'
import { createPlayerLayoutLease, type PlayerLayoutLease } from './resources/PlayerLayoutLease'
import { createPresentationLease, type PortalTargets, type PresentationLease } from './resources/PresentationLease'
import type { RuntimePlan } from './runtimeModel'
import type { AvailableDecision, OverlayInteractionState } from './types'

export type ResourceDiagnosticSnapshot = {
  chat: {
    kind: ChatIframeLease['kind'] | 'none'
    state: ChatIframeLease['state'] | 'none'
  }
  presentation: 'none' | 'switch-only' | 'overlay-only' | 'overlay-and-switch'
  layout: 'none' | 'floating'
  restoringChatCount: number
}

export class ResourceReconciler {
  readonly #memberFilter = new MemberFilter()
  readonly #presentation: PresentationLease
  readonly #chatChrome: ChatChromeLease
  readonly #createLease: typeof createIframeLease
  readonly #createLayout: typeof createPlayerLayoutLease
  readonly #restoringLeases = new Set<ChatIframeLease>()
  #iframeLease: ChatIframeLease | null = null
  #layoutLease: PlayerLayoutLease | null = null
  #layoutScope: SessionScope | null = null
  #profile: ReturnType<typeof prepareChatProfile> | null = null
  #overlayContainer: HTMLElement | null = null
  #loadListenerIframe: HTMLIFrameElement | null = null
  #removeLoadListener: (() => void) | null = null
  readonly #styledDocuments = new WeakSet<Document>()
  readonly #retriedStylesheets = new WeakSet<HTMLLinkElement>()
  #portalTargets: PortalTargets = { overlayRoot: null, switchContainer: null }
  #interaction: OverlayInteractionState = 'idle'
  #chatInputFocused = false
  #presentationState: ResourceDiagnosticSnapshot['presentation'] = 'none'
  #layoutState: ResourceDiagnosticSnapshot['layout'] = 'none'

  constructor(
    dependencies: Partial<{
      presentation: PresentationLease
      chatChrome: ChatChromeLease
      createLease: typeof createIframeLease
      createLayout: typeof createPlayerLayoutLease
    }> = {},
  ) {
    this.#presentation = dependencies.presentation ?? createPresentationLease()
    this.#chatChrome = dependencies.chatChrome ?? createChatChromeLease()
    this.#createLease = dependencies.createLease ?? createIframeLease
    this.#createLayout = dependencies.createLayout ?? createPlayerLayoutLease
  }

  get lease() {
    return this.#iframeLease
  }

  get restoringChatCount() {
    return this.#restoringLeases.size
  }

  getDiagnosticSnapshot(): ResourceDiagnosticSnapshot {
    return {
      chat: this.#iframeLease ? { kind: this.#iframeLease.kind, state: this.#iframeLease.state } : { kind: 'none', state: 'none' },
      presentation: this.#presentationState,
      layout: this.#layoutState,
      restoringChatCount: this.restoringChatCount,
    }
  }

  reconcilePlan(plan: RuntimePlan, pageTargets: PageTargets | null, scope: SessionScope | null, onLoad: (scope: SessionScope) => void) {
    if (pageTargets) this.reconcileRestoring(pageTargets)

    const iframe = pageTargets?.chatIframe ?? null
    if (plan.chat.kind === 'none') this.releaseIframe(pageTargets, plan.chat.ensureNativeVisible)
    if (plan.chat.kind === 'acquire') {
      const { decision } = plan.chat
      if (!this.#sourceMatches(decision, iframe)) this.releaseIframe(pageTargets)
      else if (decision.ownership === 'borrowed') {
        this.#iframeLease?.setBorrowedMode(decision.mode === 'archive' ? 'replay' : 'live')
      }
    }
    if (plan.monitoring === 'inactive') this.#abandonRestoring()

    if (plan.layout === 'none') {
      this.#layoutState = 'none'
      if (plan.monitoring === 'inactive') {
        this.#layoutLease?.release()
        this.#layoutLease = null
        this.#layoutScope = null
      } else {
        this.#layoutLease?.reconcile(false)
      }
    }
    if (plan.presentation === 'none') {
      this.#presentation.clear()
      this.#portalTargets = { overlayRoot: null, switchContainer: null }
      this.#presentationState = 'none'
    }

    const presentationFlags = this.#getPresentationFlags(plan.presentation)
    if (presentationFlags) {
      if (!pageTargets) throw new Error('Missing page targets')
      if (plan.presentation !== 'preserve' && plan.presentation !== 'none') this.#presentationState = plan.presentation
      this.#portalTargets = this.#presentation.sync({
        player: pageTargets.player,
        rightControls: pageTargets.rightControls,
        ...presentationFlags,
      })
    }
    if (plan.layout === 'floating') {
      if (!scope) throw new Error('Missing session scope')
      this.#layoutState = 'floating'
      this.#ensureLayoutLease(scope).reconcile(true)
    }

    if (plan.chat.kind !== 'acquire') return { targets: this.#portalTargets, initialization: null }
    if (!scope) throw new Error('Missing session scope')
    if (!this.#iframeLease) this.createIframe(plan.chat.decision, iframe, scope.generation)
    return {
      targets: this.#portalTargets,
      initialization: {
        decision: plan.chat.decision,
        success: this.initializeIframe(scope, onLoad),
      },
    }
  }

  setProfile(profile: ChatProfile) {
    this.#profile = prepareChatProfile(profile)
    if (this.#iframeLease) {
      this.#applyProfile(this.#iframeLease)
      this.#syncChatChrome()
    }
  }

  setOverlayContainer(container: HTMLElement | null) {
    this.#overlayContainer = container
  }

  setInteraction(interaction: OverlayInteractionState, chatInputFocused = false) {
    this.#interaction = interaction
    this.#chatInputFocused = chatInputFocused
    this.#syncChatChrome()
  }

  reconcileRestoring(targets: PageTargets) {
    for (const lease of this.#restoringLeases) {
      // A newer iframe for the same video may already occupy the overlay.
      // Its empty native slot is still owned until that lease is released.
      if (this.#iframeLease && this.#iframeLease.videoId === lease.videoId && this.#iframeLease.iframe !== lease.iframe) continue
      lease.reconcile(targets)
      if (lease.state === 'released') this.#restoringLeases.delete(lease)
    }
  }

  createIframe(decision: AvailableDecision, iframe: HTMLIFrameElement | null, generation: number) {
    this.#iframeLease = this.#createLease(decision, iframe, generation)
  }

  initializeIframe(scope: SessionScope, onLoad: (scope: SessionScope) => void) {
    const lease = this.#iframeLease
    if (!lease || !this.#overlayContainer) return false
    lease.attach(this.#overlayContainer)
    if (this.#loadListenerIframe !== lease.iframe) {
      this.#clearLoadListener()
      this.#removeLoadListener = scope.listen(lease.iframe, 'load', () => onLoad(scope))
      this.#loadListenerIframe = lease.iframe
    }

    const doc = getStyleDocument(lease.iframe)
    if (!doc) return false
    try {
      if (doc.location?.href === 'about:blank' && !getIframeDocumentHref(lease.iframe)) return false
    } catch {
      // Cross-origin access can throw; contentDocument remains enough.
    }
    if (!this.#styledDocuments.has(doc)) {
      if (!ensureNativeChatStylesReady(doc, this.#retriedStylesheets)) return false
      this.#styledDocuments.add(doc)
    }
    if (lease.ownership === 'borrowed') lease.captureDocumentStyle()
    ensureStyleInjected(doc, getIframeStyles())
    // add() writes the class attribute even when present, waking both chat observers.
    doc.body.classList.toggle(IFRAME_CHAT_BODY_CLASS, true)
    const applied = this.#applyProfile(lease, doc)
    this.#syncChatChrome()
    return applied
  }

  releaseIframe(targets: PageTargets | null, ensureNativeVisible = false) {
    const lease = this.#iframeLease
    if (!lease) return
    let failed = false
    let firstFailure: unknown
    const recordFailure = (error: unknown) => {
      if (!failed) firstFailure = error
      failed = true
    }
    try {
      this.#memberFilter.release()
      this.#clearLoadListener()
      this.#chatChrome.sync(null, 'inactive')
    } catch (error) {
      recordFailure(error)
    }
    try {
      // Presentation cleanup must not prevent returning a borrowed iframe.
      // Retain the lease if release itself throws so recovery can retry it.
      lease.release({ ensureNativeVisible }, targets)
      if (lease.state === 'restoring') {
        // A rapidly rebuilt host can replace chat repeatedly. Retain only the
        // newest unrestored iframe for each video, rather than every old draft.
        // Keep every failed cleanup tracked so recovery can still release it.
        this.#restoringLeases.add(lease)
        this.#iframeLease = null
        for (const previous of this.#restoringLeases) {
          if (previous === lease || previous.videoId !== lease.videoId) continue
          try {
            previous.abandonRestore()
            this.#restoringLeases.delete(previous)
          } catch (error) {
            recordFailure(error)
          }
        }
      }
      this.#iframeLease = null
    } catch (error) {
      recordFailure(error)
    }
    if (failed) throw firstFailure
  }

  clear(targets: PageTargets | null = null) {
    const failures: unknown[] = []
    // Each owner gets a cleanup attempt even when an earlier owner throws.
    // Clear its reference only after success; diagnostics and a later bounded
    // recovery can still find owners that could not be released.
    const cleanups = [
      () => this.releaseIframe(targets),
      () => this.#abandonRestoring(),
      () => {
        this.#layoutLease?.release()
        this.#layoutLease = null
        this.#layoutScope = null
        this.#layoutState = 'none'
      },
      () => {
        this.#presentation.clear()
        this.#portalTargets = { overlayRoot: null, switchContainer: null }
        this.#presentationState = 'none'
      },
      () => this.#chatChrome.release(),
    ]
    for (const cleanup of cleanups) {
      try {
        cleanup()
      } catch (error) {
        failures.push(error)
      }
    }
    if (failures.length > 0) throw failures[0]
  }

  #abandonRestoring() {
    const failures: unknown[] = []
    for (const lease of this.#restoringLeases) {
      try {
        lease.abandonRestore()
        this.#restoringLeases.delete(lease)
      } catch (error) {
        failures.push(error)
      }
    }
    if (failures.length > 0) throw failures[0]
  }

  #ensureLayoutLease(scope: SessionScope) {
    if (this.#layoutLease && this.#layoutScope === scope) return this.#layoutLease
    this.#layoutLease?.release()
    this.#layoutScope = scope
    this.#layoutLease = this.#createLayout(scope)
    return this.#layoutLease
  }

  #sourceMatches(decision: AvailableDecision, iframe: HTMLIFrameElement | null) {
    const lease = this.#iframeLease
    if (!lease || lease.videoId !== decision.videoId || lease.ownership !== decision.ownership) return false
    return lease.ownership === 'managed' || lease.iframe === iframe
  }

  #getPresentationFlags(mode: RuntimePlan['presentation']) {
    if (mode === 'preserve' || mode === 'none') return null
    return {
      overlayEnabled: mode === 'overlay-only' || mode === 'overlay-and-switch',
      switchEnabled: mode === 'switch-only' || mode === 'overlay-and-switch',
    }
  }

  #clearLoadListener() {
    this.#removeLoadListener?.()
    this.#removeLoadListener = null
    this.#loadListenerIframe = null
  }

  #applyProfile(lease: ChatIframeLease, initializedDocument?: Document) {
    if (!this.#profile || lease.state !== 'attached') return false
    const doc = initializedDocument ?? getStyleDocument(lease.iframe)
    if (!doc) return false
    try {
      if (doc.location?.href === 'about:blank') return false
    } catch {
      // A real document can deny location access; contentDocument remains enough.
    }
    // Initialization already captured this document before injecting styles.
    // A standalone profile update can reach a replacement before its load event.
    if (!initializedDocument && lease.ownership === 'borrowed') lease.captureDocumentStyle()
    this.#profile.apply(doc)
    this.#memberFilter.sync(doc.body, this.#profile.hideRegularMessages)
    return true
  }

  #getChatChromeIntent(): ChatOnlyChromeIntent {
    const display = this.#profile?.display
    if (display?.idleVisibility !== 'always-visible' || display.contentMode !== 'messages-only') return 'inactive'
    if (this.#interaction === 'dragging' || this.#interaction === 'resizing') return 'hold'
    if (this.#interaction === 'hovering-chat' || this.#chatInputFocused) return 'expanded'
    return 'collapsed'
  }

  #syncChatChrome() {
    this.#chatChrome.sync(this.#iframeLease?.state === 'attached' ? this.#iframeLease.iframe : null, this.#getChatChromeIntent())
  }
}
