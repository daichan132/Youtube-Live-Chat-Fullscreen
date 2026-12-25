import { expect, test } from '@e2e/fixtures'
import { liveStream, purchaseEvents } from '@e2e/support/youtubeScenario'
import { centerOf, expectInside } from '@e2e/utils/bounds'
import { savedLayout } from '@e2e/utils/storageHelper'
import { expectStyles } from '@e2e/utils/styles'
import type { FrameLocator, Locator, Page } from '@playwright/test'
import type { ChatDisplay } from '../../../shared/settings/model'

// YouTube's forms for each kind of purchase: the viewer can read them in the chosen colors, and reach
// every step, also in the smallest player. The colors do not depend on the size, so the tests vary
// the size only. How the chat behaves around a purchase is in `purchase.fixture.spec.ts`.

/** A text color that none of YouTube's own colors resembles. */
const appearance = { backgroundColor: { r: 35, g: 18, b: 48, a: 0.85 }, fontColor: { r: 240, g: 180, b: 225, a: 1 } }
/** The settings that take the most away from the chat. An open form must not notice. */
const display: Partial<ChatDisplay> = { contentMode: 'messages-only', idleVisibility: 'auto-hide' }
const text = 'rgb(240, 180, 225)'
const quietText = 'rgba(240, 180, 225, 0.6)'
const clear = 'rgba(0, 0, 0, 0)'
/** YouTube's own pairs, for what must look the same in every chat. */
const native = { text: 'rgb(15, 15, 15)', paper: 'rgb(255, 255, 255)', button: 'rgb(6, 95, 212)', warning: 'rgb(200, 30, 40)' }

type Form = { page: Page; chat: FrameLocator; panel: Locator }

/** Turns the wheel over the form until its end, or back to its start. */
const wheelTo = async ({ page, panel }: Form, place: 'end' | 'start') => {
  const { x, y } = await centerOf(panel)
  await page.mouse.move(x, y)
  // In small steps, as a hand does: after one step of thousands of pixels, Chrome jumps back to a focused checkbox.
  for (let step = 0; step < 10; step++) {
    await page.mouse.wheel(0, place === 'end' ? 300 : -300)
    await panel.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())))
  }
  const remaining = () =>
    panel.evaluate((element, place) => {
      const { scrollTop, scrollHeight, clientHeight } = element
      return place === 'end' ? scrollHeight - clientHeight - scrollTop : scrollTop
    }, place)
  await expect.poll(remaining).toBeLessThanOrEqual(1)
}

const expectNothingCutOffAtTheSide = ({ panel }: Form) =>
  expect.poll(() => panel.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0)

const usePaidMessage =
  (amountLabel: string) =>
  async ({ page, chat, panel }: Form) => {
    const form = chat.locator('yt-live-chat-message-buy-flow-renderer')
    const amount = chat.getByRole('textbox', { name: amountLabel })
    const message = chat.getByRole('textbox', { name: 'Paid message draft' })
    const buy = chat.getByRole('button', { name: 'Confirm paid message' })
    await expectStyles(chat, 'color', text, ['yt-live-chat-message-buy-flow-renderer #heading-title', `[aria-label="${amountLabel}"]`])
    await expectStyles(chat, 'color', quietText, ['yt-live-chat-message-buy-flow-renderer #disclaimer-text'])
    await expectStyles(chat, 'text-decoration-line', 'underline', ['yt-live-chat-message-buy-flow-renderer #goal-disclaimer-container a'])
    // The preview of the message looks as it will in every chat.
    await expectStyles(chat, 'background-color', 'rgb(0, 90, 155)', [
      'yt-live-chat-message-buy-flow-renderer yt-live-chat-paid-message-renderer',
    ])
    await expectStyles(chat, 'color', 'rgb(255, 255, 255)', ['[aria-label="Paid message draft"]', '[aria-label="Confirm paid message"]'])
    await expectStyles(chat, 'background-color', native.button, ['[aria-label="Confirm paid message"]'])

    await amount.fill('0')
    await message.fill('x'.repeat(51))
    await expectStyles(chat, 'color', native.warning, ['#invalid-input-error', '#revamped-characters'])
    await amount.fill('500')
    await message.fill('not sent yet')

    // The keyboard reaches the last button past the slider and the link, and brings it into view.
    await amount.click()
    for (let step = 0; step < 3; step++) await page.keyboard.press('Tab')
    await expect(buy).toBeFocused()
    await expectInside(buy, panel)
    await expect(message).toHaveText('not sent yet')

    await wheelTo({ page, chat, panel }, 'start')
    await form.getByRole('button', { name: 'Paid message help', exact: true }).click()
    const help = form.locator('yt-live-chat-dialog-renderer #inner')
    await expectInside(help, chat.locator('html'))
    await expect(help).toHaveCSS('color', native.text)
    await expect(help).toHaveCSS('background-color', native.paper)
    await form.getByRole('button', { name: 'Close paid message help' }).click()
    await form.getByRole('button', { name: 'Close paid message', exact: true }).click()
  }

/** What the viewer does with each kind, and closes in the end. */
const forms: Record<string, (form: Form) => Promise<void>> = {
  'Super Chat': usePaidMessage('Legacy amount'),
  'Modern Super Chat': usePaidMessage('Modern amount'),

  'Super Stickers': async form => {
    const { chat, panel } = form
    const catalog = chat.locator('yt-live-chat-paid-sticker-panel-renderer')
    await expectStyles(chat, 'color', text, ['#header-text h3', '[aria-label="Next sticker pack"] .ytSpecIconShapeHost'])
    await expectStyles(chat, 'color', quietText, ['#header-text > span'])
    await expectStyles(chat, 'color', 'rgb(213, 158, 34)', ['[data-sticker-art]'])
    await expectStyles(chat, 'background-color', 'rgb(230, 230, 230)', ['yt-live-chat-super-sticker-pack-item-button-renderer #price'])
    await wheelTo(form, 'end')
    await expectInside(catalog.locator('yt-live-chat-super-sticker-pack-backstory-renderer'), panel)
    await wheelTo(form, 'start')
    await catalog.getByRole('button', { name: 'Sticker 1', exact: true }).click()

    await expectStyles(chat, 'color', text, [
      'yt-live-chat-super-sticker-preview-renderer h3',
      'yt-live-chat-super-sticker-preview-renderer #back-button button',
    ])
    await expectStyles(chat, 'color', quietText, ['yt-live-chat-super-sticker-preview-renderer #right'])
    await expectStyles(chat, 'background-color', clear, ['yt-live-chat-super-sticker-preview-renderer #header'])
    await expectStyles(chat, 'background-color', native.button, ['[aria-label="Confirm sticker purchase"]'])
    await expectStyles(chat, 'color', 'rgb(255, 255, 255)', ['[aria-label="Confirm sticker purchase"]'])
    await wheelTo(form, 'end')
    await expectInside(chat.getByRole('button', { name: 'Confirm sticker purchase' }), panel)
    await chat.getByRole('button', { name: 'Choose another sticker' }).click()
    await chat.getByRole('button', { name: 'Close sticker catalog' }).click()
  },

  'Membership gifts': async form => {
    const { chat, panel } = form
    await expectStyles(chat, 'color', text, [
      'ytd-sponsorships-gift-offer-header-renderer #title',
      '[aria-label="Preview 100 membership gifts"]',
    ])
    await expectStyles(chat, 'color', quietText, [
      'ytd-sponsorships-gift-offer-renderer #subtitle',
      'ytd-sponsorships-gift-offer-renderer .description',
    ])
    await expectNothingCutOffAtTheSide(form)
    await wheelTo(form, 'end')
    const largest = chat.getByRole('button', { name: 'Preview 100 membership gifts' })
    await expectInside(largest, panel)
    await largest.click()
    await wheelTo(form, 'start')
    await chat.getByRole('button', { name: 'Close gift offer' }).click()
  },

  Donation: async form => {
    const { chat, panel } = form
    const card = chat.locator('ytd-donation-amount-picker-renderer[live-chat] > #container')
    await expect(card).toHaveCSS('color', native.text)
    await expect(card).toHaveCSS('background-color', native.paper)
    await chat.getByRole('textbox', { name: 'Donation amount' }).fill('300')
    await chat.getByRole('checkbox', { name: 'Anonymous donation' }).check()
    await expectNothingCutOffAtTheSide(form)
    await wheelTo(form, 'end')
    await expectInside(chat.getByRole('button', { name: 'Confirm donation' }), panel)
    await expect(chat.getByRole('textbox', { name: 'Donation amount' })).toHaveValue('300')
    await wheelTo(form, 'start')
    await chat.getByRole('button', { name: 'Close donation' }).click()
  },
}

for (const { player, viewport, layout } of [
  { player: 'an ordinary', viewport: { width: 1280, height: 720 }, layout: { x: 10, y: 10, width: 240, height: 200 } },
  { player: 'a very small', viewport: { width: 320, height: 240 }, layout: { x: 10, y: 10, width: 208, height: 200 } },
]) {
  for (const [kind, use] of Object.entries(forms)) {
    test(`${kind}: can be read and used to the last step in ${player} player`, async ({
      page,
      extension,
      scenario,
      overlay,
      openOverlay,
    }) => {
      await openOverlay({ youtube: liveStream({ chat: 'standard-purchases' }), viewport, layout, appearance, display })
      const chat = overlay.chat()
      const before = await overlay.getGeometry()
      const saved = await savedLayout(extension, viewport)

      await overlay.openPurchase(kind)
      await expect(chat.locator('body')).toHaveClass(/ylc-native-purchase-active/)
      await expect(overlay.controls()).toHaveCount(0)
      const panel = chat.locator('#panel-pages')
      await expectInside(panel, overlay.chatIframe())
      await use({ page, chat, panel })

      await expect(chat.locator('body')).not.toHaveClass(/ylc-native-purchase-active/)
      await overlay.expectLayout(before)
      expect(await savedLayout(extension, viewport)).toEqual(saved)
      expect(await scenario.isFullscreen()).toBe(true)
      expect(await purchaseEvents(chat)).toEqual({ opened: ['support menu', kind], alteredClicks: 0, newWindows: 0, confirmed: 0 })
    })
  }

  test(`Membership: opens YouTube’s own window inside the chat in ${player} player`, async ({ overlay, openOverlay }) => {
    await openOverlay({ youtube: liveStream({ chat: 'standard-purchases' }), viewport, layout, appearance, display })
    const chat = overlay.chat()
    await overlay.openPurchase('Membership')
    const dialog = chat.getByRole('dialog', { name: 'Native membership offer' })
    await expectInside(dialog, overlay.chatIframe())
    await expect(dialog).toHaveCSS('color', native.text)
    await expect(dialog).toHaveCSS('background-color', native.paper)
    await chat.getByRole('button', { name: 'Close native membership' }).click()
    await expect(dialog).not.toBeVisible()
  })
}
