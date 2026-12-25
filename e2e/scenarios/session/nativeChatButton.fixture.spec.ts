import { test as base, expect } from '@e2e/fixtures'
import { liveStream } from '@e2e/support/youtubeScenario'
import { savedValue } from '@e2e/utils/storageHelper'
import type { Locator } from '@playwright/test'
import { ENABLED_STORAGE_KEY } from '../../../shared/settings/storageKeys'

// A viewer who opens YouTube's own chat wants that one, so the extension steps back. It only listens to what the
// viewer does, and only a browser tells that apart from what a script does. `useNativeChatAutoDisable.dom.spec.tsx`
// has the controls that count as YouTube's chat button.

const youtube = liveStream({ native: { state: 'playable' } })

const test = base.extend<{ chatButton: Locator }>({
  chatButton: async ({ openOverlay, scenario, page }, use) => {
    await openOverlay({ youtube, beforeFullscreen: () => scenario.addPlayerChatButton() })
    await use(page.getByRole('button', { name: 'Open chat' }))
  },
})

for (const press of ['a click', 'Enter', 'Space']) {
  test(`gives the chat back to YouTube on ${press}, and stays off on the next page`, async ({
    chatButton,
    extension,
    scenario,
    overlay,
  }) => {
    if (press === 'a click') await chatButton.click()
    else await chatButton.press(press)

    await expect(chatButton).toHaveAttribute('data-uses', '1')
    await expect(overlay.chatIframe()).toHaveCount(0)
    await expect(scenario.nativeChat().locator('yt-live-chat-item-list-renderer')).toBeAttached()
    expect(await scenario.isFullscreen()).toBe(true)
    await expect.poll(() => savedValue(extension, ENABLED_STORAGE_KEY)).toBe(false)

    await scenario.load(youtube)
    await scenario.enterFullscreen()
    await overlay.expectSwitchReady()
    await expect(overlay.switchButton()).toHaveAttribute('aria-pressed', 'false')
    await expect(overlay.chatIframe()).toHaveCount(0)
  })
}

test('stays on for everything else that happens to the button', async ({ page, chatButton, extension, overlay }) => {
  const expectUses = async (uses: number) => {
    await expect(chatButton).toHaveAttribute('data-uses', String(uses))
    await expect(overlay.chatIframe()).toBeAttached()
    expect(await savedValue(extension, ENABLED_STORAGE_KEY)).not.toBe(false)
  }

  await chatButton.click({ button: 'right' })
  await expectUses(0)
  await chatButton.click({ button: 'middle' })
  await expectUses(0)

  // Pressed, and let go somewhere else.
  await chatButton.hover()
  await page.mouse.down()
  await page.mouse.move(1, 1)
  await page.mouse.up()
  await expectUses(0)

  // The extension itself opens a closed replay in this way.
  await chatButton.evaluate((button: HTMLButtonElement) => button.click())
  await expectUses(1)

  await chatButton.evaluate(button => button.addEventListener('keydown', event => event.preventDefault(), { once: true }))
  await chatButton.press('Enter')
  await expectUses(1)
})
