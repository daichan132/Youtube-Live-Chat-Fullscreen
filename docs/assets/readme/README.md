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

The [guide figures](../guide/README.md) and [control diagram](../illustrations/README.md) use the earlier rocket launch film. For actual YouTube captures, see the [store screenshots](../../store-assets/chrome-web-store/README.md#sources-and-privacy). Check [real-site compatibility](../../maintainers/verification-browser.md) separately.

When the controls change, review the demo and poster together. Use 8-bit AVIF with a keyframe at least every 12 frames to keep decoding work low. Check playback in Chrome, Firefox and Safari.

## Icon

[icon.blend](icon.blend) contains the red tile, white speech bubble, studio lighting and two cameras. Open it in Blender 5.3.1 or later. Both views render with a transparent background.

Use the front-facing **Toolbar** camera for both the README and the extension.

- For the README, render [icon.png](icon.png) at 256 × 256 with 64 samples.
- For the extension, render at 1536 × 1536 and downsample to 16, 32, 48 and 128 px for [public/icon](../../../public/icon/).

The **Perspective** camera is available for inspecting the relief from an angle.
