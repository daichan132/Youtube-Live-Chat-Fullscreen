import { expect, test } from '@e2e/fixtures'
import { addMessage } from '@e2e/support/nativeChatMessage'
import { changedPixels, decodePng } from '@e2e/support/pixelMetrics'
import { liveStream, replay } from '@e2e/support/youtubeScenario'
import { boundsOf } from '@e2e/utils/bounds'
import { MOVIE_PLAYER } from '@e2e/utils/selectors'
import { expectToStay } from '@e2e/utils/steady'
import { savedAppearance } from '@e2e/utils/storageHelper'

// Follow one message in the same fullscreen session, including the return to the default preset.
for (const youtube of [liveStream(), replay()]) {
  test(`keeps ${youtube.mode} messages painted when idle through Standard, Transparent and back`, async ({
    extension,
    page,
    openOverlay,
    overlay,
    scenario,
  }) => {
    await openOverlay({ youtube })
    const message = await addMessage(overlay.chat())
    const player = page.locator(MOVIE_PLAYER)
    const controls = player.locator('.ytp-right-controls')
    const background = overlay.frame().locator('[data-ylc-chat-background]')
    await page.addStyleTag({ content: '.ytp-autohide .ytp-right-controls { opacity: 0 }' })
    for (const phase of ['initial', 'transparent', 'standard'] as const) {
      await test.step(phase, async () => {
        await player.evaluate(node => node.classList.remove('ytp-autohide'))
        const settings = await overlay.openSettings()
        await settings.presetsTab().click()
        const { apply } = settings.preset(phase === 'initial' ? 'standard' : phase)
        if (phase !== 'initial') await apply.click()
        await expect(apply).toHaveAttribute('aria-pressed', 'true')
        await settings.settingsTab().click()
        await expect(settings.switch('Show When Idle')).toBeChecked()
        await expect(settings.switch('Chat-Only Mode')).not.toBeChecked()
        await settings.closeButton().click()
        await expect(overlay.settingsWindow()).toHaveCount(0)

        const blur = phase === 'transparent' ? 16 : 0
        if (phase !== 'initial') {
          await expect
            .poll(async () => (await savedAppearance(extension))?.profile)
            .toMatchObject({
              display: { idleVisibility: 'always-visible', contentMode: 'full-chat' },
              appearance: { blur },
            })
        }
        await page.mouse.move(1100, 600)
        await expect(background).toHaveCSS('backdrop-filter', blur ? 'blur(16px)' : 'none')
        await expect(overlay.controls()).toHaveCSS('opacity', '0')
        await expect(controls).toHaveCSS('opacity', '1')
        await expect(overlay.chatViewport()).toHaveCSS('opacity', '1')
        await expect(overlay.chatViewport()).toHaveCSS('will-change', 'auto')
        await expect(message).toBeVisible()
        const clip = await boundsOf(message)
        const before = decodePng(await page.screenshot({ clip }))
        await player.evaluate(node => node.classList.add('ytp-autohide'))
        await expect(controls).toHaveCSS('opacity', '0')
        const visible = () =>
          overlay.chatIframe().evaluate(frame => frame.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
        expect(await expectToStay(visible, 1500)).toBe(true)
        expect(await scenario.isFullscreen()).toBe(true)
        const idle = decodePng(await page.screenshot({ clip }))
        const empty = decodePng(await page.screenshot({ clip, style: '[data-fixture-message] #message { opacity: 0 !important }' }))
        expect(changedPixels(before, idle, 2)).toBe(0)
        expect(changedPixels(empty, idle, 2)).toBeGreaterThan(100)
      })
    }
  })
}
