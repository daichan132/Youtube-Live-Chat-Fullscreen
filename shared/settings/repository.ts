import { type Browser, browser } from 'wxt/browser'
import { type LocaleCode, resolveLanguageCode } from '@/shared/i18n/language'
import { isThemeMode } from '@/shared/theme/themeMode'
import { buildSettingsBackup, type SettingsBackup } from './backup'
import { DEFAULT_CHAT_SETTINGS } from './migrateSettings'
import type { ChatGeometry, ChatSettings, GlobalSettings } from './model'
import { isRecord, normalizeChatGeometry } from './normalizeSettings'
import { getExtensionPageLegacyLocaleStorage, readSettingsSnapshot } from './readSettingsSnapshot'
import {
  type ChatAppearanceSettings,
  DEFAULT_GLOBAL_SETTINGS,
  DOMAIN_KEYS,
  isStoredEnvelope,
  normalizeAppearance,
  normalizeTheme,
  PERSISTENCE_DOMAINS,
  type PersistenceDomain,
  type SettingsDomainValues,
  type SettingsSnapshot,
  type StoredEnvelope,
} from './storageDomains'

export type { ChatAppearanceSettings, PersistenceDomain, SettingsSnapshot, StoredEnvelope } from './storageDomains'

export type PersistenceStatus =
  | { status: 'idle'; failedDomains: readonly [] }
  | { status: 'saving'; failedDomains: readonly [] }
  | { status: 'error'; failedDomains: readonly PersistenceDomain[] }

// A readback is an acknowledgement only when the stored writer is this repository.
export type SettingsCommitSource = 'external' | 'readback' | 'import'

export type SettingsRepository = {
  load: () => Promise<SettingsSnapshot>
  saveEnabled: (value: boolean) => Promise<void>
  saveTheme: (value: GlobalSettings['themeMode']) => Promise<void>
  saveAppearance: (value: ChatAppearanceSettings) => Promise<void>
  saveGeometry: (value: ChatGeometry) => Promise<void>
  saveLocale: (value: LocaleCode) => Promise<void>
  // Confirmed imported values are delivered through watch, like ordinary commits.
  replaceSettings: (global: GlobalSettings, chat: ChatSettings) => Promise<void>
  watch: (handlers: {
    onEnabled: (value: boolean) => void
    onTheme: (value: GlobalSettings['themeMode']) => void
    onAppearance: (value: ChatAppearanceSettings, source?: SettingsCommitSource) => void
    onGeometry: (value: ChatGeometry) => void
    onLocale: (value: LocaleCode, source?: SettingsCommitSource) => void
  }) => () => void
  getPersistenceStatus: () => PersistenceStatus
  subscribePersistence: (listener: (status: PersistenceStatus) => void) => () => void
  retryFailed: () => Promise<void>
  flush: () => Promise<void>
}

export type SettingsImportFailurePhase = 'before-write' | 'write' | 'readback' | 'following-write'
export class SettingsImportError extends Error {
  constructor(
    public readonly phase: SettingsImportFailurePhase,
    cause: unknown,
  ) {
    super(`Settings import failed: ${phase}`, { cause })
    this.name = 'SettingsImportError'
  }
}

const SAVE_RETRY_DELAY_MS = 400
const IMPORT_DOMAINS = ['enabled', 'theme', 'appearance', 'geometry'] as const satisfies readonly PersistenceDomain[]
type ImportedEnvelopes = {
  [K in (typeof IMPORT_DOMAINS)[number] as (typeof DOMAIN_KEYS)[K]]: StoredEnvelope<SettingsDomainValues[K]>
}

// Reject values with no usable domain shape. Partial objects and unknown
// locale strings still go through the existing compatibility normalization.
const isUsableDomainValue = (domain: PersistenceDomain, value: unknown) => {
  switch (domain) {
    case 'enabled':
      return typeof value === 'boolean'
    case 'theme':
      return isThemeMode(value)
    case 'appearance':
    case 'geometry':
      return isRecord(value)
    case 'locale':
      return typeof value === 'string'
  }
}

// Storage events contain raw JSON. Compare before normalization so a change to
// the writer or to a field from another version still supersedes a local retry.
const sameStoredValue = (left: unknown, right: unknown): boolean => {
  if (left === right) return true
  if (Array.isArray(left)) {
    if (!Array.isArray(right) || left.length !== right.length) return false
    for (let index = 0; index < left.length; index++) {
      if (!sameStoredValue(left[index], right[index])) return false
    }
    return true
  }
  if (!isRecord(left) || !isRecord(right)) return Number.isNaN(left) && Number.isNaN(right)
  if (left.constructor !== right.constructor) return false
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every(key => Object.hasOwn(right, key) && sameStoredValue(left[key], right[key]))
}

type RepositoryDependencies = {
  waitBeforeRetry: (delayMs: number) => Promise<void>
}

const defaultDependencies: RepositoryDependencies = {
  waitBeforeRetry: delayMs => new Promise(resolve => setTimeout(resolve, delayMs)),
}

const createWriterId = () => {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  return `ylc-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

type FailedWrite = {
  sequence: number
  task: () => Promise<void>
  error: unknown
}

export const createSettingsRepository = (
  writerId = createWriterId(),
  legacyLocaleStorage = getExtensionPageLegacyLocaleStorage(),
  dependencies: RepositoryDependencies = defaultDependencies,
): SettingsRepository => {
  const tails = new Map<PersistenceDomain, Promise<void>>()
  const localSequences = new Map<PersistenceDomain, number>()
  const supersessionVersions = new Map<PersistenceDomain, number>()
  const failedWrites = new Map<PersistenceDomain, FailedWrite>()
  const listeners = new Set<(status: PersistenceStatus) => void>()
  const watchHandlers = new Set<Parameters<SettingsRepository['watch']>[0]>()
  let watchingStorage = false
  let replacementTail: Promise<void> | null = null
  let activeWrites = 0
  let activeLoads = 0

  const envelope = <T>(value: T): StoredEnvelope<T> => ({ schemaVersion: 1, writerId, value })
  const writeDomain = <K extends PersistenceDomain>(domain: K, value: SettingsDomainValues[K]) =>
    browser.storage.local.set({ [DOMAIN_KEYS[domain]]: envelope(value) })

  const getPersistenceStatus = (): PersistenceStatus => {
    const failedDomains = PERSISTENCE_DOMAINS.filter(domain => failedWrites.has(domain))
    if (failedDomains.length > 0) return { status: 'error', failedDomains }
    if (activeWrites > 0 || replacementTail) return { status: 'saving', failedDomains: [] }
    return { status: 'idle', failedDomains: [] }
  }

  let previousStatus = JSON.stringify(getPersistenceStatus())
  const publishStatus = () => {
    const status = getPersistenceStatus()
    const signature = JSON.stringify(status)
    if (signature === previousStatus) return
    previousStatus = signature
    for (const listener of listeners) listener(status)
  }

  const nextLocalIntent = (domain: PersistenceDomain) => {
    const sequence = (localSequences.get(domain) ?? 0) + 1
    localSequences.set(domain, sequence)
    supersessionVersions.set(domain, (supersessionVersions.get(domain) ?? 0) + 1)
    failedWrites.delete(domain)
    return {
      sequence,
      supersessionVersion: supersessionVersions.get(domain) ?? 0,
    }
  }

  const acceptExternalCommit = (domain: PersistenceDomain) => {
    supersessionVersions.set(domain, (supersessionVersions.get(domain) ?? 0) + 1)
    failedWrites.delete(domain)
    publishStatus()
  }

  const notifyCommitted = (domain: PersistenceDomain, value: unknown, source: SettingsCommitSource) => {
    for (const handlers of watchHandlers) {
      if (domain === 'enabled' && typeof value === 'boolean') handlers.onEnabled(value)
      if (domain === 'theme') handlers.onTheme(normalizeTheme(value, DEFAULT_GLOBAL_SETTINGS.themeMode))
      if (domain === 'appearance') handlers.onAppearance(normalizeAppearance(value, DEFAULT_CHAT_SETTINGS), source)
      if (domain === 'geometry') handlers.onGeometry(normalizeChatGeometry(value, DEFAULT_CHAT_SETTINGS.geometry))
      if (domain === 'locale' && typeof value === 'string') handlers.onLocale(resolveLanguageCode(value), source)
    }
  }

  const onStorageChanged = (changes: Record<string, Browser.storage.StorageChange>) => {
    let failure: { error: unknown } | undefined
    for (const domain of PERSISTENCE_DOMAINS) {
      const change = changes[DOMAIN_KEYS[domain]]
      if (!change) continue
      const next = change.newValue
      if (!isStoredEnvelope(next) || next.writerId === writerId || !isUsableDomainValue(domain, next.value)) continue
      // Unchanged entries may accompany an edit. Only a changed envelope
      // (including a different writer) can supersede a pending local retry.
      if (sameStoredValue(next, change.oldValue)) continue
      try {
        acceptExternalCommit(domain)
        notifyCommitted(domain, next.value, 'external')
      } catch (error) {
        // A failing subscriber must not mask other domains in a bulk edit.
        failure ??= { error }
      }
    }
    if (failure) throw failure.error
  }

  const ensureStorageWatcher = () => {
    if (watchingStorage) return
    browser.storage.local.onChanged.addListener(onStorageChanged)
    watchingStorage = true
  }

  const releaseIdleStorageWatcher = () => {
    if (!watchingStorage || watchHandlers.size > 0 || activeWrites > 0 || activeLoads > 0 || replacementTail) return
    browser.storage.local.onChanged.removeListener(onStorageChanged)
    watchingStorage = false
  }

  const readCommittedEnvelope = async (domain: PersistenceDomain) => {
    const key = DOMAIN_KEYS[domain]
    const stored = (await browser.storage.local.get([key]))[key]
    return isStoredEnvelope(stored) ? { envelope: stored, usable: isUsableDomainValue(domain, stored.value) } : null
  }

  const runWithRetry = async (domain: PersistenceDomain, sequence: number, supersessionVersion: number, task: () => Promise<void>) => {
    try {
      await task()
      return true
    } catch (firstError) {
      await dependencies.waitBeforeRetry(SAVE_RETRY_DELAY_MS)
      // A newer local intent or an external commit supersedes this delayed retry.
      if (localSequences.get(domain) !== sequence || supersessionVersions.get(domain) !== supersessionVersion) return false
      try {
        await task()
        return true
      } catch {
        throw firstError
      }
    }
  }

  const enqueue = (domain: PersistenceDomain, task: () => Promise<void>, cancelIfExternallySuperseded = false) => {
    const { sequence, supersessionVersion } = nextLocalIntent(domain)
    ensureStorageWatcher()
    activeWrites += 1
    const previous = tails.get(domain) ?? Promise.resolve()
    const barrier = replacementTail
    const current = Promise.allSettled(barrier ? [previous, barrier] : [previous])
      .then(async () => {
        if (
          localSequences.get(domain) !== sequence ||
          (cancelIfExternallySuperseded && supersessionVersions.get(domain) !== supersessionVersion)
        )
          return
        try {
          const committed = await runWithRetry(domain, sequence, supersessionVersion, task)
          if (!committed) return
          if (localSequences.get(domain) === sequence) {
            failedWrites.delete(domain)
            // An event before this read may precede the local commit. Only
            // events arriving during the read supersede its captured snapshot.
            const readbackVersion = supersessionVersions.get(domain)
            let stored: Awaited<ReturnType<typeof readCommittedEnvelope>> = null
            try {
              stored = await readCommittedEnvelope(domain)
            } catch {
              // The write succeeded. A later event or reload can converge
              // when this best-effort readback is unavailable.
            }
            if (stored && localSequences.get(domain) === sequence && supersessionVersions.get(domain) === readbackVersion) {
              if (!stored.usable) {
                // A valid external commit received after this intent may not
                // be overwritten by a retry of the older local value.
                if (readbackVersion === supersessionVersion) throw new Error('Settings could not be confirmed')
                return
              }
              try {
                notifyCommitted(domain, stored.envelope.value, stored.envelope.writerId === writerId ? 'readback' : 'external')
              } catch {
                // A failing notification does not undo the completed write.
              }
            }
          }
        } catch (error) {
          if (localSequences.get(domain) === sequence && supersessionVersions.get(domain) === supersessionVersion)
            failedWrites.set(domain, { sequence, task, error })
          throw error
        }
      })
      .finally(() => {
        activeWrites -= 1
        publishStatus()
        releaseIdleStorageWatcher()
      })
    tails.set(domain, current)
    publishStatus()
    return current
  }

  const saveEnabled = (value: boolean) => enqueue('enabled', () => writeDomain('enabled', Boolean(value)))
  const saveTheme = (value: GlobalSettings['themeMode']) =>
    enqueue('theme', () => writeDomain('theme', normalizeTheme(value, DEFAULT_GLOBAL_SETTINGS.themeMode)))
  const saveAppearance = (value: ChatAppearanceSettings) =>
    enqueue('appearance', () => writeDomain('appearance', normalizeAppearance(value, DEFAULT_CHAT_SETTINGS)))
  const saveGeometry = (value: ChatGeometry) =>
    enqueue('geometry', () => writeDomain('geometry', normalizeChatGeometry(value, DEFAULT_CHAT_SETTINGS.geometry)))
  const saveLocale = (value: LocaleCode, compatibilityVersion?: number) =>
    enqueue('locale', () => {
      // A compatibility copy is weaker than an intent received before its queued write starts.
      if (compatibilityVersion !== undefined && (supersessionVersions.get('locale') ?? 0) !== compatibilityVersion + 1)
        return Promise.resolve()
      return writeDomain('locale', resolveLanguageCode(value))
    })

  const throwPersistenceFailure = () => {
    if (failedWrites.size > 0) throw [...failedWrites.values()][0]?.error ?? new Error('Settings persistence failed')
  }

  const flush = async () => {
    while (true) {
      const observedTails = [...tails.entries()]
      const observedReplacement = replacementTail
      await Promise.allSettled([...observedTails.map(([, tail]) => tail), ...(observedReplacement ? [observedReplacement] : [])])
      const tailsAreStable = observedTails.every(([domain, tail]) => tails.get(domain) === tail)
      if (tailsAreStable && replacementTail === observedReplacement && activeWrites === 0) break
    }
    throwPersistenceFailure()
  }

  const replaceSettings = (global: GlobalSettings, chat: ChatSettings) => {
    // Reserve the barrier synchronously. Later writes must wait for this import,
    // while this import waits only for operations already queued before it.
    // Calling flush here would also wait for later writes and create a cycle.
    const preceding = [...tails.values(), ...(replacementTail ? [replacementTail] : [])]
    const sequences = new Map(localSequences)
    const values = {
      [DOMAIN_KEYS.enabled]: envelope(Boolean(global.ytdLiveChat)),
      [DOMAIN_KEYS.theme]: envelope(normalizeTheme(global.themeMode, DEFAULT_GLOBAL_SETTINGS.themeMode)),
      [DOMAIN_KEYS.appearance]: envelope(normalizeAppearance(chat, DEFAULT_CHAT_SETTINGS)),
      [DOMAIN_KEYS.geometry]: envelope(normalizeChatGeometry(chat.geometry, DEFAULT_CHAT_SETTINGS.geometry)),
    } satisfies ImportedEnvelopes
    let phase: SettingsImportFailurePhase = 'before-write'
    const current: Promise<void> = Promise.allSettled(preceding)
      .then(async () => {
        throwPersistenceFailure()
        phase = 'write'
        await browser.storage.local.set(values)
        phase = 'readback'
        const versions = new Map(supersessionVersions)
        const results = await browser.storage.local.get(Object.keys(values))
        const envelopes = IMPORT_DOMAINS.map(domain => {
          const stored = results[DOMAIN_KEYS[domain]]
          return isStoredEnvelope(stored) && isUsableDomainValue(domain, stored.value) ? stored : null
        })
        if (envelopes.some(stored => stored === null)) {
          throw new Error('Imported settings could not be read back')
        }
        for (const [index, domain] of IMPORT_DOMAINS.entries()) {
          const stored = envelopes[index]
          if (!stored || localSequences.get(domain) !== sequences.get(domain) || supersessionVersions.get(domain) !== versions.get(domain))
            continue
          // Deliver while the read is still current, not via a later caller's
          // unconditional snapshot replacement. Newer intents keep their UI.
          notifyCommitted(domain, stored.value, stored.writerId === writerId ? 'import' : 'external')
        }
      })
      .catch(error => {
        throw new SettingsImportError(phase, error)
      })
      .finally(() => {
        if (replacementTail === current) replacementTail = null
        publishStatus()
        releaseIdleStorageWatcher()
      })
    replacementTail = current
    ensureStorageWatcher()
    publishStatus()
    // Drain later edits too, but only
    // after releasing the barrier those edits depend on (never inside it).
    return current.then(async () => {
      try {
        await flush()
      } catch (error) {
        throw new SettingsImportError('following-write', error)
      }
    })
  }

  return {
    load: async () => {
      activeLoads += 1
      try {
        ensureStorageWatcher()
        const localeVersion = supersessionVersions.get('locale') ?? 0
        const result = await readSettingsSnapshot(legacyLocaleStorage)
        if (
          result.compatibilityLocaleToCopy !== null &&
          !localSequences.has('locale') &&
          (supersessionVersions.get('locale') ?? 0) === localeVersion
        ) {
          void saveLocale(result.compatibilityLocaleToCopy, localeVersion).catch(() => {
            // Persistence status remains visible; the old locale is not deleted.
          })
        }
        return result.snapshot
      } finally {
        activeLoads -= 1
        releaseIdleStorageWatcher()
      }
    },
    saveEnabled,
    saveTheme,
    saveAppearance,
    saveGeometry,
    saveLocale,
    replaceSettings,
    watch: handlers => {
      watchHandlers.add(handlers)
      ensureStorageWatcher()
      return () => {
        watchHandlers.delete(handlers)
        // Pending writes still need external commits to invalidate old retries.
        releaseIdleStorageWatcher()
      }
    },
    getPersistenceStatus,
    subscribePersistence: listener => {
      listeners.add(listener)
      listener(getPersistenceStatus())
      return () => listeners.delete(listener)
    },
    retryFailed: async () => {
      const retries = [...failedWrites.entries()].flatMap(([domain, failed]) =>
        localSequences.get(domain) === failed.sequence ? [enqueue(domain, failed.task, true)] : [],
      )
      await Promise.all(retries)
    },
    flush,
  }
}

export const buildRepositoryBackup = (snapshot: SettingsSnapshot): SettingsBackup =>
  buildSettingsBackup({ globalSetting: snapshot.global, chatSettings: snapshot.chat })
