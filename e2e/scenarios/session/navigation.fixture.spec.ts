import { expect, test } from '@e2e/fixtures'
import { addMessage, MESSAGE_TEXTS } from '@e2e/support/nativeChatMessage'
import { liveStream } from '@e2e/support/youtubeScenario'
import { expectSamePage, markPage } from '@e2e/utils/samePage'
import { expectStyles } from '@e2e/utils/styles'

// A viewer goes from page to page, and YouTube loads no new page for it. Which addresses are a video, and which
// of them are the same one, is decided in `youtubeSurface.unit.spec.ts` and `ContentBootstrap.dom.spec.ts`.

for (const address of ['direct-live', 'channel-live', 'legacy-channel-live'] as const) {
  test(`shows the chat of the stream behind a ${address} address`, async ({ openOverlay, overlay }) => {
    await openOverlay({ youtube: liveStream({ id: 'ylc-entry', address }) })

    await overlay.expectOwnChat('ylc-entry')
  })
}

test('follows a channel to its next stream at the same address, and keeps the look of the chat', async ({
  page,
  scenario,
  openOverlay,
  overlay,
}) => {
  const channelWith = (id: string) => liveStream({ id, address: 'channel-live' })
  await openOverlay({ youtube: channelWith('ylc-first'), appearance: { fontSize: 24 } })
  await overlay.expectOwnChat('ylc-first')
  const address = page.url()

  await scenario.spaNavigate(channelWith('ylc-next'))
  expect(page.url()).toBe(address)
  await scenario.enterFullscreen()

  await overlay.expectOwnChat('ylc-next')
  await addMessage(overlay.chat())
  await expectStyles(overlay.chat(), 'font-size', '24px', MESSAGE_TEXTS)
})

test('leaves nothing behind on the way from video to video', async ({ scenario, openOverlay, overlay }) => {
  await openOverlay({ youtube: liveStream({ id: 'ylc-video-1' }) })

  for (const id of ['ylc-video-2', 'ylc-video-3', 'ylc-video-4']) {
    await scenario.spaNavigate(liveStream({ id }))
    await overlay.expectNothing()

    await scenario.enterFullscreen()
    await overlay.expectOwnChat(id)
    await expect(overlay.frame()).toHaveCount(1)
    await expect(overlay.switchButton()).toHaveCount(1)
  }
})

test('ends with the video, not with a move that is cancelled, and is back when the viewer comes back', async ({
  scenario,
  openOverlay,
  overlay,
}) => {
  await openOverlay()
  await markPage(overlay.chat())

  await scenario.cancelMoveTo('/results?search_query=cancelled')
  await expectSamePage(overlay.chat())

  await scenario.moveTo('/results?search_query=next')
  await overlay.expectNothing()

  await scenario.goBack()
  await overlay.expectOwnChat('ylc-live')
})

test('goes on undisturbed when the address changes on the same video', async ({ page, scenario, openOverlay, overlay }) => {
  await openOverlay()
  await markPage(overlay.chat())
  const address = page.url()

  await scenario.moveTo(`${address}#chapter`)
  await expectSamePage(overlay.chat())
  await scenario.replaceAddress(`${address}&t=60`)
  await expectSamePage(overlay.chat())
  await scenario.goBack()
  await expect(page).toHaveURL(address)
  await expectSamePage(overlay.chat())
})
