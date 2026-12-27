# Settings controls and presets

[The settings page](../../entrypoints/settings/main.tsx) mounts [the settings panel](../../entrypoints/content/features/YTDLiveChatSetting/components/YTDLiveChatSetting.tsx) in an extension iframe over the player. It has its own Jotai store. A continuous edit updates a draft, previews it [in the chat](overlay-and-styling.md#settings-previews-and-committed-styles), then commits one change when the gesture ends. See [history commands](../../entrypoints/content/features/YTDLiveChatSetting/styleHistoryCommands.ts) and [settings and state](settings-and-state.md) for undo, storage and external updates.

## Panel, tabs and focus

The panel leaves 12 px around the viewport edges. The header and footer stay visible while the body scrolls. The preferred body height is `clamp(380px, 64dvh, 560px)` and it can shrink further. [Panel styles](../../entrypoints/settings/panel.css) adapt to two different measurements.

| Available space | Adjustment |
| --- | --- |
| Viewport height up to 500 px | Reduce header padding. |
| Panel width up to 440 px | Hide decorative tab icons to make room for translations. |
| Panel width up to 400 px | Move history and close actions above the two equal-width tabs. |
| Panel width up to 360 px | Stack field labels and editors. Keep each switch and its label together. |

- **Tabs.** Arrow keys follow the displayed direction. Home and End select the first and last tabs. Selection follows focus. Leave modified keys and IME composition alone. The tabpanel uses `tabIndex={-1}` to keep Firefox from adding a Tab stop on the scroll container.
- **Scrolling.** Each tab remembers its own position while the panel is mounted. Sticky shadows mark edges with hidden content, using scroll-state queries or scroll-driven animations where available. They ignore pointer input and sit below popovers. Scroll padding keeps focus rings clear of the shadows.
- **Help.** Undo, Redo and Close show their accessible names below the button after 500 ms of hover or immediately on keyboard focus. The wrapper allows a disabled button to show help. Keep taps on touch devices free of hover help.
- **Dismissal.** The same primary pointer must press and release on the backdrop. Releasing a text selection there leaves the dialog open. Escape closes the innermost active control first. Keep visible close actions because Firefox may take Escape for [fullscreen exit](https://developer.mozilla.org/en-US/docs/Web/API/Fullscreen_API/Guide#getting_out_of_fullscreen_mode) before the page receives it.

## Appearance controls

Keep Blur beside Background Color because it softens the video behind the chat. Chat-Only Mode depends on Show When Idle and sits below it.

### Color and font popovers

Both triggers include the displayed value in their accessible name. Each trigger and its popup form one focus region. Listen for outside presses only while open. Leaving the region closes the popup without stealing focus. Escape in the region closes it and returns focus to the trigger. [Visibility scrolling](../../entrypoints/content/features/YTDLiveChatSetting/components/YLCChangeItems/useEnsureSettingPanelVisibility.ts) keeps the trigger and editor in view, reducing margins when space is short. It respects reduced motion.

[SettingColorPicker](../../entrypoints/content/features/YTDLiveChatSetting/components/YLCChangeItems/SettingColorPicker.tsx) explicitly focuses the trigger on open, including in browsers where clicking a button leaves it unfocused. The trigger describes the RGBA value and refers to the open dialog with `aria-controls`. The dialog identifies the field being edited. Align it to the inline end and keep color values and axes left-to-right. The English slider labels use `lang="en"`. Closing the picker also finishes an active gesture.

[ColorControls](../../entrypoints/content/features/YTDLiveChatSetting/components/YLCChangeItems/ColorControls.tsx) keeps hue, saturation, brightness and alpha while editing. This preserves the chosen hue when the color temporarily becomes gray or black. Previews and storage use RGBA. An external change such as Undo updates the controls without emitting another edit. Pointer capture keeps a drag active outside the track. Arrow keys move by 5% of the axis range.

[Color picker styles](../../entrypoints/settings/color-picker.css) use the space between the settings header and footer. In short panels the color plane moves beside the tracks. The numbers show hue in degrees and opacity as a percentage. Pressing a number keeps the current control focused. The usual 12 px tracks have 32 px hit areas, expanding to 44 px for touch. The alpha track and the button share the theme's checkerboard. Keyboard focus draws an outline and a black-and-white pointer edge. Forced colors preserve the gradients and edited colors while the surrounding card uses system colors.

[FontFamilyInput](../../entrypoints/content/features/YTDLiveChatSetting/components/YLCChangeItems/FontFamilyInput.tsx) keeps focus in the combobox and identifies the active option with `aria-activedescendant`.

- Opening the list or resizing the panel shows the active row with neighboring samples where space permits. The check marks the saved choice. The highlighted row is the one Enter would select.
- [Search](../../shared/utils/fontFamilySearch.ts) ranks families for the extension's display language after Default. It accepts family names, localized aliases, full-width letters and language names in the UI language, English or the language itself. A language can precede a style, as in `Japanese serif`. Changing languages keeps the [canonical family name](../../shared/utils/fontFamilyPolicy.ts) and undo history intact.
- [Sample groups](../../shared/utils/fontSamples.ts) pair each script with the families checked for its letters. Other families keep their own script. The same family can have several samples and always keeps its option ID. Browsing the [local sheet](../../entrypoints/settings/font-samples.webp) needs no font downloads.
- After changing families, sample characters or their order, run `node scripts/render-font-samples.mjs` with Playwright Chromium installed. This [maintainer script](../../scripts/render-font-samples.mjs) requests only the sample characters from Google Fonts and checks for fallback glyphs. Builds use the checked-in image.
- Arrow keys scroll the options list. A stationary pointer must not take over the selection as options scroll past it.
- Report the result count through one live region. With no results, keep the empty message, remove the listbox relationship and ignore Enter. Selecting Default explicitly restores the default font. Confirming IME input must leave the saved font and history alone.
- Selection returns focus to the trigger. Shift+Tab to the trigger keeps the list open. Tab from search continues to Text Size, skipping the list itself.

### Range sliders

[Number sliders](../../entrypoints/content/features/YTDLiveChatSetting/components/YLCChangeItems/YLCNumberSlider.tsx) use a native range for text size, text shadow, blur and message spacing. The current value and unit are always in `aria-valuetext`. A visual bubble follows the thumb only while dragging or holding an adjustment key. It ignores pointer input, stays out of the accessibility tree and disappears on release, cancellation or blur. Use the native thumb anchor where available and a direction-aware position elsewhere.

Text shadow scales the opacity of two layers on ordinary messages and author names. The endpoints 0% and 100% correspond to the former off and on values. Presets also store the strength. Paid cards and controls retain their own styles.

## Presets

[The presets tab](../../entrypoints/content/features/YTDLiveChatSetting/components/PresetContent.tsx) shows the reorder handle, a sample, the name, Apply or current status, and Delete. At viewport widths up to 424 px the sample gives its space to the name. Narrow touch layouts move actions to a second row with Delete last. The add action follows the final card.

- **Preview.** [PresetSample](../../entrypoints/content/features/YTDLiveChatSetting/components/PresetContent/PresetSample.tsx) renders three decorative messages over the same scene as the popup. It shows the preset's colors, size, spacing and name/avatar visibility. The dark corner makes transparency visible. Keep the sample's colors in forced-color mode and use the same sample during reordering.
- **Names.** Built-in names are plain text. Custom names can be edited. A native title exposes the full name. Only a successful local add focuses and selects the new name.
- **Current state.** Compare the complete effective appearance and display profile, excluding geometry and names. Edits, Undo and external changes can update several matching rows at once. Each matching row shows a check and localized status with `aria-pressed` on its action. The action's name starts with the visible label followed by the preset name. Applying a match preserves focus and history. Keep the keyboard outline distinct from the accent border. Forced colors use Highlight/HighlightText for selection and ButtonFace/ButtonText for the action.
- **Deletion.** Built-in and custom presets use the same confirmation. Show the actual name or localized untitled fallback in the accessible description. Keep the heading and actions visible with 12 px of vertical clearance. The description scrolls by keyboard for long names. Cancel and Escape return focus to the delete trigger and keep the stored presets.

### Reordering

[usePresetReorder](../../entrypoints/content/features/YTDLiveChatSetting/components/PresetContent/usePresetReorder.ts) gives each gesture its own listeners, capture and scroll frame. Pointer and keyboard input share an in-memory order, preview and announcements. Only the active gesture can change or confirm that order. Save on confirmation and keep focus on the handle after a drop.

1. Start pointer dragging after 6 px of vertical motion. A press alone never starts edge scrolling. Capture on the stationary container or list so moving the row keeps capture. A floating preview follows the pointer and a dashed placeholder marks the target.
2. Cancel on Escape, blur, pointer cancellation, lost capture, unmount or an external order change. For a keyboard move, check focus in a microtask so React can refocus the moving handle. If focus really left, keep it on the new control. Ignore callbacks from an older gesture. After cancellation, Escape in a name field belongs to editing again.
3. Compare the ordered IDs by value. The tab creates a fresh array on render. The same sequence needs no state update, while a new external sequence replaces a stale preview.

## Verification

| Change | Start with |
| --- | --- |
| Layout, focus, tabs or dismissal | [Window tests](../../e2e/scenarios/settings/window.fixture.spec.ts) and [accessibility tests](../../e2e/scenarios/accessibility/) |
| Picker geometry, opacity, Tab or font search | [Picker tests](../../e2e/scenarios/settings/pickers.fixture.spec.ts) |
| Gesture, saved value or live preview | [Slider tests](../../e2e/scenarios/settings/sliders.fixture.spec.ts) and [changes in chat](../../e2e/scenarios/settings/changesInChat.fixture.spec.ts) |
| Adding, applying or reordering presets | [Connected list test](../../entrypoints/content/features/YTDLiveChatSetting/components/PresetContent/AddPresetItem.dom.spec.tsx), [synchronization tests](../../entrypoints/content/features/YTDLiveChatSetting/components/PresetContent/usePresetReorderSynchronization.dom.spec.tsx) and [preset scenarios](../../e2e/scenarios/settings/presets.fixture.spec.ts) |
