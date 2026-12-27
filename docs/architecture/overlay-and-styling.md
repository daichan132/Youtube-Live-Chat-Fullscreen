# The overlay and iframe styling

The overlay combines a React panel over the fullscreen player with styles applied inside YouTube's chat iframe. Both use the current `ChatProfile`. This guide explains where those parts render, how placement works, and how styling is reversed when YouTube's iframe is returned.

For chat-source selection and session cleanup, see [Content runtime](content-runtime.md). For persistence and editing history, see [Settings, state, and storage](settings-and-state.md). The [iframe stylesheet guide](../../entrypoints/content/features/YTDLiveChatIframe/styles/README.md) describes individual CSS modules and YouTube surfaces.

## Rendering and ownership

The content session has two shadow roots:

- WXT creates `wxt-react-content` on `<body>` in [`createContentSession.tsx`](../../entrypoints/content/bootstrap/createContentSession.tsx). It hosts the React tree, state, and effects.
- [`PresentationLease.ts`](../../entrypoints/content/runtime/resources/PresentationLease.ts) creates `shadow-root-live-chat` on the current player. [`Content.tsx`](../../entrypoints/content/Content.tsx) portals the overlay into this root and the on/off switch into YouTube's player controls.

```text
wxt-react-content, on <body>              React tree, state and effects
├─ portal: shadow-root-live-chat          on the player
│  ├─ Settings iframe                     extension origin
│  └─ OverlayFrame                        position and size
│     ├─ Resize handles
│     ├─ Control rail
│     └─ ChatSurface                      clipping, hover, drag shield
│        └─ ChatViewport                  background, loading state
│           └─ Iframe carrier             the runtime moves YouTube's chat in here
└─ portal: on/off switch                  in YouTube's player controls
```

Content startup requests `content-scripts/content.css` through the extension's background asset handler and supplies its text to both shadow roots. WXT uses manual CSS injection; `PresentationLease` installs a local `<style>` instead of a resource link. No CSS fetch originates in the page, so its Service Worker and Connection Allowlist cannot reject the extension stylesheet. `PresentationLease` replaces the root when YouTube replaces the player and removes it during cleanup.

The host uses `transform: translateZ(0)` outside Firefox. As a result, fixed descendants such as the settings iframe use the player as their containing block on Chrome and the viewport on Firefox. Check both engines when changing that layout.

The player-sized frame boundary uses `overflow: clip`, so focus and pointer scrolling cannot shift its coordinate origin when external resize handles extend beyond the viewport.

- [OverlayFrame](../../entrypoints/content/overlay/OverlayFrame.tsx) owns position, size, handles and controls.
- [ChatSurface](../../entrypoints/content/overlay/ChatSurface.tsx) clips the chat, tracks hover and shields the iframe during a drag.
- [ChatViewport](../../entrypoints/content/overlay/ChatViewport.tsx) renders the background, loading state and iframe carrier. The runtime moves the selected iframe into that carrier, preserving the borrowed node. After 250 ms a speech bubble with three moving dots appears in the rail's opaque colors.

Use the layer constants in [`zIndex.ts`](../../shared/constants/zIndex.ts) for stacking. Keep `data-ylc-*` hooks synchronized with the [E2E page object](../../e2e/pages/ExtensionOverlay.ts) and browser inspection/capture scripts when changing the DOM.

### Control rail and resize handles

[The rail layout](../../entrypoints/content/overlay/controlRailLayout.ts) uses the measured controls to try the bottom, top, right and left sides in order. A transparent bridge keeps hover active across just the outside gap. If no side fits, keyboard focus can still reveal the rail and the outer handles can make room. The rail follows the panel during a gesture without changing the saved geometry.

[Resize handles](../../entrypoints/content/overlay/ResizeHandles.tsx) cover 24 px along an edge or 24 × 24 px at a corner. Only 2 px overlap the chat, leaving native controls reachable 3 px inside. The other 22 px sit outside the chat. Visible controls and menus take priority over these handles.

[Overlay interaction](../../entrypoints/content/overlay/useOverlayInteraction.ts) combines hover, focus, gestures, idle state and settings visibility. Keep the controls visible during a drag or resize. Visible keyboard focus or an open placement menu holds the controls and chat on screen. Returning focus to the settings button after a pointer click allows normal hiding until the first key press.

Only auto-hide mode hints that the chat viewport will change opacity. Always-visible presets leave layer allocation to the browser, including after switching from Transparent back to Standard. The [idle preset test](../../e2e/scenarios/chat/presetIdle.fixture.spec.ts) checks the painted message with the player controls hidden for both live and replay chat.

The first activity after idle schedules a frame to reveal chat. Continued activity only updates the timestamp used by the pending one-second idle timer.

Use the opaque chat hues for the rail. If the chat ink fails 3:1 contrast at rest or on hover, use whichever of black and white has stronger minimum contrast. Buttons have their own focus rings. Tooltips and placement use the interface theme, and forced colors use system colors. The rail sets its own language and direction without changing YouTube's documents.

### Editor and window focus

[`useChatActivity`](../../entrypoints/content/overlay/useChatActivity.ts) follows the carrier, iframe, document and body once for both editor focus and purchase visibility. Replacing a body detaches both subscriptions before the new ones start. Focus clears immediately. An existing offer can stay open through loading in the same document or an inaccessible payment navigation in the same iframe.

[Chat input focus](../../entrypoints/content/overlay/observeChatInputFocus.ts) observes enabled native editors without reading their drafts. A focused editor keeps chat visible after hover ends and keeps the header and input expanded in always-visible messages-only mode. Leaving the editor restores ordinary idle behavior. The same observer serves both decisions. Editing leaves movement controls and purchase sizing alone.

Focus events select the active element and its ancestors for observation. This catches changes to editability and removal without a blur event. New rows elsewhere in the chat do not trigger focus checks. A separate observer watches for replacement of the document body.

On reload, replacement, removal or unmount, release the old document's listeners and pending frame. If Firefox revokes a destroyed document, skip unreadable wrappers, release parent-window listeners and bind to the next accessible document. Menu and tooltip listeners must also ignore queued events from a revoked document.

[Document focus](../../entrypoints/content/hooks/watchYouTubeUI/useDocumentFocus.ts) reads `document.hasFocus()` on window focus, blur and visibility changes. It samples once more on the next animation frame because Firefox can report a transient blur during transfer into the chat iframe. A genuinely unfocused window keeps chat visible. Event bursts share a frame and cleanup cancels it.

### Placement menu

The movement pad keeps physical left and right positions across languages. Labels retain the locale's direction. Width and height have separate pairs of buttons. The close action comes first in the keyboard order and returns focus to the trigger. Keep the menu inside the player and scroll overflowing actions.

- **Adjustment.** Each press moves or resizes by 10 px. Hold the pointer, Space or Enter for 350 ms to repeat every 80 ms. Do not add a click after a repeated press. Stop on departure, cancellation, loss of focus or visibility, dismissal or unmount. Close never repeats.
- **Limits.** Use the same fitted candidate for availability and commit. Reaching a limit disables the button and stops repetition. Native blur when a button becomes disabled leaves the panel open.
- **Position.** During button adjustments keep the menu's opening position and painted height limit so repeated presses reach the same target. Dragging, resizing directly, changing the viewport or reopening the menu reanchors it.
- **Restore.** Capture geometry and pinned intent on each open. Restore only that domain, fitted to the current viewport.

[Menu dismissal](../../entrypoints/content/overlay/useOverlayMenuDismiss.ts) listens for outside presses in the parent and attached chat documents only while open. Let the native action proceed. Drag and resize controls belong to placement. Leaving the rail by keyboard preserves the new focus target. Opening settings or changing settings readiness clears the menu. Release listeners on close, document replacement and unmount.

### Tooltip behavior

Show localized help after 500 ms of continuous hover or immediately on `:focus-visible`. The control already exposes its accessible name and description, so hide the visual copy from assistive technology. Center the tooltip 6 px below the rail, flip it above at the bottom edge and keep an 8 px horizontal inset. Remeasure on layout, viewport, translation and font-size changes.

- [Hover tracking](../../entrypoints/content/overlay/useOverlayTooltipHover.ts) follows the pointer across the trigger, gap and tooltip. Convert chat coordinates to the owner's painted space. Use `pointer-events: none` so underlying video and chat controls receive clicks. Leaving the region, switching icons, opening placement or starting a gesture clears pending help.
- Keyboard focus takes precedence over hover. A pointer press clears keyboard help even on an already focused button. A key press can enable it again without another focus event.
- [Escape dismissal](../../entrypoints/content/overlay/useOverlayTooltipDismiss.ts) lasts until the hover trigger or keyboard focus changes. Pointer departure cannot revive dismissed keyboard help. Let native controls and IME composition handle Escape first. Preserve editor focus and draft. Observe only the owner and accessible chat documents while help is visible. Release listeners on replacement, dismissal and unmount.

## Geometry and input

[`useOverlayGeometry.ts`](../../entrypoints/content/overlay/useOverlayGeometry.ts) renders stored geometry against the current player size. Current settings store player-relative ratios and a `pinned` flag; legacy pixel settings are converted after a usable player rectangle is available. Size limits and conversion functions live in [`chatGeometry.ts`](../../shared/settings/chatGeometry.ts). Rendering and commits also pass through [`fitGeometryToViewport.ts`](../../shared/settings/fitGeometryToViewport.ts), which clamps position and size while preserving the 240 × 180 px minimum. Players smaller than that minimum can still overflow.

Drag and resize share [`usePointerSession.ts`](../../entrypoints/content/overlay/usePointerSession.ts):

1. A primary-button pointerdown starts one session. `data-ylc-resize-direction` on the handle selects resizing; the drag button starts movement.
2. Pointer movement updates an in-memory pixel draft, coalesced to animation frames. Resize calculations preserve the opposite edge before fitting the result to the available space.
3. Pointerup derives the final layout from the release coordinates and commits once as pinned geometry.
4. Escape, pointer cancellation, window blur, or unmount cancels the draft without saving it. Capture loss alone leaves the gesture active.

Capture move, release and cancellation on the window so a host-page handler below it cannot swallow the final commit. Unexpected `lostpointercapture` leaves the draft and listeners active. Remove the listeners before releasing capture on completion.

[Resize geometry](../../entrypoints/content/overlay/resizeGeometry.ts) uses the shared `PixelChatGeometry` type. Constrain the requested size to the player-relative limits and the space from the opposite edge before deriving the left or top coordinate. This keeps the opposite edge fixed at the limit and avoids a jump on release. Single-edge handles ignore perpendicular motion. Corners resize both dimensions.

Manual dragging, resizing and placement adjustments can reach every player edge. When a drag handle sits outside the chat, moving the pointer to the player edge brings the chat flush with that edge. A final movement step can be shorter than 10 px. Pinned layouts retain edge alignment after saving and reloading. The 10 px inset applies only to unpinned automatic placement.

The drag button's arrow-key controls and the placement menu move the panel in 10 px steps. The menu also resizes in 10 px steps. These actions commit pinned geometry and do not run during a pointer gesture or while settings are open.

Automatic placement applies only to unpinned geometry while no gesture or draft is active. [`collectPlayerObstacles.ts`](../../entrypoints/content/platform/youtube/collectPlayerObstacles.ts) measures captions, controls, menus, the end screen, and the settings area. [`autoSafeArea.ts`](../../entrypoints/content/overlay/autoSafeArea.ts) compares the current placement with corner candidates and moves only when its overlap and improvement thresholds are met.

[`playerObstacleSources`](../../entrypoints/content/platform/youtube/selectorCatalog.ts) pairs measurement probes with their observation boundaries, and the [automatic placement test](../../e2e/scenarios/overlay/automaticPlacement.fixture.spec.ts) shows a menu and a hidden caption appearing under the chat.

[Automatic placement](../../entrypoints/content/overlay/useAutomaticOverlayPlacement.ts) observes obstacles and their visibility boundaries, including parents. It measures at most once per animation frame, skips unrelated playback updates and avoids re-rendering for unchanged rectangles. Player or chat geometry changes also trigger a decision. A successful move or pin stops obstacle observation while player measurement continues. Keep measurement, legacy migration and placement in order in `useOverlayGeometry` and separate from chat-runtime reconciliation.

The observer can reuse candidate elements for text, style and player state updates. It measures their current visibility and bounds on each scheduled frame. Each selector depends only on a descendant's own classes. Changing a descendant's class or adding or removing an element discards the candidates even when a frame is already queued. If a new selector depends on an ancestor or another attribute, update both the observer and the invalidation check.

## Settings previews and committed styles

The [settings controls](settings-controls.md) own the editable draft. [useSettingsStylePreview](../../entrypoints/settings/useSettingsStylePreview.ts) sends that profile from the settings iframe to [SettingsFrame](../../entrypoints/content/settings/SettingsFrame.tsx) once per animation frame.

The receiver checks the message source, allowed origin, and profile schema. The preview is transient and remains visible until the matching Storage commit arrives, so an earlier save cannot overwrite a later gesture. Closing or reloading the settings frame clears it. Committed settings converge through Storage; see [Settings, state, and storage](settings-and-state.md) for ordering and failure behavior.

[`Content`](../../entrypoints/content/Content.tsx) forwards every effective profile to the runtime. The portal view subscribes to the runtime view and theme. The overlay frame reads idle visibility, the viewport reads background and blur, and the loading bubble and controls share a color palette. Font and spacing previews can therefore reach the iframe without rendering the whole overlay.

### Applying a profile

The effective profile reaches [`ResourceReconciler.ts`](../../entrypoints/content/runtime/ResourceReconciler.ts), which applies it to a usable chat document:

1. [`compileStylePatch.ts`](../../entrypoints/content/style/compileStylePatch.ts) converts appearance settings into document/body properties and a font selection.
2. [`applyStylePatch.ts`](../../entrypoints/content/style/applyStylePatch.ts) writes those properties and delegates font loading to [`fontLoader.ts`](../../entrypoints/content/style/fontLoader.ts).
3. [`styles/index.ts`](../../entrypoints/content/features/YTDLiveChatIframe/styles/index.ts) combines the ordered CSS modules on the first usable chat attachment and reuses that text for later attachments. [`iframeInitializer.ts`](../../entrypoints/content/features/YTDLiveChatIframe/utils/iframeInitializer.ts) injects the stylesheet once per document using a marker attribute.

`prepareChatProfile` compiles the effective profile on first use and keeps just the latest immutable patch. A new settings or preview profile starts fresh. In YouTube-default mode each application reads the current membership color and recompiles if the resolved color changes or disappears. The prepared profile holds no references to chat documents.

For each root or body, the writer remembers the requested property values and the resulting inline style. An unchanged prepared patch can skip the property comparison when the inline style still matches. A new element, an edited style or changed settings trigger a comparison that accounts for browser serialization and `!important` priorities. Mutable patches are compared with a copy of the previous values.

The compiler owns color, spacing, font size, display flags, and blur values. YouTube's default membership color is read only when that mode is selected; custom colors compile directly from the profile. Font requests accept only names allowed by [`fontFamilyPolicy.ts`](../../shared/utils/fontFamilyPolicy.ts).

Keep [iframe CSS modules](../../entrypoints/content/features/YTDLiveChatIframe/styles/README.md) self-contained and ordered, without CSS `@import` or cascade layers. The separate font-loader stylesheet can use an absolute Google Fonts import. Hiding the iframe or its ancestors can throttle updates. Limit direct `display: none` in those modules to YouTube's native close control and user-hidden polls, pins and regular viewer messages.

[MemberFilter](../../entrypoints/content/runtime/resources/MemberFilter.ts) watches new rows and late handle updates as soon as filtering is enabled, even before any member posts. It marks only direct text rows in the item list and keeps member, owner and moderator rows, paid messages and membership events. Matching composer and row @handles exempt the viewer. Display names alone are ambiguous. Keep handles local to the document observer and out of storage and logs. Detach disconnects observation and clears the row markers.

When a batch only adds or removes text rows in one message list, the filter checks the new rows still in that list. A mixed batch, a recycled row or a change to the author label's ID triggers a fresh composer check. If the viewer handle changed, the filter updates all direct text rows.

### Text and chat surfaces

Ordinary text-message typography applies the configured size directly to the renderer, content, message, author chip/name and timestamp. Native child-level sizes must not prevent slider previews or saved settings from reaching the visible text; their line height follows the selected size rather than a fixed native pixel height. These overrides require the extension body class and do not target paid cards or purchase controls. Typography browser checks measure the actual message, author, timestamp and link, not only the renderer or CSS variable.

The configured font family starts on `html`. YouTube can set its own family on the body, chat renderer, text message renderer and timestamp. While the extension body class is present, [frame.css](../../entrypoints/content/features/YTDLiveChatIframe/styles/frame.css) and [message-layout.css](../../entrypoints/content/features/YTDLiveChatIframe/styles/message-layout.css) restore inheritance at those four points. Removing the class restores YouTube's typography. The browser tests check the message, link, author and timestamp when selecting and resetting a font, leaving fullscreen and [switching live chat frames](../../e2e/scenarios/session/chatSource.fixture.spec.ts).

Message spacing also targets ordinary direct children of `#items` so native list-row margins cannot mask the selected gap. Banner rows retain their separate zero-margin rule. The [settings test](../../e2e/scenarios/settings/changesInChat.fixture.spec.ts) checks the space between the rows of a list that is built like YouTube's, as well as the saved value.

The React background and iframe document use `backdrop-filter`. Never apply `filter: blur(...)` to the iframe host, which would blur the chat text. The iframe body and inner surfaces use the configured backdrop value; the stylesheet guide explains surface tinting and cascade order.

The attached iframe owns the chat viewport even before a purchase begins. Under the extension body class, `frame.css` clears `yt-live-chat-app`'s native minimum width and height so a small overlay can reach the native composer and purchase entry. Removing the class restores YouTube's minimums. The message scroller uses a thin, secondary-color scrollbar and contains vertical overscroll; reaching either end must not scroll the outer YouTube page.

Text links in ordinary chat messages and viewer-engagement message copy use an opaque blue calculated by [`linkColor.ts`](../../entrypoints/content/style/linkColor.ts), plus an underline and wrapping for long URLs. The calculation compares contrast over the configured background composited against black and white video extremes, choosing the blue with the better worst-case result. Fully transparent backgrounds use the configured text's light/dark direction. Neither arbitrary partial opacity nor full transparency guarantees a minimum contrast over every moving video frame. Button-shaped anchors, native paid-card color pairs, and outer purchase pages retain their own colors.

Collapsed pinned comments draw their overflow ellipsis on the text renderer's `#content` block. Theme that block with the configured primary text color as well as its message children; otherwise YouTube's native block color remains visible in the ellipsis. Keep this rule inside the pinned banner and collapsed-renderer boundary so normal messages and author badge color pairs retain their own styles. Chromium can retain the old marker pixels after a color update. On the first styled profile application and primary text color changes, `applyStylePatch` calls [`refreshPinnedMessageEllipsis.ts`](../../entrypoints/content/style/refreshPinnedMessageEllipsis.ts) to temporarily switch only those blocks to clipping, flush layout, and restore their inline value and priority synchronously. Repeated unchanged profiles and background-only changes do not run this refresh; there is no message observer, timer, panel resize, or text replacement.

### Native purchases

The overlay and `ChatChromeLease` share one [purchase observer](../../entrypoints/content/chat/shared/chatPurchaseActivity.ts) per chat body. Each subscription tracks its own open state. Subscriptions with the same prior state share a visibility check for each delivery. The last unsubscribe releases the observer and transition listeners.

Inline monetization offers use the profile's neutral surface and text colors, including the Super Sticker preview's close/return controls and the membership gift quantity selector. Enabled Text quantity actions use a transparent resting fill and the configured interaction tint on hover or visible keyboard focus, so YouTube's opposite light/dark hover fill cannot conflict with the custom text. Preserve Filled, Tonal and disabled button pairs, colored purchase cards, artwork, and paired sticker-backstory colors. Scope these rules to the borrowed chat document; outer membership and payment dialogs keep YouTube's native palette.

The legacy and revamped Super Chat amount inputs, heading, metadata and purchase disclaimers follow the profile at their explicit native boundaries. Validation errors, over-limit counters and disabled purchase actions retain native semantics. Neutral purchase links use the readable link color and an underline. Super Sticker preview headers and enabled pack-navigation icons follow the profile; never recolor arbitrary pack SVGs, price chips or paid artwork. Gift offers release desktop negative section margins and include header padding in their width so quantity actions remain inside narrow frames.

Native purchase menus and offers remain in fullscreen. The iframe purchase observer keeps chat visible and prevents chat-only chrome from collapsing or blurring a purchase input while the native picker, offer, or an in-progress offer spinner is visible. Retained hidden panels and initial chat loading do not count as a purchase. A temporary minimum panel size of 360 × 480 CSS pixels is bounded by the player viewport; closing the native UI restores the saved geometry without writing settings. Extension move and resize controls pause until the native UI closes so the transient layout cannot accidentally become the saved layout. Purchase surfaces scroll within smaller viewports. The observer releases with its document, including reload/replacement and borrowed-iframe restoration. Both the overlay activity observer and chrome lease rebind when the same document gains or replaces its body without an iframe load event, releasing the previous body's observers and presentation state. Only an already-open flow in the same iframe and document can continue through a replacement body's native loading spinner; initial loading and loading in another document or iframe remain inactive.

Buy Jewels is also an active purchase surface, identified by its visible `pdp-view-model` rather than the gift catalog. Its engagement-panel header uses the configured neutral foreground. The options, terms and checkout footer share a viewport-bounded scroll area; native minimum column widths and nested height caps are released only inside that panel. An 8px scrollport inset and native focus-target margins keep keyboard-focused checkout controls fully visible, including Firefox's partially visible focus boundary. Native price-card and checkout-button color pairs remain unchanged. Gift announcement author and message wrappers use the configured foreground while explicit semantic runs and gift artwork retain their native colors.

The selected native purchase page, including live-chat donation amount selection, scrolls within `#panel-pages`; the floating product picker instead has its own viewport cap and scroll area. Both use thin, secondary-color scrollbars with transparent tracks and contain overscroll. Keep overflow visible on ordinary and restricted-participation input boundaries while the picker is open, since clipping their short input page would hide the menu. During that state only, place the input boundary above the native chat header so a picker overlapping the header remains clickable in a very short viewport. Retained hidden purchase pages must not change the resting input page's overflow. The native input page is a sibling of the selected offer inside these pages, rather than an extra footer reserved below it. Release fixed sticker-pack heights and gift-offer inner scroll caps only while their purchase page is selected, leaving one outer vertical scroller. Native focus targets have an 8px reveal margin. Only `[live-chat]` donation pickers activate the inline purchase hold; non-chat donation dialogs are excluded, and donation card/action color pairs remain native. Restore the donation container's base-background/primary-text pair explicitly because shared transparent chat tokens otherwise clear its action-panel fill; wrap suggested amounts within narrow live-chat cards. Attribute-qualified purchase probes observe their tag and marker changes so hiding the root or removing `[live-chat]` releases the hold.

YouTube owns all purchase, join, send, price-selection and confirmation actions. The extension does not cancel or replay these clicks, replace the Membership entry with a new-tab redirect, or automatically leave fullscreen. The native fullscreen control remains available to the user. Firefox can give Escape to the browser's fullscreen controller even while an extension menu is focused; the regular borrowed-iframe restoration runs on that exit. Closing the placement menu with its toggle or close button keeps fullscreen. Pre-confirmation verification does not establish payment completion or server-side billing outcomes.

### Polls and pins

The **Show Polls and Pinned Messages** switch under **Chat Elements** defaults to on. Turning it off adds `ylc-hide-polls-and-pins` to the styled chat body. Scoped CSS hides the action panel containing a viewer poll and banners containing a pinned text message or poll results, including cards inserted later. Other banners, ordinary messages and purchase controls remain available. Turning the switch back on or returning a borrowed iframe removes the class. YouTube retains the cards and their state.

Viewer poll cards float over messages and share the support picker's minimum-opacity surface. Theme question/choice labels, neutral controls and result-bar fills within the poll boundary. After answering or closing a poll, YouTube uses a separate `yt-live-chat-banner-poll-renderer` with `yt-live-chat-banner-poll-choice` results. Its collapsed summary, expanded question/results and overflow-menu SVGs follow the configured primary text color; expanded metadata follows the secondary color. The banner retains its existing surface. YouTube continues to own percentage widths, selected/disabled state and voting; styling must not alter those values or submit an action.

## Restoring a borrowed iframe

Before styling a borrowed document, [`iframeAttachment.ts`](../../entrypoints/content/features/YTDLiveChatIframe/utils/iframeAttachment.ts) captures its original presentation through [`borrowedIframeStyleSnapshot.ts`](../../entrypoints/content/features/YTDLiveChatIframe/utils/borrowedIframeStyleSnapshot.ts). That module owns the inline properties, their priorities, the body's backdrop filters, and any existing custom-font style. Attachment still owns when each document is captured and restored. Release restores those values and removes extension classes, measurement variables, injected styles, and event fallbacks. Unrelated YouTube styles remain untouched. Managed iframes are removed on release.

When adding a property, update [`YLC_DOCUMENT_STYLE_PROPERTIES`](../../entrypoints/content/style/chatStyleProperties.ts) and the snapshot/restore code as needed. A property absent from the snapshot can remain in YouTube's native chat after release. Keep shared body classes and marker names in [`styleContract.ts`](../../entrypoints/content/features/YTDLiveChatIframe/constants/styleContract.ts).

### Chat-only transitions

Chat-only mode collapses the header and input through [`ChatChromeLease.ts`](../../entrypoints/content/runtime/resources/ChatChromeLease.ts). The lease resolves the visible elements once per update and reads both heights before writing either target. These measurements and the transition classes establish the animation's start height. Preserve header overflow outside chat-only mode so YouTube's chat-mode menu remains visible.

[`readChatLayout`](../../entrypoints/content/chat/shared/chatChromeVisibility.ts) checks each shared ancestor once during a synchronous layout read. It discards those results before presentation changes. The first visible input panel takes precedence over top-level fallback inputs in document order. Native purchase visibility checks opacity independently so that a transparent offer cannot hold the chat open.

When chat-only chrome is collapsed, the renderer leaves 12 px at both vertical edges, outside its native content pages and message scroller. On hover, each edge with a rendered header or input animates to zero padding over the same 260 ms as that native chrome; a replay without an input keeps its bottom inset, and a headerless replay keeps both. `ChatChromeLease` measures which edges have chrome and owns their padding targets separately from temporary measurement classes, so measurement does not switch padding or box sizing. The `chat-only-mode` class keeps border-box sizing throughout hover. Chat-only presentation is owned by the currently visible native message list, independent of page names, IDs or selection classes. Hiding, removing or replacing that content releases measurements, padding and transition state; reappearance acquires the visible content and measures its current chrome. Native class/style/hidden/ARIA/inert changes on content or chrome ancestors and transition settlement invalidate that ownership. Changes within the same visible chat remeasure only its chrome, preserving the existing expand/collapse animation. Ordinary message updates do not trigger content visibility scans. Purchase UI uses the full viewport, and exiting chat-only mode or releasing the document removes the padding targets and mode class.

Padding belongs to the renderer itself: current YouTube nests the outer `#contents` below `#content-pages` and `#chat-messages`, while another `#contents` absolutely positions the message scroller. Message spacing and the outer iframe size stay unchanged. The ticker has no additional top margin.

During chrome transitions, `ChatScrollAnchor` keeps bottom followers at the latest message and preserves a history reader's visible row at the same iframe coordinate, within the native scroll bounds. It captures only a DOM reference and geometry, never message text. `ChatChromeLease` owns the end of both the transition and the compensation: from 310 ms on it checks whether the edges still move, because a busy browser paints the first frame late, and stops at the latest after 2 seconds, since a page that is not painted never finishes its transitions. Compensation yields immediately to wheel, touch, pointer or scroll-navigation keys, including the native jump-to-latest button. Native purchase UI, gestures, document replacement and release stop it. Temporary `overflow-anchor` and `scroll-behavior` overrides are restored with their original inline priorities; newer native writes are preserved. While a transition keeps a bottom follower at the latest message, a temporary body class hides the native `#show-more` control to prevent native resize detection from flashing it. History readers retain the control; cancellation, manual input and release remove the class, and synchronous measurement does not own it. Ordinary message arrival remains owned by YouTube.

## Visual language

The popup, settings and overlay share typography, theme variables and the `.ylc-visually-hidden` utility in [controls.css](../../shared/styles/controls.css). Keep descriptions and live-region attributes on the controls that own them.

- The [popup](../../entrypoints/popup/main.css) and [settings](../../entrypoints/settings/main.css) share [form controls](../../shared/styles/forms.css). Settings adds [panel and preset styles](../../entrypoints/settings/panel.css) and [color picker styles](../../entrypoints/settings/color-picker.css) in the `components` layer.
- The [content stylesheet](../../entrypoints/content/content.css) adds the [overlay rail and placement controls](../../entrypoints/content/overlay/controls.css). Its Tailwind scan excludes the settings components because they render in the separate settings document.

### Shared design choices

- **Blue means on, selected or the main action.** Everything else is an indigo-tinted neutral. Apply buttons, reset, grips and bins stay neutral until they are pointed at, so the current state is the only thing that stands out.
- **Names at the start, controls at the end.** The popup's controls share one column and the settings editors share one width, so names and controls can each be scanned in a straight line.
- **One job, one look.** The theme choices and the settings tabs are the same groove with the current choice raised out of it. Fields, selects and buttons are filled shapes without an outline; their chevrons and labels say what they do, hover deepens the fill, and keyboard focus adds a 2px outline. Switches are flat tracks whose thumb position repeats what their color says.
- **Space instead of lines.** Settings that belong together sit on one card on the panel's canvas, under the name of their group. The popup's only line separates the settings from the links.
- **Corners follow size.** Panels, cards, controls and small parts step down through the `--ylc-radius-*` values; the chat itself uses `rounded-chat` from [`tokens.css`](../../shared/styles/tokens.css), which stays small enough for native controls to be reached 3 px inside the corner.

The popup starts with the switch most people open it for. The whole card is that switch's label, and its picture shows a player with the chat in it only while the chat is on. The picture is decorative and gives its room to the name at widths up to 399 px. The support links follow the settings as quiet icons with visible labels.

## Accessible extension controls

Popup and settings controls follow the [Digital Agency accessibility guidance](https://design.digital.go.jp/dads/guidance/accessibility/) and [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/accessibility) for legibility, recognizable actions, keyboard operation, and adapting to the available space. Apply their principles to this browser extension rather than copying a native platform's visual style.

Aim for 4.5:1 contrast for text and 3:1 for control cues, chevrons and focus indicators. Use `--ylc-icon-quiet` for secondary icons, `--ylc-accent-text` on soft accent fills and opaque `--ylc-focus-ring` in both themes. Keep native text editing behavior and distinguish keyboard focus from selection.

- Keep visible labels for theme choices, backup actions and links. Grow columns to fit whole words before breaking them. Use `word-break: keep-all` for Korean and `auto-phrase` for Japanese where supported. Stack editors in narrow layouts and keep switch labels clickable.
- Coarse pointers get targets at least 44 CSS pixels across. Destructive actions use a red and white pair with readable contrast in both themes.
- In forced colors, preserve the values shown in swatches, preset samples and the picker. Use system colors for surrounding controls and focus rings. Add borders to fill-only buttons in forced colors or increased contrast. Keep switch states and range tracks distinguishable.

`--ylc-font-family` in [`controls.css`](../../shared/styles/controls.css) is the one interface typeface. Buttons, inputs and selects inherit it explicitly, because browsers otherwise draw them in a font of their own. Dialogs mounted on `<body>` set it again, because Chrome gives the `<body>` of extension pages its own font.

[mountExtensionPage](../../shared/runtime/mountExtensionPage.tsx) synchronizes each extension document's `lang` and `dir` with its selected locale, including body portals. YouTube retains its own attributes. Language options identify their own language and keep the same order across locales.

The save-failure notice has its own theme, language and direction in both popup/settings and the standalone compact content surface. It uses opaque error colors and a keyboard-visible Retry action independent of custom chat colors or OS appearance. Retry remains visible and busy while persistence is pending, then clears only after success; a failed retry leaves the error available. The backup confirmation gives its apply action a filled primary treatment next to Cancel and keeps Export apart from that decision. The import result shows a check mark or, after a failure, an alert icon and an error border in addition to its text.

## Verification

Use focused tests for the behavior being changed. The browser tests have a folder for each topic, and the comment at the top of each file names the faster tests that cover the rest.

| Change | Start with |
| --- | --- |
| Geometry and pointer cancellation | [Resize calculations](../../entrypoints/content/overlay/resizeGeometry.unit.spec.ts), [geometry](../../entrypoints/content/overlay/useOverlayGeometry.dom.spec.ts), [pointer sessions](../../entrypoints/content/overlay/usePointerSession.dom.spec.tsx) and [moving and resizing](../../e2e/scenarios/overlay/moveAndResize.fixture.spec.ts) |
| Automatic placement | [Safe area](../../entrypoints/content/overlay/autoSafeArea.unit.spec.ts) and [player obstacles](../../e2e/scenarios/overlay/automaticPlacement.fixture.spec.ts) |
| Hover and keyboard interactions | [Visibility](../../entrypoints/content/overlay/useOverlayInteraction.dom.spec.ts), [controls](../../e2e/scenarios/overlay/controls.fixture.spec.ts), [help](../../e2e/scenarios/overlay/controlHelp.fixture.spec.ts), [placement menu](../../e2e/scenarios/overlay/placementMenu.fixture.spec.ts) and [idle state](../../e2e/scenarios/chat/idle.fixture.spec.ts) |
| Contrast, touch, focus or forced colors | [Accessibility](../../e2e/scenarios/accessibility/) |
| Settings or live previews | [Settings controls and tests](settings-controls.md#verification) |
| Typography and wrapping across languages | [Popup scenarios](../../e2e/scenarios/popup/popup.fixture.spec.ts) |
| Compiled styles, cascade or restoration | [Style compiler](../../entrypoints/content/style/compileStylePatch.unit.spec.ts), [iframe styles](../../entrypoints/content/features/YTDLiveChatIframe/styles/iframe.dom.spec.ts) and [iframe attachment](../../entrypoints/content/features/YTDLiveChatIframe/utils/iframeAttachment.dom.spec.ts) |

`yarn verify:pinned-ellipsis` runs the production style applicator against the native truncation rule and compares glyph pixels with a fresh reference for each color. Computed color alone cannot detect Chromium's stale marker paint.

Detailed inspection and screenshot capture share the [geometry reader](../../scripts/verify/overlay-state-reader.mjs). [Anonymous inspection](../maintainers/verification-browser.md#状態確認) reads a smaller set of DOM markers and omits the page URL and geometry.

Required checks are described in [Testing contracts](../testing/contracts.md). Interaction changes need real pointer/keyboard input, and compositor changes such as blur need pixel review in the affected browser; see [Browser verification](../maintainers/verification-browser.md).
