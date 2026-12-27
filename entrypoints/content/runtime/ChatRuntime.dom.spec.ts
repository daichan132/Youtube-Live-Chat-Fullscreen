import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CHAT_PROFILE } from '@/shared/settings/defaults'
import type { PageObservation } from '../platform/youtube/types'
import * as nativeChat from '../utils/nativeChat'
import { ChatRuntimeImpl, mutationsTouchChatBoundary } from './ChatRuntime'
import type { ChatDecision } from './resolveChatDecision'
import type { ChatIframeLease } from './resources/ChatIframeLease'
import type { PresentationLease } from './resources/PresentationLease'

vi.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      getURL: (path: string) => `chrome-extension://test/${path}`,
      getManifest: () => ({ version: '2.3.14' }),
    },
  },
}))

type TestSnapshot = {
  videoId: string | null
  isWatchPage: boolean
  isFullscreen: boolean
  player: HTMLElement | null
  rightControls: HTMLElement | null
  chatIframe: HTMLIFrameElement | null
}

const createSnapshot = (overrides: Partial<TestSnapshot> = {}): PageObservation => {
  const snapshot: TestSnapshot = {
    videoId: 'video-1',
    isWatchPage: true,
    isFullscreen: true,
    player: document.createElement('div'),
    rightControls: document.createElement('div'),
    chatIframe: null,
    ...overrides,
  }
  return {
    evidence: {
      generation: 0,
      videoId: snapshot.videoId,
      route: snapshot.isWatchPage ? 'watch' : 'other',
      fullscreen: snapshot.isFullscreen,
      videoMode: 'live',
      chatAvailability: 'ready',
      capabilities: {
        canBorrowNativeChat: snapshot.chatIframe !== null,
        canCreateManagedLiveChat: true,
        canOpenArchiveChat: false,
        canRestoreNativeChat: false,
        canMountOverlay: snapshot.player !== null,
        canMountPlayerSwitch: snapshot.rightControls !== null,
      },
      sourceKind: snapshot.chatIframe ? 'native-live' : null,
      probeIds: [],
    },
    targets: {
      player: snapshot.player,
      fullscreenRoot: snapshot.isFullscreen ? snapshot.player : null,
      rightControls: snapshot.rightControls,
      nativeChatHost: null,
      nativeChatIframe: snapshot.chatIframe,
      chatIframe: snapshot.chatIframe,
      archiveOpenControl: null,
    },
  }
}

const createLease = (iframe: HTMLIFrameElement, videoId = 'video-1'): ChatIframeLease => {
  Object.defineProperty(iframe, 'contentDocument', {
    configurable: true,
    value: document,
  })
  let released = false
  return {
    generation: 1,
    iframe,
    videoId,
    kind: 'borrowed-live',
    ownership: 'borrowed',
    get state() {
      return released ? 'released' : iframe.isConnected ? 'attached' : 'created'
    },
    attach(container) {
      if (!released && iframe.parentElement !== container) container.appendChild(iframe)
    },
    setBorrowedMode: vi.fn(),
    captureDocumentStyle: vi.fn(() => true),
    reconcile: vi.fn(),
    release: vi.fn(() => {
      released = true
      iframe.remove()
    }),
    abandonRestore: vi.fn(() => {
      released = true
      iframe.remove()
    }),
  }
}

const createHarness = (options: { decisions: ChatDecision[]; snapshots?: PageObservation[]; leases?: ChatIframeLease[] }) => {
  let decisionIndex = 0
  let snapshotIndex = 0
  let leaseIndex = 0
  const portalHost: PresentationLease = {
    sync: vi.fn(() => ({ overlayRoot: null, switchContainer: null })),
    clear: vi.fn(),
  }
  const defaultSnapshot = createSnapshot({ chatIframe: options.leases?.[0]?.iframe ?? null })
  const readSnapshot = vi.fn(() => options.snapshots?.[Math.min(snapshotIndex++, options.snapshots.length - 1)] ?? defaultSnapshot)
  const resolveDecision = vi.fn(() => {
    const decision = options.decisions[Math.min(decisionIndex++, options.decisions.length - 1)]
    if (!decision) throw new Error('missing test decision')
    return decision
  })
  const createLeaseFactory = vi.fn(() => {
    const lease = options.leases?.[Math.min(leaseIndex++, options.leases.length - 1)]
    if (!lease) throw new Error('missing test lease')
    return lease
  })
  const runtime = new ChatRuntimeImpl({
    portalHost,
    readObservation: readSnapshot,
    resolveDecision,
    createLease: createLeaseFactory,
  })
  const carrier = document.createElement('div')
  document.body.appendChild(carrier)
  runtime.start()
  runtime.setEnabled(true)
  runtime.setProfile(DEFAULT_CHAT_PROFILE)
  runtime.setOverlayContainer(carrier)

  return { runtime, portalHost, readSnapshot, resolveDecision, createLeaseFactory, carrier }
}

const flushFrame = () => {
  vi.advanceTimersByTime(20)
}

const dispatchNavigation = () => {
  document.dispatchEvent(new Event('yt-navigate-finish'))
  flushFrame()
}

describe('ChatRuntime', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    window.history.replaceState({}, '', '/live_chat?v=video-1')
    document.body.replaceChildren()
  })

  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    document.body.replaceChildren()
    document.head.querySelectorAll('[data-ylc-iframe-style="true"], #custom-font-style').forEach(element => {
      element.remove()
    })
  })

  it('ignores unrelated mutations while observing boundary replacement', () => {
    const player = document.createElement('div')
    player.id = 'movie_player'
    const controls = document.createElement('div')
    controls.className = 'ytp-chrome-bottom'
    const animatedLabel = document.createElement('span')
    controls.appendChild(animatedLabel)
    player.appendChild(controls)

    const irrelevantMutation = {
      type: 'attributes',
      target: animatedLabel,
    } as unknown as MutationRecord
    expect(mutationsTouchChatBoundary([irrelevantMutation])).toBe(false)

    const rightControls = document.createElement('div')
    rightControls.className = 'ytp-right-controls'
    const boundaryMutation = {
      type: 'childList',
      target: controls,
      addedNodes: [rightControls],
      removedNodes: [],
    } as unknown as MutationRecord
    expect(mutationsTouchChatBoundary([boundaryMutation])).toBe(true)

    const appShell = document.createElement('div')
    appShell.appendChild(player)
    const unrelatedNode = document.createElement('span')
    const ancestorMutation = {
      type: 'childList',
      target: appShell,
      addedNodes: [unrelatedNode],
      removedNodes: [],
    } as unknown as MutationRecord
    expect(mutationsTouchChatBoundary([ancestorMutation])).toBe(false)
    const match = vi.spyOn(appShell, 'matches')
    const removedBoundary = { ...ancestorMutation, addedNodes: [], removedNodes: [rightControls] } as unknown as MutationRecord
    expect(mutationsTouchChatBoundary([...Array<MutationRecord>(100).fill(ancestorMutation), removedBoundary])).toBe(true)
    expect(match).toHaveBeenCalledOnce()
    match.mockRestore()

    const emptiedBoundary = {
      type: 'childList',
      target: rightControls,
      addedNodes: [],
      removedNodes: [unrelatedNode],
    } as unknown as MutationRecord
    expect(mutationsTouchChatBoundary([emptiedBoundary])).toBe(true)
  })

  it('reobserves a native chat iframe when it finishes loading before fullscreen', () => {
    const harness = createHarness({
      decisions: [{ kind: 'inactive', reason: 'not-fullscreen' }],
      snapshots: [createSnapshot({ isFullscreen: false })],
    })
    flushFrame()
    expect(harness.readSnapshot).toHaveBeenCalledTimes(1)

    const iframe = document.createElement('iframe')
    iframe.id = 'chatframe'
    document.body.appendChild(iframe)
    iframe.dispatchEvent(new Event('load'))
    flushFrame()

    expect(harness.readSnapshot).toHaveBeenCalledTimes(2)
    harness.runtime.stop()
  })

  it('reobserves page data without a top-document mutation, coalesces bursts, and removes the listener on stop', () => {
    const iframe = document.createElement('iframe')
    iframe.src = '/live_chat?v=video-1'
    const lease = createLease(iframe)
    const harness = createHarness({
      decisions: [
        { kind: 'available', videoId: 'video-1', mode: 'live', ownership: 'borrowed' },
        { kind: 'unavailable', videoId: 'video-1' },
      ],
      leases: [lease],
    })
    flushFrame()
    expect(harness.runtime.getSnapshot().status).toBe('active')
    const observations = harness.readSnapshot.mock.calls.length

    for (let index = 0; index < 10; index += 1) document.dispatchEvent(new Event('yt-page-data-updated'))
    expect(harness.readSnapshot).toHaveBeenCalledTimes(observations)
    flushFrame()

    expect(harness.readSnapshot).toHaveBeenCalledTimes(observations + 1)
    expect(lease.release).toHaveBeenCalledOnce()
    expect(harness.runtime.getSnapshot().showOverlay).toBe(false)

    harness.runtime.stop()
    document.dispatchEvent(new Event('yt-page-data-updated'))
    flushFrame()
    expect(harness.readSnapshot).toHaveBeenCalledTimes(observations + 1)
  })

  it('keeps the same iframe lease through a temporary source loss', () => {
    const iframe = document.createElement('iframe')
    iframe.src = '/live_chat?v=video-1'
    const lease = createLease(iframe)
    const available: ChatDecision = {
      kind: 'available',
      videoId: 'video-1',
      mode: 'live',
      ownership: 'borrowed',
    }
    const harness = createHarness({
      decisions: [available, { kind: 'pending', videoId: 'video-1', mode: 'live', canToggle: true }, available],
      leases: [lease],
    })

    const recoveries = () => harness.runtime.getDiagnosticReport().events.filter(({ event }) => event === 'recovered')
    flushFrame()
    expect(harness.runtime.getSnapshot().status).toBe('active')
    expect(recoveries()).toHaveLength(0)
    const attachedIdentity = harness.carrier.querySelector('iframe')

    dispatchNavigation()
    expect(harness.runtime.getSnapshot().status).toBe('recovering')
    expect(lease.release).not.toHaveBeenCalled()

    dispatchNavigation()
    expect(harness.runtime.getSnapshot().status).toBe('active')
    expect(recoveries()).toHaveLength(1)
    expect(harness.carrier.querySelector('iframe')).toBe(attachedIdentity)
    expect(harness.createLeaseFactory).toHaveBeenCalledTimes(1)
    harness.runtime.stop()
  })

  it('refreshes presentation once per observation without filling the trace with unchanged plans', () => {
    const iframe = document.createElement('iframe')
    const lease = createLease(iframe)
    const harness = createHarness({
      decisions: [{ kind: 'available', videoId: 'video-1', mode: 'live', ownership: 'borrowed' }],
      leases: [lease],
    })
    try {
      flushFrame()
      expect(harness.runtime.getSnapshot().status).toBe('active')
      const notify = () => {
        document.dispatchEvent(new Event('yt-page-data-updated'))
        flushFrame()
      }
      notify()
      const events = harness.runtime.getDiagnosticReport().events
      expect(events.some(({ event }) => event === 'lease-acquired')).toBe(true)
      for (let index = 0; index < 70; index++) notify()
      expect(harness.portalHost.sync).toHaveBeenCalledTimes(harness.readSnapshot.mock.calls.length)
      expect(harness.runtime.getDiagnosticReport().events).toEqual(events)
      expect(harness.carrier.querySelector('iframe')).toBe(iframe)
    } finally {
      harness.runtime.stop()
    }
  })

  it('records capability and ordered probe changes even when the decision stays the same', () => {
    const initial = createSnapshot()
    const probes = ['player.v1.1', 'controls.right.v1.1']
    const evidence = { ...initial.evidence, probeIds: probes }
    const capabilities = { ...evidence.capabilities, canOpenArchiveChat: true }
    const harness = createHarness({
      decisions: [{ kind: 'unavailable', videoId: 'video-1' }],
      snapshots: [
        { ...initial, evidence },
        { ...initial, evidence: { ...evidence, probeIds: [...probes], capabilities: { ...evidence.capabilities } } },
        { ...initial, evidence: { ...evidence, capabilities } },
        { ...initial, evidence: { ...evidence, capabilities, probeIds: [...probes].reverse() } },
      ],
    })
    try {
      flushFrame()
      for (let index = 0; index < 3; index++) {
        document.dispatchEvent(new Event('yt-page-data-updated'))
        flushFrame()
      }
      const changes = harness.runtime.getDiagnosticReport().events.filter(({ event }) => event === 'observation-changed')
      expect(changes.map(change => change.probeIds)).toEqual([probes, probes, ['controls.right.v1.1', 'player.v1.1']])
    } finally {
      harness.runtime.stop()
    }
  })

  it.each([
    ['before', true],
    ['after', false],
  ])('shows a chat as soon as it has loaded when the overlay is there %s it, without waiting for a retry', (_, overlayFirst) => {
    const iframe = document.createElement('iframe')
    iframe.src = '/live_chat?v=video-1'
    const lease = createLease(iframe)
    let loaded = false
    Object.defineProperty(iframe, 'contentDocument', { configurable: true, get: () => (loaded ? document : null) })
    const harness = createHarness({
      decisions: [{ kind: 'available', videoId: 'video-1', mode: 'live', ownership: 'borrowed' }],
      leases: [lease],
    })
    if (!overlayFirst) harness.runtime.setOverlayContainer(null)
    flushFrame()
    if (!overlayFirst) harness.runtime.setOverlayContainer(harness.carrier)
    flushFrame()
    expect(harness.runtime.getSnapshot()).toMatchObject({ status: 'recovering', loading: true })

    loaded = true
    iframe.dispatchEvent(new Event('load'))
    flushFrame()
    expect(harness.runtime.getSnapshot()).toMatchObject({ status: 'active', loading: false })
    harness.runtime.stop()
  })

  it('drops the waiting retry once the chat is found', () => {
    const iframe = document.createElement('iframe')
    iframe.src = '/live_chat?v=video-1'
    const harness = createHarness({
      decisions: [
        { kind: 'pending', videoId: 'video-1', mode: 'live', canToggle: true },
        { kind: 'available', videoId: 'video-1', mode: 'live', ownership: 'borrowed' },
      ],
      leases: [createLease(iframe)],
    })
    flushFrame()
    expect(harness.runtime.getSnapshot().status).toBe('searching')

    document.dispatchEvent(new Event('yt-page-data-updated'))
    flushFrame()
    expect(harness.runtime.getSnapshot().status).toBe('active')
    const observations = harness.readSnapshot.mock.calls.length
    vi.advanceTimersByTime(5000)
    expect(harness.readSnapshot).toHaveBeenCalledTimes(observations)
    harness.runtime.stop()
  })

  it('releases the old lease before attaching a different video', () => {
    const firstIframe = document.createElement('iframe')
    firstIframe.src = '/live_chat?v=video-1'
    const secondIframe = document.createElement('iframe')
    secondIframe.src = '/live_chat?v=video-2'
    const firstLease = createLease(firstIframe, 'video-1')
    const secondLease = createLease(secondIframe, 'video-2')
    const harness = createHarness({
      decisions: [
        {
          kind: 'available',
          videoId: 'video-1',
          mode: 'live',
          ownership: 'borrowed',
        },
        {
          kind: 'available',
          videoId: 'video-2',
          mode: 'live',
          ownership: 'borrowed',
        },
      ],
      snapshots: [createSnapshot({ chatIframe: firstIframe }), createSnapshot({ videoId: 'video-2', chatIframe: secondIframe })],
      leases: [firstLease, secondLease],
    })

    flushFrame()
    dispatchNavigation()

    expect(firstLease.release).toHaveBeenCalledTimes(1)
    const releaseOrder = vi.mocked(firstLease.release).mock.invocationCallOrder[0]
    const createOrder = harness.createLeaseFactory.mock.invocationCallOrder[1]
    if (releaseOrder === undefined || createOrder === undefined) throw new Error('Missing lease invocation order.')
    expect(releaseOrder).toBeLessThan(createOrder)
    expect(harness.carrier.querySelector('iframe')).toBe(secondIframe)
    harness.runtime.stop()
  })

  it('does not lose a new page signal behind a stale generation frame', () => {
    let nextFrame = 0
    const frames = new Map<number, FrameRequestCallback>()
    const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      const id = ++nextFrame
      frames.set(id, callback)
      return id
    })
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => {
      frames.delete(id)
    })
    const observers: MutationCallback[] = []
    vi.stubGlobal(
      'MutationObserver',
      class {
        constructor(callback: MutationCallback) {
          observers.push(callback)
        }
        observe() {}
        disconnect() {}
        takeRecords() {
          return []
        }
      },
    )
    const runFrame = () => {
      const first = frames.entries().next().value
      if (!first) throw new Error('Expected a scheduled animation frame')
      const [id, callback] = first
      frames.delete(id)
      callback(0)
    }
    const firstPlayer = document.createElement('div')
    firstPlayer.id = 'movie_player'
    const nextPlayer = document.createElement('div')
    const harness = createHarness({
      decisions: [
        { kind: 'pending', videoId: 'video-1', mode: 'live', canToggle: false },
        { kind: 'unavailable', videoId: 'video-2' },
        { kind: 'pending', videoId: 'video-2', mode: 'live', canToggle: false },
      ],
      snapshots: [
        createSnapshot({ player: firstPlayer }),
        createSnapshot({ videoId: 'video-2', player: nextPlayer }),
        createSnapshot({ videoId: 'video-2', player: nextPlayer }),
      ],
    })
    try {
      runFrame()
      expect(harness.runtime.getGeneration()).toBe(1)
      expect(observers).toHaveLength(1)
      observers[0]?.([{ type: 'attributes', target: firstPlayer } as unknown as MutationRecord], {} as MutationObserver)
      expect(frames.size).toBe(1)

      vi.advanceTimersByTime(250)
      expect(harness.runtime.getGeneration()).toBe(2)
      expect(harness.readSnapshot).toHaveBeenCalledTimes(2)
      expect(frames.size).toBe(0)
      observers[0]?.([{ type: 'attributes', target: firstPlayer } as unknown as MutationRecord], {} as MutationObserver)
      expect(frames.size).toBe(0)
      document.dispatchEvent(new Event('yt-page-data-updated'))
      document.dispatchEvent(new Event('yt-page-data-updated'))
      expect(frames.size).toBe(1)
      runFrame()

      expect(harness.readSnapshot).toHaveBeenCalledTimes(3)
      expect(harness.runtime.getSnapshot().status).toBe('searching')
    } finally {
      harness.runtime.stop()
      vi.unstubAllGlobals()
      request.mockRestore()
      cancel.mockRestore()
    }
  })

  it.each([false, true])('preserves a page signal during observation with an old observer frame=%s', oldFrame => {
    let nextFrame = 0
    const frames = new Map<number, FrameRequestCallback>()
    const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      const id = ++nextFrame
      frames.set(id, callback)
      return id
    })
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => {
      frames.delete(id)
    })
    const observers: MutationCallback[] = []
    vi.stubGlobal(
      'MutationObserver',
      class {
        constructor(callback: MutationCallback) {
          observers.push(callback)
        }
        observe() {}
        disconnect() {}
        takeRecords() {
          return []
        }
      },
    )
    const runFrame = () => {
      const first = frames.entries().next().value
      if (!first) throw new Error('Expected a scheduled animation frame')
      const [id, callback] = first
      frames.delete(id)
      callback(0)
    }
    const firstPlayer = document.createElement('div')
    firstPlayer.id = 'movie_player'
    const nextPlayer = document.createElement('div')
    const harness = createHarness({
      decisions: [
        { kind: 'pending', videoId: 'video-1', mode: 'live', canToggle: false },
        { kind: 'unavailable', videoId: 'video-2' },
        { kind: 'pending', videoId: 'video-2', mode: 'live', canToggle: false },
      ],
      snapshots: [
        createSnapshot({ player: firstPlayer }),
        createSnapshot({ videoId: 'video-2', player: nextPlayer }),
        createSnapshot({ videoId: 'video-2', player: nextPlayer }),
      ],
    })
    try {
      runFrame()
      expect(harness.runtime.getGeneration()).toBe(1)
      expect(observers).toHaveLength(1)
      if (oldFrame) observers[0]?.([{ type: 'attributes', target: firstPlayer } as unknown as MutationRecord], {} as MutationObserver)
      harness.readSnapshot.mockImplementationOnce(() => {
        document.dispatchEvent(new Event('yt-page-data-updated'))
        document.dispatchEvent(new Event('yt-page-data-updated'))
        return createSnapshot({ videoId: 'video-2', player: nextPlayer })
      })
      vi.advanceTimersByTime(250)
      expect(harness.runtime.getGeneration()).toBe(2)
      expect(harness.readSnapshot).toHaveBeenCalledTimes(2)
      expect(frames.size).toBe(1)
      runFrame()

      expect(harness.readSnapshot).toHaveBeenCalledTimes(3)
      expect(harness.runtime.getSnapshot().status).toBe('searching')
    } finally {
      harness.runtime.stop()
      vi.unstubAllGlobals()
      request.mockRestore()
      cancel.mockRestore()
    }
  })

  it('cancels retry callbacks owned by the previous video generation', () => {
    const firstPlayer = document.createElement('div')
    const secondPlayer = document.createElement('div')
    const harness = createHarness({
      decisions: [
        { kind: 'pending', videoId: 'video-1', mode: 'live', canToggle: false },
        { kind: 'pending', videoId: 'video-2', mode: 'live', canToggle: false },
      ],
      snapshots: [createSnapshot({ player: firstPlayer }), createSnapshot({ videoId: 'video-2', player: secondPlayer })],
    })

    flushFrame()
    expect(harness.runtime.getGeneration()).toBe(1)

    dispatchNavigation()
    expect(harness.runtime.getGeneration()).toBe(2)

    vi.advanceTimersByTime(250)

    expect(harness.readSnapshot).toHaveBeenCalledTimes(3)
    harness.runtime.stop()
  })

  it.each([true, false])('releases the previous iframe before replacing it for the same video (new player %s)', replacePlayer => {
    const player = document.createElement('div')
    const firstIframe = document.createElement('iframe')
    firstIframe.src = '/live_chat?v=video-1'
    const secondIframe = document.createElement('iframe')
    secondIframe.src = '/live_chat?v=video-1&source=replacement'
    const firstLease = createLease(firstIframe)
    const secondLease = createLease(secondIframe)
    const harness = createHarness({
      decisions: [{ kind: 'available', videoId: 'video-1', mode: 'live', ownership: 'borrowed' }],
      snapshots: [
        createSnapshot({ player, chatIframe: firstIframe }),
        createSnapshot({ player: replacePlayer ? document.createElement('div') : player, chatIframe: secondIframe }),
      ],
      leases: [firstLease, secondLease],
    })

    flushFrame()
    dispatchNavigation()

    expect(firstLease.release).toHaveBeenCalledTimes(1)
    const releaseOrder = vi.mocked(firstLease.release).mock.invocationCallOrder[0]
    const createOrder = harness.createLeaseFactory.mock.invocationCallOrder[1]
    if (releaseOrder === undefined || createOrder === undefined) throw new Error('Missing lease invocation order.')
    expect(releaseOrder).toBeLessThan(createOrder)
    expect(harness.createLeaseFactory).toHaveBeenCalledTimes(2)
    const generation = replacePlayer ? 2 : 1
    expect(harness.createLeaseFactory).toHaveBeenLastCalledWith(
      expect.objectContaining({ ownership: 'borrowed' }),
      secondIframe,
      generation,
    )
    expect(harness.runtime.getGeneration()).toBe(generation)
    expect(harness.portalHost.clear).toHaveBeenCalledTimes(replacePlayer ? 1 : 0)
    expect(harness.carrier.querySelectorAll('iframe')).toHaveLength(1)
    expect(harness.carrier.querySelector('iframe')).toBe(secondIframe)
    harness.runtime.stop()
  })

  it('restarts only the current session while preserving settings and enabling a new generation', () => {
    const firstIframe = document.createElement('iframe')
    firstIframe.src = '/live_chat?v=video-1'
    const secondIframe = document.createElement('iframe')
    secondIframe.src = '/live_chat?v=video-1&restart=1'
    const firstLease = createLease(firstIframe)
    const secondLease = createLease(secondIframe)
    const harness = createHarness({
      decisions: [
        { kind: 'available', videoId: 'video-1', mode: 'live', ownership: 'borrowed' },
        { kind: 'available', videoId: 'video-1', mode: 'live', ownership: 'borrowed' },
      ],
      snapshots: [createSnapshot({ chatIframe: firstIframe }), createSnapshot({ chatIframe: secondIframe })],
      leases: [firstLease, secondLease],
    })

    flushFrame()
    expect(harness.runtime.getSnapshot().status).toBe('active')
    harness.runtime.restart()
    flushFrame()

    expect(firstLease.release).toHaveBeenCalledOnce()
    expect(harness.runtime.getGeneration()).toBe(2)
    expect(harness.runtime.getSnapshot().status).toBe('active')
    expect(harness.carrier.querySelector('iframe')).toBe(secondIframe)
    harness.runtime.stop()
  })

  it('exports a bounded sanitized diagnostic report without the current video identity', () => {
    const harness = createHarness({
      decisions: [{ kind: 'pending', videoId: 'private-video-id', mode: 'live', canToggle: false }],
      snapshots: [createSnapshot({ videoId: 'private-video-id' })],
    })

    flushFrame()
    const report = harness.runtime.getDiagnosticReport()

    expect(report).toMatchObject({
      extensionVersion: '2.3.14',
      runtime: { generation: 1, status: 'searching', failureCode: 'CHAT_SOURCE_PENDING' },
    })
    expect(report.events.length).toBeGreaterThan(0)
    expect(JSON.stringify(report)).not.toContain('private-video-id')
    harness.runtime.stop()
  })

  it('releases the lease but keeps the switch available when the user turns chat off', () => {
    const iframe = document.createElement('iframe')
    iframe.src = '/live_chat?v=video-1'
    const lease = createLease(iframe)
    const available: ChatDecision = {
      kind: 'available',
      videoId: 'video-1',
      mode: 'archive',
      ownership: 'borrowed',
    }
    const harness = createHarness({
      decisions: [available, available],
      leases: [lease],
    })

    flushFrame()
    expect(harness.runtime.getSnapshot().status).toBe('active')

    harness.runtime.setEnabled(false)
    flushFrame()

    expect(lease.release).toHaveBeenCalledTimes(1)
    expect(harness.runtime.getSnapshot()).toMatchObject({
      status: 'inactive',
      showSwitch: true,
      showOverlay: false,
    })
    expect(harness.portalHost.sync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        overlayEnabled: false,
        switchEnabled: true,
      }),
    )
    expect(harness.runtime.getDiagnosticReport().events.map(({ event }) => event)).toContain('lease-released')
    harness.runtime.stop()
  })

  it('does not create a lease or portal for a no-chat video', () => {
    const harness = createHarness({
      decisions: [{ kind: 'unavailable', videoId: 'video-1' }],
    })

    flushFrame()

    expect(harness.runtime.getSnapshot()).toMatchObject({
      status: 'unavailable',
      showSwitch: false,
      showOverlay: false,
    })
    expect(harness.createLeaseFactory).not.toHaveBeenCalled()
    expect(harness.runtime.getDiagnosticReport().runtime.failureCode).toBe('CHAT_SOURCE_UNAVAILABLE')
    harness.runtime.stop()
  })

  it('disconnects the page and iframe observers and clears runtime-owned DOM on fullscreen exit', () => {
    const iframe = document.createElement('iframe')
    iframe.src = '/live_chat?v=video-1'
    const lease = createLease(iframe)
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
    const harness = createHarness({
      decisions: [
        {
          kind: 'available',
          videoId: 'video-1',
          mode: 'archive',
          ownership: 'borrowed',
        },
        { kind: 'inactive', reason: 'not-fullscreen' },
      ],
      snapshots: [createSnapshot({ chatIframe: iframe }), createSnapshot({ isFullscreen: false })],
      leases: [lease],
    })

    flushFrame()
    expect(document.documentElement).toHaveClass('ylc-fullscreen-chat-fix')
    expect(document.getElementById('ylc-fullscreen-chat-layout-fix')).not.toBeNull()
    document.dispatchEvent(new Event('fullscreenchange'))
    flushFrame()

    expect(lease.release).toHaveBeenCalledTimes(1)
    expect(disconnect.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(harness.portalHost.clear).toHaveBeenCalled()
    expect(harness.runtime.getSnapshot().status).toBe('inactive')
    expect(vi.getTimerCount()).toBe(0)
    expect(document.documentElement).not.toHaveClass('ylc-fullscreen-chat-fix')
    expect(document.getElementById('ylc-fullscreen-chat-layout-fix')).toBeNull()
    harness.runtime.stop()
    disconnect.mockRestore()
  })

  it('uses backoff only while searching and stops after the retry limit', () => {
    const setIntervalSpy = vi.spyOn(window, 'setInterval')
    const harness = createHarness({
      decisions: [{ kind: 'pending', videoId: 'video-1', mode: 'live', canToggle: false }],
    })

    vi.runAllTimers()

    expect(harness.runtime.getSnapshot().status).toBe('unavailable')
    const report = harness.runtime.getDiagnosticReport()
    expect(report.runtime.failureCode).toBe('RETRY_EXHAUSTED')
    expect(report.events.at(-1)).toMatchObject({ event: 'failed', status: 'unavailable', failureCode: 'RETRY_EXHAUSTED' })
    expect(setIntervalSpy).not.toHaveBeenCalled()
    harness.runtime.stop()
    setIntervalSpy.mockRestore()
  })

  it('opens the next archive without waiting for the previous video cooldown', () => {
    const open = vi.spyOn(nativeChat, 'openArchiveNativeChatPanel').mockReturnValue(true)
    const player = document.createElement('div')
    const harness = createHarness({
      snapshots: [createSnapshot({ videoId: 'video-1', player }), createSnapshot({ videoId: 'video-2', player })],
      decisions: [
        { kind: 'pending', videoId: 'video-1', mode: 'archive', canToggle: true },
        { kind: 'pending', videoId: 'video-2', mode: 'archive', canToggle: true },
      ],
    })
    try {
      flushFrame()
      expect(open).toHaveBeenCalledTimes(1)
      dispatchNavigation()
      expect(harness.runtime.getGeneration()).toBe(2)
      expect(open).toHaveBeenCalledTimes(2)
    } finally {
      harness.runtime.stop()
      open.mockRestore()
    }
  })

  it('keeps the same-video archive cooldown across player replacement and retries', () => {
    const open = vi.spyOn(nativeChat, 'openArchiveNativeChatPanel').mockReturnValue(true)
    const harness = createHarness({
      snapshots: [createSnapshot(), createSnapshot()],
      decisions: [{ kind: 'pending', videoId: 'video-1', mode: 'archive', canToggle: true }],
    })
    try {
      flushFrame()
      expect(open).toHaveBeenCalledTimes(1)
      dispatchNavigation()
      expect(harness.runtime.getGeneration()).toBe(2)
      vi.advanceTimersByTime(1900)
      expect(open).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(100)
      dispatchNavigation()
      expect(open).toHaveBeenCalledTimes(2)
    } finally {
      harness.runtime.stop()
      open.mockRestore()
    }
  })

  it('keeps an archive cooldown when navigating A to B and back to A', () => {
    const open = vi.spyOn(nativeChat, 'openArchiveNativeChatPanel').mockReturnValue(true)
    const player = document.createElement('div')
    const harness = createHarness({
      snapshots: ['video-a', 'video-b', 'video-a'].map(videoId => createSnapshot({ videoId, player })),
      decisions: ['video-a', 'video-b', 'video-a'].map(videoId => ({ kind: 'pending', videoId, mode: 'archive', canToggle: true })),
    })
    try {
      vi.advanceTimersByTime(50)
      document.dispatchEvent(new Event('yt-page-data-updated'))
      vi.advanceTimersByTime(50)
      document.dispatchEvent(new Event('yt-page-data-updated'))
      vi.advanceTimersByTime(50)
      expect(open).toHaveBeenCalledTimes(2)

      vi.advanceTimersByTime(2000)
      dispatchNavigation()
      expect(open).toHaveBeenCalledTimes(3)
    } finally {
      harness.runtime.stop()
      open.mockRestore()
    }
  })

  it('bounds recent archive history, prunes expired entries and clears it on stop', () => {
    const open = vi.spyOn(nativeChat, 'openArchiveNativeChatPanel').mockReturnValue(true)
    const player = document.createElement('div')
    const distinct = Array.from({ length: 17 }, (_, index) => `video-${index}`)
    const videoIds = [...distinct, 'video-1', 'video-0']
    const harness = createHarness({
      snapshots: videoIds.map(videoId => createSnapshot({ videoId, player })),
      decisions: videoIds.map(videoId => ({ kind: 'pending', videoId, mode: 'archive', canToggle: true })),
    })
    try {
      flushFrame()
      for (const _videoId of distinct.slice(1)) dispatchNavigation()
      expect(open).toHaveBeenCalledTimes(17)

      // The 16 newest videos still have a cooldown. Only video-0 was evicted.
      dispatchNavigation()
      expect(open).toHaveBeenCalledTimes(17)
      dispatchNavigation()
      expect(open).toHaveBeenCalledTimes(18)

      vi.setSystemTime(Date.now() + 2001)
      dispatchNavigation()
      expect(open).toHaveBeenCalledTimes(19)
      harness.runtime.stop()
      harness.runtime.start()
      flushFrame()
      expect(open).toHaveBeenCalledTimes(20)
    } finally {
      harness.runtime.stop()
      open.mockRestore()
    }
  })

  it('releases an unready iframe and its presentation once when initialization exhausts its retry budget', () => {
    const iframe = document.createElement('iframe')
    const lease = createLease(iframe)
    Object.defineProperty(iframe, 'contentDocument', { configurable: true, value: null })
    const harness = createHarness({
      decisions: [{ kind: 'available', videoId: 'video-1', mode: 'live', ownership: 'borrowed' }],
      leases: [lease],
    })
    try {
      flushFrame()
      expect(harness.runtime.getSnapshot()).toMatchObject({ status: 'recovering', loading: true })
      expect(harness.portalHost.clear).not.toHaveBeenCalled()
      vi.runAllTimers()
      expect(harness.runtime.getSnapshot()).toMatchObject({ status: 'unavailable', loading: false, showOverlay: false, showSwitch: false })
      expect(harness.portalHost.sync).toHaveBeenCalledTimes(13)
      expect(harness.portalHost.clear).toHaveBeenCalledOnce()
      expect(lease.release).toHaveBeenCalledOnce()
      expect(harness.carrier.querySelector('iframe')).toBeNull()
    } finally {
      harness.runtime.stop()
    }
  })

  it('physically disables portal hosts when retry exhaustion becomes unavailable', () => {
    const harness = createHarness({
      decisions: [{ kind: 'pending', videoId: 'video-1', mode: 'archive', canToggle: true }],
    })

    vi.runAllTimers()

    expect(harness.runtime.getSnapshot()).toMatchObject({
      status: 'unavailable',
      showSwitch: false,
      showOverlay: false,
    })
    expect(harness.portalHost.clear).toHaveBeenCalled()
    harness.runtime.stop()
  })

  it('cleans timers, observers, the lease, and runtime-owned DOM on stop', () => {
    const iframe = document.createElement('iframe')
    iframe.src = '/live_chat?v=video-1'
    const lease = createLease(iframe)
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
    const available: ChatDecision = {
      kind: 'available',
      videoId: 'video-1',
      mode: 'live',
      ownership: 'borrowed',
    }
    const harness = createHarness({
      decisions: [available, { kind: 'pending', videoId: 'video-1', mode: 'live', canToggle: true }],
      leases: [lease],
    })

    flushFrame()
    dispatchNavigation()
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    expect(harness.carrier.querySelector('iframe')).toBe(iframe)
    expect(document.documentElement).toHaveClass('ylc-fullscreen-chat-fix')
    expect(document.getElementById('ylc-fullscreen-chat-layout-fix')).not.toBeNull()

    harness.runtime.stop()

    expect(lease.release).toHaveBeenCalledTimes(1)
    expect(disconnect).toHaveBeenCalled()
    expect(harness.portalHost.clear).toHaveBeenCalled()
    expect(harness.carrier.querySelector('iframe')).toBeNull()
    expect(harness.runtime.getSnapshot()).toEqual({
      status: 'inactive',
      mode: null,
      showSwitch: false,
      showOverlay: false,
      loading: false,
      overlayRoot: null,
      switchContainer: null,
    })
    expect(vi.getTimerCount()).toBe(0)
    expect(document.documentElement).not.toHaveClass('ylc-fullscreen-chat-fix')
    expect(document.getElementById('ylc-fullscreen-chat-layout-fix')).toBeNull()
    disconnect.mockRestore()
  })
})
