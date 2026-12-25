import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { JSONReport, JSONReportSuite } from '@playwright/test/reporter'
import { describe, expect, it } from 'vitest'
import { isDeterministicProject } from '../../e2e/fixtures/deterministic'

const VITEST_PROJECTS: Record<string, string> = { unit: 'core', dom: 'dom', contract: 'contracts' }
const PLAYWRIGHT_PROJECTS: Record<string, string> = {
  fixture: 'fixture',
  canary: 'canary',
  production: 'production-chrome',
  capture: 'store-assets',
}

const root = fileURLToPath(new URL('../../', import.meta.url))
const require = createRequire(import.meta.url)
const run = async (command: string, args: string[]) => {
  const { stdout } = await promisify(execFile)(command, args, {
    cwd: root,
    timeout: 15_000,
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, NODE_OPTIONS: '' },
  })
  return stdout
}

/** `overlay.dom.spec.ts` runs in `dom`; a name without a known word in that place belongs nowhere. */
const projectOf = (file: string, projects: Record<string, string>) => projects[/\.(\w+)\.spec\.\w+$/.exec(file)?.[1] ?? ''] ?? 'nowhere'

const listSpecs = async () => {
  const files = await run('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', '*.spec.*'])
  return [...new Set(files.split('\0'))].filter(file => file && existsSync(path.join(root, file)))
}

const byText = (left: string, right: string) => left.localeCompare(right)

describe('test discovery', () => {
  it('names every test after the place where it runs', async () => {
    const files = await listSpecs()
    expect(files.length).toBeGreaterThan(0)
    expect(files.filter(file => projectOf(file, { ...VITEST_PROJECTS, ...PLAYWRIGHT_PROJECTS }) === 'nowhere')).toEqual([])
  })

  it('runs each Vitest file once, and none from another checkout or generated output', async () => {
    const strayDirectories = ['.cache/worktrees', '.output', '.wxt'].map(parent => path.join(root, parent, `ylc-discovery-${randomUUID()}`))
    try {
      for (const directory of strayDirectories) {
        await mkdir(directory, { recursive: true })
        for (const word of Object.keys(VITEST_PROJECTS)) {
          await writeFile(path.join(directory, `stray.${word}.spec.ts`), 'throw new Error("A stray test must not run")\n')
        }
      }
      const cli = path.join(path.dirname(require.resolve('vitest/package.json')), 'vitest.mjs')
      const listed: { file: string; projectName: string }[] = JSON.parse(
        await run(process.execPath, [cli, 'list', '--json', '--filesOnly']),
      )
      const expected = (await listSpecs())
        .map(file => `${projectOf(file, VITEST_PROJECTS)} ${file}`)
        .filter(entry => !entry.startsWith('nowhere'))
      expect(listed.map(({ file, projectName }) => `${projectName} ${path.relative(root, file)}`).sort(byText)).toEqual(
        expected.sort(byText),
      )
    } finally {
      await Promise.all(strayDirectories.map(directory => rm(directory, { recursive: true, force: true })))
    }
  }, 20_000)

  it('runs each browser file in one project, and keeps real YouTube out of the tests for every change', async () => {
    const report: JSONReport = JSON.parse(
      await run(process.execPath, [require.resolve('@playwright/test/cli'), 'test', '--list', '--reporter=json']),
    )
    expect(report.errors).toEqual([])
    const listed = new Set<string>()
    const collect = (suite: JSONReportSuite) => {
      for (const spec of suite.specs)
        for (const test of spec.tests) listed.add(`${test.projectName} e2e/${spec.file.replace(/^e2e\//, '')}`)
      suite.suites?.forEach(collect)
    }
    report.suites.forEach(collect)
    const expected = (await listSpecs())
      .map(file => `${projectOf(file, PLAYWRIGHT_PROJECTS)} ${file}`)
      .filter(entry => !entry.startsWith('nowhere'))
    expect([...listed].sort(byText)).toEqual(expected.sort(byText))

    expect(Object.values(PLAYWRIGHT_PROJECTS).filter(isDeterministicProject)).toEqual(['fixture', 'production-chrome'])
  }, 20_000)
})
