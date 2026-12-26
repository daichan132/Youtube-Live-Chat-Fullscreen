<h1 align="center">
  <img src="docs/assets/readme/icon.png" alt="" width="72" /><br />
  YouTube Live Chat Fullscreen
</h1>

<p align="center">
  <strong>Read and reply in YouTube’s live chat without leaving fullscreen.</strong><br />
  <strong>English</strong> &nbsp;·&nbsp; <a href="docs/translations/README.ja.md">日本語</a> &nbsp;·&nbsp; <a href="docs/translations/README.zh-TW.md">繁體中文</a>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd"><img src="https://img.shields.io/badge/Add_to_Chrome-4285F4?style=for-the-badge&amp;logo=googlechrome&amp;logoColor=white" alt="Install on Chrome" /></a>
  &nbsp;
  <a href="https://addons.mozilla.org/firefox/addon/youtube-live-chat-fullscreen/"><img src="https://img.shields.io/badge/Get_for_Firefox-FF7139?style=for-the-badge&amp;logo=firefoxbrowser&amp;logoColor=white" alt="Install on Firefox" /></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/demo-poster.jpg" />
    <source type="image/avif" srcset="docs/assets/readme/demo.avif" />
    <img src="docs/assets/readme/demo-poster.jpg" alt="A white rocket with red stripes flies over Earth. The viewer drags live chat to the left, stretches it to show more messages, then moves it back to the right." width="960" />
  </picture><br />
  <sub>Real extension, simulated stream and chat. <a href="docs/assets/readme/README.md">How we made the demo</a></sub>
</p>

## Start watching

Install the extension, open a stream and click **Fullscreen** in the YouTube player. Chat opens automatically. Use the chat button in the player controls to hide it or bring it back.

**Live** · Join the conversation with your YouTube account, subject to the channel’s chat rules.

**Replay** · Watch the original conversation in sync with the archive. If the video has no playable chat, fullscreen works as usual.

[User guide](docs/user-guide.md) · [Chat missing?](docs/troubleshooting.md)

## Find a layout that fits

| Live chat | Transparent | Custom style |
| :---: | :---: | :---: |
| [![Kazama Iroha's fullscreen live stream with native chat and an unsent draft, viewer identities are blurred](docs/store-assets/chrome-web-store/source/captures/default-chat.png)](docs/store-assets/chrome-web-store/source/captures/default-chat.png) | [![CohhCarnage archive with fully transparent, messages-only chat and protected viewer identities](docs/store-assets/chrome-web-store/source/captures/transparent-chat.png)](docs/store-assets/chrome-web-store/source/captures/transparent-chat.png) | [![DrLupo archive with navy chat, Inter font, background blur and protected viewer identities](docs/store-assets/chrome-web-store/source/captures/custom-style.png)](docs/store-assets/chrome-web-store/source/captures/custom-style.png) |

<sub>The first screenshot shows live chat. The other two show chat replay. Select an image to see it at full size. Streams by Kazama Iroha / hololive, CohhCarnage and DrLupo. Viewer identities are blurred or hidden, and the draft was not sent. <a href="docs/store-assets/chrome-web-store/README.md#sources-and-privacy">Sources and privacy</a>.</sub>

- **Chat covering the action?** Hover over it and drag the dotted handle. Pull an edge to resize, or use the placement buttons for small adjustments.
- **Want just the messages?** Turn on **Chat-Only Mode**. The header and input return when you hover.
- **Hard to read?** Try one of [seven presets](docs/user-guide.md#save-a-preset). Preview the font, opacity and blur over the video, undo changes or save your own look.

**Illustrated guide** · [With and without chat](docs/assets/illustrations/together.en.webp) · [Placement](docs/assets/illustrations/move.en.webp) · [Presets](docs/assets/illustrations/style.en.webp) · [Filters](docs/assets/illustrations/filter.en.webp) · [Getting started](docs/assets/illustrations/start.en.webp)

## Browser support and privacy

We test **Chrome and Firefox on desktop** with YouTube before releases. Other browsers are untested. Edge, Brave and Opera use the Chrome build. Zen and Waterfox use the Firefox build.

Settings stay in this browser. The extension has no separate account or analytics and sends no viewing history or chat messages to the developer. Chat still connects to YouTube. YouTube and the channel set the rules for sign-in, posting, badges and Super Chat. Some fonts load from Google Fonts.

The production manifest requests only `storage`, with content scripts and public extension resources scoped to YouTube. See the [package policy](config/packagePolicy.ts) and [package checks](scripts/verify/check-package-contracts.mjs).

## Help shape the extension

Questions and suggestions are welcome in any language.

[Suggest a feature](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=feature.yml) · [Report a bug](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=bug.yml) · [Fix a translation](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=translation.yml) · [Ask a question](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/discussions/new?category=q-a) · [Contribute](CONTRIBUTING.md)

<details>
<summary>Features viewers asked for</summary>

- [Move chat all the way to the right](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/345) → place it flush with any edge of the player.
- [Hide polls and pinned messages](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/332) → turn off **Show Polls and Pinned Messages**.
- [Leave only the members' chat](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/343) → turn on **Show Members' Messages Only**.

</details>

If you find it useful, a star on this repository or a review on the [Chrome Web Store](https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd/reviews) or [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/youtube-live-chat-fullscreen/) means a lot. You can also [support the work on Ko-fi](https://ko-fi.com/daichan132).

<p align="center">
  <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd"><img src="https://img.shields.io/chrome-web-store/users/dlnjcbkmomenmieechnmgglgcljhoepd?label=Chrome%20users&amp;color=4873CC" alt="Chrome user count from the Chrome Web Store" /></a>
  <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd/reviews"><img src="https://img.shields.io/chrome-web-store/rating/dlnjcbkmomenmieechnmgglgcljhoepd?label=Chrome%20Web%20Store&amp;color=4873CC" alt="Average rating on the Chrome Web Store" /></a>
  <a href="https://addons.mozilla.org/firefox/addon/youtube-live-chat-fullscreen/reviews/"><img src="https://img.shields.io/amo/rating/youtube-live-chat-fullscreen?label=Firefox%20Add-ons&amp;color=4873CC" alt="Average rating on Firefox Add-ons" /></a>
</p>

## Under the hood

Built with WXT, React, TypeScript, Jotai and Tailwind CSS. Read how it [borrows YouTube's chat and gives it back](docs/architecture/content-runtime.md), [previews settings while you edit them](docs/architecture/settings-and-state.md), and [tests live, replay and no-chat pages](docs/testing/contracts.md).

Start with the [engineering overview](docs/engineering.md) or [choose a contribution](CONTRIBUTING.md#choose-a-starting-point).

<sub>See <a href="docs/assets/illustrations/README.md">how we made the illustrations</a>. Report vulnerabilities privately via <a href="SECURITY.md">SECURITY.md</a> · Licensed under <a href="LICENSE">GPL-3.0</a>.</sub>

<p align="center"><sub>Free and open source · 55 interface languages</sub></p>
