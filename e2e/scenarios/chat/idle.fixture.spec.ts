import { expect, test } from '@e2e/fixtures'
import { addMessage } from '@e2e/support/nativeChatMessage'
import { changedPixels, decodePng } from '@e2e/support/pixelMetrics'
import { liveStream, replay } from '@e2e/support/youtubeScenario'
import { boundsOf } from '@e2e/utils/bounds'
import { MOVIE_PLAYER } from '@e2e/utils/selectors'
import { expectToStay } from '@e2e/utils/steady'
import type { Page } from '@playwright/test'

// What keeps the chat, or its message box, in view when the pointer is elsewhere. An open purchase
// does too: that is in `purchase.fixture.spec.ts`. The timing is covered without a browser, in
// `useOverlayInteraction.dom.spec.ts`.

const layout = { x: 100, y: 80, width: 400, height: 300 }
const withMessageBox = liveStream({ chat: 'purchases' })
const pointAtVideo = (page: Page) => page.mouse.move(1100, 600)

for (const youtube of [liveStream(), replay()]) {
  test(`Show When Idle keeps ${youtube.mode} chat visible when the player controls disappear`, async ({
    page,
    scenario,
    overlay,
    openOverlay,
  }) => {
    await openOverlay({ youtube, layout })
    const message = await addMessage(overlay.chat())
    const controls = page.locator('.ytp-right-controls')
    await page.addStyleTag({ content: '.ytp-autohide .ytp-right-controls { opacity: 0 }' })

    const settings = await overlay.openSettings()
    await expect(settings.switch('Show When Idle')).toBeChecked()
    await settings.closeButton().click()
    await expect(overlay.settingsWindow()).toHaveCount(0)
    await pointAtVideo(page)
    await expect(overlay.controls()).toHaveCSS('opacity', '0')
    await expect(overlay.chatViewport()).toHaveCSS('opacity', '1')
    await expect(controls).toHaveCSS('opacity', '1')
    const clip = await boundsOf(message)
    const before = decodePng(await page.screenshot({ clip }))
    await page.locator(MOVIE_PLAYER).evaluate(player => player.classList.add('ytp-autohide'))
    await expect(controls).toHaveCSS('opacity', '0')

    const visible = () => overlay.chatIframe().evaluate(frame => frame.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
    expect(await expectToStay(visible, 1500)).toBe(true)
    expect(await scenario.isFullscreen()).toBe(true)
    const after = decodePng(await page.screenshot({ clip }))
    expect(changedPixels(before, after, 2)).toBe(0)
  })
}

test('stays while the viewer writes a message, and fades after they are done', async ({ page, scenario, overlay, openOverlay }) => {
  await openOverlay({ youtube: withMessageBox, layout, display: { idleVisibility: 'auto-hide' } })
  const message = overlay.chat().getByLabel('Chat draft', { exact: true })
  const opacity = () => overlay.chatViewport().evaluate(element => getComputedStyle(element).opacity)
  await pointAtVideo(page)
  await expect.poll(opacity).toBe('0')

  await overlay.frame().hover()
  await message.click()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('a longer th')
  await expect.poll(opacity).toBe('1')
  await pointAtVideo(page)
  await expect(overlay.controls()).toHaveCSS('opacity', '0')
  expect(await expectToStay(opacity, 1300)).toBe('1')
  await page.keyboard.type('ought')
  await expect(message).toHaveText('a longer thought')
  await overlay.expectLayout(layout)

  await overlay.clickPlayerBoundaryProbe()
  await expect.poll(opacity).toBe('0')
  await expect(message).toHaveText('a longer thought')
  expect(await scenario.isFullscreen()).toBe(true)
  await overlay.revealControls()
})

test('keeps the message box of a chat that shows only messages while the viewer writes', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ youtube: withMessageBox, layout, display: { contentMode: 'messages-only' } })
  const chat = overlay.chat()
  const message = chat.getByLabel('Chat draft', { exact: true })
  const onlyMessages = () => chat.locator('body').evaluate(body => body.classList.contains('chat-only-display'))
  await expect.poll(onlyMessages).toBe(true)

  await overlay.frame().hover()
  await message.click()
  await page.keyboard.type('hello')
  await pointAtVideo(page)
  await expect(overlay.controls()).toHaveCSS('opacity', '0')
  expect(await expectToStay(onlyMessages, 500)).toBe(false)
  await expect(chat.locator('#input-panel')).toBeVisible()

  await overlay.clickPlayerBoundaryProbe()
  await expect.poll(onlyMessages).toBe(true)
})

test('stays while the viewer works in another window', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ display: { idleVisibility: 'auto-hide' } })
  await pointAtVideo(page)
  await expect(overlay.chatViewport()).toHaveCSS('opacity', '0')
  await overlay.emulateDocumentFocus(false)
  await expect(overlay.chatViewport()).toHaveCSS('opacity', '1')
  await overlay.emulateDocumentFocus(true)
  await expect(overlay.chatViewport()).toHaveCSS('opacity', '0')
})

test('fades after the settings are closed with the pointer, but not while the keyboard is on its controls', async ({
  page,
  overlay,
  openOverlay,
}) => {
  await openOverlay({ layout, display: { idleVisibility: 'auto-hide' } })
  const settings = await overlay.openSettings()
  await settings.closeButton().click()
  await expect(overlay.settingsWindow()).toHaveCount(0)
  await expect(overlay.settingsButton()).toBeFocused()
  await pointAtVideo(page)
  await expect(overlay.chatViewport()).toHaveCSS('opacity', '0')
  await expect(overlay.controls()).toHaveCSS('opacity', '0')

  // The button is still the one that a key would reach, so the keyboard brings everything back.
  await page.keyboard.press('Tab')
  await expect(overlay.controls()).toHaveCSS('opacity', '1')
  const opacity = () => overlay.chatViewport().evaluate(element => getComputedStyle(element).opacity)
  await expect.poll(opacity).toBe('1')
  expect(await expectToStay(opacity, 1300)).toBe('1')
})

test('stays while the placement menu is open, wherever the pointer is', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout: { ...layout, y: 380 }, display: { idleVisibility: 'auto-hide' } })
  await overlay.openPlacement()
  await pointAtVideo(page)
  const opacity = () => overlay.chatViewport().evaluate(element => getComputedStyle(element).opacity)
  await expect.poll(opacity).toBe('1')
  expect(await expectToStay(opacity, 1300)).toBe('1')
  await expect(overlay.placementPanel()).toBeVisible()
})
