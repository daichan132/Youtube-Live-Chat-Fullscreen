**English** · [日本語](translations/troubleshooting.ja.md) · [繁體中文](translations/troubleshooting.zh-TW.md)

# Troubleshooting

- [No chat button](#the-chat-switch-does-not-appear) · [Empty panel](#the-switch-appears-but-the-chat-stays-empty) · [Chat disappears](#chat-turns-off-or-disappears) · [Opera](#opera-the-switch-or-chat-is-missing)
- [Missing messages or input](#some-messages-names-or-the-message-input-are-missing) · [Undo a change](#undo-a-change) · [Panel moved](#the-overlay-moved-on-its-own)
- [Controls don’t respond](#the-overlay-looks-wrong-or-stops-responding) · [Report a bug](#send-a-useful-bug-report)

## Check the basics

Open a live stream with chat or an archive with chat replay. Select **Fullscreen** at the bottom right of the YouTube player. Theater mode and browser fullscreen won’t activate the extension.

<details>
<summary>See all five checks in one picture</summary>

<p align="center">
  <img src="assets/illustrations/checks.en.webp" alt="Check the video type, player fullscreen, the chat button, its underline and whether YouTube’s own chat loads outside fullscreen." width="620" />
</p>

</details>

### The chat switch does not appear

Move the pointer over the video to reveal the player controls. Look for the speech bubble at the bottom right. If it’s missing, leave fullscreen, reload the page once and enter fullscreen again. Videos without chat have no switch.

### The switch appears but the chat stays empty

A line under the speech bubble means chat is on. If there’s no line, click the bubble.

Still empty? Leave fullscreen and check YouTube’s own chat. Replay can take a moment to load. If messages appear there, return to fullscreen and [check the message filter](#some-messages-names-or-the-message-input-are-missing). If the panel stays empty, [report the issue](#send-a-useful-bug-report).

### Chat turns off or disappears

- **It fades with the player controls.** Move the pointer to bring chat back. Hover over chat, select **Open settings** and turn on **Show When Idle**.
- **Show When Idle is already on.** If only the header and input disappear, turn off **Chat-Only Mode**. If messages disappear too, temporarily disable other extensions, reload the same video and try again in fullscreen. Reopen settings to see whether **Show When Idle** is still on. Include both results in your [bug report](#send-a-useful-bug-report).
- **It stays off on the next video.** Opening YouTube’s own chat while the overlay is visible turns off the extension’s chat. Click the extension’s speech bubble or turn on **Fullscreen Chat** in the browser toolbar popup.

### Opera: the switch or chat is missing

Open `opera://extensions`. Check that the extension is enabled and can access `youtube.com`, then reload the video and enter fullscreen.

## Some messages, names, or the message input are missing

**Can’t type?** Chat replay is read-only. On a live stream, hover over chat to reveal the input. If you can’t post in YouTube’s own chat either, check your sign-in and the channel’s chat rules. You don’t need a separate extension account.

To check your display options, select **Open settings** on the [chat panel](user-guide.md#put-the-panel-where-it-fits).

| What you see | What to change |
| --- | --- |
| The input disappears when you move away | Turn off **Chat-Only Mode**. This option appears when **Show When Idle** is on. |
| Almost no messages appear | Turn off **Show Members' Messages Only**. This filter can leave chat nearly empty on channels without members. |
| Names or profile pictures are missing | Turn on **Show Usernames** or **Show Profile Pictures**. |
| The Super Chat bar, polls or pinned messages are missing | Turn on **Show Super Chat Bar** or **Show Polls and Pinned Messages**. |

## Undo a change

- **Appearance or filters.** Select **Undo style change** at the top of settings. To restore the default look and display options, apply **Standard** under [**Presets**](user-guide.md#choose-a-preset). The panel keeps its position and size.
- **Position or size.** Before closing **Adjust position and size**, select **Restore previous layout**. It restores the layout from when you opened that menu.

## The overlay moved on its own

Chat can move to avoid captions, controls, menus or the end screen. Drag or resize it to keep your chosen layout. It still adjusts to fit when the player changes size.

## The overlay looks wrong or stops responding

If chat slows down after you add background blur, lower **Blur** in [chat settings](user-guide.md#choose-a-reading-style). You can keep the same background color.

If there’s no room for the panel buttons, press Tab to reach them or drag an edge inward. If chat still won’t respond, exit fullscreen, check YouTube’s own chat and reload the page once. Note whether the issue returns in fullscreen.

## Send a useful bug report

Check that you have the latest store version and [search existing reports](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues). If the issue is new, fill out the [bug report form](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=bug.yml) in any language.

- Describe what happened, what you expected and how to reproduce it. Mention whether reloading helped.
- Specify live, archive with or without replay, or video without chat. Mention a channel’s `/live` page if you started there.
- Include your browser name and version, operating system and extension version (`chrome://extensions` or `about:addons`).

**Reports are public.** Remove personal information, names and chat text from your description and any screenshots or recordings. Only share a video link if it’s safe to publish. [Report security vulnerabilities privately](../SECURITY.md).

---

[Back to the README](../README.md) · [User guide](user-guide.md) · [Browse the documentation](README.md)
