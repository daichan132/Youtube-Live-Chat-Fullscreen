import { appendFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { FullConfig, FullResult, Reporter, Suite, TestCase } from '@playwright/test/reporter'
import { DETERMINISTIC_PROJECT_NAMES } from '../config/projectNames'

const outcomeOf = (test: TestCase) => {
  const last = test.results.at(-1)
  if (!last) return 'notRun'
  if (test.outcome() === 'unexpected') return 'failed'
  if (last.status === 'skipped') return 'skipped'
  if (last.status !== 'passed') return 'failed'
  return test.outcome() === 'flaky' ? 'flaky' : 'passed'
}

// Keep the fast path small. Details for failures, retries and skips point back to Playwright's local artifacts.
const summarize = (tests: TestCase[], outputDir: string, runStatus: FullResult['status']) => {
  const counts = { passed: 0, failed: 0, flaky: 0, skipped: 0, notRun: 0, retried: 0 }
  const attention = []
  for (const test of tests) {
    const outcome = outcomeOf(test)
    counts[outcome]++
    if (test.results.length > 1) counts.retried++
    if (outcome === 'passed') continue
    const { file, line } = test.location
    const artifacts = test.results.flatMap(result =>
      result.attachments.flatMap(attachment => {
        if (!attachment.path || !['trace', 'screenshot', 'error-context', 'extension-diagnostics'].includes(attachment.name)) return []
        const relative = path.relative(outputDir, attachment.path)
        return relative.startsWith('..') || path.isAbsolute(relative) ? [] : [relative]
      }),
    )
    attention.push({
      file: path.relative(process.cwd(), file),
      line,
      outcome,
      attempts: test.results.map(result => result.status),
      artifacts,
    })
  }
  const executed = counts.passed + counts.failed + counts.flaky
  let state = 'passed'
  if (!executed) state = 'not-run'
  else if (counts.failed || runStatus !== 'passed') state = 'failed'
  else if (counts.skipped || counts.flaky || counts.notRun) state = 'degraded'
  return { state, executed, ...counts, attention }
}

export default class FixtureSummary implements Reporter {
  private suite?: Suite
  private config?: FullConfig

  onBegin(config: FullConfig, suite: Suite) {
    this.suite = suite
    this.config = config
  }

  async onEnd(result: FullResult) {
    if (!this.suite || !this.config) return
    let failed = false
    for (const name of DETERMINISTIC_PROJECT_NAMES) {
      const tests = this.suite.allTests().filter(test => test.parent.project()?.name === name)
      const project = tests[0]?.parent.project()
      if (!project || !tests.some(test => test.results.length)) continue
      const summary = summarize(tests, project.outputDir, result.status)
      const report = { project: name, build: this.config.metadata.ylcBuild, runStatus: result.status, ...summary }
      const file = path.join(project.outputDir, `${name}-summary.json`)
      await mkdir(project.outputDir, { recursive: true })
      await writeFile(file, `${JSON.stringify(report, null, 2)}\n`)
      const line = `${name} (${summary.state}) — ${summary.executed} executed, ${summary.failed} failed, ${summary.skipped} skipped, ${summary.notRun} not run, ${summary.retried} retried, ${summary.flaky} flaky`
      console.log(`${line}\n${path.relative(process.cwd(), file)}`)
      if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `\n${line}\n`)
      if (summary.failed || !summary.executed) failed = true
    }
    if (failed) return { status: 'failed' as const }
  }

  printsToStdio() {
    return false
  }
}
