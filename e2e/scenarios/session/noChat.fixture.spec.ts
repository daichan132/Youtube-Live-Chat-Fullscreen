import { expect, test } from '@e2e/fixtures'
import { liveStream, replay, videoWithoutChat } from '@e2e/support/youtubeScenario'

// A page also shows nothing where the extension has not started. So each test asks first what the extension
// has found, or sees it work on the same page. `resolveChatDecision.unit.spec.ts` has the rules.

test('shows nothing on a video without a chat, before and after a live stream', async ({ scenario, overlay, askPage }) => {
  const expectNoChatFound = async () => {
    await expect
      .poll(() => askPage({ type: 'ylc:status' }))
      .toMatchObject({
        status: 'running',
        report: { page: { fullscreen: true }, runtime: { status: expect.stringMatching(/^(searching|unavailable)$/) } },
      })
    await overlay.expectNothing()
  }
  await scenario.load(videoWithoutChat())
  await scenario.enterFullscreen()
  await expectNoChatFound()

  await scenario.spaNavigate(liveStream())
  await scenario.enterFullscreen()
  await overlay.expectOwnChat('ylc-live')

  await scenario.spaNavigate(videoWithoutChat())
  await scenario.enterFullscreen()
  await expectNoChatFound()
})

test('shows nothing for a replay that YouTube does not offer', async ({ scenario, overlay, askPage }) => {
  await scenario.load(replay({ native: { state: 'unavailable', showHideControl: true, hostVideoId: false } }))
  await scenario.enterFullscreen()

  await expect
    .poll(() => askPage({ type: 'ylc:status' }))
    .toMatchObject({ status: 'running', report: { page: { mode: 'no-chat' }, runtime: { status: 'unavailable' } } })
  await overlay.expectNothing()
})

test('takes away a replay that breaks, and shows the one that YouTube opens instead', async ({ scenario, openOverlay, overlay }) => {
  await openOverlay({ youtube: replay() })
  await scenario.breakOpenChat()

  await overlay.expectNothing()
  await expect(scenario.nativeChatIframe()).toBeAttached()

  await scenario.removeNativeChat()
  await scenario.openNativeChat()

  await overlay.expectBorrowedChat(scenario.nativeChatSrc())
})
