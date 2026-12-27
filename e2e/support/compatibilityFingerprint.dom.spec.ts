import type { Page, TestInfo } from '@playwright/test'
import { afterEach, expect, it, vi } from 'vitest'
import { captureCompatibilityFingerprint } from './compatibilityFingerprint'

afterEach(() => {
  document.body.replaceChildren()
})

const capture = async (chatMarkup: string) => {
  document.body.innerHTML = `<div id="movie_player">
    <div class="ytp-right-controls"></div>
    <toggle-button-view-model><button aria-pressed="false"></button></toggle-button-view-model>
  </div>${chatMarkup}`
  const page = {
    evaluate: async (read: (probes: unknown) => unknown, probes: unknown) => read(probes),
  } as unknown as Page
  const info = { annotations: [], attach: vi.fn() } as unknown as TestInfo
  return captureCompatibilityFingerprint(page, info, null)
}

it('does not count ordinary player toggles as archive fallbacks on a page with no chat host', async () => {
  expect(await capture('')).toMatchObject({
    fingerprint: { mode: 'no-chat', archiveControlProbe: null },
    assessment: { state: 'passed' },
  })
})

it('still reports a fallback for a chat host and keeps the sidebar ahead of player controls', async () => {
  expect(await capture('<ytd-live-chat-frame></ytd-live-chat-frame>')).toMatchObject({
    fingerprint: { archiveControlProbe: 'chat.archive.player.v2.3' },
    assessment: { state: 'degraded', reasons: ['archive control fallback probe used'] },
  })
  expect(await capture('<ytd-live-chat-frame><div id="show-hide-button"><button></button></div></ytd-live-chat-frame>')).toMatchObject({
    fingerprint: { archiveControlProbe: 'chat.archive.sidebar.v1.1' },
    assessment: { state: 'passed' },
  })
})
