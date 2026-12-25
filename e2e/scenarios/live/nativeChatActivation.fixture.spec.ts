import { expect, test } from '@e2e/fixtures'
import { ExtensionOverlay } from '@e2e/pages/ExtensionOverlay'
import { YouTubeScenario, type YouTubeScenarioState } from '@e2e/support/youtubeScenario'
import { ENABLED_STORAGE_KEY } from '../../../shared/settings/storageKeys'

const enabledEntry = { schemaVersion: 1, writerId: 'native-activation-fixture', value: true }

for (const mode of ['live', 'archive'] as const) {
  test.describe(`${mode} native chat activation`, () => {
    const base = {
      video: { id: `ylc-native-activation-${mode}`, title: 'Native chat activation fixture' },
      page: { chatContainer: 'present', chatDimensions: 'standard' },
      fullscreen: false,
    } as const
    const state: YouTubeScenarioState =
      mode === 'live'
        ? { ...base, video: { ...base.video, mode }, chat: { mode, native: { state: 'playable' }, response: 'playable' } }
        : { ...base, video: { ...base.video, mode }, chat: { mode, native: { state: 'playable' }, response: 'playable' } }

    test.beforeEach(async ({ page, extension }) => {
      await extension.storage.set({ [ENABLED_STORAGE_KEY]: enabledEntry })
      const scenario = new YouTubeScenario(page)
      await scenario.load(state)
      await page.frameLocator('iframe#chatframe').locator('yt-live-chat-item-list-renderer').waitFor({ state: 'attached' })
      await page.evaluate(() => {
        const controls = document.querySelector('.ytp-right-controls')
        if (!controls) throw new Error('Missing fixture player controls.')
        const button = document.createElement('button')
        button.type = 'button'
        button.id = 'fixture-native-chat-action'
        button.setAttribute('aria-label', 'Open chat')
        const icon = document.createElement('span')
        icon.textContent = 'Chat'
        button.append(icon)
        button.dataset.activations = '0'
        button.addEventListener('click', () => {
          button.dataset.activations = String(Number(button.dataset.activations) + 1)
        })
        controls.prepend(button)
      })
      await scenario.enterFullscreen()
      await new ExtensionOverlay(page).expectChatLoaded({ timeout: 12000 })
    })

    test('ignores secondary buttons, cancelled presses and scripted clicks', async ({ page, extension }) => {
      const button = page.locator('#fixture-native-chat-action')
      const overlay = new ExtensionOverlay(page)
      const expectEnabled = async () => {
        await overlay.expectChatLoaded()
        expect((await extension.storage.get(ENABLED_STORAGE_KEY))[ENABLED_STORAGE_KEY]).toEqual(enabledEntry)
      }

      await button.click({ button: 'right' })
      await expect(button).toHaveAttribute('data-activations', '0')
      await expectEnabled()
      await button.click({ button: 'middle' })
      await expect(button).toHaveAttribute('data-activations', '0')
      await expectEnabled()

      await button.hover()
      await page.mouse.down()
      try {
        await page.mouse.move(1, 1)
      } finally {
        await page.mouse.up()
      }
      await expect(button).toHaveAttribute('data-activations', '0')
      await expectEnabled()

      // Runtime archive recovery also uses HTMLElement.click(). It must not
      // turn a programmatic panel opening into a persistent user-off intent.
      await button.evaluate(element => (element as HTMLButtonElement).click())
      await expect(button).toHaveAttribute('data-activations', '1')
      await expectEnabled()

      await button.evaluate(element => element.addEventListener('keydown', event => event.preventDefault(), { once: true }))
      await button.press('Enter')
      await expect(button).toHaveAttribute('data-activations', '1')
      await expectEnabled()

      await page.locator('[data-ylc-player-boundary-probe]').click()
      await expectEnabled()
      await page.locator('[data-ylc-draggable-frame]').hover({ position: { x: 100, y: 100 } })
      await page.locator('[data-ylc-settings-btn]').click()
      await overlay.settingsFrame().locator('[data-ylc-setting-close-button]').click()
      await expectEnabled()
    })

    test('still recognizes a non-button native chat trigger', async ({ page, extension }) => {
      await page.evaluate(() => {
        document.getElementById('chat-container')?.setAttribute('id', 'fixture-native-chat-container')
        const trigger = document.createElement('div')
        trigger.id = 'chat-container'
        trigger.textContent = 'Show chat'
        trigger.style.cssText = 'width:80px;height:48px'
        document.querySelector('.ytp-right-controls')?.prepend(trigger)
      })
      await page.locator('#chat-container').click()
      await expect
        .poll(async () => (await extension.storage.get(ENABLED_STORAGE_KEY))[ENABLED_STORAGE_KEY])
        .toMatchObject({ value: false })
      await expect(page.locator('iframe[data-ylc-chat]')).toHaveCount(0)
      await expect(page.locator('ytd-live-chat-frame > iframe')).toHaveCount(1)
    })

    for (const activation of ['left click', 'Enter', 'Space'] as const) {
      test(`hands chat back on ${activation} and preserves the saved choice`, async ({ page, extension }) => {
        const button = page.locator('#fixture-native-chat-action')
        const iframe = await page.locator('iframe[data-ylc-chat]').elementHandle()
        if (!iframe) throw new Error('The native chat must already be borrowed.')
        try {
          if (activation === 'left click') await button.click()
          else await button.press(activation)

          await expect(button).toHaveAttribute('data-activations', '1')
          await expect
            .poll(async () => (await extension.storage.get(ENABLED_STORAGE_KEY))[ENABLED_STORAGE_KEY])
            .toMatchObject({ schemaVersion: 1, value: false })
          await expect(page.locator('iframe[data-ylc-chat]')).toHaveCount(0)
          await expect(page.locator('ytd-live-chat-frame > iframe')).toHaveCount(1)
          expect(await iframe.evaluate(element => element.parentElement?.localName)).toBe('ytd-live-chat-frame')
          await expect(page.frameLocator('ytd-live-chat-frame > iframe').locator('yt-live-chat-item-list-renderer')).toBeAttached()
          expect(await page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true)

          const scenario = new YouTubeScenario(page)
          await scenario.exitFullscreen()
          await scenario.load(state)
          await scenario.enterFullscreen()
          await expect(new ExtensionOverlay(page).switchButton()).toHaveAttribute('aria-pressed', 'false')
          await expect(page.locator('iframe[data-ylc-chat]')).toHaveCount(0)
          expect((await extension.storage.get(ENABLED_STORAGE_KEY))[ENABLED_STORAGE_KEY]).toMatchObject({ value: false })
        } finally {
          await iframe.dispose()
        }
      })
    }
  })
}
