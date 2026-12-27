import { expect, test } from '@e2e/fixtures'
import { addMessage, MESSAGE_TEXTS } from '@e2e/support/nativeChatMessage'
import { liveStream, replay } from '@e2e/support/youtubeScenario'
import { centerOf } from '@e2e/utils/bounds'
import { setRangeWithKeyboard } from '@e2e/utils/rangeInput'
import { expectToStay } from '@e2e/utils/steady'
import { savedAppearance } from '@e2e/utils/storageHelper'
import { colorOf, expectStyles } from '@e2e/utils/styles'

// From a control in the settings window to the chat beside it. The window is a page of the extension in
// a frame, the chat is a page of YouTube, and only the browser's messages and storage connect the two.
// What a saved setting does to each part of the chat is in `chat/appearance.fixture.spec.ts`.

test('shows a chosen color in the chat at once, and saves it', async ({ page, extension, overlay, openOverlay }) => {
  await openOverlay()
  const message = await addMessage(overlay.chat())
  const settings = await overlay.openSettings()
  for (const { name, key, part, property } of [
    { name: 'Background Color', key: 'backgroundColor', part: page.locator('[data-ylc-chat-background]'), property: 'background-color' },
    { name: 'Text Color', key: 'fontColor', part: message.locator('#message'), property: 'color' },
    { name: 'Member Name Color', key: 'membershipNameColor', part: message.locator('#author-name'), property: 'color' },
  ] as const) {
    const before = await colorOf(part, property)
    await settings.color(name).click()
    await settings.pickerSlider('Color').press('ArrowDown')
    await settings.pickerSlider('Hue').press('ArrowRight')
    await settings.pickerSlider('Alpha').press('ArrowLeft')
    await page.keyboard.press('Escape')
    await expect(async () => {
      const color = (await savedAppearance(extension))?.profile.appearance[key]
      const saved = color && 'mode' in color ? color.mode === 'custom' && color.value : color
      if (!saved) throw new Error(`${name} is not saved`)
      const shown = await colorOf(part, property)
      expect(shown, name).toEqual([saved.r, saved.g, saved.b, saved.a])
      expect(shown, name).not.toEqual(before)
    }).toPass({ timeout: 5000 })
  }
  await overlay.settingsFrame().getByRole('button', { name: 'Reset to default color', exact: true }).click()
  await expect(message.locator('#author-name'), 'the color YouTube gives to members').toHaveCSS('color', 'rgb(15, 157, 88)')
})

test('changes the text and the space around it, and leaves nothing of that in YouTube’s own chat', async ({
  page,
  scenario,
  overlay,
  openOverlay,
}) => {
  await openOverlay({ youtube: replay() })
  const chat = overlay.chat()
  const message = await addMessage(chat)
  const settings = await overlay.openSettings()
  const spacing = async (at: typeof message) => [
    await at.evaluate(element => getComputedStyle(element).marginTop),
    await at.evaluate(element => getComputedStyle(element).marginBottom),
  ]

  await setRangeWithKeyboard(settings.slider('Text Size'), 28)
  await expectStyles(chat, 'font-size', '28px', MESSAGE_TEXTS)
  await setRangeWithKeyboard(settings.slider('Message Spacing'), 16)
  await expect.poll(() => spacing(message)).toEqual(['16px', '16px'])
  await setRangeWithKeyboard(settings.slider('Text Shadow'), 50)
  await expect(message.locator('#message')).not.toHaveCSS('text-shadow', 'none')
  await setRangeWithKeyboard(settings.slider('Blur'), 8)
  await expect(page.locator('[data-ylc-chat-background]')).toHaveCSS('backdrop-filter', 'blur(8px)')
  for (const { font, family } of [
    { font: 'Noto Serif JP', family: '"Noto Serif JP", Roboto, Arial, sans-serif' },
    { font: 'Default', family: 'Roboto, Arial, sans-serif' },
    { font: 'Roboto Slab', family: '"Roboto Slab", Roboto, Arial, sans-serif' },
  ]) {
    await settings.font().click()
    await settings.fonts().getByRole('option', { name: font, exact: true }).click()
    await expectStyles(chat, 'font-family', family, ['body', ...MESSAGE_TEXTS])
  }

  await settings.closeButton().click()
  await expect(overlay.settingsWindow()).toHaveCount(0)
  await scenario.exitFullscreen()
  await expect(overlay.chatIframe()).toHaveCount(0)
  const native = scenario.nativeChat()
  await expectStyles(native, 'font-size', '13px', ['[data-fixture-message] #message', '[data-fixture-message] #author-name'])
  await expectStyles(native, 'font-size', '11px', ['[data-fixture-message] #timestamp'])
  await expectStyles(native, 'line-height', '20px', ['[data-fixture-message] #message'])
  await expectStyles(native, 'font-family', 'Arial, sans-serif', ['body'])
  await expectStyles(native, 'font-family', 'Roboto, Arial, sans-serif', MESSAGE_TEXTS)
  await expectStyles(native, 'text-shadow', 'none', ['[data-fixture-message] #message'])
  expect(await spacing(native.locator('[data-fixture-message]'))).toEqual(['0px', '0px'])
})

test('follows a slider while it is held, and saves once when it is let go', async ({ page, extension, overlay, openOverlay }) => {
  await openOverlay({ appearance: { fontSize: 13 } })
  const chat = overlay.chat()
  await addMessage(chat)
  const saved = async () => (await savedAppearance(extension))?.profile.appearance.fontSize
  const settings = await overlay.openSettings()
  const slider = settings.slider('Text Size')
  await slider.scrollIntoViewIfNeeded()
  const { y } = await centerOf(slider)
  // The thumb is 16 pixels wide, and its center goes from 10 to 40.
  const thumbAt = (size: number) =>
    slider.evaluate((element, size) => {
      const { left, width } = element.getBoundingClientRect()
      return left + 8 + ((width - 16) * (size - 10)) / 30
    }, size)
  await page.mouse.move(await thumbAt(13), y)
  await page.mouse.down()
  try {
    for (const size of [22, 32]) {
      await page.mouse.move(await thumbAt(size), y, { steps: 8 })
      await expect(slider).toHaveValue(String(size))
      await expect(settings.sliderValue()).toHaveText(`${size}px`)
      await expectStyles(chat, 'font-size', `${size}px`, MESSAGE_TEXTS)
    }
    expect(await expectToStay(saved, 300)).toBe(13)
    await expect(settings.undo()).toBeDisabled()
  } finally {
    await page.mouse.up()
  }
  await expect(settings.sliderValue()).toHaveCount(0)
  await expect.poll(saved).toBe(32)
  await settings.undo().click()
  await expectStyles(chat, 'font-size', '13px', MESSAGE_TEXTS)
  await expect.poll(saved).toBe(13)
  await expect(settings.undo(), 'one drag is one step').toBeDisabled()
})

test('hides and shows the parts of the chat with their switches, and remembers them', async ({ page, overlay, openOverlay }) => {
  await openOverlay()
  const chat = overlay.chat()
  const message = await addMessage(chat)
  await chat.locator('yt-live-chat-renderer').evaluate(renderer => {
    renderer.insertAdjacentHTML(
      'afterbegin',
      '<div id="ticker"><yt-live-chat-ticker-renderer>Super Chat bar</yt-live-chat-ticker-renderer></div>',
    )
  })
  let settings = await overlay.openSettings()
  const parts = {
    'Show Usernames': message.locator('yt-live-chat-author-chip'),
    'Show Profile Pictures': message.locator('#author-photo'),
    'Show Super Chat Bar': chat.locator('yt-live-chat-ticker-renderer'),
  }
  for (const [name, part] of Object.entries(parts)) {
    await expect(part).toBeVisible()
    await settings.switch(name).uncheck()
    await expect(part, name).toBeHidden()
    await expect(message.locator('#message')).toBeVisible()
  }
  await settings.switch('Chat-Only Mode').check()
  await expect(chat.locator('body')).toHaveClass(/chat-only-display/)
  await settings.closeButton().click()
  await expect(overlay.settingsWindow()).toHaveCount(0)

  settings = await overlay.openSettings()
  await expect(settings.switch('Chat-Only Mode')).toBeChecked()
  for (const [name, part] of Object.entries(parts)) {
    await expect(settings.switch(name)).not.toBeChecked()
    await settings.switch(name).check()
    await expect(part, name).toBeVisible()
  }
  await settings.switch('Show When Idle').uncheck()
  await settings.closeButton().click()
  await expect(overlay.settingsWindow()).toHaveCount(0)
  await page.mouse.click(1100, 600)
  await expect(overlay.chatViewport(), 'the viewer went back to the video').toHaveCSS('opacity', '0')
})

test('hides polls and pinned messages in fullscreen only, also a poll that ends meanwhile', async ({ scenario, overlay, openOverlay }) => {
  await openOverlay({ youtube: liveStream({ native: { state: 'playable' } }) })
  const chat = overlay.chat()
  await chat.locator('yt-live-chat-renderer').evaluate(renderer => {
    renderer.insertAdjacentHTML(
      'afterbegin',
      `<yt-live-chat-banner-renderer data-card="pin"><div id="contents">
        <yt-live-chat-text-message-renderer in-collapsed-banner>Pinned</yt-live-chat-text-message-renderer>
      </div></yt-live-chat-banner-renderer>
      <yt-live-chat-action-panel-renderer data-card="poll"><yt-live-chat-poll-renderer>Poll</yt-live-chat-poll-renderer></yt-live-chat-action-panel-renderer>
      <yt-live-chat-banner-renderer data-card="notice">Notice</yt-live-chat-banner-renderer>
      <yt-live-chat-action-panel-renderer data-card="action">Another panel</yt-live-chat-action-panel-renderer>`,
    )
  })
  const shown = async () =>
    chat
      .locator('[data-card]')
      .evaluateAll(cards => cards.filter(card => card.checkVisibility()).map(card => card.getAttribute('data-card')))
  const settings = await overlay.openSettings()
  await expect.poll(shown).toEqual(['pin', 'poll', 'notice', 'action'])
  await settings.switch('Show Polls and Pinned Messages').uncheck()
  await expect.poll(shown).toEqual(['notice', 'action'])
  await chat.locator('[data-card="poll"]').evaluate(poll => {
    poll.insertAdjacentHTML(
      'afterend',
      `<yt-live-chat-banner-renderer data-card="results">
        <yt-live-chat-banner-poll-renderer>Results</yt-live-chat-banner-poll-renderer>
      </yt-live-chat-banner-renderer>`,
    )
  })
  await chat.locator('[in-collapsed-banner]').evaluate(message => message.removeAttribute('in-collapsed-banner'))
  expect(await expectToStay(shown, 200)).toEqual(['notice', 'action'])
  await settings.undo().click()
  await expect.poll(shown).toEqual(['pin', 'poll', 'results', 'notice', 'action'])
  await settings.redo().click()
  await expect.poll(shown).toEqual(['notice', 'action'])

  await settings.closeButton().click()
  await scenario.exitFullscreen()
  await expect(overlay.chatIframe()).toHaveCount(0)
  for (const card of ['pin', 'poll', 'results']) await expect(scenario.nativeChat().locator(`[data-card="${card}"]`)).toBeVisible()
})

test('shows only the messages of members, the channel and the viewer in fullscreen, also when new ones arrive', async ({
  scenario,
  overlay,
  openOverlay,
}) => {
  await openOverlay({ youtube: liveStream({ native: { state: 'playable' } }) })
  const chat = overlay.chat()
  await chat.locator('yt-live-chat-renderer').evaluate(renderer => {
    const author = '<yt-live-chat-author-chip><span id="author-name">@me</span></yt-live-chat-author-chip>'
    renderer.insertAdjacentHTML(
      'afterbegin',
      `<yt-live-chat-message-input-renderer>${author}</yt-live-chat-message-input-renderer>
      <yt-live-chat-item-list-renderer><div id="items">
        <yt-live-chat-text-message-renderer data-from="viewer">Hi</yt-live-chat-text-message-renderer>
        <yt-live-chat-text-message-renderer data-from="me">${author}</yt-live-chat-text-message-renderer>
        <yt-live-chat-text-message-renderer data-from="owner" author-type="owner">Hi</yt-live-chat-text-message-renderer>
        <yt-live-chat-text-message-renderer data-from="moderator" author-type="moderator">Hi</yt-live-chat-text-message-renderer>
        <yt-live-chat-paid-message-renderer data-from="supporter">Hi</yt-live-chat-paid-message-renderer>
        <yt-live-chat-membership-item-renderer data-from="new member">Hi</yt-live-chat-membership-item-renderer>
      </div></yt-live-chat-item-list-renderer>
      <yt-live-chat-banner-renderer>
        <yt-live-chat-text-message-renderer data-from="pin">Hi</yt-live-chat-text-message-renderer>
      </yt-live-chat-banner-renderer>`,
    )
  })
  const arrive = (from: string, attributes = '') =>
    chat
      .locator('#items:has([data-from])')
      .evaluate(
        (items, { from, attributes }) =>
          items.insertAdjacentHTML(
            'beforeend',
            `<yt-live-chat-text-message-renderer data-from="${from}" ${attributes}>Hi</yt-live-chat-text-message-renderer>`,
          ),
        { from, attributes },
      )
  const shown = (document = chat) =>
    document.locator('[data-from]').evaluateAll(rows => rows.filter(row => row.checkVisibility()).map(row => row.getAttribute('data-from')))
  const always = ['me', 'owner', 'moderator', 'supporter', 'new member']

  const settings = await overlay.openSettings()
  const onlyMembers = settings.switch("Show Members' Messages Only")
  await expect.poll(shown).toEqual(['viewer', ...always, 'pin'])
  await onlyMembers.check()
  await expect.poll(shown).toEqual([...always, 'pin'])
  await arrive('member', 'author-type="member"')
  await arrive('another viewer')
  await expect.poll(shown).toEqual([...always, 'member', 'pin'])
  await onlyMembers.uncheck()
  await expect.poll(shown).toEqual(['viewer', ...always, 'member', 'another viewer', 'pin'])
  await onlyMembers.check()
  await settings.closeButton().click()

  await scenario.exitFullscreen()
  await expect(overlay.chatIframe()).toHaveCount(0)
  await expect.poll(() => shown(scenario.nativeChat())).toEqual(['viewer', ...always, 'member', 'another viewer', 'pin'])
  await expect(scenario.nativeChat().locator('[data-ylc-own-message]')).toHaveCount(0)
  await scenario.enterFullscreen()
  await overlay.expectChatLoaded()
  await expect.poll(shown).toEqual([...always, 'member', 'pin'])
})
