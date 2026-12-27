import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'
import { CANARY_PROJECT_NAME, FIXTURE_PROJECT_NAME, PRODUCTION_CHROME_PROJECT_NAME } from '../../e2e/config/projectNames'
import {
  type CanaryTestOutcome,
  renderCanarySummary,
  shouldFailCanaryRun,
  summarizeCanaryOutcomes,
} from '../../e2e/reporters/canarySummary'

const execute = promisify(execFile)
const require = createRequire(import.meta.url)
const projectRoot = resolve(import.meta.dirname, '../..')
const skipReason = 'Synthetic archive precondition is unavailable.'

// Run the actual canary fixtures in two files on one worker. A hook registered
// when a shared module is imported would only run in the first file.
const compatibilityTest = `import { test as canary } from ${JSON.stringify(join(projectRoot, 'e2e/fixtures/canary.ts'))}
const check = canary.extend({
  _extensionDiagnostics: async ({}, use) => use(undefined),
  page: async ({}, use) => {
    let captures = 0
    const page = {
      fullscreen: true,
      isClosed: () => false,
      evaluate: async () => ({
        playerProbe: 'player.v1.1', controlsProbe: 'controls.right.v1.1', chatProbe: 'chat.iframe.v2.1', archiveControlProbe: null,
        mode: 'live', source: 'borrowed-live',
        capabilities: { overlay: page.fullscreen, playerSwitch: true, nativeRestore: true },
      }),
      screenshot: async () => { captures++; return Buffer.from('fixture') },
    }
    await use(page)
    if (captures !== 1) throw new Error('Expected one compatibility capture per test')
  },
})`

const fixtureTests = {
  compatibility: `${compatibilityTest}
check('leaves fullscreen after the check', async ({ page, recordCompatibility }) => {
  await recordCompatibility()
  page.fullscreen = false
})`,
  mixed: `test('local canary passes', () => {})
test('local archive is skipped', () => { test.skip(true, ${JSON.stringify(skipReason)}) })`,
  failure: `test('local extension assertion fails', () => { throw new Error('Synthetic extension assertion failure') })`,
  expectedFailure: `test('known failing canary', () => { test.fail(); throw new Error('Known canary failure') })`,
  expectedFailureRetry: `test('known failing canary after retry', ({}, info) => {
  test.fail()
  if (info.retry > 0) throw new Error('Known canary failure after retry')
})`,
  flaky: `test('local canary recovers on retry', ({}, info) => {
  if (info.retry === 0) throw new Error('Synthetic transient failure')
})`,
  skipped: `test('local archive is skipped', () => { test.skip(true, ${JSON.stringify(skipReason)}) })`,
  artifact: `test('a failed interaction', async ({}, info) => {
  await info.attach('screenshot', { path: 'package.json' })
  await info.attach('extension-diagnostics', { path: 'manifest.json' })
  throw new Error('Private page error')
})`,
  cache: `test('has a cache for this run', async () => {
  const { writeFile } = await import('node:fs/promises')
  const path = process.env.YLC_LIVE_CACHE_FILE
  if (!path) throw new Error('Missing run cache')
  await writeFile(path, 'fixture')
  await writeFile('cache-path.txt', path)
})`,
}

const runReporterFixture = async (
  requireClean: boolean,
  scenario: keyof typeof fixtureTests = 'mixed',
  project: string = CANARY_PROJECT_NAME,
) => {
  const directory = await mkdtemp(join(tmpdir(), 'ylc-canary-reporter-'))
  const configPath = join(directory, 'playwright.config.ts')
  const isCanary = project === CANARY_PROJECT_NAME
  const jsonPath = isCanary ? join(directory, 'canary-summary.json') : join(directory, 'test-results', `${project}-summary.json`)
  const markdownPath = join(directory, 'step-summary.md')

  try {
    await writeFile(join(directory, 'package.json'), '{"type":"module"}\n')
    await mkdir(join(directory, 'content-scripts'))
    await writeFile(join(directory, 'manifest.json'), '{"version":"1.2.3"}')
    await writeFile(join(directory, 'content-scripts/content.js'), 'example')
    await writeFile(
      configPath,
      `import sourceConfig from ${JSON.stringify(join(projectRoot, 'playwright.config.ts'))}
import { resolve } from 'node:path'

const reporters = typeof sourceConfig.reporter === 'string' ? [[sourceConfig.reporter]] : sourceConfig.reporter
export default {
  ...sourceConfig,
  globalSetup: ${JSON.stringify(join(projectRoot, 'e2e/global-setup.ts'))},
  reporter: reporters?.map(([name, ...options]) => [
    name.startsWith('.') ? resolve(${JSON.stringify(projectRoot)}, name) : name,
    ...options,
  ]),
  outputDir: ${JSON.stringify(join(directory, 'test-results'))},
  retries: ${scenario === 'flaky' || scenario === 'expectedFailureRetry' ? 1 : 0},
  workers: 1,
  projects: [{ name: ${JSON.stringify(project)}, testDir: ${JSON.stringify(directory)}, testMatch: 'reporter*.fixture.spec.ts' }],
}
`,
    )
    await writeFile(
      join(directory, 'reporter.fixture.spec.ts'),
      `import playwright from ${JSON.stringify(require.resolve('@playwright/test'))}
const { test } = playwright

${fixtureTests[scenario]}
`,
    )
    if (scenario === 'compatibility') {
      await writeFile(
        join(directory, 'reporter2.fixture.spec.ts'),
        `${compatibilityTest}
check('stays in fullscreen', async () => {})`,
      )
    }

    const result = await execute(process.execPath, [require.resolve('@playwright/test/cli'), 'test', '--config', configPath], {
      cwd: directory,
      timeout: 15_000,
      env: {
        ...process.env,
        YLC_CANARY_REQUIRE_CLEAN: requireClean ? '1' : '0',
        YLC_EXTENSION_OUTPUT_DIR: directory,
        YLC_CANARY_SUMMARY_PATH: join(directory, 'canary-summary.json'),
        GITHUB_STEP_SUMMARY: markdownPath,
        PLAYWRIGHT_HTML_OPEN: 'never',
        PLAYWRIGHT_HTML_OUTPUT_DIR: join(directory, 'html-report'),
      },
    }).then(
      ({ stdout, stderr }) => ({ exitCode: 0, stdout, stderr }),
      error => {
        if (typeof error.code !== 'number' || error.killed) throw error
        return { exitCode: error.code as number, stdout: String(error.stdout), stderr: String(error.stderr) }
      },
    )
    const output = `${result.stdout}\n${result.stderr}`
    const readArtifact = async (file: string) => {
      try {
        return await readFile(file, 'utf8')
      } catch (error) {
        throw new Error(`Playwright reporter did not write ${file}\n${output}`, { cause: error })
      }
    }
    const json = JSON.parse(await readArtifact(jsonPath))
    if (!isCanary) {
      for (const { artifacts } of json.attention) {
        for (const artifact of artifacts) {
          expect(isAbsolute(artifact)).toBe(false)
          expect(artifact.startsWith('..')).toBe(false)
          expect((await readFile(join(directory, 'test-results', artifact))).length).toBeGreaterThan(0)
        }
      }
    }
    return {
      ...result,
      cache: scenario === 'cache' ? await readArtifact(join(directory, 'cache-path.txt')) : null,
      json,
      markdown: await readArtifact(markdownPath),
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

describe('Local browser evidence', () => {
  it.each([
    ['mixed', FIXTURE_PROJECT_NAME, 'degraded', 0, { executed: 1, passed: 1, skipped: 1 }],
    ['skipped', FIXTURE_PROJECT_NAME, 'not-run', 1, { executed: 0, skipped: 1 }],
    ['expectedFailure', FIXTURE_PROJECT_NAME, 'failed', 1, { executed: 1, failed: 1 }],
    ['flaky', FIXTURE_PROJECT_NAME, 'degraded', 0, { passed: 0, flaky: 1, retried: 1 }],
    ['artifact', PRODUCTION_CHROME_PROJECT_NAME, 'failed', 1, { failed: 1, retried: 0 }],
  ] as const)(
    'reports %s from the real runner',
    async (scenario, project, state, exit, counts) => {
      const result = await runReporterFixture(false, scenario, project)
      expect(result.exitCode, result.stdout + result.stderr).toBe(exit)
      expect(result.json).toMatchObject({
        ...counts,
        project,
        state,
        build: { directory: 'custom', version: '1.2.3', contentSha256: expect.stringMatching(/^[a-f0-9]{64}$/) },
        attention: [{ file: 'reporter.fixture.spec.ts', line: expect.any(Number) }],
      })
      expect(result.markdown).toContain(`${project} (${state})`)
      expect(JSON.stringify(result.json)).not.toContain('Private page error')
      if (scenario === 'flaky') expect(result.json.attention[0].attempts).toEqual(['failed', 'passed'])
      if (scenario === 'artifact') {
        expect(result.json.attention[0].artifacts).toEqual(
          expect.arrayContaining([
            expect.stringContaining('screenshot'),
            expect.stringContaining('extension-diagnostics'),
            expect.stringMatching(/trace\.zip$/),
          ]),
        )
      }
    },
    20_000,
  )

  it('isolates and cleans up the canary cache between runs', async () => {
    const first = await runReporterFixture(false, 'cache')
    const second = await runReporterFixture(false, 'cache')
    expect(first.cache).toBeTruthy()
    expect(first.cache).not.toBe(second.cache)
    for (const result of [first, second]) {
      expect(result.exitCode, result.stdout + result.stderr).toBe(0)
      await expect(readFile(result.cache ?? '')).rejects.toMatchObject({ code: 'ENOENT' })
    }
  }, 30_000)
})

const passed: CanaryTestOutcome = {
  title: 'live › auto open',
  file: 'e2e/scenarios/canary/fullscreenChatAutoOpen.canary.spec.ts',
  status: 'passed',
}

describe('Real YouTube canary summary', () => {
  it('records fullscreen compatibility once per scenario across files', async () => {
    const result = await runReporterFixture(true, 'compatibility')
    expect(result.exitCode, result.stdout + result.stderr).toBe(0)
    expect(result.json.outcomes.map((outcome: CanaryTestOutcome) => outcome.compatibilityState)).toEqual(['passed', 'passed'])
  }, 20_000)

  it.each([
    { lane: 'ordinary', requireClean: false },
    { lane: 'strict release', requireClean: true },
  ])(
    'publishes actual runner outcomes in the $lane lane without a browser',
    async ({ requireClean }) => {
      const result = await runReporterFixture(requireClean)
      const output = `${result.stdout}\n${result.stderr}`

      if (requireClean) expect(result.exitCode, output).not.toBe(0)
      else expect(result.exitCode, output).toBe(0)
      expect(result.json).toMatchObject({
        summary: { state: 'degraded', executed: 1, passed: 1, flaky: 0, skipped: 1, failed: 0 },
        runStatus: 'passed',
      })
      expect(result.json.outcomes).toHaveLength(2)
      expect(result.json.outcomes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ status: 'passed', title: expect.stringContaining('local canary passes') }),
          expect.objectContaining({ status: 'skipped', title: expect.stringContaining('local archive is skipped'), detail: skipReason }),
        ]),
      )
      expect(result.markdown).toMatch(/\|\s*State\s*\|\s*degraded\s*\|/)
      expect(result.markdown).toMatch(/\|\s*Executed\s*\|\s*1\s*\|/)
      expect(result.markdown).toMatch(/\|\s*Skipped\s*\|\s*1\s*\|/)
      expect(result.markdown).toContain(skipReason)
    },
    20_000,
  )

  it('reports a fully executed successful run', () => {
    expect(summarizeCanaryOutcomes([passed], 'passed')).toEqual({
      state: 'passed',
      executed: 1,
      passed: 1,
      flaky: 0,
      skipped: 0,
      failed: 0,
    })
  })

  it('publishes an actual extension assertion failure as failed rather than degraded', async () => {
    const result = await runReporterFixture(false, 'failure')
    expect(result.exitCode, `${result.stdout}\n${result.stderr}`).not.toBe(0)
    expect(result.json).toMatchObject({
      summary: { state: 'failed', executed: 1, passed: 0, flaky: 0, skipped: 0, failed: 1 },
      runStatus: 'failed',
    })
    expect(result.json.outcomes).toEqual([
      expect.objectContaining({ status: 'failed', detail: expect.stringContaining('Synthetic extension assertion failure') }),
    ])
    expect(result.markdown).toMatch(/\|\s*Failed\s*\|\s*1\s*\|/)
    expect(result.markdown).toContain('Synthetic extension assertion failure')
  }, 20_000)

  it.each([false, true])(
    'does not report an expected failing canary as passed (strict: %s)',
    async requireClean => {
      const result = await runReporterFixture(requireClean, 'expectedFailure')
      expect(result.exitCode, `${result.stdout}\n${result.stderr}`).not.toBe(0)
      expect(result.json).toMatchObject({
        summary: { state: 'failed', executed: 1, passed: 0, flaky: 0, skipped: 0, failed: 1 },
        runStatus: 'passed',
      })
      expect(result.json.outcomes).toEqual([
        expect.objectContaining({ status: 'failed', detail: expect.stringContaining('Known canary failure') }),
      ])
    },
    20_000,
  )

  it.each([false, true])(
    'does not accept an expected failure after retry as flaky success (strict: %s)',
    async requireClean => {
      const result = await runReporterFixture(requireClean, 'expectedFailureRetry')
      expect(result.exitCode, `${result.stdout}\n${result.stderr}`).not.toBe(0)
      expect(result.json.summary).toMatchObject({ state: 'failed', executed: 1, passed: 0, flaky: 0, failed: 1 })
      expect(result.json.outcomes).toEqual([
        expect.objectContaining({ status: 'failed', detail: expect.stringContaining('Known canary failure after retry') }),
      ])
    },
    20_000,
  )

  it.each([
    { lane: 'ordinary', requireClean: false },
    { lane: 'strict release', requireClean: true },
  ])(
    'publishes real retry recovery as flaky in the $lane lane',
    async ({ requireClean }) => {
      const result = await runReporterFixture(requireClean, 'flaky')
      if (requireClean) expect(result.exitCode, `${result.stdout}\n${result.stderr}`).not.toBe(0)
      else expect(result.exitCode, `${result.stdout}\n${result.stderr}`).toBe(0)
      expect(result.json).toMatchObject({
        summary: { state: 'degraded', executed: 1, passed: 0, flaky: 1, skipped: 0, failed: 0 },
        runStatus: 'passed',
      })
      expect(result.json.outcomes).toEqual([
        expect.objectContaining({ status: 'flaky', title: expect.stringContaining('local canary recovers on retry') }),
      ])
      expect(result.markdown).toMatch(/\|\s*Flaky\s*\|\s*1\s*\|/)
    },
    20_000,
  )

  it('keeps uncorroborated fingerprint failures degraded outside the strict release lane', () => {
    expect(summarizeCanaryOutcomes([{ ...passed, compatibilityState: 'degraded' }], 'passed').state).toBe('degraded')
    const degraded = summarizeCanaryOutcomes([{ ...passed, compatibilityState: 'failed' }], 'passed')

    expect(degraded.state).toBe('degraded')
    expect(shouldFailCanaryRun(degraded)).toBe(false)
    expect(shouldFailCanaryRun(degraded, true)).toBe(true)
    expect(renderCanarySummary([{ ...passed, compatibilityState: 'degraded' }], 'passed')).toContain('compatibility: degraded')
  })

  it('still fails interrupted or timed-out runs', () => {
    expect(summarizeCanaryOutcomes([passed], 'interrupted').state).toBe('failed')
    expect(summarizeCanaryOutcomes([passed], 'timedout').state).toBe('failed')
  })

  it('reports the observed three-flaky two-skipped scheduled run as degraded', () => {
    const outcomes: CanaryTestOutcome[] = [
      { ...passed, title: 'archive › transition', status: 'flaky', compatibilityState: 'failed' },
      { ...passed, title: 'archive › replay', status: 'flaky', compatibilityState: 'failed' },
      { ...passed, title: 'live › no chat', status: 'flaky', compatibilityState: 'failed' },
      { ...passed, title: 'live › auto open', status: 'skipped' },
      { ...passed, title: 'live › native fallback', status: 'skipped' },
    ]

    const summary = summarizeCanaryOutcomes(outcomes, 'passed')

    expect(summary).toMatchObject({ state: 'degraded', executed: 3, flaky: 3, skipped: 2, failed: 0 })
    expect(shouldFailCanaryRun(summary)).toBe(false)
    expect(shouldFailCanaryRun(summary, true)).toBe(true)
  })

  it('makes an actual all-skipped canary non-green instead of silently passing', async () => {
    const result = await runReporterFixture(false, 'skipped')
    expect(result.exitCode, `${result.stdout}\n${result.stderr}`).not.toBe(0)
    expect(result.json).toMatchObject({
      summary: { state: 'not-run', executed: 0, passed: 0, flaky: 0, skipped: 1, failed: 0 },
      runStatus: 'passed',
    })
    expect(result.json.outcomes).toEqual([expect.objectContaining({ status: 'skipped', detail: skipReason })])
    expect(result.markdown).toMatch(/\|\s*State\s*\|\s*not-run\s*\|/)
    expect(renderCanarySummary([], 'passed')).toContain('| State | not-run |')
  }, 20_000)

  it('rejects degraded evidence in the strict release-candidate lane', () => {
    const degraded = summarizeCanaryOutcomes([passed, { ...passed, title: 'archive › replay', status: 'skipped' }], 'passed')

    expect(shouldFailCanaryRun(degraded)).toBe(false)
    expect(shouldFailCanaryRun(degraded, true)).toBe(true)
  })

  it('keeps diagnostics after a non-green run on a fixed runner image', () => {
    const workflow = readFileSync(resolve(import.meta.dirname, '../../.github/workflows/canary.yml'), 'utf8')
    const job = workflow.match(/^ {2}canary:\n[\s\S]*?(?=^ {2}[\w-]+:\n|(?![\s\S]))/m)?.[0]
    const upload = job
      ?.split(/^ {6}- /m)
      .find(
        step =>
          /^ {8}uses: actions\/upload-artifact@/m.test(step) && /^ {12}playwright-report$/m.test(step) && /^ {12}test-results$/m.test(step),
      )

    expect(job).toMatch(/^ {4}runs-on: ubuntu-26\.04$/m)
    expect(upload).toMatch(/^ {8}if: (?:\$\{\{\s*)?always\(\)(?:\s*\}\})?$/m)
    expect(upload).toMatch(/^ {8}uses: actions\/upload-artifact@/m)
    expect(upload).toMatch(/^ {12}playwright-report$/m)
    expect(upload).toMatch(/^ {12}test-results$/m)
  })
})
