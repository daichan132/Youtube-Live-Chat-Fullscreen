import { browser } from 'wxt/browser'
import { hasChatMutation } from '@/entrypoints/content/chat/shared/chatMutations'
import { openArchiveNativeChatPanel } from '@/entrypoints/content/utils/nativeChat'
import type { ChatProfile } from '@/shared/settings/model'
import { createSessionScope, type SessionScope } from '../bootstrap/SessionScope'
import type { RuntimeFailureCode, RuntimeFailureStage } from '../diagnostics/failureCodes'
import { type DiagnosticEventName, RuntimeTrace, sameObservationEvidence } from '../diagnostics/RuntimeTrace'
import {
  createSanitizedDiagnosticReport,
  detectBrowserFamily,
  type SanitizedDiagnosticReport,
} from '../diagnostics/sanitizeDiagnosticReport'
import { collectPageObservation } from '../platform/youtube/collectPageObservation'
import { matchesProbe, nativeChatIframeProbe, runtimeBoundarySelector } from '../platform/youtube/selectorCatalog'
import { type PageObservation, withObservationGeneration } from '../platform/youtube/types'
import { getYouTubeContentSurface } from '../platform/youtube/youtubeSurface'
import { ResourceReconciler } from './ResourceReconciler'
import { type ChatDecision, resolveChatDecision } from './resolveChatDecision'
import type { createIframeLease } from './resources/ChatIframeLease'
import type { PresentationLease } from './resources/PresentationLease'
import {
  createInitialRuntimeModel,
  markRuntimeRetryFired,
  type RuntimeLeaseSnapshot,
  type RuntimeModel,
  type RuntimeModelTransition,
  type RuntimePlan,
  type RuntimeState,
  resetRuntimeRetry,
  settleRuntimeLeaseInitialization,
  stopRuntimeModel,
  transitionRuntimeModel,
} from './runtimeModel'
import type { OverlayInteractionState } from './types'

export type { RuntimeState } from './runtimeModel'

export type RuntimeView = {
  status: RuntimeState['status']
  mode: 'live' | 'archive' | null
  showSwitch: boolean
  showOverlay: boolean
  loading: boolean
  overlayRoot: ShadowRoot | null
  switchContainer: HTMLElement | null
}

export interface ChatRuntime {
  start(): void
  stop(): void
  restart(): void
  subscribe(listener: () => void): () => void
  getSnapshot(): RuntimeView
  getDiagnosticReport(): SanitizedDiagnosticReport
  getGeneration(): number
  setEnabled(enabled: boolean): void
  setProfile(profile: ChatProfile): void
  setOverlayContainer(container: HTMLElement | null): void
  setOverlayInteraction(state: OverlayInteractionState, chatInputFocused?: boolean): void
}

const ARCHIVE_OPEN_COOLDOWN_MS = 2000
const MAX_RECENT_ARCHIVE_OPENS = 16
const CHAT_BOUNDARY_SELECTOR = runtimeBoundarySelector

const initialView: RuntimeView = {
  status: 'inactive',
  mode: null,
  showSwitch: false,
  showOverlay: false,
  loading: false,
  overlayRoot: null,
  switchContainer: null,
}

const isSameView = (a: RuntimeView, b: RuntimeView) =>
  a.status === b.status &&
  a.mode === b.mode &&
  a.showSwitch === b.showSwitch &&
  a.showOverlay === b.showOverlay &&
  a.loading === b.loading &&
  a.overlayRoot === b.overlayRoot &&
  a.switchContainer === b.switchContainer

const isChatBoundaryElement = (node: Node) => node instanceof Element && node.matches(CHAT_BOUNDARY_SELECTOR)
const isChatBoundarySubtree = (node: Node) =>
  node instanceof Element && (isChatBoundaryElement(node) || node.querySelector(CHAT_BOUNDARY_SELECTOR) !== null)

const changesChatBoundary = (mutation: MutationRecord) => {
  if (mutation.type === 'attributes') return false
  for (const node of mutation.addedNodes) if (isChatBoundarySubtree(node)) return true
  for (const node of mutation.removedNodes) if (isChatBoundarySubtree(node)) return true
  return false
}

export const mutationsTouchChatBoundary = (records: readonly MutationRecord[]) =>
  hasChatMutation(records, isChatBoundaryElement, changesChatBoundary)

/** DOM/timer driver that observes the page and executes pure runtimeModel actions. */
export class ChatRuntimeImpl implements ChatRuntime {
  readonly #listeners = new Set<() => void>()
  readonly #resources: ResourceReconciler
  readonly #readObservation: (leasedIframe?: HTMLIFrameElement | null) => PageObservation
  readonly #resolveDecision: (observation: PageObservation) => ChatDecision
  readonly #trace: RuntimeTrace
  #model: RuntimeModel = createInitialRuntimeModel()
  #view = initialView
  #started = false
  #enabled = false
  #contentScope: SessionScope | null = null
  #sessionScope: SessionScope | null = null
  #generation = 0
  #sessionIdentity: { videoId: string | null; player: HTMLElement | null; fullscreenRoot: Element | null } | null = null
  #observer: MutationObserver | null = null
  #scheduledFrame: number | null = null
  #scheduledFrameGeneration: number | undefined
  #retryTimer: number | null = null
  readonly #recentArchiveOpens = new Map<string, number>()
  #lastObservation: PageObservation | null = null
  #lastPlanSignature = ''
  #lastFailure: RuntimeFailureCode | undefined
  #lastFailureStage: RuntimeFailureStage | undefined
  #operationStage: RuntimeFailureStage = 'observe-page'
  #unexpectedRecoveryAttempts = 0
  #recoveryEpoch = 0
  #recoveringUnexpected = false

  constructor(
    dependencies: Partial<{
      portalHost: PresentationLease
      readObservation: (leasedIframe?: HTMLIFrameElement | null) => PageObservation
      resolveDecision: (observation: PageObservation) => ChatDecision
      createLease: typeof createIframeLease
      trace: RuntimeTrace
    }> = {},
  ) {
    this.#resources = new ResourceReconciler({
      presentation: dependencies.portalHost,
      createLease: dependencies.createLease,
    })
    this.#readObservation = dependencies.readObservation ?? collectPageObservation
    this.#resolveDecision =
      dependencies.resolveDecision ?? (observation => resolveChatDecision(observation.evidence, observation.targets.chatIframe !== null))
    this.#trace = dependencies.trace ?? new RuntimeTrace()
  }

  start = () => {
    if (this.#started) return
    this.#started = true
    this.#contentScope = createSessionScope(0)
    document.addEventListener('fullscreenchange', this.#handlePageSignal, true)
    this.#contentScope.addCleanup(() => document.removeEventListener('fullscreenchange', this.#handlePageSignal, true))
    this.#contentScope.listen(document, 'yt-navigate-finish', this.#handleNavigation)
    if (typeof globalThis.navigation?.addEventListener === 'function') {
      this.#contentScope.listen(globalThis.navigation, 'navigate', this.#handleBeforeNavigation)
    }
    this.#contentScope.listen(document, 'yt-page-data-updated', () => this.#scheduleReconcile())
    document.addEventListener('load', this.#handleResourceLoad, true)
    this.#contentScope.addCleanup(() => document.removeEventListener('load', this.#handleResourceLoad, true))
    this.#scheduleReconcile()
  }

  stop = () => {
    if (!this.#started) return
    this.#started = false
    this.#cancelScheduledFrame()
    try {
      this.#stopSession()
    } finally {
      this.#contentScope?.dispose()
      this.#contentScope = null
      this.#recentArchiveOpens.clear()
    }
  }

  restart = () => {
    if (!this.#started) return
    this.#cancelScheduledFrame()
    this.#lastFailure = undefined
    this.#lastFailureStage = undefined
    this.#unexpectedRecoveryAttempts = 0
    this.#stopSession()
    this.#lastObservation = null
    this.#lastPlanSignature = ''
    this.#scheduleReconcile()
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  getSnapshot = () => this.#view

  getDiagnosticReport = (): SanitizedDiagnosticReport => {
    let extensionVersion = 'unknown'
    try {
      extensionVersion = browser.runtime.getManifest?.().version ?? extensionVersion
    } catch {
      // An invalidated extension context can no longer expose its manifest.
    }
    return createSanitizedDiagnosticReport({
      extensionVersion,
      browserFamily: detectBrowserFamily(globalThis.navigator?.userAgent ?? ''),
      generation: this.#generation,
      evidence: this.#lastObservation?.evidence ?? null,
      state: this.#model.state,
      leases: this.#resources.getDiagnosticSnapshot(),
      failureCode: this.#lastFailure,
      failureStage: this.#lastFailureStage,
      events: this.#trace.snapshot(),
    })
  }

  getGeneration = () => this.#generation

  setEnabled = (enabled: boolean) => {
    if (this.#enabled === enabled) return
    this.#enabled = enabled
    this.#scheduleReconcile()
  }

  setProfile = (profile: ChatProfile) => {
    this.#updateResources(() => this.#resources.setProfile(profile))
  }

  setOverlayContainer = (container: HTMLElement | null) => {
    if (
      this.#updateResources(() => {
        this.#resources.setOverlayContainer(container)
        if (container && this.#resources.lease && this.#sessionScope) {
          this.#resources.initializeIframe(this.#sessionScope, this.#handleIframeLoad)
        }
      })
    )
      this.#scheduleReconcile()
  }

  setOverlayInteraction = (state: OverlayInteractionState, chatInputFocused = false) => {
    this.#updateResources(() => this.#resources.setInteraction(state, chatInputFocused))
  }

  #updateResources(update: () => void) {
    const previousStage = this.#operationStage
    this.#operationStage = 'apply-resources'
    try {
      update()
      return true
    } catch {
      this.#recoverUnexpected()
      return false
    } finally {
      this.#operationStage = previousStage
    }
  }

  #handleNavigation = () => {
    this.#applyStandaloneTransition(resetRuntimeRetry(this.#model))
    this.#scheduleReconcile()
  }

  #handleBeforeNavigation = (event: Event) => {
    if (event.defaultPrevented || this.#resources.lease?.ownership !== 'borrowed') return
    const destination = (event as NavigateEvent).destination?.url
    if (
      !destination ||
      getYouTubeContentSurface(destination)?.activationKey === getYouTubeContentSurface(window.location.href)?.activationKey
    )
      return
    // YouTube reuses its cached chatframe across videos. Return it while the
    // source URL is still current, before committed navigation invalidates it.
    // Only the borrowed resource changes ownership; cancellation keeps this
    // session alive and the next observation can borrow the same frame again.
    this.#cancelScheduledFrame()
    if (this.#updateResources(() => this.#resources.releaseIframe(this.#lastObservation?.targets ?? null))) this.#scheduleReconcile()
  }

  #handlePageSignal = () => {
    if (!document.fullscreenElement && this.#resources.lease?.ownership === 'borrowed') {
      // YouTube may detach the presentation tree in its fullscreen exit handler.
      // Return its iframe while the loaded browsing context is still connected.
      this.#cancelScheduledFrame()
      this.#reconcileSafely()
      return
    }
    this.#scheduleReconcile()
  }

  #handleResourceLoad = (event: Event) => {
    const target = event.target
    if (!(target instanceof HTMLIFrameElement) || !matchesProbe(target, nativeChatIframeProbe)) return
    this.#scheduleReconcile()
  }

  #scheduleReconcile(expectedGeneration?: number) {
    if (!this.#started || this.#recoveringUnexpected) return
    if (this.#scheduledFrame !== null) {
      // A page-level signal must survive even when an older observer scheduled the frame.
      if (expectedGeneration === undefined) this.#scheduledFrameGeneration = undefined
      return
    }
    const scope = this.#contentScope
    if (!scope) return
    this.#scheduledFrameGeneration = expectedGeneration
    this.#scheduledFrame = scope.requestAnimationFrame(() => {
      const generation = this.#scheduledFrameGeneration
      this.#scheduledFrame = null
      this.#scheduledFrameGeneration = undefined
      if (generation !== undefined && generation !== this.#sessionScope?.generation) return
      this.#reconcileSafely()
    })
  }

  #cancelScheduledFrame() {
    if (this.#scheduledFrame === null) return
    this.#contentScope?.cancelAnimationFrame(this.#scheduledFrame)
    this.#scheduledFrame = null
    this.#scheduledFrameGeneration = undefined
  }

  #ensureObserver() {
    const scope = this.#sessionScope
    if (this.#observer || !document.documentElement || !scope) return
    const observer = new MutationObserver(mutations => {
      if (scope !== this.#sessionScope || scope.signal.aborted) return
      if (mutationsTouchChatBoundary(mutations)) this.#scheduleReconcile(scope.generation)
    })
    this.#observer = observer
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: [
        'aria-hidden',
        'class',
        'hidden',
        'is-live-now',
        'live-chat-present',
        'live-chat-present-and-expanded',
        'src',
        'video-id',
      ],
      childList: true,
      subtree: true,
    })
    scope.addCleanup(() => {
      observer.disconnect()
      if (this.#observer === observer) this.#observer = null
    })
  }

  #disconnectObserver() {
    this.#observer?.disconnect()
    this.#observer = null
  }

  #cancelRetry() {
    if (this.#retryTimer !== null) this.#sessionScope?.clearTimeout(this.#retryTimer)
    this.#retryTimer = null
  }

  #scheduleRetry(delayMs: number) {
    const scope = this.#sessionScope
    if (this.#retryTimer !== null || !scope) return
    this.#retryTimer = scope.setTimeout(() => {
      if (scope !== this.#sessionScope || scope.signal.aborted) return
      this.#retryTimer = null
      this.#model = markRuntimeRetryFired(this.#model)
      this.#reconcileSafely()
    }, delayMs)
  }

  #handleIframeLoad = (scope: SessionScope) => {
    if (scope !== this.#sessionScope || scope.signal.aborted) return
    this.#applyStandaloneTransition(resetRuntimeRetry(this.#model))
    this.#scheduleReconcile(scope.generation)
  }

  #ensureArchivePanelOpen() {
    const videoId = this.#sessionIdentity?.videoId
    if (!videoId) return
    const now = Date.now()
    for (const [id, openedAt] of this.#recentArchiveOpens) {
      if (now < openedAt || now - openedAt >= ARCHIVE_OPEN_COOLDOWN_MS) this.#recentArchiveOpens.delete(id)
    }
    if (this.#recentArchiveOpens.has(videoId)) return
    if (openArchiveNativeChatPanel()) {
      this.#recentArchiveOpens.set(videoId, now)
      if (this.#recentArchiveOpens.size > MAX_RECENT_ARCHIVE_OPENS) {
        const oldest = this.#recentArchiveOpens.keys().next().value
        if (oldest !== undefined) this.#recentArchiveOpens.delete(oldest)
      }
    }
  }

  #getLeaseSnapshot(): RuntimeLeaseSnapshot | null {
    const lease = this.#resources.lease
    return lease ? { videoId: lease.videoId, ownership: lease.ownership } : null
  }

  #ensureSessionScope(observation: PageObservation) {
    this.#operationStage = 'session-lifecycle'
    const { evidence, targets } = observation
    const nextIdentity = {
      videoId: evidence.videoId,
      player: targets.player,
      fullscreenRoot: evidence.fullscreen ? (targets.fullscreenRoot ?? targets.player) : null,
    }
    const changed =
      this.#sessionIdentity !== null &&
      (this.#sessionIdentity.videoId !== nextIdentity.videoId ||
        this.#sessionIdentity.player !== nextIdentity.player ||
        this.#sessionIdentity.fullscreenRoot !== nextIdentity.fullscreenRoot)

    if (changed) {
      // The current observation supersedes an old observer-only frame. A page
      // signal received during observation still needs its own reconciliation.
      if (this.#scheduledFrameGeneration !== undefined) this.#cancelScheduledFrame()
      this.#applyModelTransition(stopRuntimeModel(this.#model, this.#getLeaseSnapshot()), observation)
      this.#disposeSessionScope()
    }

    const created = !this.#sessionScope
    if (!this.#sessionScope) this.#sessionScope = createSessionScope(++this.#generation)
    this.#sessionIdentity = nextIdentity
    return created
  }

  #stopSession() {
    try {
      this.#applyModelTransition(stopRuntimeModel(this.#model, this.#getLeaseSnapshot()), this.#lastObservation)
    } catch {
      this.#lastFailure = 'UNEXPECTED_RUNTIME_ERROR'
      this.#lastFailureStage = this.#operationStage
      this.#recordTrace('failed', this.#lastFailure)
      try {
        this.#resources.clear(this.#lastObservation?.targets ?? null)
      } catch {
        // clear has attempted every owner; still dispose the timers/listeners.
      }
    } finally {
      this.#disposeSessionScope()
      this.#model = createInitialRuntimeModel()
      this.#publish(initialView)
    }
  }

  #disposeSessionScope() {
    this.#operationStage = 'session-lifecycle'
    this.#sessionScope?.dispose()
    this.#sessionScope = null
    this.#sessionIdentity = null
    this.#observer = null
    this.#retryTimer = null
  }

  #reconcileSafely() {
    const epoch = this.#recoveryEpoch
    try {
      this.#reconcile()
      if (epoch === this.#recoveryEpoch) this.#unexpectedRecoveryAttempts = 0
    } catch {
      this.#recoverUnexpected()
    }
  }

  #recoverUnexpected() {
    if (this.#recoveringUnexpected) return
    this.#recoveringUnexpected = true
    this.#recoveryEpoch += 1
    let retry = false
    try {
      this.#lastFailure = 'UNEXPECTED_RUNTIME_ERROR'
      // Capture before recovery changes the operation stage. Only fixed
      // phase identifiers enter diagnostics, never raw exception contents.
      this.#lastFailureStage = this.#operationStage
      this.#recordTrace('failed', this.#lastFailure)
      this.#cancelScheduledFrame()
      try {
        this.#resources.clear(this.#lastObservation?.targets ?? null)
      } catch {
        // Recovery must remain best-effort even when a page-owned node disappeared.
      }
      this.#disposeSessionScope()
      this.#model = createInitialRuntimeModel()
      this.#lastObservation = null
      this.#lastPlanSignature = ''
      this.#publish(initialView)

      if (this.#started && this.#unexpectedRecoveryAttempts < 1) {
        this.#unexpectedRecoveryAttempts += 1
        retry = true
      }
    } finally {
      this.#recoveringUnexpected = false
    }
    if (retry) this.#scheduleReconcile()
  }

  #reconcile() {
    if (!this.#started) return
    this.#operationStage = 'observe-page'
    let observation = this.#readObservation(this.#resources.lease?.iframe ?? null)
    const sessionStarted = this.#ensureSessionScope(observation)
    observation = withObservationGeneration(observation, this.#generation)
    const previous = this.#lastObservation?.evidence
    this.#lastObservation = observation
    if (sessionStarted) this.#recordTrace('session-started')
    if (!sameObservationEvidence(previous, observation.evidence)) this.#recordTrace('observation-changed')
    this.#operationStage = 'resolve-decision'
    const decision = this.#resolveDecision(observation)
    if (decision.kind === 'pending') this.#lastFailure = 'CHAT_SOURCE_PENDING'
    else if (decision.kind === 'unavailable') this.#lastFailure = 'CHAT_SOURCE_UNAVAILABLE'
    this.#applyModelTransition(
      transitionRuntimeModel(this.#model, {
        enabled: this.#enabled,
        decision,
        lease: this.#getLeaseSnapshot(),
      }),
      observation,
    )
  }

  #applyStandaloneTransition(transition: RuntimeModelTransition) {
    this.#model = transition.model
    this.#applyRuntimeOperations(transition.plan)
  }

  #applyModelTransition(transition: RuntimeModelTransition, observation: PageObservation | null) {
    const previousStatus = this.#model.state.status
    const { initialization, targets } = this.#applyResourceTransition(transition, observation)
    let nextTargets = targets
    if (initialization) {
      if (!initialization.success) this.#lastFailure = 'IFRAME_DOCUMENT_NOT_READY'
      const settled = settleRuntimeLeaseInitialization(this.#model, {
        decision: initialization.decision,
        lease: this.#getLeaseSnapshot(),
        initialized: initialization.success,
      })
      // Keep the targets from this observation unless the retry budget
      // requires teardown. A retry change alone does not touch the page.
      const { plan } = settled
      if (plan.chat.kind === 'preserve' && plan.presentation === 'preserve' && plan.layout === 'preserve') {
        this.#applyStandaloneTransition(settled)
      } else {
        nextTargets = this.#applyResourceTransition(settled, observation).targets
      }
    }

    this.#updateFailure(previousStatus, observation)
    this.#recordStatusTransition(previousStatus, this.#model.state.status)
    this.#publish({ ...this.#model.view, ...nextTargets })
  }

  #applyResourceTransition(transition: RuntimeModelTransition, observation: PageObservation | null) {
    this.#operationStage = 'apply-resources'
    const hadLease = this.#resources.lease !== null
    const restoringBefore = this.#resources.restoringChatCount
    this.#model = transition.model
    this.#recordPlan(transition.plan)
    this.#applyRuntimeOperations(transition.plan)
    const result = this.#resources.reconcilePlan(transition.plan, observation?.targets ?? null, this.#sessionScope, this.#handleIframeLoad)
    this.#recordResourceChanges(hadLease, restoringBefore)
    return result
  }

  #applyRuntimeOperations(plan: RuntimePlan) {
    this.#operationStage = 'apply-resources'
    if (plan.monitoring === 'active') this.#ensureObserver()
    else if (plan.monitoring === 'inactive') this.#disconnectObserver()
    if (plan.retry.kind === 'none') this.#cancelRetry()
    else if (plan.retry.kind === 'scheduled') {
      this.#scheduleRetry(plan.retry.delayMs)
      this.#recordTrace('retry-scheduled', this.#lastFailure)
    }
    if (plan.openArchivePanel) this.#ensureArchivePanelOpen()
  }

  #publish(next: RuntimeView) {
    this.#operationStage = 'publish-view'
    if (isSameView(this.#view, next)) return
    this.#view = next
    let notificationFailed = false
    // Subscribers do not own page resources. One failing UI/diagnostic
    // subscriber must not tear down healthy leases or break stop/recovery.
    // Snapshot the set so subscriptions added during delivery wait for the
    // next change, and respect subscriptions removed before their turn.
    for (const listener of [...this.#listeners]) {
      if (!this.#listeners.has(listener)) continue
      try {
        listener()
      } catch {
        notificationFailed = true
      }
    }
    if (notificationFailed) {
      this.#lastFailure = 'UNEXPECTED_RUNTIME_ERROR'
      this.#lastFailureStage = 'publish-view'
      this.#recordTrace('failed', this.#lastFailure)
    }
  }

  #recordTrace(event: DiagnosticEventName, failureCode?: RuntimeFailureCode) {
    this.#trace.record({
      generation: this.#generation,
      event,
      status: this.#model.state.status,
      probeIds: this.#lastObservation?.evidence.probeIds ?? [],
      ...(failureCode ? { failureCode } : {}),
    })
  }

  #recordPlan(plan: RuntimePlan) {
    // Keep only fixed action names. An acquisition decision includes a video ID.
    const signature = [plan.monitoring, plan.presentation, plan.chat.kind, plan.layout, plan.retry.kind, plan.openArchivePanel].join('|')
    if (signature === this.#lastPlanSignature) return
    this.#lastPlanSignature = signature
    this.#recordTrace('plan-changed')
  }

  #recordResourceChanges(hadLease: boolean, restoringBefore: number) {
    const { lease, restoringChatCount } = this.#resources
    if (!hadLease && lease) this.#recordTrace('lease-acquired')
    if (hadLease && !lease) {
      this.#recordTrace(restoringChatCount > restoringBefore ? 'lease-restoring' : 'lease-released')
    }
    if (restoringChatCount < restoringBefore) this.#recordTrace('lease-released')
  }

  #updateFailure(previousStatus: RuntimeState['status'], observation: PageObservation | null) {
    if (this.#model.state.status === 'active') {
      this.#lastFailure = undefined
      this.#lastFailureStage = undefined
      return
    }
    if (this.#model.state.status === 'unavailable' && (previousStatus === 'searching' || previousStatus === 'recovering')) {
      this.#lastFailure = 'RETRY_EXHAUSTED'
      return
    }
    const evidence = observation?.evidence
    if (!evidence) return
    if (evidence.fullscreen && !evidence.capabilities.canMountOverlay) this.#lastFailure = 'PLAYER_TARGET_MISSING'
    else if (evidence.fullscreen && !evidence.capabilities.canMountPlayerSwitch) this.#lastFailure = 'CONTROL_TARGET_MISSING'
    else if (evidence.chatAvailability === 'unavailable') this.#lastFailure = 'CHAT_SOURCE_UNAVAILABLE'
    else if (evidence.chatAvailability === 'pending') this.#lastFailure = 'CHAT_SOURCE_PENDING'
  }

  #recordStatusTransition(previousStatus: RuntimeState['status'], nextStatus: RuntimeState['status']) {
    if ((previousStatus === 'recovering' || previousStatus === 'searching') && nextStatus === 'active') {
      this.#recordTrace('recovered')
    }
    if (previousStatus !== 'unavailable' && nextStatus === 'unavailable') {
      this.#recordTrace('failed', this.#lastFailure)
    }
  }
}
