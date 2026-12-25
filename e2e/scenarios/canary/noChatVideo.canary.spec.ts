import { getE2ETestTargets } from '@e2e/config/testTargets'
import { expect, test } from '@e2e/fixtures/canary'
import { YouTubeWatchPage } from '@e2e/pages/YouTubeWatchPage'
import { hasPlayableChat, hasYouTubePlayerError } from '@e2e/support/diagnostics'
import { meetsExternalYouTubePrecondition } from '@e2e/support/externalYouTubePreconditions'

test.describe('no chat video', { tag: '@live' }, () => {
  test('extension chat stays hidden on a configured no-chat video', async ({ page, overlay, askPage }) => {
    test.setTimeout(120000)

    const noChatUrl = getE2ETestTargets().noChat.url
    const watchPage = new YouTubeWatchPage(page)
    await watchPage.goto(noChatUrl)
    if (await page.evaluate(hasYouTubePlayerError)) {
      test.skip(true, 'Selected no-chat URL showed a YouTube player error and did not meet test preconditions.')
    }
    const fullscreenReady = await meetsExternalYouTubePrecondition('fullscreen-ui', () => watchPage.enterFullscreen())
    if (!fullscreenReady) {
      test.skip(true, 'YouTube fullscreen UI did not meet the canary precondition.')
      return
    }

    await page.locator('#movie_player').hover()
    const playableNative = await page.evaluate(hasPlayableChat)
    if (playableNative) {
      test.skip(true, 'Selected URL had playable chat and did not meet no-chat precondition.')
    }

    // Missing UI alone also matches a content script that never started.
    // A missing or failed runtime response is an extension failure, not an
    // unavailable YouTube precondition, so it must remain outside skip guards.
    await expect
      .poll(() => askPage({ type: 'ylc:status' }), { timeout: 12000 })
      .toMatchObject({
        status: 'running',
        report: {
          page: {
            mode: expect.stringMatching(/^(no-chat|unknown)$/),
            fullscreen: true,
            capabilities: { canBorrowNativeChat: false, canCreateManagedLiveChat: false },
          },
          runtime: { status: expect.stringMatching(/^(searching|unavailable)$/) },
        },
      })

    await overlay.expectNothing({ timeout: 12000 })
    expect(await page.evaluate(hasPlayableChat)).toBe(false)
  })
})
