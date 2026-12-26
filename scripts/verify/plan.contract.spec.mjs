import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { changedFiles, setupHints } from './plan.mjs'
import { planVerification } from './verification-plan.mjs'

const cli = ['scripts/verify/plan.mjs', '--json']
const planFor = (...files) => planVerification(files, existsSync)
const commands = plan => plan.checks.map(check => check.command)

describe('verification advice', () => {
  it('keeps a translated guide and skill edit independent of source changes already in the checkout', () => {
    const args = [...cli, './docs/translations/user-guide.ja.md', '.agents/skills/verify-ylc-change/SKILL.md']
    const plan = JSON.parse(execFileSync(process.execPath, args, { encoding: 'utf8' }))
    expect(plan.fileCount).toBe(2)
    expect(commands(plan)).toEqual(['yarn docs:check'])
    expect(plan.focused).toEqual([])
    expect(plan.review.join(' ')).toContain('Traditional Chinese')
    expect(plan.review.join(' ')).toContain('docs/testing/agent-workflows.md')
  })

  it('explains why a skill change that includes configuration needs the full source gate', () => {
    const config = '.agents/skills/verify-ylc-change/agents/openai.yaml'
    const plan = planFor('.agents/skills/verify-ylc-change/SKILL.md', config)
    expect(commands(plan)).toEqual(['yarn verify'])
    expect(plan.checks[0].reason).toContain(config)
  })

  it('combines gates once and rebuilds only after packaging, without invoking a release or canary', () => {
    const plan = planFor(
      'config/packagePolicy.ts',
      'wxt.config.ts',
      '.github/workflows/publish.yml',
      'shared/runtime/serveExtensionAsset.ts',
    )
    expect(commands(plan)).toEqual([
      'yarn verify',
      'yarn test:package',
      'yarn verify:firefox-source',
      'yarn e2e',
      'yarn verify:asset-delivery',
      'yarn verify:settings-embedding',
    ])
  })

  it('finds a nearby test and the relevant local pages without repeating a changed spec', () => {
    const spec = 'entrypoints/content/runtime/resolveChatDecision.unit.spec.ts'
    const plan = planFor('entrypoints/content/runtime/resolveChatDecision.ts', spec, 'entrypoints/content/style/compileStylePatch.ts')
    expect(plan.focused).toEqual([`yarn test:core ${spec}`, 'yarn test:core entrypoints/content/style/compileStylePatch.unit.spec.ts'])
    expect(commands(plan)).toEqual(['yarn verify', 'yarn e2e e2e/scenarios/session e2e/scenarios/chat'])
    expect(plan.review.join(' ')).toContain('fixture-summary.json')
    expect(commands(planFor(spec))).toEqual(['yarn verify'])
  })

  it('treats locale sources and generated outputs as a single change, with a package check for inventory changes', () => {
    const plan = planFor('shared/i18n/assets/ja.json', 'public/locales/ja.json')
    expect(commands(plan)).toEqual(['yarn verify'])
    expect(plan.review.join(' ')).toContain('node scripts/generate-locales.mjs')
    expect(commands(planFor('shared/i18n/language_codes.json'))).toEqual(['yarn verify', 'yarn test:package'])
  })

  it('keeps the source gate for unknown files and omits unsafe or deleted test paths from commands', () => {
    const unsafe = 'e2e/x;echo hi.fixture.spec.ts'
    const plan = planVerification(['scripts/new.mjs', 'shared/deleted.unit.spec.ts', unsafe], file => file === unsafe)
    expect(commands(plan)).toEqual(['yarn verify', 'yarn e2e'])
    expect(plan.focused).toEqual([])
    expect(commands(planVerification([], () => false))).toEqual([])
  })

  it('distinguishes the local fixture, packaged extension and external compatibility cases', () => {
    const fixture = 'e2e/scenarios/session/noChat.fixture.spec.ts'
    expect(commands(planFor(fixture))).toEqual(['yarn verify', `yarn e2e ${fixture}`])
    expect(commands(planFor('e2e/production/chrome.production.spec.ts'))).toEqual([
      'yarn verify',
      'yarn test:package',
      'yarn e2e:production:chrome',
    ])
    const canary = planFor('e2e/scenarios/canary/noChatVideo.canary.spec.ts')
    expect(commands(canary)).toEqual(['yarn verify'])
    expect(canary.review.join(' ')).toContain('docs/testing/contracts.md#canary')
  })

  it('suggests real scripts and test paths across the checkout, including new files', () => {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'))
    const inventory = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
    const paths = inventory.split('\0').filter(file => file && existsSync(file))
    const suggestions = new Set()
    for (const path of paths) {
      const plan = planFor(path)
      for (const command of [...commands(plan), ...plan.focused]) suggestions.add(command)
    }
    expect(suggestions).toContain('yarn verify')
    for (const command of suggestions) {
      const [runner, script, ...files] = command.split(' ')
      expect(runner).toBe('yarn')
      expect(scripts).toHaveProperty(script)
      for (const file of files) {
        const matches = paths.filter(path => path === file || path.startsWith(`${file}/`))
        expect(matches.length, command).toBeGreaterThan(0)
        if (script === 'e2e') {
          const hasLocalPage = matches.some(path => path.endsWith('.fixture.spec.ts'))
          expect(hasLocalPage, command).toBe(true)
        }
      }
    }
  })
})

describe('checkout state', () => {
  it('counts both sides of a move, new and staged files, and optional branch changes without modifying the index', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'ylc-plan-git-'))
    const git = (...args) =>
      execFileSync('git', args, {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { PATH: process.env.PATH, HOME: cwd, TMPDIR: cwd, GIT_CONFIG_NOSYSTEM: '1' },
      })
    try {
      git('init', '-q')
      writeFileSync(join(cwd, '.gitignore'), 'ignored\n')
      writeFileSync(join(cwd, 'before.ts'), 'original')
      git('add', '.')
      git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'initial')
      writeFileSync(join(cwd, 'committed.md'), '')
      git('add', 'committed.md')
      git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'branch')
      expect(changedFiles(cwd)).toEqual([])
      expect(changedFiles(cwd, 'HEAD~1')).toEqual(['committed.md'])
      renameSync(join(cwd, 'before.ts'), join(cwd, 'after.md'))
      writeFileSync(join(cwd, 'committed.md'), 'staged')
      git('add', '-A')
      writeFileSync(join(cwd, 'committed.md'), '')
      writeFileSync(join(cwd, '.gitignore'), 'ignored\nother\n')
      writeFileSync(join(cwd, 'new file\nwith newline.ts'), '')
      writeFileSync(join(cwd, 'ignored'), '')
      const before = git('status', '--porcelain', '-z')
      expect(changedFiles(cwd)).toEqual(['.gitignore', 'after.md', 'before.ts', 'committed.md', 'new file\nwith newline.ts'])
      expect(git('status', '--porcelain', '-z')).toBe(before)
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  })

  it('warns about missing setup and overrides without requiring installed modules or exposing local paths', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'ylc-plan-setup-'))
    try {
      for (const file of ['package.json', 'mise.toml', '.yarnrc.yml']) copyFileSync(file, join(cwd, file))
      const checks = [{ command: 'yarn verify' }, { command: 'yarn e2e' }]
      const hints = setupHints(cwd, checks, { YLC_ALLOW_ONLY: '1', YLC_EXTENSION_OUTPUT_DIR: 'private-path' }).join(' ')
      expect(hints).toContain('yarn install --immutable')
      expect(hints).toContain('YLC_ALLOW_ONLY')
      expect(hints).toContain('YLC_EXTENSION_OUTPUT_DIR')
      expect(hints).not.toContain('private-path')
      mkdirSync(join(cwd, 'node_modules'))
      writeFileSync(join(cwd, 'node_modules/.yarn-state.yml'), '')
      expect(setupHints(cwd, checks, {}).join(' ')).toContain('yarn wxt prepare')
      expect(setupHints(cwd, [{ command: 'yarn docs:check' }], {}).join(' ')).not.toContain('prepare')
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  })

  it.each([['--base', 'missing-revision-for-test'], ['--base', 'HEAD', 'README.md'], ['../README.md']])(
    'fails explicitly on invalid scope %s',
    (...args) => {
      const result = spawnSync(process.execPath, [...cli, ...args], { encoding: 'utf8' })
      expect(result.status).toBe(1)
      expect(result.stdout).toBe('')
      expect(result.stderr).toContain('Cannot plan verification')
    },
  )
})
