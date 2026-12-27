import { getIframeDocumentHref } from '@/entrypoints/content/chat/shared/iframeDom'
import { IFRAME_CHAT_BODY_CLASS } from '@/entrypoints/content/features/YTDLiveChatIframe/constants/styleContract'
import { getIframeStyles } from '@/entrypoints/content/features/YTDLiveChatIframe/styles'
import {
  ensureNativeChatStylesReady,
  ensureStyleInjected,
  getStyleDocument,
} from '@/entrypoints/content/features/YTDLiveChatIframe/utils/iframeInitializer'
import { applyChatProfileToDocument } from '@/entrypoints/content/style/applyStylePatch'
import type { ChatProfile } from '@/shared/settings/model'
import type { SessionScope } from '../bootstrap/SessionScope'
import type { PageObservation, PageTargets } from '../platform/youtube/types'
import type { ChatDecision } from './resolveChatDecision'
import { type ChatChromeLease, type ChatOnlyChromeIntent, createChatChromeLease } from './resources/ChatChromeLease'
import { type ChatIframeLease, createIframeLease } from './resources/ChatIframeLease'
import { MemberFilter } from './resources/MemberFilter'
import { createPlayerLayoutLease, type PlayerLayoutLease } from './resources/PlayerLayoutLease'
import { createPresentationLease, type PortalTargets, type PresentationLease } from './resources/PresentationLease'
import type { RuntimePlan } from './runtimeModel'

type AvailableDecision = Extract<ChatDecision, { kind: 'available' }>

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
  private readonly memberFilter = new MemberFilter()
  private readonly presentation: PresentationLease
  private readonly chatChrome: ChatChromeLease
  private readonly createLease: (source: AvailableDecision['source'], videoId: string, generation: number) => ChatIframeLease
  private readonly createLayout: (scope: SessionScope) => PlayerLayoutLease
  private readonly restoringLeases = new Set<ChatIframeLease>()
  private iframeLease: ChatIframeLease | null = null
  private layoutLease: PlayerLayoutLease | null = null
  private layoutScope: SessionScope | null = null
  private profile: ChatProfile | null = null
  private overlayContainer: HTMLElement | null = null
  private loadListenerIframe: HTMLIFrameElement | null = null
  private removeLoadListener: (() => void) | null = null
  private readonly styledDocuments = new WeakSet<Document>()
  private readonly retriedStylesheets = new WeakSet<HTMLLinkElement>()
  private portalTargets: PortalTargets = { overlayRoot: null, switchContainer: null }
  private interaction: 'idle' | 'hovering-chat' | 'hovering-controls' | 'dragging' | 'resizing' | 'settings-open' = 'idle'
  private chatInputFocused = false
  private presentationState: ResourceDiagnosticSnapshot['presentation'] = 'none'
  private layoutState: ResourceDiagnosticSnapshot['layout'] = 'none'

  constructor(
    dependencies: Partial<{
      presentation: PresentationLease
      chatChrome: ChatChromeLease
      createLease: ResourceReconciler['createLease']
      createLayout: ResourceReconciler['createLayout']
    }> = {},
  ) {
    this.presentation = dependencies.presentation ?? createPresentationLease()
    this.chatChrome = dependencies.chatChrome ?? createChatChromeLease()
    this.createLease = dependencies.createLease ?? createIframeLease
    this.createLayout = dependencies.createLayout ?? createPlayerLayoutLease
  }

  get lease() {
    return this.iframeLease
  }

  getDiagnosticSnapshot = (): ResourceDiagnosticSnapshot => ({
    chat: this.iframeLease ? { kind: this.iframeLease.kind, state: this.iframeLease.state } : { kind: 'none', state: 'none' },
    presentation: this.presentationState,
    layout: this.layoutState,
    restoringChatCount: this.restoringLeases.size,
  })

  reconcilePlan(plan: RuntimePlan, observation: PageObservation | null, scope: SessionScope | null, onLoad: () => void) {
    const pageTargets = observation?.targets ?? null
    if (pageTargets) this.reconcileRestoring(pageTargets)

    if (plan.chat.kind === 'none') this.releaseIframe(pageTargets, plan.chat.ensureNativeVisible)
    if (plan.chat.kind === 'acquire') {
      const { decision } = plan.chat
      if (!this.sourceMatches(decision)) this.releaseIframe(pageTargets)
      else {
        switch (decision.source.kind) {
          case 'live_direct':
            break
          case 'live_borrow':
            this.iframeLease?.setBorrowedMode('live')
            break
          case 'archive_borrow':
            this.iframeLease?.setBorrowedMode('replay')
            break
          default: {
            const unhandled: never = decision.source
            void unhandled
          }
        }
      }
    }
    if (plan.monitoring === 'inactive') this.abandonRestoring()

    if (plan.layout === 'none') {
      this.layoutState = 'none'
      if (plan.monitoring === 'inactive') {
        this.layoutLease?.release()
        this.layoutLease = null
        this.layoutScope = null
      } else {
        this.layoutLease?.reconcile(false)
      }
    }
    if (plan.presentation === 'none') {
      this.presentation.clear()
      this.portalTargets = { overlayRoot: null, switchContainer: null }
      this.presentationState = 'none'
    }

    const presentationFlags = this.getPresentationFlags(plan.presentation)
    if (presentationFlags) {
      if (!observation) throw new Error('Missing page observation')
      if (plan.presentation !== 'preserve' && plan.presentation !== 'none') this.presentationState = plan.presentation
      this.portalTargets = this.presentation.sync({
        player: observation.targets.player,
        rightControls: observation.targets.rightControls,
        ...presentationFlags,
      })
    }
    if (plan.layout === 'floating') {
      if (!scope) throw new Error('Missing session scope')
      this.layoutState = 'floating'
      this.ensureLayoutLease(scope).reconcile(true)
    }

    if (plan.chat.kind !== 'acquire') return { targets: this.portalTargets, initialization: null }
    if (!this.iframeLease) this.createIframe(plan.chat.decision, scope?.generation ?? 0)
    if (!scope) throw new Error('Missing session scope')
    return {
      targets: this.portalTargets,
      initialization: {
        decision: plan.chat.decision,
        success: this.initializeIframe(scope, onLoad),
      },
    }
  }

  setProfile(profile: ChatProfile) {
    this.profile = profile
    if (this.iframeLease) {
      this.applyProfile(this.iframeLease)
      this.syncChatChrome()
    }
  }

  setOverlayContainer(container: HTMLElement | null) {
    this.overlayContainer = container
  }

  setInteraction(interaction: ResourceReconciler['interaction'], chatInputFocused = false) {
    this.interaction = interaction
    this.chatInputFocused = chatInputFocused
    this.syncChatChrome()
  }

  reconcileRestoring(targets: PageTargets) {
    for (const lease of this.restoringLeases) {
      // A newer iframe for the same video may already occupy the overlay.
      // Its empty native slot is still owned until that lease is released.
      if (this.iframeLease && this.iframeLease.videoId === lease.videoId && this.iframeLease.iframe !== lease.iframe) continue
      lease.reconcile(targets)
      if (lease.state === 'released') this.restoringLeases.delete(lease)
    }
  }

  createIframe(decision: AvailableDecision, generation: number) {
    this.iframeLease = this.createLease(decision.source, decision.videoId, generation)
  }

  initializeIframe(scope: SessionScope, onLoad: () => void) {
    const lease = this.iframeLease
    if (!lease || !this.overlayContainer) return false
    lease.attach(this.overlayContainer)
    if (this.loadListenerIframe !== lease.iframe) {
      this.clearLoadListener()
      this.removeLoadListener = scope.listen(lease.iframe, 'load', onLoad)
      this.loadListenerIframe = lease.iframe
    }

    const doc = getStyleDocument(lease.iframe)
    if (!doc) return false
    try {
      if (doc.location?.href === 'about:blank' && !getIframeDocumentHref(lease.iframe)) return false
    } catch {
      // Cross-origin access can throw; contentDocument remains enough.
    }
    if (!this.styledDocuments.has(doc)) {
      if (!ensureNativeChatStylesReady(doc, this.retriedStylesheets)) return false
      this.styledDocuments.add(doc)
    }
    if (lease.ownership === 'borrowed') lease.captureDocumentStyle()
    ensureStyleInjected(doc, getIframeStyles())
    // add() writes the class attribute even when present, waking both chat observers.
    doc.body.classList.toggle(IFRAME_CHAT_BODY_CLASS, true)
    const applied = this.applyProfile(lease, doc)
    this.syncChatChrome()
    return applied
  }

  releaseIframe(targets: PageTargets | null, ensureNativeVisible = false) {
    const lease = this.iframeLease
    if (!lease) return
    let failed = false
    let firstFailure: unknown
    const recordFailure = (error: unknown) => {
      if (!failed) firstFailure = error
      failed = true
    }
    try {
      this.memberFilter.release()
      this.clearLoadListener()
      this.chatChrome.sync(null, 'inactive')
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
        this.restoringLeases.add(lease)
        this.iframeLease = null
        for (const previous of this.restoringLeases) {
          if (previous === lease || previous.videoId !== lease.videoId) continue
          try {
            previous.abandonRestore()
            this.restoringLeases.delete(previous)
          } catch (error) {
            recordFailure(error)
          }
        }
      }
      this.iframeLease = null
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
      () => this.abandonRestoring(),
      () => {
        this.layoutLease?.release()
        this.layoutLease = null
        this.layoutScope = null
        this.layoutState = 'none'
      },
      () => {
        this.presentation.clear()
        this.portalTargets = { overlayRoot: null, switchContainer: null }
        this.presentationState = 'none'
      },
      () => this.chatChrome.release(),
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

  private abandonRestoring() {
    const failures: unknown[] = []
    for (const lease of this.restoringLeases) {
      try {
        lease.abandonRestore()
        this.restoringLeases.delete(lease)
      } catch (error) {
        failures.push(error)
      }
    }
    if (failures.length > 0) throw failures[0]
  }

  private ensureLayoutLease(scope: SessionScope) {
    if (this.layoutLease && this.layoutScope === scope) return this.layoutLease
    this.layoutLease?.release()
    this.layoutScope = scope
    this.layoutLease = this.createLayout(scope)
    return this.layoutLease
  }

  private sourceMatches(decision: AvailableDecision) {
    const lease = this.iframeLease
    if (!lease || lease.videoId !== decision.videoId) return false
    const source = decision.source
    switch (source.kind) {
      case 'live_direct':
        return lease.ownership === 'managed'
      case 'live_borrow':
      case 'archive_borrow':
        return lease.ownership === 'borrowed' && lease.iframe === source.iframe
      default: {
        const unhandled: never = source
        void unhandled
        return false
      }
    }
  }

  private getPresentationFlags(mode: RuntimePlan['presentation']) {
    if (mode === 'preserve' || mode === 'none') return null
    return {
      overlayEnabled: mode === 'overlay-only' || mode === 'overlay-and-switch',
      switchEnabled: mode === 'switch-only' || mode === 'overlay-and-switch',
    }
  }

  private clearLoadListener() {
    this.removeLoadListener?.()
    this.removeLoadListener = null
    this.loadListenerIframe = null
  }

  private applyProfile(lease: ChatIframeLease, initializedDocument?: Document) {
    if (!this.profile || lease.state !== 'attached') return false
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
    applyChatProfileToDocument(doc, this.profile)
    this.memberFilter.sync(doc.body, this.profile.appearance.hideRegularMessages)
    return true
  }

  private getChatChromeIntent(): ChatOnlyChromeIntent {
    const display = this.profile?.display
    if (display?.idleVisibility !== 'always-visible' || display.contentMode !== 'messages-only') return 'inactive'
    if (this.interaction === 'dragging' || this.interaction === 'resizing') return 'hold'
    if (this.interaction === 'hovering-chat' || this.chatInputFocused) return 'expanded'
    return 'collapsed'
  }

  private syncChatChrome() {
    this.chatChrome.sync(this.iframeLease?.state === 'attached' ? this.iframeLease.iframe : null, this.getChatChromeIntent())
  }
}
