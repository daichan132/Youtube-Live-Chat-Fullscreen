# Test contract matrix

Tests are separated by the boundary they prove. Pull-request source and package gates stay deterministic; real YouTube compatibility remains in the canary layer.

| Behavior | Core (`node`) | DOM (`jsdom`) | Fixture E2E | Package contract | Real YouTube canary |
| --- | --- | --- | --- | --- | --- |
| URL and live/archive/no-chat decision | Primary | Observation integration | Representative routes and lifecycle |  | Compatibility only |
| iframe borrow/restore | Pure transition rules | Primary ownership behavior | Exact browser lifecycle |  | Representative smoke |
| settings normalize/migration | Primary | Storage synchronization | Representative round trip |  |  |
| overlay geometry/style | Placement math | Pointer/observer behavior | Browser boundary |  |  |
| popup/content messaging | Payload shape | Extension API integration | One round trip |  |  |
| locales and permissions | Locale resolution | Rendering | Representative locale UI | Primary inventory/manifest policy |  |

## Choosing assertions

Start from a user-visible outcome or a documented boundary. Expected values should come from that contract, rather than the implementation's calculations or a stub's return value.

- Exercise owned collaborators together when their result matters. The [runtime persistence tests](../../shared/runtime/persistenceRecovery.dom.spec.ts) use the real settings repository and controlled browser storage to check saved domains, reopening, failed imports, and Retry.
- Assert saved values, rendered controls, exported data, or externally delivered messages. Avoid fixing internal delegation order or query-call counts unless the count itself protects a documented scheduling or resource limit.
- Keep explicit package, privacy, cleanup, and bounded-retry contracts. Replacing every mock or deleting every source check would lose useful protection.
- Replace or remove a redundant test when an existing behavior test already protects its contract. Keep pure transformations in the Node project and browser-dependent behavior in DOM or browser tests.

For unchanged settings, the persistence tests check the complete stored domains and their writer IDs after no-op edits. This detects unintended writes without requiring a particular state-object identity. The popup switch test also checks the saved value after reopening and confirms that changing it leaves the theme domain alone.

Coverage helps locate gaps; a higher number is not evidence that assertions catch faults. When strengthening a weak test, temporarily introduce a representative fault, confirm the new assertion fails, and restore the implementation. Also check an equivalent implementation change when refactoring resistance is the reason for the replacement.

For real-input press-and-hold tests, sample the rendered layout after release and require it to stay unchanged over later repeat intervals. A repeat can legitimately run between an earlier snapshot and delivery of the release command. Controlled-clock DOM tests separately pin exact activation counts and the absence of an extra release click.

For geometry, specify the player dimensions and expected pixels or storage ratios directly; importing the production converter into both sides of an assertion can hide a conversion defect. The [popup browser scenarios](../../e2e/scenarios/popup/popup.spec.ts) also verify the network blocker against an offline fallback that would succeed without it, so DNS failures cannot make the test pass. Scenario classification is checked once in [`projectClassification.spec.ts`](../../e2e/config/projectClassification.spec.ts); fixture API behavior is exercised by the browser scenarios rather than a list of prototype method names.

The [overlay interaction scenario](../../e2e/scenarios/live/overlayInteraction.fixture.spec.ts) checks that each chat visibility setting affects its corresponding native element while leaving the other elements visible. It also checks emoji category colors and native reaction button colors in the browser. CSS source strings alone cannot prove a declaration applies to the intended element or survives the build.

For generated locales, compare each bundled value with the authored translation at its key. Regenerating expected files with the same compiler cannot detect a compiler mapping fault. The generated locale and translation-key types are also checked as TypeScript unions against authored files, so a string appearing in the wrong type does not satisfy the check.

`yarn store:check` checks every shipped summary against its locale's capability patterns. The pattern tests focus on independent examples of misleading or wrong-surface copy, rather than repeating that check once per current locale.

Absence assertions need a working prerequisite. The [no-chat scenario](../../e2e/scenarios/live/noChatVideo.fixture.spec.ts) shows a live overlay between two no-chat pages, so an extension that never starts cannot satisfy the whole test. Failure-recovery tests should first acquire the resource they claim to release. Canary reporter contracts execute browser-free passing, failing, skipped, and retried tests through the real runner; the release-proof CLI contract verifies known artifact bytes and rejects same-size corruption in a disposable project.

Browser setup and assertions need independent evidence too:

- Use native composed events for Shadow DOM boundaries. Supplying a fabricated event path can accept an implementation that incorrectly uses the retargeted host as the clicked element. The [click-away tests](../../shared/hooks/useShadowClickAway.spec.tsx) keep an actual shadow menu open for inside clicks and close it for outside clicks.
- Check browser layout where layout matters. The [overlay interaction scenario](../../e2e/scenarios/live/overlayInteraction.fixture.spec.ts) verifies that the drag shield covers the chat at nine points and disappears after release; CSS utility names alone do not prove input protection.
- [`patchOverlayStore`](../../e2e/utils/storageHelper.ts) rejects setup when the complete appearance and geometry values read back from Storage differ from the requested state. An older valid envelope or the intended write payload is not proof that setup succeeded.
- Before asserting that extension UI stays absent, establish that the content runtime has processed the current fullscreen page through its public status response. DOM absence alone also matches a content script that never started.
- A loaded chat assertion requires an accessible document with its chat renderer and message list, and no structural error renderer. An iframe that navigated to a non-blank URL can still contain only a loading or error page.

For the first pointer action in a newly mounted settings iframe, DOM visibility alone can precede native input routing. `waitForFramePointerTarget` moves the real pointer until the target inside that frame matches `:hover`, then the scenario sends its click once and asserts the selected tab and rendered panel. It does not retry clicks or bypass hit testing. The preset usability scenario repeats fullscreen entry and settings creation to cover this boundary.

See [良いテストを書き、良いテストを見分ける](https://zenn.dev/nexta_/articles/unit-testing-principles-essence) and Khorikov's [When to Mock](https://enterprisecraftsmanship.com/posts/when-to-mock/) for the reasoning behind this approach.

CSS DOM tests resolve `currentColor` through the element's computed color and check outline longhands instead of shorthand spelling. Fixtures attach elements before reading computed styles and explicitly provide native link decoration. jsdom 31 normalizes time units and treats `-webkit-filter` as a `filter` alias; restoration fixtures use a consistent native value and priority for both names. Header and gift-quantity hover surfaces are verified with real pointer input in `overlayInteraction.fixture.spec.ts`, rather than synthetic mouseover in jsdom.

CI and release workflows ask `actions/setup-node` for the latest release in the Node.js major specified by `mise.toml`. Yarn is pinned to the bundled release specified in `package.json` and `.yarnrc.yml`.

## Vitest commands

- `yarn test:core`: `*.unit.spec.ts(x)` in Node.
- `yarn test:dom`: DOM/React/extension integration in jsdom. The project URL is `https://www.youtube.com/` so origin-sensitive route tests match production.
- `yarn test:contracts`: source, configuration, workflow, and E2E architecture contracts in Node.
- `yarn test:unit`: all three Vitest projects.
- `yarn test:coverage`: core and DOM with coverage thresholds.
- `yarn verify`: locale/store checks, Biome, TypeScript, coverage, and contract tests.
- `yarn test:package`: fresh production Chrome/Firefox packages plus manifest/output/ZIP contracts.

## Browser commands

Every testing-mode browser command builds `.output/chrome-mv3-testing` first.

- `yarn e2e` / `yarn e2e:fixture`: synthetic YouTube and popup fixtures; external network is not required.
- `yarn test:visual`: deterministic visual regression.
- `yarn test:accessibility`: deterministic axe checks.
- `yarn e2e:production:chrome`: extract and boot the exact production Chrome ZIP without a testing bridge.
- `yarn e2e:canary`: real YouTube compatibility checks.
- `yarn e2e:live` / `yarn e2e:archive`: canary narrowed by tags.
- `yarn capture:store-assets`: store asset capture through the dedicated project.

Install the Playwright browser explicitly with `yarn playwright install --with-deps chromium`.

To run the same Linux browser stack locally with Docker, use `bash scripts/verify/browser-docker.sh fixture`. The script uses the exact Playwright image version from `package.json`, verifies the Node major from `mise.toml`, copies the current checkout into an isolated container, installs the locked dependencies, and builds the testing extension. Pass Playwright options after the project, for example `bash scripts/verify/browser-docker.sh fixture --shard=1/2`. `accessibility`, `visual` and `production-chrome` are also supported. Reports and test results go to `.cache/browser-docker/`; set `YLC_DOCKER_RESULTS_DIR` to use a separate directory for each concurrent invocation. Dependencies are cached in the Docker volume `ylc-browser-yarn-cache`, which can be removed with `docker volume rm ylc-browser-yarn-cache` when no run is using it. This command needs Docker and network access for uncached dependencies; it does not alter the host's `node_modules` or build output.

The `production-chrome` option builds the production ZIP, installs `unzip` in the disposable container if needed, and tests the extracted ZIP without the testing bridge. It also needs access to the container image's Ubuntu package repository.

The Docker host architecture and fonts may differ from the pinned GitHub runner. A local visual mismatch is diagnostic evidence, not permission to replace Linux baselines from a different environment.

## Where a Vitest test belongs

New specs use an explicit suffix:

| Suffix | Project | Environment |
| --- | --- | --- |
| `*.unit.spec.ts(x)` | core | Node |
| `*.dom.spec.ts(x)` | dom | jsdom |
| `*.contract.spec.ts(x)` | contracts | Node |

The DOM wildcard still enrolls legacy/plain specs under `entrypoints/` and `shared/`, but it explicitly excludes unit and contract suffixes. There is no path-maintained legacy core list. New tests must choose their boundary in the filename.

The contracts project also includes configuration/support specs under `e2e/config/`, `e2e/support/`, and `scripts/verify/`.

All projects exclude `.cache/`, `.output/`, and `.wxt/`. Ignored nested worktrees must not add another checkout's tests to the current result. The [discovery contract](../../e2e/config/vitestDiscovery.contract.spec.ts) runs the real Vitest CLI to check each project's enrollment and these exclusions.

## Playwright classification

Every scenario under `e2e/scenarios/` is listed exactly once in `e2e/config/projectClassification.ts`.

- deterministic YouTube scenarios use `.fixture.spec.ts`;
- popup scenarios are deterministic without that suffix;
- real YouTube scenarios belong only to the canary list.

The classification contract rejects missing, duplicate, or incorrectly named scenarios. It also runs Playwright's browser-free `--list` command to verify that the configured fixture and canary projects actually discover their assigned files, with retries disabled for fixtures in CI. Tags describe and narrow tests but do not choose their project.

Synthetic YouTube scenarios use the typed API under `e2e/support/youtubeScenario/`. The compiler owns route URLs, fixture HTML, player identity, and chat routes. Scenario files own only state and assertions. The route model supports watch, direct-live, and channel-live entries.

`initializeScenarioDocument.ts` provides the self-contained fixture browser code used by both initial HTML and SPA replacement. It installs player metadata, native iframe navigation, fullscreen controls, and the boundary click counter. SPA replacement keeps history, fullscreen exit, generation advancement, and navigation event ordering in `YouTubeScenario.spaNavigate`. Fixture initialization does not import product selectors or decisions, and assertions remain independent.

The compiler is also imported directly by native Node verification CLIs. Runtime TypeScript imports in that module graph use explicit extensions; `compilerNode.contract.spec.ts` exercises this boundary in a fresh Node process without Vite resolution.

Fixture HTML is checked as a [parsed DOM](../../e2e/support/youtubeScenario/youtubeScenario.dom.spec.ts), so equivalent attribute formatting does not cause failures. Input-safety and native-Node contracts remain separate.

## Production/testing package boundary

WXT adds the Playwright bridge only in `testing` mode. Testing projects load `.output/chrome-mv3-testing`; production smoke loads the extracted production ZIP with `YLC_REQUIRE_E2E_BRIDGE=0`.

The package contract rejects:

- the E2E bridge in production;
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

When changing packaged runtime asset delivery, run the production build and then:

```bash
node scripts/verify/connection-policy.browser-test.mjs
```

This requires OpenSSL and installed Playwright Chromium. It starts a local HTTPS fixture, maps the YouTube origin to that server in a disposable profile, and verifies actual extension installation, Service Worker control, fullscreen UI, and zero extension-asset policy errors under no policy, report-only, and enforced Connection Allowlists. The temporary certificate exception is scoped to that test browser. No live YouTube content or account profile is used. Settings dialog rendering is checked for no-policy and report-only pages; enforced cross-origin iframe navigation is a separate restriction and is not claimed by this asset-delivery check. An archived pre-fix unpacked build may be supplied as the first argument with `--expect-unsafe` to demonstrate the original failure.

`yarn verify:background-capture` builds production Chrome and checks native fullscreen, actual video and translucent chat pixels, composer availability, and restoration of the previously active tab against an offline fixture. Extra fixture scripts resolve their own DOM targets rather than relying on variables scoped inside the shared initializer.

Verification helpers transfer a newly created background tab to the caller only after navigation succeeds. Attachment or navigation failure closes that owned target without closing existing tabs or replacing the original error with a cleanup failure. `verification-target.spec.mjs` covers these ownership outcomes.

## CI ownership

- `quality` runs `yarn verify`.
- `package`, after quality, builds Chrome and Firefox production ZIPs and verifies package contracts.
- `package` also builds and uploads the testing extension consumed by the next job. The production Chrome ZIP artifact is uploaded only for `workflow_dispatch`, where the packaged startup smoke consumes it.
- `browser-shards` runs the complete fixture project in two isolated runners on pull requests and pushes to `main`; shard 1 also runs accessibility. Manual runs add the visual project against the same testing artifact. The `browser-contracts` check succeeds only when both shards succeed, and each shard uploads separately named diagnostics.
- `production-package-smoke` is manual and boots the exact production Chrome ZIP.

The testing build is therefore always consumed, while visual regression and exact-artifact startup remain explicit manual gates.
Direct pushes to `main` run the same quality, package and browser gates as pull requests. A merged pull request therefore runs these gates both before and after the merge. CI concurrency groups include the event type, so a push cannot cancel a manual visual or production smoke run. Release-candidate and store-publication workflows remain manual.

If GitHub shows a job as running after every step, including `Complete job`, has succeeded, inspect the job record as well as the step results: `gh api repos/{owner}/{repo}/actions/jobs/JOB_ID --jq '{status, conclusion, started_at, completed_at, steps}'`. Keep the run and job IDs, timestamps and runner identity for diagnosis; successful steps are not a completed successful job. Similar GitHub-hosted runner status inconsistencies have been [reported upstream](https://github.com/orgs/community/discussions/209225). A new run provides separate evidence and does not change the unresolved result of the old run.

## Release ownership

`yarn verify:release:ci` adds production packaging, Firefox source reconstruction, deterministic browser projects, and exact Chrome ZIP startup. Candidate CI uses this deterministic command. `yarn e2e:canary:production` runs the strict external canary against the extracted production Chrome ZIP with zero retries; `yarn verify:release` combines both commands for local release checks. The release-candidate workflow produces immutable artifacts and proof; publication verifies and promotes those bytes without rebuilding.

`scripts/verify/check-release-workflow.mjs` validates the release/publish workflow shape and runs inside `yarn check`. Each store job must bind its own checkout, immutable artifact download, and protected environment; matching those strings elsewhere in the workflow is insufficient. The trusted dispatch-ref guard must exist before validation checkout and exit with failure inside its non-main branch regardless of its display name or explanatory text. `scripts/verify/release-workflow.spec.mjs` exercises these job boundaries without running a workflow.

Publication selects a successful candidate Actions run, validates its workflow, main commit and current attempt, and downloads its immutable artifact ID with digest enforcement. Mutable draft Release attachments are not publication inputs. `scripts/verify/release-candidate.spec.mjs` covers the metadata trust boundary without running or publishing a release.

## Canary classification

Canary skips are reserved for YouTube-owned preconditions. The shared [external-wait boundary](../../e2e/support/externalYouTubePreconditions.ts) converts only Playwright timeouts into missing prerequisites; unexpected test or browser errors propagate. Live/archive source discovery and native-chat opening also preserve unexpected helper failures. Once a usable page and fullscreen state exist, missing extension UI or chat is a failure. A no-chat assertion also requires a running content session before checking that UI is absent.

No current canary uses Playwright's expected-failure annotation. If one is added, an assertion that fails as expected is still reported as a failure in both ordinary and strict canary runs, including after a retry; it is not successful compatibility evidence. A failed attempt followed by a passing retry remains flaky.

YouTube precondition selectors are defined independently in [`e2e/utils/selectors.ts`](../../e2e/utils/selectors.ts). Reusing the production selector catalog here could turn a product selector regression into an unavailable-source skip. The fingerprint reporter still uses the product probe definitions to identify compatibility drift. Native-chat readiness accepts a complete renderer and message list even when a viewer quotes an unavailable-chat message; structural error renderers take precedence.

The reporter records executed, skipped, failed, and compatibility fingerprint data for operator review.

The manually triggered [standalone canary](../../.github/workflows/canary.yml) and local strict canary retain non-success results for skipped or unavailable sources. The standalone workflow uses a production ZIP without the test bridge and zero retries. External YouTube availability does not block candidate packaging. Publication instead requires an explicit Chrome/Firefox review attestation, an HTTPS QA record link, and a reviewed artifact ID matching the validated candidate attempt. The link contents are not automatically verified; this is a maintainer attestation, not proof that browser QA happened. Human real-browser evidence remains part of release operation; see the [maintainer runbook](../maintainers/release-runbook.md).

## Visual baselines

Visual baselines are evaluated on the pinned Ubuntu runner with Playwright Chromium. Do not regenerate Linux baselines from macOS. Compositor-sensitive effects such as blur also use behavioral/pixel metrics rather than relying only on a screenshot match.

The blur visual contract compares background edge energy and unchanged pixels outside the overlay. Foreground text must retain its bounds and edge contrast within 5%; identical glyph RGB values are not required because backdrop compositing changes Linux text antialiasing. Both screenshots are attached for inspection. An absent or blurred readability probe must fail.
