import { expect, test } from '@e2e/fixtures'
import { addMessage, MESSAGE_TEXTS } from '@e2e/support/nativeChatMessage'
import { liveStream } from '@e2e/support/youtubeScenario'
import { expectSamePage, markPage } from '@e2e/utils/samePage'
import { expectStyles } from '@e2e/utils/styles'

// Where the chat over the video comes from: YouTube's own iframe where there is one, else one of the extension's.
// The rules are in `resolveChatDecision.unit.spec.ts` and `iframeSourcePolicy.dom.spec.ts`.

test("changes from its own chat to YouTube's as soon as there is one, with the same look", async ({ scenario, openOverlay, overlay }) => {
  await openOverlay({ appearance: { fontSize: 23, fontFamily: 'Zen Maru Gothic' } })
  await overlay.expectOwnChat('ylc-live')
  const expectLook = async () => {
    await addMessage(overlay.chat())
    await expectStyles(overlay.chat(), 'font-size', '23px', MESSAGE_TEXTS)
    await expectStyles(overlay.chat(), 'font-family', '"Zen Maru Gothic", Roboto, Arial, sans-serif', MESSAGE_TEXTS)
  }
  await expectLook()

  await scenario.openNativeChat()
  await overlay.expectBorrowedChat(scenario.nativeChatSrc())
  await expectLook()

  await overlay.expectSwitchReady()
  await overlay.toggleOff()
  await expect(overlay.frame()).toHaveCount(0)
  await expect(scenario.nativeChatIframe()).toBeAttached()

  await overlay.toggleOn()
  await overlay.expectBorrowedChat(scenario.nativeChatSrc())
})

test('opens the replay that YouTube keeps behind a button when the stream ends', async ({ page, scenario, openOverlay, overlay }) => {
  await openOverlay()
  await overlay.expectOwnChat('ylc-live')
  const address = page.url()

  await scenario.offerReplay()
  await scenario.endStream()

  await overlay.expectBorrowedChat(scenario.nativeChatSrc())
  expect(page.url()).toBe(address)
})

for (const { name, src, page: body } of [
  { name: 'has the address of another site', src: 'https://untrusted.example/live_chat?v=ylc-live', page: 'A chat of another site' },
  {
    name: 'goes on to another site by itself',
    src: '/live_chat?v=ylc-live&fixture=redirect',
    page: '<script>location.replace("https://untrusted.example/live_chat?v=ylc-live")</script>',
  },
]) {
  test(`leaves an iframe alone that looks like the chat but ${name}`, async ({ page, scenario, openOverlay, overlay }) => {
    await openOverlay({
      beforeFullscreen: async () => {
        await page.route('https://untrusted.example/**', route =>
          route.fulfill({ contentType: 'text/html', body: 'A chat of another site' }),
        )
        await page.route('**/live_chat?v=ylc-live&fixture=redirect', route => route.fulfill({ contentType: 'text/html', body }))
        await scenario.openNativeChat(src)
        await expect(scenario.nativeChat().getByText('A chat of another site')).toBeVisible()
      },
    })

    await overlay.expectOwnChat('ylc-live')
    await expect(scenario.nativeChatIframe()).toBeAttached()
  })
}

test("waits for YouTube's own styles, and does not load the chat again for them", async ({ page, scenario, overlay }) => {
  const styles = Promise.withResolvers<void>()
  let requests = 0
  await page.route('**/ylc-fixture-native-base.css', async route => {
    requests++
    // YouTube's style sheet can come out empty. The extension asks for it once more, and this answer waits.
    if (requests === 1) return route.fulfill({ contentType: 'text/css', body: '' })
    await styles.promise
    return route.fulfill({ contentType: 'text/css', body: 'body { --fixture-native-base: ready; }' })
  })
  await scenario.load(liveStream({ native: { state: 'playable', baseStylesheet: true } }))
  await markPage(scenario.nativeChat())
  await scenario.enterFullscreen()

  await expect.poll(() => requests).toBe(2)
  await expect(overlay.loading()).toBeVisible()
  await expect(overlay.chatViewport()).toHaveCSS('opacity', '0')

  styles.resolve()
  await expect(overlay.loading()).toHaveCount(0)
  await expect(overlay.chatViewport()).toHaveCSS('opacity', '1')
  await expect(overlay.chat().locator('body')).toHaveCSS('--fixture-native-base', 'ready')
  await expectSamePage(overlay.chat())
})

test('loads a broken chat again on request, once for each request', async ({ openOverlay, overlay, askPage }) => {
  await openOverlay()
  // Nothing on YouTube's page says that the chat broke, so only the request can repair it.
  await overlay
    .chat()
    .locator('body')
    .evaluate(body => body.replaceChildren('Something went wrong'))
  const before = await askPage({ type: 'ylc:status' })
  expect(before).toMatchObject({ status: 'running', report: { schemaVersion: 1 } })
  expect(JSON.stringify(before?.report)).not.toContain('ylc-live')
  const token = before?.token ?? ''

  expect(await askPage({ type: 'ylc:retry', token })).toMatchObject({ retry: 'accepted' })
  expect(await askPage({ type: 'ylc:retry', token })).toMatchObject({ retry: 'stale' })

  await overlay.expectOwnChat('ylc-live')
  await expect.poll(() => askPage({ type: 'ylc:status' })).toMatchObject({ report: { runtime: { status: 'active' } } })
})
