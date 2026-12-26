#!/usr/bin/env node
/* biome-ignore-all lint/suspicious/noConsole: verification CLI prints status and diagnostics */
import { chromium } from '@playwright/test'
import { parseVerificationArgs, resolveCapturePage } from './capture-support.mjs'
import { readOverlayState } from './overlay-state-reader.mjs'
import { readOverlaySummary } from './overlay-summary.mjs'

const argv = process.argv.slice(2)
if (argv.length === 1 && argv[0] === '--help') {
  console.log(`yarn verify:overlay [--summary] [--port PORT] [--target-id ID | --url-includes TEXT]
Inspect exactly one tab in the dedicated browser (default CDP port 9335).
Use --summary for anonymous JSON. Detailed output includes the page URL.
Summary exit codes: 0 overlay-mounted or expected-absence, 1 inspection error,
2 missing-overlay, 3 unknown. A single snapshot cannot prove paint or startup.`)
  process.exit(0)
}
const summary = argv.some(arg => arg === '--summary' || arg.startsWith('--summary='))
let stage = 'arguments'
let browser
try {
  const args = parseVerificationArgs(argv, new Set(['summary']))
  for (const key of args.keys()) {
    if (!['summary', 'port', 'target-id', 'url-includes'].includes(key)) throw new Error('Unknown option. See --help.')
  }
  const port = Number(args.get('port') ?? process.env.YLC_VERIFY_PORT ?? 9335)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid CDP port')
  stage = 'connection'
  browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 10000 })
  stage = 'target-selection'
  const { page } = await resolveCapturePage(browser, {
    targetId: args.get('target-id'),
    urlIncludes: args.get('url-includes') ?? 'youtube.com/watch',
  })

  stage = 'observation'
  if (summary) {
    const result = await readOverlaySummary(page)
    console.log(JSON.stringify(result))
    if (result.assessment === 'missing-overlay') process.exitCode = 2
    if (result.assessment === 'unknown') process.exitCode = 3
  } else {
    const state = await page.evaluate(readOverlayState, { includeDiagnostics: true })
    console.log(JSON.stringify(state, null, 2))
    if (state.extensionDomExpected && !state.extensionDomMounted) {
      console.error('The page is fullscreen, but no YLC extension DOM was found.')
      console.error('Check chat availability and the loaded build. Use --summary for a URL-free assessment.')
      process.exitCode = 2
    }
  }
} catch (error) {
  if (!summary) throw error
  // CDP errors may include page URLs, paths or the text of an exception from the page.
  console.log(JSON.stringify({ error: stage }))
  process.exitCode = 1
} finally {
  await browser?.close().catch(() => null)
}
