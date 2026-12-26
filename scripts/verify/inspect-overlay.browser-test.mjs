import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { chromium } from '@playwright/test'
import { compileYouTubePage } from '../../e2e/support/youtubeScenario/compiler.ts'
import { replay } from '../../e2e/support/youtubeScenario/pages.ts'
import { SHADOW_HOST_ID, SWITCH_BUTTON_CONTAINER_ID } from '../../entrypoints/content/constants/domIds.ts'

const exec = promisify(execFile)
const root = fileURLToPath(new URL('../..', import.meta.url))
const profile = await mkdtemp(path.join(os.tmpdir(), 'ylc-inspect-target-'))
let context
try {
  context = await chromium.launchPersistentContext(profile, { headless: true, args: ['--remote-debugging-port=0'] })
  const video = compileYouTubePage(replay({ id: 'inspect-first-fixture', title: 'private title' }))
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== 'https://www.youtube.com') return route.abort()
    const body = url.pathname === '/live_chat_replay' ? video.chat.html : video.html
    return route.fulfill({ contentType: 'text/html', body })
  })
  const [port] = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).trim().split('\n')
  const inspect = (...args) =>
    exec(process.execPath, ['scripts/verify/inspect-overlay.mjs', '--port', port, ...args], {
      cwd: root,
      timeout: 15000,
    })
  const first = context.pages()[0] ?? (await context.newPage())
  const summary = async (expectedExit, ...args) => {
    const result = await inspect('--summary', ...args).catch(error => error)
    assert.equal(result.code ?? 0, expectedExit, result.stderr || result.stdout)
    assert.doesNotMatch(result.stdout + result.stderr, /youtube\.com|inspect-first-fixture|private|https?:|chat is disabled/i)
    return JSON.parse(result.stdout)
  }
  await first.goto(video.url)

  const help = await exec(process.execPath, ['scripts/verify/inspect-overlay.mjs', '--help'], { cwd: root })
  assert.match(help.stdout, /--summary/)
  await assert.rejects(inspect('--summray=true'), error => error.code === 1 && !error.stdout)
  assert.deepEqual(await summary(1, '--unknown', 'private'), { error: 'arguments' })
  assert.deepEqual(await summary(1, '--port=0'), { error: 'arguments' })
  const unique = await inspect()
  assert.equal(JSON.parse(unique.stdout).url, first.url(), 'A single URL match must remain usable without a target ID.')
  for (const invalid of [['--target-id='], ['--target-id'], ['--target-id', '--url-includes', 'youtube.com/watch']]) {
    await assert.rejects(inspect(...invalid), error => error.code === 1 && error.stderr.includes('--target-id requires a value'))
  }
  await assert.rejects(
    inspect('--port', '0', '--target-id'),
    error => error.code === 1 && error.stderr.includes('--target-id requires a value'),
  )
  assert.equal(context.pages().length, 1, 'Invalid explicit targets must not fall back to the single URL match.')

  assert.deepEqual(await summary(0, '--url-includes', 'watch?v=inspect-first-fixture'), {
    fullscreen: false,
    extensionDomMounted: false,
    overlayMounted: false,
    enabled: null,
    chatAvailability: 'ready',
    assessment: 'expected-absence',
  })
  await first.locator('.ytp-fullscreen-button').click()
  await first.waitForFunction(() => Boolean(document.fullscreenElement))
  await assert.rejects(inspect(), error => error.code === 2 && JSON.parse(error.stdout).extensionDomMounted === false)
  assert.equal((await summary(3)).assessment, 'unknown')
  await first.evaluate(
    ({ hostId, switchId }) => {
      const host = document.createElement('div')
      host.id = hostId
      host.attachShadow({ mode: 'open' })
      const slot = document.createElement('div')
      slot.id = switchId
      slot.innerHTML = '<button aria-pressed="false">private label</button>'
      document.fullscreenElement.append(host, slot)
      document.querySelector('iframe').contentDocument.body.append('private viewer: chat is disabled')
    },
    { hostId: SHADOW_HOST_ID, switchId: SWITCH_BUTTON_CONTAINER_ID },
  )
  assert.equal((await summary(0)).assessment, 'expected-absence')
  await first.locator('button[aria-pressed]').evaluate(button => button.setAttribute('aria-pressed', 'true'))
  assert.equal((await summary(2)).assessment, 'missing-overlay')
  await first.evaluate(id => {
    document.getElementById(id).shadowRoot.innerHTML = '<div data-ylc-overlay-container></div>'
  }, SHADOW_HOST_ID)
  assert.equal((await summary(0)).assessment, 'overlay-mounted')
  await first.locator('button[aria-pressed]').evaluate(button => button.setAttribute('aria-pressed', 'false'))
  assert.equal((await summary(3)).assessment, 'unknown', 'A mounted overlay with an off switch is inconsistent.')
  await first.evaluate(
    ({ hostId, switchId }) => {
      document.getElementById(hostId).remove()
      document.getElementById(switchId).remove()
      document.querySelector('iframe').contentDocument.body.innerHTML = '<yt-live-chat-renderer>chat is disabled</yt-live-chat-renderer>'
    },
    { hostId: SHADOW_HOST_ID, switchId: SWITCH_BUTTON_CONTAINER_ID },
  )
  assert.equal((await summary(3)).chatAvailability, 'unknown', 'A loading renderer or quoted text is inconclusive.')
  await first.evaluate(() => {
    document.querySelector('iframe').contentDocument.body.innerHTML = '<yt-live-chat-unavailable-message-renderer />'
  })
  const unavailable = await summary(0)
  assert.equal(unavailable.chatAvailability, 'unavailable')
  assert.equal(unavailable.assessment, 'expected-absence')
  await first.evaluate(() => {
    const other = document.createElement('iframe')
    other.className = 'ytd-live-chat-frame'
    document.querySelector('ytd-live-chat-frame').append(other)
  })
  assert.equal((await summary(3)).chatAvailability, 'unknown', 'Multiple chat frames are ambiguous.')
  await first.evaluate(() => document.querySelector('ytd-live-chat-frame iframe:last-of-type').remove())
  await first.evaluate(() => history.pushState({}, '', '/watch?v=private-next'))
  assert.equal((await summary(3)).chatAvailability, 'unknown', 'The previous replay must not decide the next video.')
  await first.evaluate(() => document.exitFullscreen())

  const second = await context.newPage()
  await second.goto('https://www.youtube.com/watch?v=inspect-second-fixture')
  await first.bringToFront()
  assert.equal(await first.evaluate(() => document.hasFocus()), true)
  await assert.rejects(inspect(), error => error.code === 1 && error.stderr.includes('found 2'))
  assert.equal((await summary(1)).error, 'target-selection')

  const session = await context.newCDPSession(second)
  let targetId
  try {
    ;({
      targetInfo: { targetId },
    } = await session.send('Target.getTargetInfo'))
  } finally {
    await session.detach()
  }
  const exact = await inspect('--target-id', targetId)
  assert.equal(JSON.parse(exact.stdout).url, second.url(), 'The exact target must override the default URL selector.')
  assert.equal((await summary(0, '--target-id', targetId)).fullscreen, false)
  assert.equal((await summary(1, '--target-id=')).error, 'arguments')
  assert.equal((await summary(1, '--url-includes', 'private-missing')).error, 'target-selection')
  assert.equal(await first.evaluate(() => document.hasFocus()), true, 'Inspection must not activate the selected tab.')
  await assert.rejects(inspect('--target-id', 'missing-owned-target'), error => error.code === 1 && error.stderr.includes('found 0'))
  assert.equal(context.pages().length, 2, 'Inspection must leave the caller-owned tabs open.')

  // Neither a page exception nor the CDP connection error may be copied to the summary.
  await second.evaluate(() => {
    document.getElementById = () => {
      throw new Error('private viewer data')
    }
  })
  assert.deepEqual(await summary(1, '--target-id', targetId), { error: 'observation' })
  await context.close()
  assert.deepEqual(await summary(1), { error: 'connection' })

  console.log('Overlay CLI verified target selection, anonymous observations, exit codes and tab/focus preservation')
} finally {
  await context?.close()
  await rm(profile, { recursive: true, force: true })
}
