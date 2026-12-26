# Engineering YouTube Live Chat Fullscreen

The extension overlays YouTube's own chat on the fullscreen player. The main engineering challenge is returning that chat intact when YouTube replaces the player, changes video without reloading, or switches between live and replay.

WXT handles extension builds and browser integration. React renders the interface, Jotai holds each context's state, TypeScript describes runtime and settings models, and Tailwind CSS styles the extension UI. A small background handler serves allowlisted packaged locale and stylesheet assets; page and chat state stay in their owning contexts.

For local setup and verification, start with [Contributing](../CONTRIBUTING.md).

## Entrypoints

| Entrypoint | Responsibility |
| --- | --- |
| [Content script](../entrypoints/content/index.tsx) | Starts and disposes sessions on supported YouTube video pages |
| [Toolbar popup](../entrypoints/popup/main.tsx) | Provides the extension's popup controls |
| [Settings page](../entrypoints/settings/main.tsx) | Renders `settings.html` inside an extension iframe over the player |
| [Background handler](../entrypoints/background.ts) | Delivers packaged locale and CSS assets to the extension |

## Find a focused test

Pick the row that matches the observed behavior. Start with one failing example, then check the [required gates](../CONTRIBUTING.md#verify-your-change) for the full diff. Browser examples use local pages and need [Playwright Chromium](../CONTRIBUTING.md#run-a-development-build).

| What changed | Start reading here | First check from the repository root |
| --- | --- | --- |
| A new video keeps the old session | [Page transitions](../entrypoints/content/bootstrap/ContentBootstrap.ts) | `yarn e2e e2e/scenarios/session/navigation.fixture.spec.ts` |
| Live, replay or pending chat is misidentified | [Source decision](../entrypoints/content/runtime/resolveChatDecision.ts) | `yarn test:core entrypoints/content/runtime/resolveChatDecision.unit.spec.ts` |
| No chat or missing controls | [YouTube probes](../entrypoints/content/platform/youtube/selectorCatalog.ts) | `yarn e2e e2e/scenarios/session/noChat.fixture.spec.ts` |
| A borrowed chat reloads or disappears on exit | [Iframe ownership](../entrypoints/content/runtime/resources/ChatIframeLease.ts) | `yarn e2e e2e/scenarios/session/borrowedChat.fixture.spec.ts` |
| Dragging or resizing | [Panel geometry](../entrypoints/content/overlay/useOverlayGeometry.ts) | `yarn e2e e2e/scenarios/overlay/moveAndResize.fixture.spec.ts` |
| Chat appearance | [Style compiler](../entrypoints/content/style/compileStylePatch.ts) and [iframe CSS](../entrypoints/content/features/YTDLiveChatIframe/styles/README.md) | `yarn e2e e2e/scenarios/chat/appearance.fixture.spec.ts` |
| A setting reverts or fails to reach another tab | [Storage](../shared/settings/repository.ts) | `yarn test:dom shared/runtime/persistenceRecovery.dom.spec.ts` |
| Previewing a change in chat | [Settings frame](../entrypoints/content/settings/SettingsFrame.tsx) | `yarn e2e e2e/scenarios/settings/changesInChat.fixture.spec.ts` |
| Importing or exporting a backup | [Backup format](../shared/settings/backup.ts) and [popup](../entrypoints/popup/components/DataTransfer.tsx) | `yarn e2e e2e/scenarios/popup/backup.fixture.spec.ts` |
| UI language or direction | [Translation sources](../shared/i18n/assets/) and [generation](architecture/i18n.md) | `yarn locales:check` |
| Production CSS or locale loading | [Asset handler](../shared/runtime/serveExtensionAsset.ts) | `yarn verify:asset-delivery` |
| Settings frame embedding | [Frame policy](../config/packagePolicy.ts) and [manifest](../wxt.config.ts) | `yarn verify:settings-embedding` |
| Manifest or ZIP contents | [Package contract](testing/contracts.md#package-contract) | `yarn test:package` |
| Browser diagnostics | [Overlay inspector](../scripts/verify/inspect-overlay.mjs) | `yarn verify:overlay-cli` |
| Test reporting or skips | [Playwright reporters](../e2e/reporters/) | `yarn test:contracts tests/contracts/canary-summary.contract.spec.ts` |

## Content lifecycle

The content runtime observes YouTube, decides whether chat is usable, and applies reversible page changes. The main one borrows YouTube's own chat for the overlay and returns it to its place:

<p align="center">
  <img src="assets/illustrations/trip.en.webp" alt="Same chat, out and back. On the left, YouTube's page with an empty outline where chat was: its place is kept. On the right, the fullscreen overlay with that chat over the video. One arrow says borrow, the other return." width="840" />
</p>

Read the implementation in this order:

1. [ContentBootstrap](../entrypoints/content/bootstrap/ContentBootstrap.ts) accepts `/watch`, direct `/live/<videoId>`, and channel `/live` entries.
2. [createContentSession](../entrypoints/content/bootstrap/createContentSession.tsx) and [SessionScope](../entrypoints/content/bootstrap/SessionScope.ts) own one React/runtime session and its cleanup.
3. The [YouTube adapter](../entrypoints/content/platform/youtube/) collects page evidence and DOM targets. Compatibility selectors belong in its `selectorCatalog.ts`.
4. [resolveChatDecision](../entrypoints/content/runtime/resolveChatDecision.ts) and [runtimeModel](../entrypoints/content/runtime/runtimeModel.ts) turn that evidence into a plan without changing the DOM.
5. [ChatRuntime](../entrypoints/content/runtime/ChatRuntime.ts), [ResourceReconciler](../entrypoints/content/runtime/ResourceReconciler.ts), and [resource leases](../entrypoints/content/runtime/resources/) apply the plan and reverse their changes on release.

A generation identifies the current video, player, and fullscreen root. Deferred work from an older generation cannot change the new page. Borrowed chat iframes are restored before another is acquired; extension-created iframes are removed. Retry and recovery attempts are bounded.

Returning the same iframe matters because its URL can lag behind its live state. YouTube can change videos without replacing the chat document or updating the iframe's continuation URL. Reloading that URL while moving the chat could bring back an earlier video's chat. The [borrowed chat test](../e2e/scenarios/session/borrowedChat.fixture.spec.ts) shows that the page inside survives fullscreen, back and forth, also where its URL is still that of the previous video.

Live streams prefer native live chat and can fall back to an extension-created live iframe. Archives require a playable native replay iframe. Videos without usable chat keep the normal player without an overlay.

Route handling, source selection, restoration, and failure behavior are detailed in [Content runtime](architecture/content-runtime.md).

## Settings and presentation

The popup, content script, and settings page have independent stores. They share committed preferences through `browser.storage.local`, split into enabled, theme, appearance, geometry, and locale domains. Writes in one domain do not carry stale values from another. Conflicting writes within one domain use last-write-wins.

The settings iframe sends transient style previews through `window.postMessage`. The receiver checks the expected window, exact origin, and payload schema. The YouTube parent origin must equal `https://www.youtube.com`; wildcard target origins are not used. Committed preferences still converge through Storage.

The extension's manifest CSP restricts every frame ancestor to the extension itself or exact `https://www.youtube.com`. This protects the storage-writing settings UI from embedding by unrelated sites, including Firefox MV2 where the resource list cannot scope a public resource to one origin. An allowed YouTube iframe inside a hostile top-level page does not bypass this restriction. Only packaged scripts are permitted and embedded objects are disabled.

This separation lets a color or size slider update the chat while it is being dragged, then save once when the gesture finishes. Save ordering also affects what the viewer sees: an earlier gesture's delayed save must not make the next preview snap back. [`SettingsFrame.tsx`](../entrypoints/content/settings/SettingsFrame.tsx) retains the final preview until its matching committed value arrives.

Choose a guide by the area you are changing.

- [Settings and state](architecture/settings-and-state.md) covers startup compatibility, write ordering, backups, and save failures.
- [Settings controls](architecture/settings-controls.md) covers the panel, pickers, sliders, and preset interactions.
- [Overlay and iframe styling](architecture/overlay-and-styling.md) covers chat geometry, controls, CSS ownership, and restoration.
- [Internationalization](architecture/i18n.md) covers authored translations, generated assets, and language loading.

The popup links to the current browser’s store review page, the other browser’s store listing, and the GitHub repository. The settings panel also offers compact review, GitHub, and donation links in its footer. These links open external pages; starring and reviewing are user actions on those sites.

## Browser scenarios

The deterministic scenarios run the extension against synthetic YouTube pages. You can reproduce a fullscreen transition without finding a live stream or depending on today's YouTube layout. For example, the [borrowed chat test](../e2e/scenarios/session/borrowedChat.fixture.spec.ts) checks that YouTube gets its iframe back in its place and with its styles, while the [navigation test](../e2e/scenarios/session/navigation.fixture.spec.ts) follows a channel to its next stream at the same address.

The [typed scenario tools](../e2e/support/youtubeScenario/) keep page construction separate from each test's actions and assertions. See [Contributing](../CONTRIBUTING.md#try-a-focused-test) for a single-scenario command. Real-YouTube canaries separately check compatibility with the current site.

## Verification and release

Run `yarn verify` for code, configuration, or dependency changes. Additional browser and package checks depend on the change; [Testing contracts](testing/contracts.md) explains which checks to run and where new tests belong.

Production packages request only `storage`, inject content scripts only on `https://www.youtube.com/*`, and exclude test files and fixtures. Chrome scopes public resources to the same HTTPS origin. Firefox MV2 exposes only the settings page through its resource list. Package checks enforce those rules and the exact extension-page CSP in both manifest formats. [Production browser checks](testing/contracts.md#connection-policy-regression) exercise asset delivery and frame embedding offline. Diagnostic reports exclude URLs, video IDs, chat text, usernames, and other user-specific content.

Release candidates and store submission use separate manual workflows. Publication verifies the candidate's hashes and submits the same ZIPs without rebuilding. See the [maintainer guide](maintainers/README.md) for real-browser verification and release procedures.
