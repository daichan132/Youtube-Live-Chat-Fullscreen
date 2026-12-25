**English** · [日本語](translations/troubleshooting.ja.md) · [繁體中文](translations/troubleshooting.zh-TW.md)

# Troubleshooting

Start with the section that matches what you see. The [user guide](user-guide.md) covers normal operation; this page helps you check a problem and collect useful evidence if it continues.

## Check the basics

If chat does not appear in fullscreen, go through these from the top.

<p align="center">
  <img src="assets/illustrations/checks.en.webp" alt="Chat not showing up? Five checks from top to bottom, with what to do when the answer is no. The list below has the same checks." width="620" />
</p>

1. **Is it a live stream, or an archive with chat replay?** A regular video, disabled chat, or unavailable replay will not produce an overlay.
2. **Did you use the player's own fullscreen button?** It is at the bottom right of the player. Theater mode and making the browser window fullscreen are different from player fullscreen.
3. **Is there a chat button in the player controls?** If not, leave fullscreen, reload the page once, then enter fullscreen again.
4. **Is the chat button on?** A line under it means it is on. If it is off, select it, or enable the extension in its browser toolbar popup.
5. **Outside fullscreen, does YouTube's own chat load?** If not, the chat itself is unavailable, or not ready yet.

If every answer is yes and chat is still missing, please [send a bug report](#send-a-useful-bug-report).

You do not need a separate extension account. Signing in to post live messages follows YouTube's usual rules.

## The chat switch does not appear

The switch at the bottom right of the player only appears when YouTube provides a chat for the current video:

1. Open a live stream, or an archived stream that has chat replay. Regular videos have no chat, so the switch stays hidden.
2. Enter fullscreen. The switch renders inside the fullscreen player controls.
3. If the video has chat and the extension is enabled but the switch is still missing, leave fullscreen, reload the page once, then enter fullscreen again.

## The switch appears but the chat stays empty

Archive replay can briefly be pending before it is playable. Leave fullscreen and check whether YouTube's own chat replay loads for the video, then enter fullscreen again.

If YouTube's chat is usable but the overlay remains empty, report it with the video type and reproduction steps described below. An available native chat and an empty overlay are different from a video with no chat.

## Some messages, names, or the message input are missing

A few settings hide parts of fullscreen chat on purpose. Select **Open settings** on the chat panel and check these.

- **Show Members' Messages Only** hides regular viewer messages while it is on.
- **Chat-Only Mode** folds the header and message input away until you hover over chat.
- **Show Usernames**, **Show Profile Pictures**, **Show Super Chat Bar**, and **Show Polls and Pinned Messages** hide those parts while they are off.

Some built-in presets change these settings too. To go back to the default look, open **Presets** and apply **Standard**. The panel stays where it is.

## Opera: the switch or chat is missing

1. Open `opera://extensions`.
2. Confirm the extension is enabled and has access to `youtube.com`.
3. Reload a live stream or an archive with chat replay, then enter fullscreen.

The switch only appears when chat is available for the video, same as on Chrome.

## The overlay looks wrong or stops responding

1. Leave fullscreen and check whether YouTube's own chat works.
2. Reload the YouTube page once, then enter fullscreen again and check the overlay.
3. If the problem persists, submit a [bug report](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=bug.yml) with the steps you tried and whether reloading changed the behavior.

## The overlay moved on its own

Before you place the panel manually, automatic placement can move it away from captions, player controls, an open menu, or the end screen. Dragging, resizing, or using the placement buttons switches off automatic placement for the saved layout. The panel still adjusts to fit the player when its size changes.

## Send a useful bug report

Search [existing reports](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues), then use the [bug report form](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=bug.yml) if the problem is not already covered. Include:

- Browser, operating system, and extension versions.
- Live stream, archive replay, or video without chat; also note direct live or channel live entry if relevant.
- Steps from opening the video to the failure, and what you expected to happen.
- Whether reloading changed the behavior, and a screenshot or recording with personal information removed.

Share a public video link only when it is safe to do so. Report security vulnerabilities privately through [SECURITY.md](../SECURITY.md).

---

[Back to the user guide](user-guide.md) · [Back to the README](../README.md)
