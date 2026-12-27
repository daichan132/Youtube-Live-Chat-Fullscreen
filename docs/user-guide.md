**English** · [日本語](translations/user-guide.ja.md) · [繁體中文](translations/user-guide.zh-TW.md)

# Watching with fullscreen chat

[Move or resize](#put-the-panel-where-it-fits) · [Transparent background](#make-the-background-transparent) · [Hide the input](#hide-the-input-until-you-type) · [Filter messages](#read-only-the-members-chat) · [Presets](#choose-a-preset) · [Backups](#back-up-or-move-settings) · [Chat missing?](troubleshooting.md)

## Open the overlay

1. Add YouTube Live Chat Fullscreen to [Chrome](https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd) or [Firefox](https://addons.mozilla.org/firefox/addon/youtube-live-chat-fullscreen/) on your computer.
2. Open a YouTube live stream or an archive with chat replay.
3. Click **Fullscreen** in the YouTube player. Chat appears over the video. Use the speech bubble at the bottom right to toggle chat. An underline means chat is on.

On a live stream, post with your YouTube account if the channel allows it. No separate account is needed. On a replay, the original messages follow the video as you skip ahead or rewind.

[Setup in three pictures](assets/illustrations/start.en.webp) · [Compare fullscreen with and without chat](assets/illustrations/together.en.webp)

<details>
<summary>See the message box on a live stream</summary>

![YouTube's live chat over a fullscreen stream, with an unsent draft in the input](store-assets/chrome-web-store/source/captures/default-chat.png)

<sub>Stream by Kazama Iroha / hololive. Viewer identities are blurred. The draft was never sent. [Sources and privacy](store-assets/chrome-web-store/README.md#sources-and-privacy)</sub>

</details>

## Put the panel where it fits

Hover over chat to reveal three buttons. They can appear below, above or beside the panel.

<p align="center">
  <img src="assets/illustrations/controls.en.webp" alt="The sliders open settings, the dotted handle moves chat and the arrows adjust position and size. Drag the edges to resize. The chat button is at the bottom right of the player." width="800" />
</p>

- **Move or resize.** [Drag the dotted handle](assets/illustrations/move.en.webp) to move chat away from a score or subtitles. Drag an edge or corner to resize. Press Esc before releasing to cancel.
- **Fine-tune the layout.** Choose **Adjust position and size** (four arrows) to move or resize in 10 px steps. With a keyboard, press Tab to reach the handle and use the arrow keys to move it.
- **Go back.** Before closing the adjustment panel, choose **Restore previous layout**. Each time you open the panel, it remembers your starting position and size.

The extension saves your layout relative to the player. It can move chat away from captions and controls automatically until you position or resize it yourself.

## Choose a reading style

The sliders icon next to chat is the **Open settings** button. You can also reach it with Tab. Changes appear on the video as you make them and save automatically when you finish.

### Make the background transparent

1. Hover over chat and click the [sliders icon](#put-the-panel-where-it-fits) to open settings.
2. Under **Colors**, open **Background Color**. Drag the bottom slider all the way left. The value next to the color should read **0%**.
3. Close the color picker and set **Blur** to **0**.

<p align="center">
  <img src="assets/guide/background-slider.webp" alt="The checkered slider below the rainbow bar is at the far left. The background color shows 0% opacity." width="246" />
  <img src="assets/guide/background-clear.webp" alt="With the background and blur gone, white messages with a text shadow sit directly over the curve of Earth." width="400" />
</p>

The [Transparent preset](#choose-a-preset) keeps a dark tint and blur. For clearer text on busy scenes, increase **Text Shadow** under **Text**.

### Hide the input until you type

In [chat settings](#choose-a-reading-style), turn on **Chat-Only Mode** under **Display**. If the switch is missing, turn on **Show When Idle** first. This keeps chat visible when the player controls fade.

The [header and input fold away](assets/guide/chat-only-idle.webp). Hover over live chat to [bring the input back](assets/guide/chat-only-hover.webp). To keep it visible, turn off **Chat-Only Mode**.

### Read only the members' chat

In [chat settings](#choose-a-reading-style) under **Chat Elements**, turn on **Show Members' Messages Only** to hide regular viewer messages. Members, the streamer and moderators stay visible. Your own messages stay visible when YouTube shows matching @handles. Super Chats, membership events and pinned messages are unaffected.

This filter is off by default. If the channel has no members, chat can look almost empty. Turn it off or leave fullscreen to see the full conversation.

<details>
<summary>Change fonts, colors, names, polls or pinned messages</summary>

[See which chat elements you can hide](assets/illustrations/filter.en.webp)

- **Text** lets you change the font, text size and message spacing. **Colors** lets you change text and member name colors.
- Open **Font** to compare samples. Fonts for your display language appear first. Search by name, language or style, such as `Japanese` or `Japanese serif`. Changing the display language updates the samples and suggestions without changing your saved font. Use the arrow keys to browse, Enter to select or Escape to cancel.
- Under **Chat Elements**, turn off **Show Usernames** or **Show Profile Pictures** to simplify ordinary messages. Paid messages still identify the sender.
- Turn off **Show Super Chat Bar** to hide the row of recent Super Chats. Turn off **Show Polls and Pinned Messages** to hide both together.

</details>

### Undo a style change

Use **Undo style change** or **Redo style change** at the top of settings. Outside text fields, Ctrl+Z (⌘Z on Mac) undoes a change. Add Shift to redo. This covers appearance, display options and applied presets. [Restore the layout separately](#put-the-panel-where-it-fits).

## Choose a preset

Open **Presets** in [chat settings](#choose-a-reading-style) and choose **Apply** next to a style. The panel stays in place.

[Compare all seven styles](assets/illustrations/style.en.webp) or select a name below to see a screenshot.

- [Standard](assets/guide/preset-standard.webp) — Full chat on a white background
- [Transparent](assets/guide/preset-transparent.webp) — Dark tint with a blurred view of the video
- [Chat Only](assets/guide/preset-chat-only.webp) — Messages on a light background, without names or pictures
- [Dark](assets/guide/preset-dark.webp) — Light text on a nearly opaque dark background
- [Large Text](assets/guide/preset-large-text.webp) — Larger text on a light background, without names or pictures
- [Compact](assets/guide/preset-compact.webp) — Smaller text and tighter spacing, without pictures
- [Colorful](assets/guide/preset-colorful.webp) — Bright green text on purple

**Chat Only**, **Large Text** and **Compact** also hide the Super Chat bar and turn on [Chat-Only Mode](#hide-the-input-until-you-type).

### Save a preset

Open **Presets** in [chat settings](#choose-a-reading-style), choose **Save Current Settings** and replace **Untitled** with a name like “Game night”. The preset saves your style and display options, including **Show When Idle**. Position and size are saved separately.

<sub>The [control diagram](assets/illustrations/README.md) and [style previews](assets/guide/README.md) use a sample video and fictional messages.</sub>

## Back up or move settings

1. Click the extension icon in the browser toolbar. Under **Backup**, choose **Export** to download a JSON file.
2. In the destination browser or profile, choose **Import**. In Firefox, choose **Import** again in the new tab.
3. Select the JSON file and check its name. To keep the current settings as a backup, choose **Export** on the confirmation screen. Select **Apply** to finish importing.

Import replaces the on/off setting, theme, chat appearance, presets, position and size. Language stays unchanged. The toolbar popup also lets you change **Language** and **Theme** (Light, Dark or Auto).

## When chat is unavailable

Regular videos and streams without playable chat stay in ordinary fullscreen. If YouTube has chat but the panel is missing, turn on **Fullscreen Chat** in the toolbar popup or [check the troubleshooting guide](troubleshooting.md).

## Privacy

Settings stay in this browser and do not sync automatically across browsers. The extension has no analytics or tracking and sends no viewing history or messages to the developer. Chat connects to YouTube. Some fonts load from Google Fonts.

[Back to the README](../README.md) · [Troubleshooting](troubleshooting.md) · [Browse the documentation](README.md)
