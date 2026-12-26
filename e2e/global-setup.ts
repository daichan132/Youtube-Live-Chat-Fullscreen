import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { FullConfig } from '@playwright/test'
import { E2E_EXTENSION_OUTPUT_DIR } from './config/buildOutput'
import { CANARY_PROJECT_NAME } from './config/projectNames'

const EXTENSION_OUTPUT_DIR = path.resolve(E2E_EXTENSION_OUTPUT_DIR)

export default function globalSetup(config: FullConfig) {
  if (!fs.existsSync(EXTENSION_OUTPUT_DIR)) {
    throw new Error(`E2E extension build output not found: ${EXTENSION_OUTPUT_DIR}\nRun "yarn build:e2e" before running E2E tests.`)
  }

  const manifest = path.join(EXTENSION_OUTPUT_DIR, 'manifest.json')
  if (!fs.existsSync(manifest)) {
    throw new Error(
      `manifest.json not found in ${EXTENSION_OUTPUT_DIR}\nThe E2E build output may be corrupted. Run "yarn build:e2e" again.`,
    )
  }

  // Identifies the input to this run, even when two local builds have the same manifest version.
  const directoryName = path.relative(path.resolve('.output'), EXTENSION_OUTPUT_DIR).split(path.sep).join('/')
  config.metadata.ylcBuild = {
    directory: ['chrome-mv3-testing', 'chrome-mv3', 'production-smoke/chrome'].includes(directoryName) ? directoryName : 'custom',
    version: JSON.parse(fs.readFileSync(manifest, 'utf8')).version,
    contentSha256: createHash('sha256')
      .update(fs.readFileSync(path.join(EXTENSION_OUTPUT_DIR, 'content-scripts/content.js')))
      .digest('hex'),
  }

  // Retry workers share discovery within this run. Another checkout must never read or clear it.
  if (!config.projects.some(project => project.name === CANARY_PROJECT_NAME)) return
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ylc-canary-'))
  process.env.YLC_LIVE_CACHE_FILE = path.join(directory, 'live.txt')
  return () => {
    delete process.env.YLC_LIVE_CACHE_FILE
    fs.rmSync(directory, { recursive: true, force: true })
  }
}
