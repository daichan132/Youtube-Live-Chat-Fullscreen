#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { validateYarnRelease } from '../../config/yarnRelease.ts'
import { planVerification } from './verification-plan.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const usage = `yarn verify:plan [--json] [--base <ref> | <file> ...]

By default, compare the working tree with HEAD, including non-ignored new files.
--base includes branch changes since the merge base with a local ref.
Explicit repository-relative file paths replace the Git diff.
This only suggests checks. It does not run tests, install packages or fetch refs.`

export const changedFiles = (cwd, base) => {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  let from = 'HEAD'
  if (base !== undefined) {
    const revision = git('rev-parse', '--verify', '--end-of-options', `${base}^{commit}`).trim()
    from = git('merge-base', 'HEAD', revision).trim()
  }
  // Include both ends of a move, even when an unstaged edit cancels a staged one.
  const diff = (...args) => git('diff', '--no-ext-diff', '--no-renames', '--name-only', '-z', ...args, '--')
  const staged = diff('--cached', from)
  const unstaged = diff()
  const added = git('ls-files', '--others', '--exclude-standard', '-z')
  return [...new Set((staged + unstaged + added).split('\0').filter(Boolean))].sort()
}

const repositoryPath = input => {
  const file = posix.normalize(input.replaceAll('\\', '/'))
  if (file === '.' || file === '..' || file.startsWith('../') || posix.isAbsolute(file) || /^[A-Za-z]:/.test(file)) {
    throw new Error('Use file paths relative to the repository root.')
  }
  return file
}

export const setupHints = (cwd, checks, env = process.env) => {
  const read = file => readFileSync(join(cwd, file), 'utf8')
  const hints = []
  const major = read('mise.toml').match(/^node\s*=\s*"(\d+)"/m)?.[1]
  if (!major) hints.push('Check the Node.js version in mise.toml.')
  else if (major !== process.versions.node.split('.')[0]) hints.push(`Use Node.js ${major} from mise.toml (found ${process.version}).`)
  const yarn = validateYarnRelease(JSON.parse(read('package.json')).packageManager, read('.yarnrc.yml'))
  if (!existsSync(join(cwd, yarn))) hints.push(`Restore the pinned Yarn release at ${yarn}.`)
  if (!checks.length || checks.some(({ command }) => command === 'yarn verify')) {
    if (!existsSync(join(cwd, 'node_modules/.yarn-state.yml'))) hints.push('Install dependencies with yarn install --immutable.')
    else if (!existsSync(join(cwd, '.wxt/tsconfig.json'))) hints.push('Run yarn wxt prepare to restore generated types.')
    if (env.YLC_ALLOW_ONLY === '1') hints.push('Unset YLC_ALLOW_ONLY before verification so focused markers cannot hide tests.')
  }
  if (env.YLC_EXTENSION_OUTPUT_DIR !== undefined && checks.some(({ command }) => command.split(' ')[1] === 'e2e')) {
    hints.push('Check YLC_EXTENSION_OUTPUT_DIR. It overrides the extension that local fixtures load.')
  }
  return hints
}

const render = ({ scope, fileCount, setup, focused, checks, review }) => {
  const lines = [`Verification plan only (${scope}, ${fileCount} ${fileCount === 1 ? 'file' : 'files'}). No checks have run.`]
  if (!fileCount) lines.push('No changes found. Use --base <ref> for branch changes or supply file paths.')
  const examples = focused.slice(0, 3)
  if (focused.length > examples.length) examples.push(`See --json for all ${focused.length} focused commands.`)
  for (const [label, items] of [
    ['Setup', setup],
    ['Try first (optional)', examples],
    ['Suggested checks', checks.map(({ command, reason }) => `${command}\n    ${reason}`)],
    ['Review', review],
  ]) {
    if (items.length) lines.push('', label, ...items.map(item => `  ${item}`))
  }
  return lines.join('\n')
}

if (import.meta.main) {
  try {
    const { values, positionals } = parseArgs({
      options: { base: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
      allowPositionals: true,
    })
    if (values.help) {
      console.log(usage)
    } else {
      if (values.base !== undefined && (positionals.length || !values.base)) throw new Error('Use either --base <ref> or explicit paths.')
      const files = positionals.length ? [...new Set(positionals.map(repositoryPath))].sort() : changedFiles(root, values.base)
      const scope = positionals.length ? 'explicit paths' : values.base ? 'branch and working tree' : 'working tree'
      const plan = planVerification(files, file => existsSync(join(root, file)))
      const setup = setupHints(root, plan.checks)
      const result = { scope, fileCount: files.length, setup, ...plan }
      console.log(values.json ? JSON.stringify(result, null, 2) : render(result))
    }
  } catch (error) {
    process.stderr.write(`Cannot plan verification. ${error.message}\n${usage}\n`)
    process.exitCode = 1
  }
}
