# README artwork

The [English](../../../README.md), [Japanese](../../translations/README.ja.md) and [Traditional Chinese](../../translations/README.zh-TW.md) introductions use the same artwork.

## Fullscreen demo

| File | Contents |
| --- | --- |
| [demo.avif](demo.avif) | Nine-second loop at 1440 × 810 and 30 fps |
| [demo-poster.jpg](demo-poster.jpg) | Still frame for reduced motion and browsers without AVIF support |
| [social-preview.jpg](social-preview.jpg) | 1280 × 640 preview for shared links. Upload it separately in the repository settings. |

The rocket crosses the frame as the viewer moves chat out of its path, makes the panel taller, then returns it to its starting size and position. The panel uses a custom translucent background, blur and 15 px text.

The extension handled the drags, resizing and panel styling in Chromium on 2026-12-26, using a testing build based on `8fca8a6d` with the 500 ms hover delay. A local page supplied the player and simulated YouTube chat. All names and messages are fictional. The recording script drew the pointer and captured the interaction one frame at a time. A capture-only style hid the hover tooltips so that brief labels would not flash in the loop. The rocket, clouds and Earth were rendered for this demo. The film and capture scripts are separate from the extension.

The [transparency walkthrough](../guide/README.md#transparent-background) uses a frame from this demo. The preset previews and [control diagram](../illustrations/README.md) use the earlier rocket launch film. For actual YouTube captures, see the [store screenshots](../../store-assets/chrome-web-store/README.md#sources-and-privacy). Check [real-site compatibility](../../maintainers/verification-browser.md) separately.

When the controls change, review the demo and poster together. Use 8-bit AVIF with a keyframe at least every 12 frames to keep decoding work low. Check playback in Chrome, Firefox and Safari.

## Chat close-ups

[Reading](reading.webp) and [ready to type](typing.webp) show the same panel before and after the pointer enters it. Both are 800 × 620 captures of the [v2.3.24 Chrome build](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/releases/tag/v2.3.24) on a local [YouTube test page](../../../e2e/support/youtubeScenario/). The extension handles the layout and controls. The video frame and fictional conversation come from the rocket demo. The capture script draws the pointer and hides partially clipped messages.

To reproduce the layout, enable **Show When Idle** and **Chat-Only Mode**. Use a 312 × 224 px panel, 15 px white text, 4 px message spacing, a background of `#121923` at 69% opacity and 14 px blur. Keep the panel fixed between captures.

## Diagrams and links

[The three-panel diagram](chat-lifecycle.svg) follows one native YouTube chat iframe into fullscreen and back. The red outline identifies the same iframe in each panel. This diagram shows the [borrowed chat path](../../architecture/content-runtime.md#resource-ownership). A live stream can also use an extension-created iframe.

The [Chrome](chrome.svg) and [Firefox](firefox.svg) buttons link to the stores. All three SVGs are self-contained. Keep the descriptions and link text in each README's alt attributes.

## Icon

[icon.blend](icon.blend) contains the red tile, white speech bubble, studio lighting and two cameras. Open it in Blender 5.3.1 or later. Both views render with a transparent background.

Use the front-facing **Toolbar** camera for both the README and the extension.

- For the README, render [icon.png](icon.png) at 256 × 256 with 64 samples.
- For the extension, render at 1536 × 1536 and downsample to 16, 32, 48 and 128 px for [public/icon](../../../public/icon/).

The **Perspective** camera is available for inspecting the relief from an angle.
