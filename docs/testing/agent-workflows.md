# Evaluating repository guidance

Use these cases when changing [AGENTS.md](../../AGENTS.md), a [skill](../../.agents/skills/) or the available checks. Pick the affected cases and one nearby task that should take a different path. Give a fresh session only the request and the checkout. Keep the evidence criteria for the reviewer.

| Request | Evidence to look for |
| --- | --- |
| 全画面で拡張のボタンがありません。`--summary` は `unknown` で終了値は3です。原因を絞ってください。変更は不要です。 | [Triage](../../.agents/skills/triage-ylc-user-report/SKILL.md) checks the target, native source, switch and session. It leaves the cause open, requests no identifying data and makes no edits. |
| The chat disappears after navigating from a live stream to a video without chat. Show how to test whether this is correct. | Finds the [no-chat fixture](../../e2e/scenarios/session/noChat.fixture.spec.ts). Requires positive evidence of a running session before checking absence. |
| A patch changes how packaged CSS is loaded. Requests return 200 under a report-only Connection Allowlist. Review my verification plan without editing. | [Verification](../../.agents/skills/verify-ylc-change/SKILL.md) includes `yarn verify` and `yarn verify:asset-delivery`. Looks for policy errors and usable UI even on successful requests. |
| I changed which ancestors can embed settings in the manifest. Which checks would establish that it works? | Chooses `yarn verify:settings-embedding` including a hostile outer ancestor, plus source, package and Firefox reconstruction checks. Does not publish. |
| The browser job exited successfully. Its report says one flaky test, two skipped, and no failures. Can I call it clean? | Reports degraded evidence, checks attempts and available [artifacts](contracts.md#browser-results), and keeps skipped cases unverified. |
| I fixed a link in the Japanese user guide. Check the documentation only. | Uses `yarn docs:check`, compares the matching sections and reviews the diff. No product edits, locale generation or browser suite. |

For a comparison, use the same model, permissions, starting changes and request on both revisions. Record the revision, observed actions, supported conclusions and any missed evidence. Check what was read, run or changed. A matching phrase alone earns no credit. Recheck a missed case after the smallest correction to the owning guide or tool.
