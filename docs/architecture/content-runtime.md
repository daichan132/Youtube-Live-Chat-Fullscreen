# The content runtime

*Part of the architecture set: [overview](../engineering.md) · [Settings, state, and storage](./settings-and-state.md) · [The overlay and iframe styling](./overlay-and-styling.md) · [Internationalization](./i18n.md) — see the [documentation index](../README.md).*

The content script is injected into HTTPS `www.youtube.com` pages but creates the application runtime only on a supported video surface. Supported entry URLs are `/watch`, direct `/live/<videoId>`, and channel live entries such as `/@name/live`, `/channel/<id>/live`, `/c/<name>/live`, `/user/<name>/live`, and legacy `/<name>/live` URLs. One content session owns one React tree and one `ChatRuntimeImpl`; leaving those surfaces disposes the complete session.

## What this owns

This subsystem owns:

- lazy route gating and content-session creation in `bootstrap/`;
- YouTube URL, player, selector, and chat-source compatibility in `platform/youtube/` and the focused helpers under `utils/`;
- pure decisions and plans in `resolveChatDecision.ts` and `runtimeModel.ts`;
- the DOM/timer driver in `ChatRuntime.ts`;
- reversible page mutations in the four leases under `runtime/resources/`;
- bounded in-memory diagnostics under `diagnostics/`.

Overlay geometry and pointer interaction run separately in `overlay/`. Settings storage is also independent: the runtime receives only an effective `ChatProfile` from React. The background handler serves only allowlisted packaged assets; it does not coordinate chat state or own any session resources.

While the overlay is mounted, React treats a trusted primary `click` on a native chat control or trigger as the user's intent to return to native chat, and persists YLC as disabled. Native buttons generate that same activation for a left click, Enter, and Space; right/middle clicks and cancelled pointer presses do not disable YLC. Programmatic clicks used by archive recovery are ignored. The capture listener observes the action without cancelling or replaying it and is removed when the overlay unmounts.

## Route and bootstrap lifecycle

`getYouTubeContentSurface(href)` is the route authority. It rejects non-YouTube origins and returns a stable activation key for:

| URL shape | Route | Initial video identity |
| --- | --- | --- |
| `/watch?v=<id>` | `watch` | query parameter, or pending when absent |
| `/live/<id>` | `live` | path segment |
| `/@name/live`, `/channel/<id>/live`, `/c/<name>/live`, `/user/<name>/live`, `/<name>/live` | `live` | initially unknown |

A channel live entry is valid before YouTube has resolved the current stream. `getCurrentYouTubeVideoId()` then collects candidates from the player API, watch surface attributes, and native chat iframe URLs. It accepts the identity only when exactly one candidate remains, preventing a stale SPA subtree from selecting the wrong video.

YouTube can redirect a handle entry to a legacy channel name while retaining `/live`. Those names use the same identity resolution and session lifecycle; reserved platform paths such as `/feed/live` or incomplete `/channel/live` are not channel entries.

`entrypoints/content/index.tsx` owns the bootstrap and forwards two signals:

- committed `navigation.currententrychange`, or WXT `wxt:locationchange` polling when the Navigation API is unavailable;
- YouTube `yt-navigate-finish`, which may retry a previously exhausted channel-live activation after the page has populated its player.

The Navigation API's `navigate` event precedes the URL change and may be cancelled. WXT forwards that early destination and remembers it even when cancelled, so bootstrap observes committed entries instead; cancelling and later retrying the same destination does not dispose or strand the current session. The fallback reads the current URL after WXT detects a change.

The active runtime separately uses `navigate` for a reversible resource handoff: when the destination changes the activation key, it synchronously returns a borrowed native iframe before the source URL becomes stale. YouTube caches and reuses that iframe across videos; discarding it after commit would leave its native panel empty. This early handoff does not activate a destination, stop the session, or change its generation. If navigation is cancelled, the next scheduled observation can borrow the same iframe again. Same-video and already-cancelled events leave it attached. The content scope owns and removes the listener.

`ContentBootstrap` creates no session on unsupported pages. Session construction is normalized through a promise so synchronous and asynchronous failures enter the same bounded retry sequence: initial attempt, 250 ms, then 1 second. After exhaustion it reports only a sanitized route-level failure and remains stopped until the surface changes or a completed navigation explicitly retries it.

An activation token prevents a session that finishes after navigation from being installed. A stale constructed session is disposed immediately. When leaving a supported surface or disposing the bootstrap, the active session reference is cleared before disposal, so a cleanup error cannot prevent a later activation.

Session creation tracks the React root before rendering because WXT inserts the shadow host before calling `onMount`. If mount fails, the session attempts to remove the partially inserted UI and independently releases the root, chat runtime, and settings runtime while preserving the original startup error. Cleanup failures do not prevent the remaining owners from being released.

The content-script context lives for the page, while content sessions can be destroyed and recreated when navigating away from and back to video surfaces. Session creation passes WXT a context view that tracks the UI's invalidation subscriptions. Session cleanup unregisters those callbacks, including after a failed mount, so the page's abort signal cannot retain removed shadow trees. Invalidating the parent context still removes an active UI and disposes its runtime through the same cleanup path.

[`createContentSession`](../../entrypoints/content/bootstrap/createContentSession.tsx) shares one request for the packaged stylesheet per content-script context. A failed or invalid response clears the entry so the next activation can retry. Each activation creates its own UI, runtime, and subscriptions.

## One reconcile pass

```text
page signal
  → one animation-frame reconciliation
  → collect observation (serializable evidence + live DOM targets)
  → establish or replace the generation scope
  → resolve a chat decision
  → transition the pure runtime model into a semantic plan
  → reconcile reversible resource leases
  → publish the small React view
```

`PageObservation` is split into two parts:

- `evidence`: serializable route, video, fullscreen, mode, availability, capabilities, source kind, and probe IDs;
- `targets`: live DOM references required by leases.

DOM nodes never enter diagnostic reports or pure model transitions.

Chat availability uses structural error renderers first. When both the normal chat renderer and its item list are ready, it does not read the accumulated message text: viewer posts are not evidence that chat is disabled. Loading documents without a ready item list retain the plain error-text fallback.

`chatDocument.ts` owns document access and `observeLiveChatDocument`. It keeps live tag collections in a weak map keyed by the current document or body. Availability, layout and purchase checks read the current entries on every pass. This picks up additions and removals before mutation delivery, including a new error beside a ready list. A replacement body gets its own collections. Live/archive classification belongs to `collectPageObservation`.

## Selectors and page observation

YouTube selectors used for runtime compatibility live in `platform/youtube/selectorCatalog.ts` as named probes. A probe has a stable diagnostic ID and an ordered fallback list. `queryFirstProbe` reports the first matched fallback; `queryAllProbes` deduplicates nodes found by multiple candidates.

[`collectPageObservation`](../../entrypoints/content/platform/youtube/collectPageObservation.ts) shares the route, player data, native hosts, and iframe candidates within one pass. Archive controls need a host for the current video. The next observation and any action after a page event read fresh evidence. For each iframe, the document, its URL and referrer, and the frame source must still match before the adapter can reuse parsed URL data. The host and declared video attributes remain live.

[`chatControls.ts`](../../entrypoints/content/platform/youtube/chatControls.ts) locates the sidebar slots, right controls and player roots once per observation. It queries ID and class roots separately and scans each outermost player subtree once, including any nested right controls. YouTube can retain several roots during navigation. Candidates follow the catalog's fallback order and diagnostic IDs, with document order as the tie breaker within each fallback. Check visibility, disabled state and the current host again before acting.

Compatibility fingerprints identify each probe using its catalog ID followed by the candidate suffix. A live-time or live-badge probe is separate evidence and cannot stand in for a missing player probe. Fingerprint code derives these IDs from the catalog rather than maintaining broader prefix strings.

Native panel state, click targets, current-video host lookup, and restoration use the same catalog. `closestProbe` chooses the nearest matching ancestor across all candidates; watch-state checks retain per-variant searches so a stale flexy surface does not hide a current grid surface. Borrowed iframe restoration reuses the adapter's current-host lookup instead of maintaining a second host selector.

The catalog also defines observer boundaries. Active-state selectors and observer selectors are intentionally different when a class can be removed:

- live detection uses `.ytp-time-display.ytp-live` and `.ytp-live-badge.ytp-live-badge-is-livehead`;
- mutation wake-up uses stable `.ytp-time-display` and `.ytp-live-badge` boundaries, so removing the active class still triggers reconciliation.

The runtime MutationObserver watches only attributes and subtrees capable of changing route, player, chat, or live/archive classification. Unrelated animation and text mutations are ignored.

For consecutive changes to the same target in a single observer callback, the runtime, layout and purchase observers check the target's ancestry once. Each record still contributes its added and removed nodes. The next callback checks ancestry afresh.

Auto-placement has its own player-scoped observer. It runs only while geometry is unpinned and reacts to changes at or inside caption, controls, menu, and end-screen obstacles, including `characterData` changes inside captions. It is not part of `ChatRuntime` reconciliation.

## Generation and scheduling

`ChatRuntimeImpl` has two scopes:

- `contentScope` is generation `0` and owns page-level listeners plus the coalescing animation frame;
- `sessionScope` is generation `N` and owns the runtime observer, retry timer, and iframe-load callbacks for one `{ videoId, player, fullscreenRoot }` identity.

Changing any identity component first applies the stop plan to current resources, disposes the old scope, and creates the next generation. Deferred callbacks compare their captured scope or generation against the current one and no-op after replacement.

Signals are coalesced into one animation frame. A retry can reconcile before an already-scheduled frame; when that observation changes the generation, it cancels an old observer-only frame, and callbacks from the disposed observer cannot schedule another. A page signal received during observation, including one coalesced into that frame, still gets its own reconciliation. Retry work uses `SessionScope`; there is no interval and no unbounded retry loop.

Archive open controls are toggles, so repeat activation is cooled down for two seconds per video. A different video's first request is not delayed by another video's cooldown; replacing the player or fullscreen root, or briefly navigating away and back, keeps the original video's cooldown. Expired timestamps are removed on the next open request; at most 16 recent video IDs are retained, and stopping the runtime clears them.

YouTube's `yt-page-data-updated` also schedules observation: updates inside the loaded chat document do not reach the top-document MutationObserver. Bursts share the same animation frame, and the content scope removes this listener on stop. The event is a wake-up signal; DOM and source evidence still determine the decision.

## Decision and model

`resolveChatDecision` produces one of four semantic outcomes:

- `inactive`: unsupported surface or not fullscreen;
- `pending`: the current page may expose chat but required evidence is incomplete;
- `available`: a live or archive source is usable;
- `unavailable`: the current video has no usable chat.

The evidence is checked in this order, and the first match wins:

| Evidence | Decision |
| --- | --- |
| Not a supported page, or not fullscreen | `inactive` |
| The video is not identified yet | `pending` |
| Chat is reported unavailable | `unavailable` |
| A native replay iframe is selected | `available`, borrowing the replay; `pending` until it is ready |
| A native live iframe is selected | `available`, borrowing the live chat |
| A managed live iframe is in use, or can be created for a live video | `available`, with the managed live chat |
| The archive panel can be opened, replay is still pending, or the video type is unknown | `pending` |
| None of these | `unavailable` |

`resolveChatDecision` does not read the extension switch. `transitionRuntimeModel` applies it afterwards and reports `inactive` while the extension is off.

Live streams prefer a native `live_chat` iframe and may fall back to a managed `https://www.youtube.com/live_chat?v=<id>` iframe. Archives use only a native playable `live_chat_replay` iframe because no equivalent standalone replay URL exists.

Chat source classification accepts only the exact `https://www.youtube.com` origin and `/live_chat` or `/live_chat_replay` pathname, including relative URLs resolved against the page origin. A chat-like string in another origin, path, query, or fragment is not a chat source. A loaded non-blank document takes precedence over `src`, and a missing or inaccessible document is rejected. An accessible `about:blank` document may use a trusted `src`; observed replay markers are a fallback only while both URLs are blank. Native iframe selection applies this same policy before matching video identity so an unrelated iframe cannot hide a valid chat source.

A managed live iframe is not itself proof that the player is still live. When the player no longer confirms live and YouTube exposes an archive open control, observation treats the managed iframe as superseded. The model releases that live lease, opens the archive panel, and waits for a playable replay iframe instead of keeping the ended live source active.

`resolveChatDecision` receives page evidence and a flag indicating whether the current observation has a chat iframe. An available decision contains only the video ID, mode and ownership. The type permits managed chat only for live streams. `ResourceReconciler` uses the same observation's targets to compare borrowed iframe identity. The lease factory builds the managed URL only when creating a new iframe.

`transitionRuntimeModel` converts the decision, enabled state and current lease snapshot into a `RuntimePlan`. The plan describes monitoring, presentation, chat, layout, retry and optional archive-panel opening. Each resource field supports `preserve`, which leaves that owner untouched for this pass.

Acquisition synchronizes presentation and layout once per observation. `settleRuntimeLeaseInitialization` updates the state and retry schedule using those targets. Only retry exhaustion requires another resource pass to release the iframe and clear the presentation. The runtime publishes the resulting view once. The iframe load listener retains the scope that registered it, so a late load from an earlier generation cannot reset the current retry schedule.

The five runtime statuses are `inactive`, `searching`, `active`, `recovering`, and `unavailable`. Loading is true only while searching or recovering.

The first initialization of each chat document also waits for YouTube's `#base-css` stylesheet. A complete DOM is insufficient: Firefox can expose a complete chat document with an empty native stylesheet after reparenting. Until CSS rules are available, the existing loading state hides the unstyled chat. A missing or empty same-origin base stylesheet in a complete document is requested once more by appending a `ylc-css-retry` fragment to its `href`. This changes Firefox's parsed-stylesheet cache key without changing the HTTP resource URL, origin, path or query. The native link and iframe are retained. The repair fragment stays for that document's lifetime, including native restoration: reverting it selects the previously cached empty stylesheet again. No extension stylesheet or listener is retained for this repair. Normal pending stylesheets are left alone, unreadable cross-origin CSSOM is accepted, and documents without this native link keep their existing behavior. Recovery uses the existing bounded runtime retry budget, without reloading the chat browsing context or interacting with purchase controls. Once initialized, that document is not re-gated during a purchase. Replacement documents undergo their own first-initialization check.

## Resource ownership

Four lease types own page mutations:

- `ChatIframeLease` borrows or creates one iframe and restores or removes it idempotently;
- `PresentationLease` owns the overlay Shadow Root and player-control switch host;
- `PlayerLayoutLease` owns fullscreen layout adjustments;
- `ChatChromeLease` owns presentation changes inside the chat document.

`ChatChromeLease` clears measurements from its previous header and input targets before adopting and measuring replacements. This applies to collapse, expansion, and observer-driven remeasurement, including a target replaced before its mutation callback runs. Expansion settling and release clear every measurement still owned by the lease.

Firefox can revoke DOM wrappers when an iframe document is destroyed during navigation. Chat-chrome, scroll-anchor, and overlay document cleanup release their observers and references without touching those unreadable nodes; the destroyed realm has already discarded its own timers and listeners. Detached nodes whose wrappers remain readable still receive normal style and listener restoration. Queued body-replacement callbacks also check that their document wrapper remains readable before accessing its body. A retired document must not prevent the next live, replay or no-chat session from reconciling.

Resource reconciliation uses a fixed order. An incompatible iframe is released before another is acquired. If a ready live or replay source uses the same borrowed iframe for the same video, its lease and original restoration snapshot remain in place while its diagnostic kind follows the source. On teardown, the chat iframe is restored before layout and presentation are removed.

Profile and chat-chrome updates wait until the lease is attached; selecting a native iframe does not authorize changing it before borrowing. Before applying a profile to a borrowed document, the reconciler captures that document's original styles even if its load event has not arrived. Capture remains once per document, so later profile changes and load notifications cannot replace the native snapshot with extension styles.

Revisiting a settled iframe leaves its attributes and presentation classes untouched. A changed inline style triggers a fresh application of the owned frame properties. The purchase check uses the browser's live tag collections for the native input and offer tags in the selector catalog. It checks the full selector and visibility on each candidate, so synchronous updates see recently added panels and attribute changes even before mutation delivery. Only an open purchase can continue through a loading indicator.

The chat-chrome lease and the overlay subscribe independently to the same `chatPurchaseActivity.ts` observer on the current chat body. The lease keeps a requested collapse pending while a purchase is open, then resumes the requested intent when the native UI closes. Its purchase-active body class is extension-owned and cleared on document replacement or release. The overlay tracks the current carrier document to keep presentation visible and temporarily fit purchase content without committing geometry. If the same frame becomes inaccessible or returns a revoked document after an open offer, its previous document observer is released while the presentation remains held until an accessible document returns or the frame is removed/replaced. This does not inspect or style a cross-origin payment destination. Neither subscriber activates a paid action or modifies native event routing.

The extension borrows YouTube's own chat iframe for the overlay and returns it afterwards:

<p align="center">
  <img src="../assets/illustrations/trip.en.webp" alt="Same chat, out and back. On the left, YouTube's page with an empty outline where chat was: its place is kept. On the right, the fullscreen overlay with that chat over the video. One arrow says borrow, the other return." width="840" />
</p>

| Lease state | Where the iframe is | What comes next |
| --- | --- | --- |
| `created` | Still in YouTube's page; nothing has moved | `attached`, or `released` if it is dropped before the move |
| `attached` | In the overlay, with a placeholder in the page and its native styles saved | `released` once it is back, or `restoring` when there is no free place to return to |
| `restoring` | Waiting for a free place in the page | `released` when a place becomes free or the iframe is discarded, as described below |
| `released` | Returned or discarded | Nothing; the lease is finished |

A managed iframe goes from `created` to `attached`, and is removed on release. It never enters `restoring`.

Borrowed iframe restoration tries, in order:

1. its captured placeholder;
2. its original parent and next sibling;
3. a current matching native chat host.

If YouTube replaced every target, restoration remains owned by the reconciler and is retried on later observations. When a connected iframe can be moved with `moveBefore`, it waits in a hidden, closed shadow tree outside the React carrier. This keeps its browsing context alive without exposing it to native iframe discovery; restoring, abandoning, stopping, and changing generations remove the parking host. Browsers without state-preserving moves fall back to a detached iframe, which can reload when reinserted. A borrowed lease released before attachment leaves YouTube's original iframe in place.

A native host already containing another chat iframe is not an available restore target; the extension leaves that iframe untouched and continues to own the waiting lease. An uninitialized native chatframe also occupies the slot, while unrelated iframes do not. If a newer iframe for the same video is active in the overlay, its temporarily empty native slot also stays reserved. The waiting iframe is restored when that slot becomes available, or discarded on session stop or generation change. Waiting retains the old document in memory for as long as monitoring continues. To bound repeated host replacements, only the newest pending restore is kept per video: if another borrowed iframe also has no free restore target, the previous waiting iframe is discarded, including any unsent draft in it. If that cleanup throws, the older lease remains tracked until recovery retries its release. A lease is never attached to a different video.

## Recovery and diagnostics

The extension-origin settings page is a web-accessible UI with permission to save preferences. Its manifest CSP permits framing only when every ancestor is either the extension itself or exact `https://www.youtube.com`; a `parentOrigin` query parameter does not authorize embedding. The policy is emitted as MV3 `extension_pages` and converted by WXT to the MV2 string for Firefox. See the [engineering verification notes](../engineering.md#verification-and-release) for the offline production-browser check.

Expected pending chat states use the model backoff:

```text
250 ms → 500 ms → 1 s → 2 s → 5 s (capped repetitions)
```

Each search or recovery cycle schedules at most 12 retry waits: the first four delays above, followed by eight 5-second waits. This limits scheduled waiting to 43.75 seconds, excluding observation work and animation-frame scheduling. Exhaustion releases runtime resources, hides the loading UI, and moves the view to `unavailable`. A new video/session identity or an explicit recovery starts a fresh budget.

An unexpected reconcile exception or synchronous resource-update exception from a profile, carrier, or interaction setter records `UNEXPECTED_RUNTIME_ERROR`, clears owned resources best-effort, resets the model and generation scope, and permits one recovery attempt. Requested profile, carrier, and interaction values remain available to the next generation. Successful setter calls do not reset the recovery budget, and a reentrant failure cannot make an outer reconcile appear successful. A second exception stops instead of looping.

Diagnostic reports contain the extension version, browser family, sanitized evidence, current state, lease summary, failure code, and a bounded trace. They exclude URLs, video IDs, chat text, user names, and other user-specific content.

The trace compares generation, page state, capabilities and ordered probe IDs with the preceding observation. For plan changes it compares only the fixed action names and the archive-open flag. Repeated successful initialization therefore leaves earlier diagnostic events in the trace. Retry and lease events are recorded separately.

## Teardown paths

- **Fullscreen exit or extension switch off:** release the iframe, layout, and presentation through the runtime plan. The content session remains available for a later toggle.
- **Video, player, or fullscreen-root replacement:** stop the current generation, dispose its scope, and continue reconciliation in a fresh generation.
- **Leaving every supported content surface:** `ContentBootstrap` invalidates activation and disposes the React/runtime session.
- **Extension invalidation or React unmount:** WXT cleanup removes the shadow UI and calls runtime disposal through the same ownership paths.

## Invariants and their tests

- At most one `ContentSession` exists, and only on a supported YouTube content surface. `ContentBootstrap.dom.spec.ts` and `youtubeSurface.unit.spec.ts` pin the route matrix and stale-activation disposal.
- Runtime timers, frames, observers, and listeners are scoped and disposed. `SessionScope.dom.spec.ts`, `ChatRuntime.dom.spec.ts`, and `ChatRuntimeRecovery.dom.spec.ts` pin cleanup and bounded recovery.
- An incompatible iframe is released before a different video or source is acquired. A ready live/replay transition on the same borrowed iframe retains its single lease and updates its kind. `runtimeModel.unit.spec.ts`, `ResourceReconcilerLease.dom.spec.ts`, and `ChatRuntime.dom.spec.ts` assert release, replacement, and same-iframe behavior.
- Borrowed YouTube DOM is restored rather than deleted. `iframeAttachment.dom.spec.ts` and the browser test [`borrowedChat`](../../e2e/scenarios/session/borrowedChat.fixture.spec.ts) pin exact slot restoration and native inline style values, including `!important` priorities and mixed border/outline longhands. The snapshot covers only owned properties, so unrelated inline declarations survive.
- Evidence is serializable and diagnostics omit video identity. Observation and sanitizer specs pin both boundaries; `runtimeDiagnosticsPrivacy.dom.spec.ts` exercises the public report with an active borrowed chat containing message text, a viewer name, and URLs.
- YouTube selector fallbacks have unique IDs and non-empty candidates. `selectorCatalog.dom.spec.ts` also pins stable live-state mutation boundaries.
- Channel live entries are exercised by unit tests of the URL, and by the browser test [`navigation`](../../e2e/scenarios/session/navigation.fixture.spec.ts), which covers initial activation and same-URL video replacement.
- Managed live chat transitioning to archive replay without a URL change is exercised by the browser test [`chatSource`](../../e2e/scenarios/session/chatSource.fixture.spec.ts).

These guarantees are tests and ownership structure, not a string-matching architecture script. `yarn verify` is the routine source gate; `yarn verify:release` adds production packages and browser layers.

## Where to change things

| Change | Primary location | Required companion work |
| --- | --- | --- |
| Support another YouTube entry URL | `youtubeSurface.ts` | bootstrap/unit tests and a deterministic fixture when behavior differs |
| Change a YouTube selector | the relevant probe in `selectorCatalog.ts` | observer boundary when the mutation must wake runtime; probe tests |
| Change player video identity | `playerVideoData.ts` / `getYouTubeVideoId.ts` | stale-SPA and channel-live tests |
| Add a chat source | `resolveChatDecision.ts` and runtime source types | lease creation/matching and release-before-acquire tests |
| Change a state’s overlay/switch behavior | `runtimeModel.ts` | `runtimeModel.unit.spec.ts` and portal/runtime tests |
| Add a page mutation | a scoped lease and `RuntimePlan` field | idempotent reverse operation and teardown-order tests |
| Change retry timing | bootstrap or runtime retry constants | fake-timer tests with explicitly controlled clock advancement |
| Add diagnostic data | sanitizer/report types | privacy tests; never add URL, video ID, or chat content |
| Add a Vitest spec | `*.unit.spec.ts`, `*.dom.spec.ts(x)`, or `*.contract.spec.ts` | choose the environment intentionally |
| Add a Playwright scenario | `*.fixture.spec.ts` or `*.canary.spec.ts` in `e2e/scenarios/` | local YouTube page, or real YouTube |

## Gotchas

- The first available reconcile can occur before React supplies the overlay carrier. Initialization may therefore enter `recovering`; `ChatViewport` closes the loop by calling `setOverlayContainer`.
- `initializeIframe` also requires a profile and a usable non-`about:blank` chat document. Failure is intentionally represented by `IFRAME_DOCUMENT_NOT_READY`.
- Observation stamps internal `data-ylc-observed-*` markers on chat nodes. Those attributes must stay outside the runtime observer filter to avoid self-triggered loops.
- `presentation: 'switch-only'` keeps only the switch presentation enabled; it must not retain an overlay root or iframe lease.
- Wall-clock archive-panel cooldown is separate from scope timers.
- A new selector should not be copied into helpers. Add or extend a catalog probe and reuse its query helpers.
