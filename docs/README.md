# Documentation

## Use the extension

**English** · [Install](../README.md) · [User guide](user-guide.md) · [Compare presets](user-guide.md#choose-a-preset) · [Back up settings](user-guide.md#back-up-or-move-settings) · [Troubleshooting](troubleshooting.md)

**日本語** · [インストール](translations/README.ja.md) · [使い方](translations/user-guide.ja.md) · [プリセットを選ぶ](translations/user-guide.ja.md#プリセットを選ぶ) · [設定のバックアップ](translations/user-guide.ja.md#設定をバックアップ移行する) · [困ったときは](translations/troubleshooting.ja.md)

**繁體中文** · [安裝](translations/README.zh-TW.md) · [使用指南](translations/user-guide.zh-TW.md) · [比較預設方案](translations/user-guide.zh-TW.md#選擇預設方案) · [備份設定](translations/user-guide.zh-TW.md#備份或移轉設定) · [疑難排解](translations/troubleshooting.zh-TW.md)

[Ask a question](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/discussions/new?category=q-a) in any language. To report a vulnerability privately, follow the [security policy](../SECURITY.md) in English.

## Contribute

Reports, ideas, and wording fixes [need no setup](../CONTRIBUTING.md#without-any-setup). For code, start with [Contributing](../CONTRIBUTING.md) for setup and verification, then [find the implementation and a focused test](engineering.md#find-a-focused-test).

| Area | Guide |
| --- | --- |
| YouTube navigation, sessions, chat sources, and cleanup | [Content runtime](architecture/content-runtime.md) |
| Stored preferences, presets, and backups | [Settings and state](architecture/settings-and-state.md) |
| Settings window, pickers, sliders, and preset interactions | [Settings controls](architecture/settings-controls.md) |
| Chat placement, controls, and appearance | [Overlay and iframe styling](architecture/overlay-and-styling.md) |
| Translations and right-to-left layouts | [Internationalization](architecture/i18n.md) |
| Tests, production packages, and CI | [Testing contracts](testing/contracts.md) |

The [iframe CSS guide](../entrypoints/content/features/YTDLiveChatIframe/styles/README.md) documents individual stylesheet responsibilities next to the code.

## Maintain and publish

The [maintainer guide](maintainers/README.md) covers releases, real-browser verification and store updates. Most procedures are in Japanese.

- Follow the [store publication checklist](store-listing/asset-work-list.md) to update listings and verify publication.
- Find prepared images, editable sources and capture evidence in [Chrome Web Store assets](store-assets/chrome-web-store/README.md).
- Review the [store descriptions](store-listing/) for each locale and check them with `yarn store:check`.

The asset guide contains only the selected store set and its supporting sources. Selection and prepared files do not establish what is currently published. Unpublished articles in [`articles/`](../articles/README.md) are separate from the maintained product and development guides.

## Update documentation

Update the relevant guide when behavior changes. Keep setup instructions in Contributing, subsystem details in the architecture guides, and verification requirements in Testing contracts. Link to those explanations rather than repeating them.

To evaluate a change to [repository instructions](../AGENTS.md) or skills, use the [sample tasks](testing/agent-workflows.md) to compare the checks and decisions an agent makes.

### Maintain translated guides

The English [README](../README.md), [user guide](user-guide.md) and [troubleshooting guide](troubleshooting.md) are the reference texts for their translations in [`translations/`](translations/). See [the guide index](#use-the-extension) for the available languages.

- Update the existing Japanese and Traditional Chinese versions in the same change as the English text. Preserve capabilities, limitations, step order, and the difference between live chat and replay.
- Match control names to the actual strings in [`shared/i18n/assets/`](../shared/i18n/assets/). If a control still displays English in that locale, keep its displayed name and explain it in the surrounding text.
- Link to the same topic in the reader's language. Mark links to untranslated guides with their language, and keep the language switcher on the equivalent page.
- Reuse the selected screenshots and their source credits. Keep images in the shared [asset directory](store-assets/chrome-web-store/README.md), rather than making a copy for each language. The [README demo](assets/readme/README.md) and the [guide figures](assets/guide/README.md) are shared by all three languages too.
- [Illustrations](assets/illustrations/README.md) carry words, so each language has its own file. Change the words for all three languages together and render the pictures again.
- When adding a documentation language, list the available guides above and update their language links. Label any English fallback for topics that are not yet translated. Review each translation against the reference text and localized UI; locale-generation checks do not assess documentation translations.

Documentation Markdown is not generated from interface strings. Adding or editing a guide does not require regenerating locale bundles. Interface translations follow the [internationalization guide](architecture/i18n.md).

For documentation-only changes, run [`yarn docs:check`](testing/contracts.md#documentation-checks) and review the changed instructions, images and diff. Code, configuration, and dependency changes also require `yarn verify` and the additional checks described in [Testing contracts](testing/contracts.md). When prose disagrees with the implementation, check the code and executable checks before updating it.
