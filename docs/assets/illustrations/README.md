# Illustrations

These pictures explain the extension in the user guides, troubleshooting pages and engineering docs. They carry words, so each language has its own file, named `<picture>.<language>.webp`.

| Picture | Shows | Used in |
| --- | --- | --- |
| [together](together.en.webp) | Watching with only the video, and with chat on top | User guides |
| [move](move.en.webp) | Moving and resizing the panel | User guides |
| [style](style.en.webp) | The seven built-in presets | User guides |
| [filter](filter.en.webp) | Settings that hide parts of chat | User guides |
| [start](start.en.webp) | Three steps from installing to watching | User guides |
| [controls](controls.en.webp) | Where each control is | User guides |
| [checks](checks.en.webp) | What to check when chat does not appear | Troubleshooting |
| [trip](trip.en.webp), English only | How the overlay borrows and returns YouTube's chat | [Engineering overview](../../engineering.md), [content runtime](../../architecture/content-runtime.md) |

## What is real and what is drawn

- **Real:** the chat panel and buttons in `controls`. They were captured on 2026-12-25 in Chromium from a testing build of commit `adef939b`, so details can differ from the version in the stores. The names, messages and Super Chat amounts are made up, and the video behind them is a darkened frame of the [original README demo](../readme/README.md). The labels and lines were added on top, and messages cut off by the top edge of the list were hidden.
- **Drawn:** everything else. The scenes are computer-generated, and their chat panels and players are simplified. For the exact look of each preset, see the [guide figures](../guide/README.md).

## Change the words

The words of every language are in [`source/words.mjs`](source/words.mjs), and the pictures without words are in `source/art/`. After an edit, render the pictures again:

```bash
node docs/assets/illustrations/source/render.mjs
```

Add names such as `move style` to render only those. The script stops when words do not fit or overlap. It needs a Mac, because the lettering uses fonts that come with macOS; Font Book can download one that is missing. The program that made the scenes is not part of this repository.

Update the words when a control or preset named in a picture is renamed. `controls` also needs a new capture when the panel's layout changes.
