---
name: triage-ylc-user-report
description: "Diagnose YouTube Live Chat Fullscreen bug reports, store complaints and compatibility failures. Skip requests solely to verify a patch."
---

# Diagnose a YLC report

Establish what failed, under which conditions, and what evidence distinguishes the likely causes. For diagnosis alone, keep the checkout unchanged. If the user also requested a fix, carry the trigger and expected behavior into implementation and [verification](../verify-ylc-change/SKILL.md) without waiting for a separate handoff. Posting replies or closing issues requires authorization.

## Follow the evidence

Reconstruct the shortest reported sequence, including relevant video mode and transitions. Group related reports by version, browser, timing and symptom. Treat store reviews as symptom reports. Popularity, issue status and historical matches cannot establish cause. Classify a request, conflict or defect only as far as the evidence allows. Reopen a source when its current contents matter.

Check the leading explanation against the current code, a focused fixture or an observation that could rule it out. For interaction, use real input. For paint, inspect pixels in the affected engine. Run the cheapest available check that separates plausible causes. If evidence is missing, ask only for what would change the diagnosis.

| Signal | Where to look |
| --- | --- |
| Missing switch, disabled UI, profile differences or incomplete report | [Report intake](references/report-intake.md) separates build identity, native source, the user’s on/off choice and readiness. Use the [browser runbook](../../../docs/maintainers/verification-browser.md) for live inspection. |
| Runtime failure | Match generation, status, leases and probes to preceding events. For `UNEXPECTED_RUNTIME_ERROR`, use the optional `failureStage` in [runtime diagnostics](../../../docs/maintainers/runtime-failure-diagnostics.md) to locate the operation. |
| Unresolved symptom | Pick the matching [failure pattern](references/failure-patterns.md#contents) to find a check that could rule out the suspected cause. Consult the [source register](references/source-register.md) only for provenance or requested maintenance. |

Use sanitized fields only. Exclude URLs, video IDs, chat text, usernames, raw exceptions and console dumps from questions and reports.

## Report the finding

Separate observed facts from inference. Give the reproduction, the supported cause or remaining uncertainty, and the result of the distinguishing check. If unresolved, say which observation would change the conclusion and how. For a proposed fix, identify the regression test or browser evidence that would demonstrate recovery.
