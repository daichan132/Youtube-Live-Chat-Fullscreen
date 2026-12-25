import { expect, test } from '@e2e/fixtures'
import { liveStream, replay } from '@e2e/support/youtubeScenario'
import { expectSamePage, markPage } from '@e2e/utils/samePage'

// The extension shows YouTube's own chat by moving its iframe over the video. Only a real browser tells whether
// the page inside survives a move, so these tests watch that. The rules for each move, and for the chat that is
// taken for a video, are in `iframeMoveState.dom.spec.ts` and `iframeReassignment.dom.spec.ts`.

test('puts the replay back into its exact place, as YouTube had left it', async ({ scenario, openOverlay, overlay }) => {
  const native = {
    state: 'playable',
    inlineStyle: 'width: 360px !important; border-top: 3px solid !important; outline-style: dotted; margin-left: 12px !important',
    showHideControl: true,
    slot: { beforeId: 'before', afterId: 'after' },
  } as const
  const panels = '--extension-yt-live-floating-panel-background-color'
  const readPlace = () =>
    scenario.nativeChatIframe().evaluate((iframe: HTMLIFrameElement) => ({
      neighbours: [...(iframe.parentElement?.children ?? [])].map(element => element.id),
      style: iframe.style.cssText.split(/;\s*/).sort(),
      pageStyle: iframe.contentDocument?.documentElement.style.cssText,
    }))
  let before: Awaited<ReturnType<typeof readPlace>> | undefined
  await openOverlay({
    youtube: replay({ native }),
    beforeFullscreen: async () => {
      await markPage(scenario.nativeChat())
      const page = scenario.nativeChat().locator('html')
      await page.evaluate((html, name) => html.style.setProperty(name, 'rgb(1, 2, 3)', 'important'), panels)
      before = await readPlace()
    },
  })
  await overlay.expectBorrowedChat(scenario.nativeChatSrc())
  await expect(overlay.chat().locator('html')).toHaveCSS(panels, 'rgba(255, 255, 255, 1)')

  await scenario.exitFullscreen()

  await overlay.expectNothing()
  await expectSamePage(scenario.nativeChat())
  expect(await readPlace()).toEqual(before)
  expect(before?.neighbours).toEqual(['before', 'chatframe', 'after', 'show-hide-button'])
  await expect(scenario.nativeChatIframe()).not.toHaveAttribute('data-ylc-chat')
})

for (const { name, native } of [
  { name: 'that still has the address of the previous video', native: { state: 'playable', continuationVideoId: 'ylc-previous' } },
  { name: 'that YouTube opened without an address', native: { state: 'playable', navigateWithoutSrc: true } },
] as const) {
  test(`keeps the page of a chat ${name}`, async ({ scenario, openOverlay, overlay }) => {
    await openOverlay({ youtube: liveStream({ native }), beforeFullscreen: () => markPage(scenario.nativeChat()) })

    await expect(overlay.chatIframe()).toHaveAttribute('id', 'chatframe')
    await expectSamePage(overlay.chat())

    await scenario.exitFullscreen()
    await expectSamePage(scenario.nativeChat())

    await scenario.enterFullscreen()
    await expect(overlay.chatIframe()).toHaveAttribute('id', 'chatframe')
    await expectSamePage(overlay.chat())
  })
}

test('gives the chat back before YouTube puts its player together again', async ({ scenario, openOverlay, overlay }) => {
  await openOverlay({ youtube: liveStream({ native: { state: 'playable' } }) })
  await markPage(overlay.chat())
  await scenario.rebuildPlayerOnFullscreenExit()

  await scenario.exitFullscreen()

  await expectSamePage(scenario.nativeChat())
})

test('gives the chat back before the viewer leaves the video, and takes it again when they stay', async ({
  scenario,
  openOverlay,
  overlay,
}) => {
  await openOverlay({ youtube: replay() })
  await markPage(overlay.chat())

  await scenario.cancelMoveTo('/results?search_query=cancelled')
  await expect(overlay.chatIframe()).toBeAttached()
  await expectSamePage(overlay.chat())

  await scenario.moveTo('/results?search_query=next')
  await overlay.expectNothing()
  await expectSamePage(scenario.nativeChat())
})

test('keeps the chat alive while YouTube has no place for it', async ({ scenario, openOverlay, overlay, askPage }) => {
  await openOverlay({ youtube: liveStream({ native: { state: 'playable' } }) })
  await markPage(overlay.chat())
  await overlay.expectSwitchReady()
  await scenario.removeNativeChat()

  await overlay.toggleOff()
  await expect(overlay.chatIframe()).toHaveCount(0)
  const waitingChats = async () => (await askPage({ type: 'ylc:status' }))?.report?.runtime.leases.restoringChatCount
  await expect.poll(waitingChats).toBe(1)

  await scenario.addNativeChatPlace()
  await expectSamePage(scenario.nativeChat())
  await expect.poll(waitingChats).toBe(0)

  await overlay.toggleOn()
  await expect(overlay.chatIframe()).toBeAttached()
  await expectSamePage(overlay.chat())
})

test('goes on with the same chat when the stream ends and its replay opens in it', async ({ scenario, openOverlay, overlay, askPage }) => {
  await openOverlay({ youtube: liveStream({ native: { state: 'playable' } }) })
  await scenario.loadReplayInOpenChat()
  await markPage(overlay.chat())

  await scenario.endStream()

  await expect
    .poll(() => askPage({ type: 'ylc:status' }))
    .toMatchObject({
      report: {
        page: { mode: 'archive' },
        runtime: { status: 'active', leases: { chat: { kind: 'borrowed-replay', state: 'attached' } } },
      },
    })
  await expectSamePage(overlay.chat())

  await scenario.exitFullscreen()
  await expectSamePage(scenario.nativeChat())
})
