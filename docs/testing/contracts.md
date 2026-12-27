# Testing

A test is worth having when it fails as soon as a viewer, a contributor or a store would notice a fault, and stays quiet otherwise. This guide says which test to write, how to write it, and what the automatic checks guarantee.

## Which test to write

Write a test in the fastest place that can show the fault. The word before `.spec` decides where it runs, and there is no list to update.

| To check | Name | Runs in |
| --- | --- | --- |
| A decision, a calculation, the form of saved data | `*.unit.spec.ts(x)` | Node: Vitest `core` |
| Components, listeners, storage, changes to YouTube's page | `*.dom.spec.ts(x)` | jsdom: Vitest `dom` |
| Packages, scripts, workflows and configuration | `*.contract.spec.ts`, `.mjs` | Node: Vitest `contracts` |
| Layout, paint, fullscreen, iframes, the real pointer and keyboard | `*.fixture.spec.ts` | Chromium with a local YouTube page: Playwright `fixture` |
| That the packed extension starts | `*.production.spec.ts` | Chromium with the production ZIP: Playwright `production-chrome` |
| That the extension still fits today's YouTube | `*.canary.spec.ts` | Chromium on youtube.com: Playwright `canary` |
| Nothing: it takes the store pictures | `*.capture.spec.ts` | Chromium: Playwright `store-assets` |

Prove each rule once, in the fastest place. Add a browser test that shows it from end to end where the browser decides the result. A browser test takes about a second, the others a small part of that. The comment at the top of each browser test file says what it covers and where the rest is covered.

The [discovery contract](../../tests/contracts/testDiscovery.contract.spec.ts) asks Vitest and Playwright which files they run. It fails for a name without one of these words, and for a file that would run twice, in the wrong project or with access to the real YouTube. It also checks that tests of other checkouts in `.cache/`, `.output/` and `.wxt/` stay out.

## Choosing assertions

- **Check what people notice:** what is on the screen, what is saved, what is sent. How often an inner function is called matters only where a limit is documented.
- **Write the expected values out.** Write `x: 110` instead of calling the function that the product uses. A mistake in it would be on both sides.
- **Vary one thing at a time.** Start from the usual state. Combine two variations only where they affect each other: every combination of size, color and language takes long and shows nothing new.
- **Rule out an empty success.** "No chat is shown" is also true when the extension never started, and a click "above the edge" proves nothing where there is no edge. Show the opposite on the same page, ask the extension with `askPage`, or check first that the two parts overlap.
- **Do not depend on the speed of the computer.** `expect` waits by itself, and a fixed time is either too short or too long. Timers belong in a DOM test with a controlled clock.
- **Look for a while where nothing may change.** `expectToStay` reads a value again and again. One look at the end would miss a short change.
- **Use the real parts together** where their result matters. The [persistence tests](../../shared/runtime/persistenceRecovery.dom.spec.ts) use the real settings repository on a controlled browser storage, and compare everything that is stored, also after an edit that changes nothing.
- **See the test fail once.** Put the fault into the code, see the test fail, and take the fault out again. Coverage shows what was never run, not what is checked.
- **Remove what another test already proves.** `yarn store:check` reads every store text, for example, so its own tests only need a few misleading ones. Keep the contracts for packages, privacy, cleanup and limited retries.

Some traps in this project:

- Events that cross the edge of a shadow root have to be real ones. A made-up path can accept code that takes the host for the clicked element. See the [click-away tests](../../shared/hooks/useShadowClickAway.dom.spec.tsx).
- jsdom writes shorthands, colors and times in its own way, so compare computed longhand properties there. It does not lay out or paint. Whether a style reaches its element in the built extension is a question for the browser.
- An iframe that has an address can still show an error page. `overlay.expectChatLoaded()` looks for the list of messages inside.
- Generated files are compared with what people wrote. Generating them again with the same script would repeat its mistake.
- The settings window can be seen a moment before the pointer reaches into its iframe, and Chromium may never answer a key that goes to an iframe on its way out. `overlay.openSettings()` and `overlay.closeSettingsWithEscape()` take care of both.

[良いテストを書き、良いテストを見分ける](https://zenn.dev/nexta_/articles/unit-testing-principles-essence) and Khorikov's [When to Mock](https://enterprisecraftsmanship.com/posts/when-to-mock/) explain the thinking behind this.

## Writing a browser test

Browser tests are in [`e2e/scenarios/`](../../e2e/scenarios/), with one folder for each topic: `chat`, the `overlay` around it, the `settings` window, the `popup`, the `session` that follows the viewer from video to video, and `accessibility`.

```ts
import { test } from '@e2e/fixtures'

const layout = { x: 100, y: 80, width: 400, height: 300 }

test('moves to the right with the arrow key', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout })
  await overlay.revealControls()
  await overlay.moveButton().focus()
  await page.keyboard.press('ArrowRight')
  await overlay.expectLayout({ ...layout, x: 110 })
})
```

The name says what the viewer notices. Every test starts with a fresh install in English and a window of 1280×720 pixels, so there is nothing to clean up. The tests run in any order, several at a time. Use `test.use` for `colorScheme`, `forcedColors` and `reducedMotion`. For touch tests, set `test.use({ touchScreen: true })` at file level. A separate worker opens a browser context with touch support so taps and pointer media queries agree.

| Ask for | To |
| --- | --- |
| `openOverlay` | save settings, open a video, go fullscreen and wait for the chat. It takes the place and look of the chat, the size of the player, the language, and what YouTube shows |
| `openSettingsPage`, `openPopupPage` | open the settings or the popup alone, without a video. They are faster than the overlay |
| [`overlay`](../../e2e/pages/ExtensionOverlay.ts) | find and use what the extension shows over the video |
| [`scenario`](../../e2e/support/youtubeScenario/YouTubeScenario.ts) | let YouTube do something: go to another video, end the stream, show captions |
| `openPopupBehind`, `askPage` | use the popup while the video is open, or ask the extension how the chat is doing |
| `extension` with [`storageHelper`](../../e2e/utils/storageHelper.ts) | read what was saved, or save something as another page would |

These helpers answer questions that are easy to get wrong:

| Helper | Question |
| --- | --- |
| [`expectToStay`](../../e2e/utils/steady.ts) | Does it really stay as it is? |
| [`expectSamePage`](../../e2e/utils/samePage.ts) | Is it still the same chat, or was it loaded again? |
| [`expectInside`](../../e2e/utils/bounds.ts) | Is all of it in view? |
| [`measureMovement`](../../e2e/support/nativeChatLayout.ts) | Is the chat also right in the middle of a movement? |
| [`contrastInside`, `expectStyles`](../../e2e/utils/styles.ts) | Can it be told apart from what lies behind it? Do all of these parts have this style? |
| [`tabThrough`](../../e2e/utils/tabThrough.ts) | Does every control show that the keyboard has reached it? |

For a failure, start with the [browser results](#browser-results). Add `--trace on` to inspect passing tests too. To watch the browser, set `YLC_E2E_HEADED=1` and add `--workers=1`.

All of this runs in Chromium. What depends on the browser needs a look in Firefox too: see [Browser verification](../maintainers/verification-browser.md).

### Local YouTube pages

[`e2e/support/youtubeScenario/`](../../e2e/support/youtubeScenario/) makes the pages. `liveStream()`, `replay()` and `videoWithoutChat()` describe what YouTube shows, and a test names only what is different:

```ts
await openOverlay({ youtube: liveStream({ chat: 'purchases' }) })
```

The pages look and react like YouTube only where the extension touches them. They do not take selectors or decisions from the product, because a mistake there would then be on both sides.

Requests that no local page answers are blocked in `fixture` and `production-chrome`, and a [test](../../e2e/fixtures/network.fixture.spec.ts) proves it. Scripts in `scripts/verify/` use the same pages in plain Node, so these files import each other with the `.ts` extension; [`compiler.contract.spec.ts`](../../e2e/support/youtubeScenario/compiler.contract.spec.ts) checks that.

## Commands

| Command | Runs |
| --- | --- |
| `yarn verify:plan` | [Suggest checks for a diff](#planning-checks) without running them |
| `yarn docs:check` | Local documentation links, images, headings and command references |
| `yarn verify` | Documentation, translations, store texts, format, types, unit and DOM tests with coverage, and contract tests. Required for code, configuration or dependencies |
| `yarn test:core`, `yarn test:dom`, `yarn test:contracts` | One Vitest project. Add a file or folder to run a part |
| `yarn e2e` | The browser tests on local pages. Add a file or folder to run a part: `yarn e2e e2e/scenarios/settings` |
| `yarn test:package` | Builds the Chrome and Firefox packages and checks them |
| `yarn verify:firefox-source` | Rebuilds Firefox from the source ZIP after `yarn test:package` and compares file bytes |
| `yarn verify:overlay-cli` | [Inspector](../maintainers/verification-browser.md#状態確認) privacy, exit codes, tab selection and focus on synthetic pages |
| `yarn verify:asset-delivery` | Builds production Chrome and checks [CSS and locale delivery](#connection-policy-regression) under three policies |
| `yarn verify:settings-embedding` | Builds production Chrome and tests permitted and blocked settings frames |
| `yarn verify:background-capture` | Builds production Chrome and tests fullscreen capture, overlay inspection and focus restoration |
| `yarn verify:pinned-ellipsis` | [Pinned message paint](../architecture/overlay-and-styling.md) before and after color changes |
| `yarn e2e:production:chrome` | Unpacks the production Chrome ZIP and starts it |
| `yarn e2e:canary` | The real YouTube. `yarn e2e:live` and `yarn e2e:archive` run a part |
| `yarn capture:store-assets` | Takes the store pictures |

Local coverage runs print totals. Find uncovered lines in `.wxt/coverage/coverage.txt` and per-file counts in `.wxt/coverage/coverage-summary.json` from the same run. CI keeps the full table in the job log.

Focused Vitest runs use the WXT test plugin without probing for a free dev-server port. The [dev output lock test](../../config/devOutputLock.unit.spec.ts) in `yarn verify` still needs a real loopback socket. For `EPERM` or `EACCES`, run the gate where local listeners are allowed. For `EADDRINUSE`, check for another writer in this checkout.

`yarn e2e` builds `.output/chrome-mv3-testing` first. Install its browser once with `yarn playwright install --with-deps chromium`.

`bash scripts/verify/browser-docker.sh fixture` runs the browser tests on Linux, as CI does. It needs Docker, and network access for what is not cached. The script copies the checkout into a container with the Playwright version from `package.json` and the Node major from `mise.toml`, so your `node_modules` and builds stay as they are. Playwright options follow the project: `… fixture e2e/scenarios/settings`. `production-chrome` works too, and installs `unzip` in the container if needed. Reports go to `.cache/browser-docker/`; set `YLC_DOCKER_RESULTS_DIR` for each run when you start several. `docker volume rm ylc-browser-yarn-cache` removes the cached dependencies. The processor and fonts may differ from GitHub's runner.

### Planning checks

From the repository root, choose one scope. The [planner](../../scripts/verify/plan.mjs) also works before installing dependencies with `node scripts/verify/plan.mjs` on Node.js 26.

| Scope | Example |
| --- | --- |
| Working tree against HEAD, including staged changes, deletions and non-ignored new files | `yarn verify:plan` |
| Branch and working tree since the merge base with a locally available ref | `yarn verify:plan --base origin/main` |
| Only the named files, even before editing | `yarn verify:plan entrypoints/content/runtime/resolveChatDecision.ts` |

Add `--json` for all matching focused tests, setup hints, suggested checks and review steps. The planner reads paths and local setup files. It never installs dependencies, fetches a base, starts a browser or runs the proposed commands. A successful exit means the plan was produced.

Choose scenarios by the [behavior that changed](../engineering.md#find-a-focused-test). Paths can suggest a whole folder or miss an interaction that crosses folders. Keep the [required checks](../../CONTRIBUTING.md#verify-your-change) and review real-browser needs separately. When changing [the routing rules](../../scripts/verify/verification-plan.mjs), test the affected case and a neighboring case with `yarn test:contracts scripts/verify/plan.contract.spec.mjs`.

### Import boundaries

During `yarn check`, [Biome](../../biome.json) rejects direct imports of test helpers into extension code. Put test setup in a spec or share production logic through `shared/`. Browser scenarios and their helpers must observe YouTube independently. Use [test selectors](../../e2e/utils/selectors.ts) and [local pages](#local-youtube-pages) so a broken product probe cannot hide its own failure. The [fingerprint reporter](../../e2e/support/compatibilityFingerprint.ts) uses product probes to record drift.

The [import contract](../../tests/contracts/importBoundaries.contract.spec.ts) runs Biome on allowed and forbidden examples. The rule checks import paths. Review indirect dependencies and the actual expectations separately.

## Browser results

Read the console summary first. The default Playwright reporters write `test-results/fixture-summary.json` or `test-results/production-chrome-summary.json` and add counts to the GitHub job summary. The build directory label, manifest version and SHA-256 of the input content script identify what was supplied to the runner. Confirm actual installation and rendering in the browser where those matter.

- `executed` counts tests once, including failures and flaky passes. `retried` counts tests with multiple attempts. A skipped or unrun test supplies no passing evidence.
- `passed` means a clean run. `degraded` flags partial skips, unrun tests or flaky passes even when the command succeeds. A failure, including a declared expected failure, or zero executed tests makes the command fail. Check `state` as well as Playwright's original `runStatus`.
- `attention` lists the test file and line, outcome and status of each attempt. Its `artifacts` paths are relative to the JSON file. Start with the extension diagnostics for frame, switch, control and error counts. The Playwright error context, screenshots, traces and HTML report can include page content. Review them locally with `yarn playwright show-report` before sharing anything. HTML stays closed by default.

Playwright cleans its output directory at the next run. To retain separate results, choose unique paths for both outputs, for example `PLAYWRIGHT_HTML_OUTPUT_DIR=.cache/chat/html yarn e2e e2e/scenarios/session/noChat.fixture.spec.ts --output=.cache/chat/results`. Use separate checkouts for simultaneous builds. Test discovery and custom reporters can omit the summary.

## Documentation checks

`yarn docs:check` reads Git's current file inventory, including non-ignored additions, without visiting links or executing examples. It checks inline local links and images, HTML links and images, simple heading fragments, Yarn command names and script paths in inline code or shell blocks. For a literal test path following a focused command, it checks the path and the test's project suffix. It covers the contributor guides, translations, templates and [repository skills](../../.agents/skills/). Historical reviews, release notes, drafts and store listing copy are excluded. Review external destinations, flags, translated meaning and image contents separately.

## Package contract

Browser tests load `.output/chrome-mv3-testing`, which has the same files as the product and nothing extra for tests. The production smoke test loads the unpacked production ZIP instead, through `YLC_EXTENSION_OUTPUT_DIR`.

The package contract rejects:

- source maps, spec/test files, and fixture assets;
- manifest permissions or public resources outside policy;
- a missing content-script registration for `content-scripts/content.js`;
- a missing popup or popup registration, or a missing or empty content stylesheet served by the background handler;
- a toolbar button whose title, taken from the popup page's `<title>`, is not the product name;
- an empty background or content script, or extension page;
- runtime or manifest locale inventories that differ from `language_codes.json`, and a missing or invalid `locales/_keys.json`;
- runtime locale arrays with invalid values or lengths, or any packaged locale asset whose bytes differ from `public/`;
- mismatches between unpacked output and ZIP inventory or any file's bytes;
- duplicate ZIP paths that would make the packaged content ambiguous;
- ZIP entries whose decompressed bytes do not match their CRC;
- Firefox source-archive inputs that cannot be reconstructed from tracked files.

The package checker reports ZIP and component sizes for both browsers and the source archive. These measurements do not impose size limits; permissions, packaged contents, and byte-for-byte ZIP consistency remain enforced.
Non-empty script, stylesheet and page checks detect empty assets only; they do not prove that the code, styling or UI works. Browser behavior is verified separately.

`yarn locales:check` compares generated `public/` assets with authored translations. The package checker separately compares packaged locale assets with `public/`, even when the unpacked output and ZIP agree with each other.

The Firefox source archive includes the Yarn release selected by `packageManager` and the WXT helper that validates its `.yarnrc.yml` path. The checker rejects a missing release, inconsistent source configuration, or missing locale generator inputs or generated outputs for any authored language; source reconstruction uses that same validated release and runs the archived locale generator in check mode before installation.

## Connection policy regression

When changing packaged runtime asset delivery, build and check it with:

```bash
yarn verify:asset-delivery
```

This requires OpenSSL and installed Playwright Chromium. It starts a local HTTPS fixture, maps the YouTube origin to that server in a disposable profile, and verifies actual extension installation, Service Worker control, fullscreen UI, and zero extension-asset policy errors under no policy, report-only, and enforced Connection Allowlists. The temporary certificate exception is scoped to that test browser. No live YouTube content or account profile is used. Settings dialog rendering is checked for no-policy and report-only pages. To demonstrate the original failure, pass the path to an archived pre-fix unpacked build to `node scripts/verify/connection-policy.browser-test.mjs` followed by `--expect-unsafe`.

For settings frame policy, run `yarn verify:settings-embedding`. It checks the extension and YouTube parents and rejects a hostile ancestor even when the immediate parent is allowed.

`yarn verify:background-capture` builds production Chrome and checks native fullscreen, actual video and translucent chat pixels, composer availability, and restoration of the previously active tab against an offline fixture.

Verification helpers transfer a newly created background tab to the caller only after navigation succeeds. Attachment or navigation failure closes that owned target without closing existing tabs or replacing the original error with a cleanup failure. `verification-target.contract.spec.mjs` covers these ownership outcomes.

## CI

Pull requests and pushes to `main` run the same two jobs side by side. Neither waits for the other or passes files to it.

- `quality` runs `yarn verify`, then `yarn test:package` for the production Chrome and Firefox packages.
- `browser` runs local fixtures and the inspector CLI, then shares a fresh production Chrome build across the asset, embedding and background capture checks. On failure it keeps available Playwright reports and traces.

Both use the latest release of the Node.js major in `mise.toml`, and the Yarn release that is pinned in `package.json` and `.yarnrc.yml`.

Starting the exact production Chrome ZIP belongs to the release candidate, which runs `yarn verify:release:ci`. Release-candidate and store-publication workflows remain manual.

If GitHub shows a job as running after every step, including `Complete job`, has succeeded, inspect the job record as well as the step results: `gh api repos/{owner}/{repo}/actions/jobs/JOB_ID --jq '{status, conclusion, started_at, completed_at, steps}'`. Keep the run and job IDs, timestamps and runner identity for diagnosis; successful steps are not a completed successful job. Similar GitHub-hosted runner status inconsistencies have been [reported upstream](https://github.com/orgs/community/discussions/209225). A new run provides separate evidence and does not change the unresolved result of the old run.

## Release

`yarn verify:release:ci` adds production packaging, Firefox source reconstruction, deterministic browser projects, and exact Chrome ZIP startup. Candidate CI uses this deterministic command. `yarn e2e:canary:production` runs the strict external canary against the extracted production Chrome ZIP with zero retries; `yarn verify:release` combines both commands for local release checks. The release-candidate workflow produces immutable artifacts and proof; publication verifies and promotes those bytes without rebuilding.

`scripts/verify/check-release-workflow.mjs` validates the release/publish workflow shape and runs inside `yarn check`. Each store job must bind its own checkout, immutable artifact download, and protected environment; matching those strings elsewhere in the workflow is insufficient. The trusted dispatch-ref guard must exist before validation checkout and exit with failure inside its non-main branch regardless of its display name or explanatory text. `scripts/verify/release-workflow.contract.spec.mjs` exercises these job boundaries without running a workflow.

Publication selects a successful candidate Actions run, validates its workflow, main commit and current attempt, and downloads its immutable artifact ID with digest enforcement. Mutable draft Release attachments are not publication inputs. `scripts/verify/release-candidate.contract.spec.mjs` covers the metadata trust boundary without running or publishing a release.

## Canary

Workers in a canary run share a temporary live-source cache. Each run gets its own directory, removed at teardown. Source discovery logs omit stream identifiers. The `livePageUrl` fixture opens and checks the live source in the test tab, including on a cache hit. Continue in that tab. Opening the same address again can replace the working player before the fullscreen check.

Canary skips are reserved for YouTube-owned preconditions. The shared [external-wait boundary](../../e2e/support/externalYouTubePreconditions.ts) converts only Playwright timeouts into missing prerequisites; unexpected test or browser errors propagate. Live/archive source discovery and native-chat opening also preserve unexpected helper failures. Once a usable page and fullscreen state exist, missing extension UI or chat is a failure. A no-chat assertion also requires a running content session before checking that UI is absent.

No current canary uses Playwright's expected-failure annotation. If one is added, an assertion that fails as expected is still reported as a failure in both ordinary and strict canary runs, including after a retry; it is not successful compatibility evidence. A failed attempt followed by a passing retry remains flaky.

YouTube precondition selectors are defined independently in [`e2e/utils/selectors.ts`](../../e2e/utils/selectors.ts). Reusing the production selector catalog here could turn a product selector regression into an unavailable-source skip. Native-chat readiness accepts a complete renderer and message list even when a viewer quotes an unavailable-chat message. Structural error renderers take precedence.

The fingerprint reporter uses the product probe definitions to identify compatibility drift. A generic player toggle only counts as an archive control candidate when a native chat host exists. Ordinary videos can have several matching toggles unrelated to chat. This diagnostic check does not decide whether a test runs.

The [canary fixture](../../e2e/fixtures/canary.ts) records a compatibility fingerprint and screenshot for each scenario at teardown. If a test leaves fullscreen, call `await recordCompatibility()` after checking the overlay and before exiting. The fixture keeps that observation through cleanup. The reporter records executed, skipped, failed, and compatibility fingerprint data for operator review. Its [contract](../../tests/contracts/canary-summary.contract.spec.ts) exercises the real runner without a browser, including capture across files on one worker.

The manually triggered [standalone canary](../../.github/workflows/canary.yml) and local strict canary retain non-success results for skipped or unavailable sources. The standalone workflow uses a production ZIP and zero retries. External YouTube availability does not block candidate packaging. Publication instead requires an explicit Chrome/Firefox review attestation, an HTTPS QA record link, and a reviewed artifact ID matching the validated candidate attempt. The link contents are not automatically verified; this is a maintainer attestation, not proof that browser QA happened. Human real-browser evidence remains part of release operation; see the [maintainer runbook](../maintainers/release-runbook.md).

## Checking appearance

No test compares the interface with stored pictures. They had to be retaken on Linux after every intended design change, while layout, contrast and behavior already have their own assertions. Look at a visible change yourself and put before/after pictures in the pull request.

Effects that styles alone cannot prove are measured within one run, so they need no stored picture. The [blur test](../../e2e/scenarios/chat/blur.fixture.spec.ts) takes two pictures in the same run, without and with the blur, and compares how sharp their edges are: the video behind the chat gets softer, while the text and the rest of the video stay as they were.
