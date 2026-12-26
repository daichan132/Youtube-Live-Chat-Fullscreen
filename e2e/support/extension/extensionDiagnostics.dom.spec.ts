import { EventEmitter } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PAGE_HELPERS_INIT_SCRIPT } from '@e2e/support/pageHelpers'
import type { Page, TestInfo } from '@playwright/test'
import { afterEach, expect, it, vi } from 'vitest'
import { attachFailureDiagnostics, observeBrowserLogs } from './extensionDiagnostics'

afterEach(() => {
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

it('retains only counts and stops listening when the fixture ends', () => {
  const events = new EventEmitter()
  const logs = observeBrowserLogs(events as unknown as Page)
  events.emit('console', { text: () => 'private message' })
  events.emit('pageerror', new Error('private error'))
  logs.dispose()
  events.emit('pageerror', new Error('later error'))
  expect(logs.counts).toEqual({ consoleCount: 1, pageErrorCount: 1 })
  expect(events.eventNames()).toEqual([])
})

it('records the pointer boundary without copying page data or exceptions to the failure artifact', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ylc-diagnostics-'))
  const path = join(directory, 'extension-diagnostics.json')
  const attach = vi.fn()
  const info = { status: 'failed', expectedStatus: 'passed', outputPath: () => path, attach } as unknown as TestInfo
  const counts = { consoleCount: 2, pageErrorCount: 1 }
  try {
    vi.stubGlobal('__ylcHelpers', undefined)
    PAGE_HELPERS_INIT_SCRIPT()
    document.body.innerHTML = '<div id="shadow-root-live-chat"></div>'
    const root = document.body.firstElementChild?.attachShadow({ mode: 'open' })
    if (!root) throw new Error('Missing shadow host')
    root.innerHTML = `
      <div data-ylc-control-rail style="pointer-events:none"></div>
      <iframe data-ylc-settings-frame></iframe>
      <iframe data-ylc-chat="true" id="private-id" data-ylc-source="private-handle" src="https://example.invalid/private"></iframe>`
    const evaluate = vi.fn(async (read, selectors) => read(selectors))
    const page = { evaluate } as unknown as Page
    await attachFailureDiagnostics(page, info, counts)
    expect(attach).toHaveBeenCalledWith('extension-diagnostics', { path, contentType: 'application/json' })
    const report = await readFile(path, 'utf8')
    expect(report).not.toMatch(/private|https?:/)
    expect(JSON.parse(report)).toMatchObject({
      page: { portals: { controlsAcceptPointer: false, settingsFrame: true }, extensionIframe: { directLive: false } },
      logs: counts,
    })
    evaluate.mockRejectedValueOnce(new Error('private browser error'))
    await attachFailureDiagnostics(page, info, counts)
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual({ page: { captureError: 'unavailable' }, logs: counts })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
