# README demo

The introductions in [English](../../../README.md), [Japanese](../../translations/README.ja.md), and [Traditional Chinese](../../translations/README.zh-TW.md) share this demo.

| File | Contents |
| --- | --- |
| [demo.avif](demo.avif) | 14-second loop, 1440 × 810, 30 frames per second |
| [demo-poster.jpg](demo-poster.jpg) | Still for readers who prefer reduced motion and for browsers without AVIF support |
| [social-preview.jpg](social-preview.jpg) | 1280 × 640 card for shared links, taken from the same film; it has to be uploaded by hand in the repository settings |

## What is real and what is made up

- **Real:** the chat panel, its controls, the settings window, and the Transparent preset. They were recorded on 2026-12-25 in Chromium from a testing build of the code after version 2.3.23, so details can differ from the version in the stores.
- **Synthetic page:** a small local page stands in for the YouTube player. No YouTube page, channel, or stream was recorded.
- **Made up:** every name and message in the chat.
- **Computer-generated:** the launch film behind the chat. It was modeled and rendered for this README from shapes found in the extension's icon and interface, without stock footage or third-party artwork.

The recording script draws the pointer so that clicks are easy to follow, and clicks the video once after closing the settings so that the panel's controls fade. It ran slower than real time to capture every frame, and the result plays back at normal speed.

The demo shows how the controls work. It is not evidence of compatibility with the live site, which is [checked separately](../../maintainers/verification-browser.md). For captures from real streams, see the [store assets](../../store-assets/chrome-web-store/README.md).

## Keep it current

Safari decodes an animated AVIF from the previous keyframe for every frame it shows, so widely spaced keyframes make it play slowly. This file has one every 12 frames and uses 8-bit color, which also played faster there than 10-bit. Check a replacement in Safari as well as Chrome and Firefox.

Replace or remove the demo when the panel, the settings window, or the preset it shows no longer matches the released extension. The film and recording scripts are not part of this repository.
