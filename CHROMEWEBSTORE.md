# Chrome Web Store listing for YouTube Live Chat Fullscreen

Use the [store checklist](docs/store-listing/asset-work-list.md) to prepare an update. Check the dashboard for review status and compare the [public listing](https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd) with the intended version, text and images after publication.

## Where to make a change

| Field | Editable source | How it reaches the store |
| --- | --- | --- |
| Name and short description | `extensionName` and `extensionDescription` in [each interface locale](shared/i18n/assets/), including [English](shared/i18n/assets/en.json) | [Regenerate the locales](docs/architecture/i18n.md) and submit the extension package. |
| Detailed descriptions | [Locale manuscripts](docs/store-listing/), including [US English](docs/store-listing/en_US.md) | Run `yarn store:check` and update the dashboard for each language. |
| Screenshots and promotional images | [Selected exports, sources and capture records](docs/store-assets/chrome-web-store/README.md) | Review the images against the candidate interface and upload the selected files in the dashboard. |
| Category, availability, contact details and disclosures | Dashboard | Check the saved values before submitting. Preserve the existing region selection unless the distribution plan changes. |

Follow the [release runbook](docs/maintainers/release-runbook.md) for package submissions. Keep candidate IDs, ZIP hashes, browser versions, tested paths and remaining gaps with the corresponding [release](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/releases). A local build cannot establish which ZIP a reviewer tested.

## Purpose and permissions

The extension keeps YouTube's live chat or available chat replay over the fullscreen video. Viewers can change its position and appearance.

Check the [package policy](config/packagePolicy.ts) against the candidate manifest before reusing these explanations.

- `storage` saves appearance, placement, presets and preferences in the viewer's browser.
- The content script runs on `https://www.youtube.com/*` to manage chat on the fullscreen player. The extension requests no separate host permissions.
- The player embeds `settings.html` so viewers can edit settings during playback. Only matching YouTube pages have web access to this resource.

## Privacy and data use

Settings stay in local browser storage. The extension sends no viewing activity or chat content to the developer and uses no analytics or tracking service. YouTube's native chat communicates with YouTube. Optional fonts may load from Google Fonts. Compare the [privacy description](README.md#privacy--permissions) and the candidate's behavior with the dashboard disclosures before submission.

## Historical records

The following details describe the **2026-11-15** review. Recheck them in the dashboard before using them for a new submission.

- The listing used the Entertainment category and public distribution. The owner was `daichan132`, with contact `daichan133322@gmail.com`, [support](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues) and a [homepage](https://daichan132.github.io/Youtube-Live-Chat-Fullscreen-Docs/).
- The listing declared no data collection or use and showed no separate developer privacy-policy link. It excluded data sales, unrelated uses and credit decisions.
- Chrome and Firefox displayed 2.3.18 at the time of the check. The 2.3.19 candidate was withheld because video navigation could disconnect YouTube's cached replay iframe. Keep its tag and candidate proof.
- [2.3.20](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/releases/tag/v2.3.20) superseded that candidate. Its release notes record the fixes, tested artifacts and submission to both stores. The record ends at submission.
