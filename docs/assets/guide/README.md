# Guide figures

The [English](../../user-guide.md), [Japanese](../../translations/user-guide.ja.md) and [Traditional Chinese](../../translations/user-guide.zh-TW.md) guides share the same screenshots. The [diagrams](../illustrations/README.md) have separate labels in each language.

## Transparent background

[The color picker](background-slider.webp) shows the bottom slider at 0% opacity. [The result](background-clear.webp) shows the video behind the messages with blur also set to 0. The built-in **Transparent** preset keeps some tint and blur.

These screenshots use the [v2.3.24 Chrome build](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/releases/tag/v2.3.24) in Chromium on a [local test page](../../../e2e/support/youtubeScenario/). The video still and fictional messages come from the [README demo](../readme/README.md). The pointer marks the opacity slider.

To reproduce them, start with the [reading close-up](../readme/README.md#chat-close-ups) and set **Text Shadow** to 90%. In the dark theme, open **Background Color** and drag the bottom slider to the left edge. Capture the picker with the percentage visible. Close it, set **Blur** to 0, then close settings and move the pointer away from chat for the second capture.

## Presets and Chat-Only Mode

| File | Shows |
| --- | --- |
| [preset-standard.webp](preset-standard.webp) and the six other `preset-*` files | Each built-in preset over the same video frame |
| [chat-only-idle.webp](chat-only-idle.webp), [chat-only-hover.webp](chat-only-hover.webp) | Chat-Only Mode before and while the pointer is over chat |

The chat panel and its controls are real. They were captured on 2026-12-25 in Chromium from a testing build of commit `adef939b`, so details can differ from the version in the stores. A local test page stands in for YouTube. The video frame comes from an earlier rocket launch demo. Every name, message and Super Chat amount is made up. The pointer was drawn on top. Messages cut off by the top edge of the list were hidden.

Capture a figure again when a built-in preset in [`builtinPresets.ts`](../../../shared/settings/builtinPresets.ts) or Chat-Only Mode changes its look.
