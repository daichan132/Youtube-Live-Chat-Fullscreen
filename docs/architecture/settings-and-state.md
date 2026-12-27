# Settings, state, and storage

*See also [overview](../engineering.md) · [content runtime](./content-runtime.md) · [settings controls](./settings-controls.md) · [overlay and styling](./overlay-and-styling.md) · [internationalization](./i18n.md).*

The popup, content script, and settings page each own a separate Jotai store and `SettingsRepository`. They converge through `browser.storage.local`; the background handler serves packaged assets only, and settings do not travel through runtime or tabs messages.

## Ownership in the code

| Responsibility | Module |
| --- | --- |
| Settings types and defaults | `shared/settings/model.ts`, `defaults.ts` |
| Numeric appearance bounds used by normalization and controls | `shared/settings/appearanceLimits.ts` |
| Domain/value mapping, Storage keys and envelope validation | `shared/settings/storageDomains.ts` |
| Startup and read-only compatibility decoding | `shared/settings/readSettingsSnapshot.ts` |
| Serialized writes, bounded retry, notifications and bulk import | `shared/settings/repository.ts` |
| Backup input validation and normalized output types | `shared/settings/backup.ts` |
| Connecting persistence to context-owned state | `shared/runtime/createAppRuntime.ts` |
| Committed settings, draft state and shared updates | `shared/state/atoms.ts` |
| Background, text color, blur and idle visibility | `shared/state/overlaySelectors.ts` |
| Editor controls, gestures, presets and history | `shared/state/profileSelectors.ts`, `commands.ts` |

Compatibility decoding does not belong in the interactive write queue. The repository keeps its queue implementation direct; this is not a generic persistence framework.

## Stored domains

Settings are split by write ownership rather than by screen or one broad snapshot.

| Key | Value | Primary writers |
| --- | --- | --- |
| `ylc-enabled` | Whether fullscreen chat is enabled | popup and content switch |
| `ylc-theme` | `light`, `dark`, or `system` | popup |
| `ylc-chat-appearance` | chat profile and custom/builtin preset list | settings page |
| `ylc-chat-geometry` | player-relative or legacy pixel geometry | content script |
| `ylc-locale` | selected runtime locale | popup/settings |

Each value uses `StoredEnvelope<T>`: `{ schemaVersion: 1, writerId: string, value: T }`. Envelope validation establishes only the envelope, not the domain value; domain-specific normalization remains necessary.

Separate domains prevent an unrelated stale field from riding along with an edit. Same-domain concurrent edits intentionally use last-write-wins. There is no field-level merge, compare-and-swap protocol, revision database or background coordinator.

The appearance flag `hideRegularMessages` defaults to false. It persists across videos and participates in custom presets, undo and version 2 backups. Built-in presets leave filtering off. Filtering does not depend on whether the channel offers memberships or a member has posted.

The appearance flag `showPollsAndPinnedMessages` defaults to true for existing installations and all built-in presets. Custom presets, undo history and version 2 backups carry it alongside the other chat element switches.

## Startup compatibility

Importing the domain definitions performs no Storage I/O, including on non-video pages. At startup the repository reads the five current keys and five compatibility keys in one `browser.storage.local.get` call. It consults extension-page localStorage for a legacy language only if the current locale is missing or invalid.

`repository.load()` delegates to a fail-closed, read-through compatibility lookup. Current domain keys take precedence over the previous global/chat envelopes, which take precedence over legacy Zustand and locale values. Defaults fill missing values. Text shadow is stored as a 0–100 strength; compatibility decoding maps the previous boolean false/true to 0/100 in profiles and custom presets. Startup does not rewrite those older values. Numeric edits and backup exports use the normalized strength.

A failed Storage API call aborts initialization. It is never interpreted as a missing key and cannot authorize fallback writes or deletion. Global/chat compatibility inputs are not rewritten or removed during startup.

Locale has one narrow exception: an extension page that can still read a legacy locale may copy that selection non-destructively into `ylc-locale`. The old value remains. This allows content scripts, which cannot access extension-page localStorage, to converge on the same language.

That automatic copy yields to any locale intent already made by the repository or received while the snapshot is loading. The Storage listener stays active during the read, and the copy checks its generation again when its queued write starts. A newer selection observed before the copy starts invalidates that copy.

## Writes and convergence

Each domain has an independent serialized queue. A write is attempted once, waits 400 ms after failure, and is attempted once more. An unresolved latest failure remains visible in `PersistenceStatus`, makes `flush()` reject, and can be retried explicitly.

A manual retry that is waiting for an import or an earlier write rechecks for a newer external commit before its first attempt. Regular new local edits still follow their normal queue order.

A newer local write or valid external committed event invalidates an obsolete failed retry for that domain. A local commit reads Storage back to converge on the final value, while its own Storage events are ignored. A local write can finish after an external commit, so the readback generation is captured after the write. Any new local intent or external event received while that readback is pending prevents the captured result from being applied.

An external event with an invalid domain value is ignored; it cannot replace the current value or cancel a valid pending retry. Enabled must be a boolean, theme one of its supported values, appearance and geometry objects, and locale a string. Partial objects and unknown locale strings still pass through compatibility normalization. A normal write's readback applies only a usable value. If a read returns an envelope with an unusable value and no newer local or valid external intent has superseded the write, persistence reports a retryable failure; an unavailable read remains best-effort. A valid external commit invalidates the old retry even when it precedes the invalid readback. An import with any unusable confirmed value reports a readback error rather than applying a partial snapshot. Compatibility reads still use the previous value as the fallback for an invalid stored theme.

One `browser.storage.local.onChanged` listener per repository processes changed domains in a fixed order. It compares the raw JSON envelopes before normalization and skips unchanged entries returned alongside a real edit. Object key order is irrelevant. A different writer ID, reordered presets or a change to an unknown field counts as a new commit.

Disposing a UI runtime removes its notifications but does not discard an in-flight save. The repository keeps its listener until pending loads, writes and imports finish, so a newer external commit can still cancel an older delayed retry. With no UI watchers or pending operations, it releases the listener.

Extension pages also track `pagehide` during asynchronous startup. If the page closes before initialization completes, a late runtime is disposed without mounting; a late startup failure does not render a fallback into the closed page.

Appearance and locale notifications carry an optional `SettingsCommitSource`. A read response is an own `readback` acknowledgement only when its envelope has this repository's writer ID; reading another writer's envelope is an `external` commit. Confirmed own imports use `import`. Notifications without a source are treated as external by the runtime. This metadata is in memory only; it does not change the stored envelope.

`flush()` waits for both domain tails and the reserved import barrier, rechecking when new work arrives. `createAppRuntime` applies repository notifications without echoing them to Storage.

## Editing state is not a save acknowledgement

Draft profile values, active gestures, undo history and redo history live only in memory. Previewing a gesture does not save settings. Committing an appearance change writes one appearance envelope; committing geometry writes only the geometry envelope.

The settings UI imports editor commands and field selectors directly. Keep these modules out of `shared/state/index.ts` because their top-level calls create atoms when the module loads. Video pages and the popup only need the shared updates. The overlay and editor use the same four presentation selectors, with value comparisons for colors that normalization recreates.

The settings UI's `styleHistoryCommands` adapter delegates profile and patch commits to the editor command atoms. Starting a different UI gesture first finishes the previous one. Patch and preset commits use the same history rules whether invoked by the UI or directly through the store.

The embedded settings page forwards its draft profile through a source- and origin-checked `postMessage` bridge. The content store holds it in `settingsPreviewStateAtom`, outside persistence and history, so the chat and overlay paint during a slider or color gesture. Preview messages are coalesced to one per animation frame. The final profile remains visible until its matching Storage value arrives; an earlier gesture's delayed save cannot roll it back. Closing, reloading, or removing the settings iframe clears the preview. Authoritative external appearance changes are forwarded by the settings store through the same channel.

The settings frame bridge accepts close and style-preview requests. Runtime status, retry, and diagnostic reports remain available through internal content-status extension messages for verification and maintenance.

A save readback equal to the current committed appearance is a no-op. It must not cancel a later draft or clear undo/redo history merely because that draft started before the earlier save finished. Equality is checked against committed settings, not against the draft.

An external preset-list-only change preserves the current profile reference and editing session. A genuinely different committed profile clears its conflicting draft/history. Geometry-only changes do not discard appearance history. A confirmed, non-superseded own import explicitly clears old history, including when the imported profile equals the committed profile.

A newer local language selection is not cancelled by an acknowledgement of an earlier own save. A genuine external language commit invalidates an older load even if its value is already rendered. Message-loading order is not inferred from value equality alone.

## Import and backup

Backup version 2 contains enabled/theme, profile, presets and geometry. Locale remains browser-local and is not exported. Version 1 imports still use the compatibility decoder.

On Firefox, the toolbar popup's Import link opens `popup.html?backup` in an extension tab. The tab owns file selection, confirmation and application because Firefox can close a toolbar popup while its native file picker is open. The tab shows the popup as a centered card and starts with focus on Import. Chrome keeps the inline popup flow. Opening the tab does not read a file or apply settings; both still require the existing user actions.

Legacy migration maps only `default1`–`default7` to built-in presets; custom entries require their own style object in `presetItemStyles`.
Duplicate legacy custom IDs receive a unique numeric suffix within the current ID length limit. IDs are trimmed before collision checks so they remain unique after normalization and reloading.

Both built-in and custom preset entries may be deleted after confirmation. Deleting a built-in removes its list entry, not its code-catalog profile. Persisted lists, including an empty list, are authoritative: reload and version-2 backup normalization must not restore deleted built-ins.

Verification profile patches initialize a missing appearance domain with the standard built-in preset list. Existing lists, including explicitly empty ones, remain unchanged.

The file UI rejects imports larger than 1 MiB before JSON parsing. Valid backups contain at most 100 custom presets. Version 1 backups also allow at most 107 raw legacy preset references (100 custom presets plus 7 built-ins), counting duplicate and unknown references. This limit is checked before migration allocates unique IDs, so a small duplicate-heavy file cannot cause quadratic migration work before confirmation. Oversized imports are rejected rather than truncated. Backup normalization returns complete `GlobalSettings` and `ChatSettings`.

Reading, confirmation and application use the shared modal's focus containment. The confirmation exposes a labelled dialog with its filename and explanation as its accessible description; progress and confirmation text also occupy a live status region. Cancellation, success and failure return focus to Import. Escape and outside clicks can cancel before application begins; they cannot dismiss an in-flight application. The existing normalization, import barrier and error-phase reporting remain authoritative.

An import synchronously reserves a barrier. It waits only for previously queued operations, writes the four imported domains with one `browser.storage.local.set` call, and reads those domains back together. Later interactive writes and imports wait behind that barrier so they cannot overtake the bulk write. The barrier never calls `flush()` on operations waiting for the barrier itself.

Confirmed domains are published through `watch` under local-sequence and external-generation guards. A newer local edit is not replaced by the imported value while it waits to save. The runtime does not apply the original input snapshot again after awaiting the repository, which would overwrite newer committed changes. Disposed runtimes ignore notifications.

After releasing the barrier, successful `replaceSettings` drains later queued work before resolving to the popup. The confirmation closes and the outcome is shown. A failure of the bulk operation does not block future writes. Imports are local ordering barriers, not cross-context locks or distributed transactions.

If the bulk write succeeds but confirmation cannot be read, the import reports an error without applying an unconfirmed snapshot. The Storage write is not rolled back; reloading reads the committed values. Do not describe every import error as leaving Storage unchanged.

## Failure behavior

| Failure | Result |
| --- | --- |
| Startup Storage read fails | initialization fails; popup/settings show a reload fallback |
| Interactive write fails once | one delayed retry |
| Interactive write fails twice | shared persistence notice offers Retry |
| A newer external value arrives | obsolete failed retry is invalidated and the committed value is applied |
| Import bulk write fails | no imported snapshot is applied; caller receives the error |
| Import confirmation read fails | caller receives the error; the successful write is not undone |
| Locale write fails | selected language remains visible locally with an unsaved-state notice |

Connected regression cases use the real repository, runtime and atoms with controlled Storage completion order: `settingsConvergence.dom.spec.ts`, `importOrdering.dom.spec.ts`, and `importCompletion.dom.spec.ts` under `shared/runtime/`. Source classification is covered by `shared/settings/commitSource.dom.spec.ts`. These describe intended behavior, not evidence of a particular test run.

## Non-goals

This subsystem does not provide cross-device synchronization, field-level conflict merging, unlimited retries, automatic removal of compatibility keys, or a persistent background worker solely to coordinate settings.
