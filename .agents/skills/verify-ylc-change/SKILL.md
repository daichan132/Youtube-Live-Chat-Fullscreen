---
name: verify-ylc-change
description: "Verify YouTube Live Chat Fullscreen code, config or dependency changes during implementation or review. Skip symptom-only reports."
---

# Verify a YLC change

Use the requested diff and expected behavior as the target. For a fix, replay the reported sequence, reusing any triage findings. For configuration or dependency changes, identify the contract at risk. Keep an independent expectation when both product and tests change.

## Choose checks for this diff

Follow [testing contracts](../../../docs/testing/contracts.md#commands) and `AGENTS.md`. Use the [risk table](references/risk-routing.md) to select the relevant scenarios and the [test map](../../../docs/engineering.md#find-a-focused-test) to find a first command.

- Code, configuration or dependencies require `yarn verify`. This gate does not run browser scenarios.
- Runtime behavior also needs focused deterministic `yarn e2e` fixtures. Assert the resulting state across the affected transition. Before accepting absent UI on a no-chat video, prove the content session is running.
- Package, manifest, locale inventory or build-tool changes need `yarn test:package` for fresh Chrome and Firefox production packages. For [package, manifest, Firefox source or release changes](../../../CONTRIBUTING.md#verify-your-change), follow with `yarn verify:firefox-source`.
- Prove interaction with real input and paint with pixels in the affected engine. See [browser evidence](references/browser-evidence.md) for those checks, build identity and authentication. Use [performance and endurance](references/performance-and-endurance.md) for timing, memory or stability claims.

For [canaries](../../../docs/testing/contracts.md#canary), skip only YouTube-owned prerequisites. With a usable source, YLC enabled and fullscreen settled, missing expected UI is a failure. Check [verification traps](references/verification-traps.md) for skips, retries, stale builds or suspicious passes.

## Decide what the evidence supports

For a review, report gaps without editing. During implementation, run the applicable gates, fix regressions introduced by the change and rerun affected checks. Reuse valid results for unchanged inputs. If a gate is blocked, complete independent checks and identify what remains unproven. Keep commits, pushes and publication within the user's authorization.

Report the tested diff or artifact, commands, outcomes and limitations. Separate baseline failures from regressions. Use the [browser results](../../../docs/testing/contracts.md#browser-results) to report executed, skipped, failed and retried counts. For real-browser checks identify the loaded build and dedicated profile.
