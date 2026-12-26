<p align="center">
  <strong>English</strong> &nbsp;·&nbsp; <a href="docs/translations/README.ja.md">日本語</a> &nbsp;·&nbsp; <a href="docs/translations/README.zh-TW.md">繁體中文</a>
</p>

<h1 align="center">
  <img src="docs/assets/readme/icon.png" alt="" width="64" /><br />
  YouTube Live Chat Fullscreen
</h1>

<p align="center">
  <strong>Go fullscreen and take the chat with you.</strong><br />
  Move YouTube chat anywhere on the video, live or on replay.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd"><img src="docs/assets/readme/chrome.svg" alt="Add to Chrome" /></a>
  &nbsp;
  <a href="https://addons.mozilla.org/firefox/addon/youtube-live-chat-fullscreen/"><img src="docs/assets/readme/firefox.svg" alt="Add to Firefox" /></a><br />
  <sub>Free desktop extension · Open source · 55 languages</sub>
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/demo-poster.jpg" />
    <source type="image/avif" srcset="docs/assets/readme/demo.avif" />
    <img src="docs/assets/readme/demo-poster.jpg" alt="As a rocket passes over Earth, the viewer slides chat out of its path, stretches the panel to read more messages, then moves it back." width="960" />
  </picture><br />
  <sub>Real extension, simulated flight and chat. <a href="docs/assets/readme/README.md">Behind the demo</a></sub>
</p>

<p align="center">
  <a href="docs/user-guide.md">User guide</a> &nbsp;·&nbsp; <a href="docs/troubleshooting.md">Chat missing?</a> &nbsp;·&nbsp; <a href="#how-it-works">For developers</a>
</p>

## On your next stream

Install the extension, open a stream and click **Fullscreen** in the YouTube player. Chat opens automatically. Use the **chat button** at the bottom right to hide it or bring it back.

- **Live** — Join in with your YouTube account. The channel’s usual chat rules apply.
- **Replay** — Jump to a favorite moment and see what everyone said as it happened. Without playable chat, fullscreen works as usual.

## More room to read

Hover over chat and click the sliders icon to open settings. Turn on **Show When Idle**, then **Chat-Only Mode**. The input folds away until you hover over live chat to type.

<p align="center">
  <img src="docs/assets/readme/reading.webp" width="49%" alt="Six messages fit in the chat panel with the header and input tucked away." />
  <img src="docs/assets/readme/typing.webp" width="49%" alt="With the pointer over the same panel, the input and controls return below the last three messages." />
</p>

- **Chat covering the score?** Drag the dotted handle to move it, pull an edge to resize or use the [arrow buttons](docs/user-guide.md#put-the-panel-where-it-fits) for a small adjustment.
- **Bright scenes washing out the text?** Try **Dark**, one of [seven presets](docs/user-guide.md#save-a-preset). Adjust text size, opacity and blur as you watch, then save your own style.

<details>
<summary>See three layouts on real YouTube streams</summary>

| Live | Transparent | Blur |
| :---: | :---: | :---: |
| [![Kazama Iroha’s stream with an unsent draft in YouTube chat](docs/store-assets/chrome-web-store/source/captures/default-chat.png)](docs/store-assets/chrome-web-store/source/captures/default-chat.png) | [![Messages over CohhCarnage’s gameplay with a fully transparent background](docs/store-assets/chrome-web-store/source/captures/transparent-chat.png)](docs/store-assets/chrome-web-store/source/captures/transparent-chat.png) | [![DrLupo’s stream with a blurred navy panel and Inter type](docs/store-assets/chrome-web-store/source/captures/custom-style.png)](docs/store-assets/chrome-web-store/source/captures/custom-style.png) |

<sub>Kazama Iroha / hololive live with an unsent draft, followed by replays from CohhCarnage and DrLupo. Viewer identities are blurred or hidden. <a href="docs/store-assets/chrome-web-store/README.md#sources-and-privacy">Sources and privacy</a></sub>

[Make the background fully transparent](docs/user-guide.md#choose-a-reading-style)

**Illustrated guides** · [Setup](docs/assets/illustrations/start.en.webp) · [With and without chat](docs/assets/illustrations/together.en.webp) · [Placement](docs/assets/illustrations/move.en.webp) · [Presets](docs/assets/illustrations/style.en.webp) · [Filters](docs/assets/illustrations/filter.en.webp)

</details>

<details>
<summary>Which desktop browsers can I use?</summary>

Our release checks cover Chrome and Firefox on desktop. For Edge, Brave or Opera, try the Chrome build. For Zen or Waterfox, try the Firefox build.

</details>

## Privacy & permissions

Settings stay in your browser. The extension has no analytics and sends no viewing history or chat messages to the developer. YouTube handles sign-in, chat and Super Chat, so you don’t need a separate account. Some fonts load from Google Fonts.

The only [extension permission](config/packagePolicy.ts) is `storage`. Both builds [restrict the content script](scripts/verify/check-package-contracts.mjs) to `www.youtube.com`.

## How it works

YouTube loads chat in an iframe. When that frame is available, the extension [moves it into the fullscreen player](entrypoints/content/features/YTDLiveChatIframe/utils/iframeAttachment.ts). On exit, it restores the same frame to its original position and styling.

<p align="center">
  <img src="docs/assets/readme/chat-lifecycle.svg" alt="The same YouTube chat moves from beside the video onto the fullscreen player and back to its original place." width="960" />
</p>

**Why move the iframe?** YouTube can switch videos while the iframe’s URL still points to the previous stream. The extension uses `moveBefore()` where available to keep the current chat alive.

The [Playwright tests](e2e/scenarios/session/borrowedChat.fixture.spec.ts) check that the same chat document survives the round trip. Once you’ve [set up Node.js 26, Yarn and Playwright](CONTRIBUTING.md#run-a-development-build), you can run them locally without a live stream or a login.

```bash
yarn e2e borrowedChat
```

[Contribute](CONTRIBUTING.md) · [WXT, React and TypeScript](docs/engineering.md) · [Live and replay detection](docs/architecture/content-runtime.md#decision-and-model) · [Style previews](docs/architecture/settings-and-state.md#editing-state-is-not-a-save-acknowledgement) · [Write a browser test](docs/testing/contracts.md#writing-a-browser-test)

## What would you change?

A viewer [asked to move chat all the way to the right](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/345). Now it can sit flush against any edge. Tell us what you were watching and what got in the way. Any language is welcome.

[Suggest a feature](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=feature.yml) · [Report a bug](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=bug.yml) · [Fix a translation](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=translation.yml) · [Ask a question](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/discussions/new?category=q-a)

<sub>Leave a review on the <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd/reviews">Chrome Web Store</a> or <a href="https://addons.mozilla.org/firefox/addon/youtube-live-chat-fullscreen/reviews/">Firefox Add-ons</a> · <a href="https://ko-fi.com/daichan132">Support on Ko-fi</a> · <a href="SECURITY.md">Report a vulnerability privately</a> · <a href="LICENSE">GPL-3.0</a></sub>
