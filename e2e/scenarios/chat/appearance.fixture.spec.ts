import { expect, test } from '@e2e/fixtures'
import { liveStream } from '@e2e/support/youtubeScenario'
import { patchOverlayStore } from '@e2e/utils/storageHelper'
import { expectStyles } from '@e2e/utils/styles'
import type { ChatAppearance } from '../../../shared/settings/model'

// How the chosen appearance reaches the parts of YouTube's chat document.

const CLEAR = 'rgba(0, 0, 0, 0)'
type Palette = Pick<ChatAppearance, 'backgroundColor' | 'fontColor'>

/** The colors that the extension derives from the text color. */
const inks = ({ fontColor: { r, g, b } }: Palette) => ({
  text: `rgb(${r}, ${g}, ${b})`,
  quietText: `rgba(${r}, ${g}, ${b}, 0.6)`,
  control: `rgba(${r}, ${g}, ${b}, 0.12)`,
})

const darkPalette = { backgroundColor: { r: 12, g: 16, b: 24, a: 0.94 }, fontColor: { r: 245, g: 240, b: 230, a: 1 } }
const lightPalette = { backgroundColor: { r: 240, g: 220, b: 200, a: 0.4 }, fontColor: { r: 20, g: 30, b: 40, a: 1 } }

for (const { name, palette, panel, floatingPanel } of [
  {
    name: 'an opaque',
    palette: { backgroundColor: { r: 255, g: 255, b: 255, a: 1 }, fontColor: { r: 15, g: 15, b: 15, a: 1 } },
    panel: 'rgba(255, 255, 255, 0.28)',
    floatingPanel: 'rgb(255, 255, 255)',
  },
  {
    name: 'a translucent',
    palette: darkPalette,
    panel: 'rgba(12, 16, 24, 0.263)',
    floatingPanel: 'rgba(12, 16, 24, 0.96)',
  },
  {
    name: 'a transparent',
    palette: { backgroundColor: { r: 0, g: 0, b: 0, a: 0 }, fontColor: { r: 255, g: 255, b: 255, a: 1 } },
    panel: CLEAR,
    floatingPanel: 'rgba(0, 0, 0, 0.96)',
  },
]) {
  test(`gives panels, polls, pickers and notices the colors of ${name} chat`, async ({ page, overlay, openOverlay }) => {
    await openOverlay({ youtube: liveStream({ chat: 'appearance' }), appearance: palette })
    const chat = overlay.chat()
    await chat.locator('yt-live-chat-renderer').evaluate(renderer => {
      renderer.insertAdjacentHTML(
        'afterbegin',
        `<yt-live-chat-header-renderer>
          <button class="ytSpecButtonShapeNextHost" data-header-action style="width: 140px; height: 40px">Header action</button>
        </yt-live-chat-header-renderer>`,
      )
    })
    const { text, quietText, control } = inks(palette)

    await expectStyles(chat, 'color', text, [
      '[data-header-action]',
      '[contenteditable]',
      'yt-live-chat-participant-list-renderer #header',
      '[aria-label="Close purchase preview"]',
      '[aria-label="Show stickers"]',
      'ytd-sponsorships-gift-offer-renderer #title',
      'ytd-sponsorships-gift-offer-renderer yt-formatted-string.title',
      '[aria-label="Close membership gift"]',
      '[aria-label="Choose membership quantity"]',
      'yt-live-chat-poll-header-renderer #poll-question',
      '[aria-label="Poll option"] #label-text',
      '[aria-label="Selected poll result"] :is(#label-text, #vote-percentage-text)',
      '#fixture-closed-poll :is(#collapsed-metadata-text, #collapsed-metadata-text span, #poll-question)',
      '#fixture-closed-poll yt-live-chat-banner-poll-choice :is(#label-text, #vote-percentage-text)',
      '#fixture-closed-poll #menu :is(button, .ytSpecButtonShapeNextIcon, .ytSpecIconShapeHost, svg, path)',
      '[aria-label="Search emoji"]',
      'yt-live-chat-viewer-engagement-message-renderer a',
      'ytd-engagement-panel-title-header-renderer :is(#title-text, #navigation-button button)',
      '[aria-label="Gift choice"] :is(.ytwPdgGiftItemGiftName, .ytwPdgGiftItemTokenAmount)',
    ])
    await expectStyles(chat, 'fill', text, [
      '[aria-label="Leave participants"] path',
      '[aria-label="Close purchase preview"] path',
      '[aria-label="Choose membership quantity"] path',
      '[aria-label="Poll menu"] path',
      '[aria-label="Selected poll result"] #selected-icon path',
      '#fixture-closed-poll #menu path',
      '[aria-label="Clear emoji search"] path',
      '[aria-label="Back to chat"] path',
    ])
    await expectStyles(chat, 'color', quietText, [
      'yt-live-chat-participant-renderer #author-name:not(.owner)',
      ':is(yt-emoji-picker-category-renderer, yt-emoji-picker-upsell-category-renderer) #title',
      'yt-emoji-picker-renderer #search-panel label',
      'ytd-sponsorships-gift-offer-renderer #subtitle',
      'yt-live-chat-poll-header-renderer .metadata',
      '[aria-label="Disabled poll option"] #label-text',
      '#fixture-closed-poll #metadata-text',
    ])
    const placeholder = () =>
      chat.locator('[aria-label="Search emoji"]').evaluate(element => getComputedStyle(element, '::placeholder').color)
    await expect.poll(placeholder).toBe(quietText)

    await expectStyles(chat, 'background-color', control, [
      'yt-live-chat-message-input-renderer #input-container',
      'yt-live-chat-participant-list-renderer #header',
      ':is(yt-emoji-picker-category-renderer, yt-emoji-picker-upsell-category-renderer) #title',
      'yt-live-chat-super-sticker-preview-renderer #back-button',
      '[aria-label="Poll option"]',
      '[aria-label="Selected poll result"] #vote-percentage-bar',
      '#fixture-closed-poll #vote-percentage-bar',
      '[aria-label="Gift choice"] yt-pdg-gift-item-view-model',
    ])
    // What lies over the messages has to hide them, however clear the chat itself is.
    await expectStyles(chat, 'background-color', floatingPanel, ['yt-live-chat-product-picker-panel-view-model', '#fixture-poll-panel'])
    await expectStyles(chat, 'background-color', panel, ['ytd-sponsorships-gift-offer-renderer', 'yt-emoji-picker-renderer'])
    await expectStyles(chat, 'background-color', CLEAR, [
      ':is(ytd-sponsorships-gift-offer-header-renderer, ytd-sponsorships-gift-offer-body-renderer)',
      '[aria-label="Choose membership quantity"]',
    ])

    // YouTube's own pale blue under the pointer would make a light text disappear.
    for (const button of [chat.locator('[data-header-action]'), chat.locator('[aria-label="Choose membership quantity"]')]) {
      await button.hover()
      await expect(button).toHaveCSS('background-color', control)
      await expect(button).toHaveCSS('color', text)
      await page.mouse.move(1100, 600)
      await expect(button).not.toHaveCSS('background-color', control)
    }
  })
}

test('gives links and gift announcements colors that can be read on the chat', async ({ extension, overlay, openOverlay }) => {
  await openOverlay({ youtube: liveStream({ chat: 'purchases' }) })
  const chat = overlay.chat()
  const links = ['#fixture-chat-link', '#fixture-pinned-link']
  // Which color is readable on which background is covered in `linkColor.unit.spec.ts`.
  for (const { palette, link } of [
    { palette: { backgroundColor: { r: 255, g: 255, b: 255, a: 1 }, fontColor: { r: 15, g: 15, b: 15, a: 1 } }, link: 'rgb(3, 66, 148)' },
    { palette: darkPalette, link: 'rgb(151, 204, 255)' },
  ]) {
    await patchOverlayStore(extension, { profile: { appearance: palette } })
    await expectStyles(chat, 'color', link, links)
    await expectStyles(chat, 'text-decoration-line', 'underline', links)
    await expectStyles(chat, 'color', inks(palette).text, [
      'yt-gift-message-view-model #author-name-v2',
      'yt-gift-message-view-model #author-name-v2 > .ytAttributedStringHost > span',
      'yt-gift-message-view-model #message-v2 > .ytAttributedStringHost',
    ])
    // A link that looks like a button, and what YouTube colors for a reason, stay as they are.
    await expectStyles(chat, 'color', 'rgb(241, 241, 241)', ['#fixture-button-link'])
    await expectStyles(chat, 'color', 'rgb(123, 62, 219)', ['[data-gift-semantic]'])
    await expectStyles(chat, 'fill', 'rgb(213, 158, 34)', ['[data-gift-art]'])
  }
})

test('leaves the colors that carry a meaning, and artwork, as YouTube made them', async ({ overlay, openOverlay }) => {
  await openOverlay({ youtube: liveStream({ chat: 'appearance' }), appearance: darkPalette })
  const chat = overlay.chat()
  await expect(chat.locator('[contenteditable]'), 'the palette has arrived').toHaveCSS('color', inks(darkPalette).text)
  for (const [property, value, selectors] of [
    ['color', 'rgb(255, 255, 255)', ['yt-live-chat-participant-renderer #author-name.owner']],
    ['background-color', 'rgb(15, 15, 15)', ['yt-live-chat-participant-renderer #author-name.owner']],
    ['background-color', 'rgb(6, 95, 212)', ['[aria-label="Purchase sticker"]', '[aria-label="Native filled membership action"]']],
    [
      'color',
      'rgb(241, 241, 241)',
      [
        '[aria-label="Purchase sticker"]',
        '[aria-label="Native filled membership action"]',
        '[aria-label="Selected gift choice"] yt-pdg-gift-item-view-model',
      ],
    ],
    [
      'background-color',
      'rgb(255, 255, 255)',
      ['yt-live-chat-super-sticker-pack-backstory-renderer', '[aria-label="Unavailable gift choice"] yt-pdg-gift-item-view-model'],
    ],
    ['color', 'rgb(15, 15, 15)', ['yt-live-chat-super-sticker-pack-backstory-renderer #content']],
    ['color', 'rgba(15, 15, 15, 0.3)', ['[aria-label="Disabled membership quantity"]']],
    ['background-color', 'rgba(0, 0, 0, 0.05)', ['[aria-label="Disabled membership quantity"]']],
    ['color', 'rgb(6, 95, 212)', ['#fixture-jewels-balance']],
    ['color', 'rgb(255, 0, 51)', ['#fixture-semantic-icon']],
    ['color', 'rgb(255, 128, 0)', ['#fixture-colored-emoji']],
    ['filter', 'none', ['[alt="Gift artwork"]', '[alt="Poll creator artwork"]']],
  ] satisfies [string, string, string[]][]) {
    await expectStyles(chat, property, value, selectors)
  }
})

test('shows the reason why the viewer cannot write in the text color, on the chat itself', async ({ extension, overlay, openOverlay }) => {
  await openOverlay({ youtube: liveStream({ chat: 'subscribers-only' }) })
  for (const palette of [darkPalette, lightPalette]) {
    await patchOverlayStore(extension, { profile: { appearance: palette } })
    await expectStyles(overlay.chat(), 'color', inks(palette).text, [
      'yt-live-chat-restricted-participation-renderer > #container',
      '#body.yt-live-chat-restricted-participation-renderer',
      '#body.yt-live-chat-restricted-participation-renderer #message',
    ])
    await expectStyles(overlay.chat(), 'background-color', CLEAR, ['yt-live-chat-restricted-participation-renderer > #container'])
  }
})

test('makes the gift button look like the buttons beside it', async ({ page, extension, overlay, openOverlay }) => {
  await openOverlay({ youtube: liveStream({ chat: 'gifts' }) })
  const chat = overlay.chat()
  const gift = chat.locator('[aria-label="Gift"]')
  for (const palette of [darkPalette, lightPalette]) {
    await patchOverlayStore(extension, { profile: { appearance: palette } })
    const { text, control } = inks(palette)
    await expectStyles(chat, 'color', text, ['[aria-label="Gift"]', '[aria-label="Gift"] .ytSpecIconShapeHost'])
    await expectStyles(chat, 'fill', text, ['[aria-label="Gift"] path'])
    await expectStyles(chat, 'background-color', CLEAR, ['[aria-label="Emoji"]', '[aria-label="Gift"]'])
    await gift.hover()
    await expect(gift).toHaveCSS('background-color', control)
    await page.mouse.move(1, 1)
    await expect(gift).toHaveCSS('background-color', CLEAR)
    await expectStyles(chat, 'color', 'rgba(15, 15, 15, 0.3)', ['[aria-label="Disabled gift"]'])
    await expectStyles(chat, 'color', 'rgb(1, 128, 255)', ['#gift-catalog-icon'])
  }
})

test('hides names, icons and paid messages one by one', async ({ extension, overlay, openOverlay }) => {
  await openOverlay()
  const chat = overlay.chat()
  await chat.locator('yt-live-chat-item-list-renderer').evaluate(items => {
    items.insertAdjacentHTML(
      'beforeend',
      `<div id="items"><yt-live-chat-text-message-renderer>
        <yt-live-chat-author-chip class="yt-live-chat-text-message-renderer">Viewer</yt-live-chat-author-chip>
        <span id="author-photo" class="yt-live-chat-text-message-renderer">Icon</span>
        <span id="message">Message</span>
      </yt-live-chat-text-message-renderer></div>
      <div id="ticker"><yt-live-chat-ticker-renderer>Paid messages</yt-live-chat-ticker-renderer></div>`,
    )
  })
  const parts = {
    showUserName: chat.locator('yt-live-chat-author-chip'),
    showUserIcon: chat.locator('#author-photo'),
    showSuperChatBar: chat.locator('yt-live-chat-ticker-renderer'),
  }
  const all = { showUserName: true, showUserIcon: true, showSuperChatBar: true }
  for (const hidden of ['showUserName', 'showUserIcon', 'showSuperChatBar', null] as const) {
    await patchOverlayStore(extension, { profile: { appearance: { ...all, ...(hidden && { [hidden]: false }) } } })
    for (const [name, part] of Object.entries(parts)) {
      await expect(part, `${name} while ${hidden ?? 'nothing'} is off`).toBeVisible({ visible: name !== hidden })
    }
    await expect(chat.locator('#message')).toBeVisible()
  }
})

test('draws a stronger shadow behind names and messages, and none behind buttons', async ({ extension, overlay, openOverlay }) => {
  await openOverlay()
  // The chat fades in. Its pixels are compared once that is over.
  await expect(overlay.chatViewport()).toHaveCSS('opacity', '1')
  const chat = overlay.chat()
  await chat.locator('yt-live-chat-item-list-renderer').evaluate(items => {
    items.insertAdjacentHTML(
      'beforeend',
      `<yt-live-chat-text-message-renderer>
        <span id="author-name">Viewer</span>
        <span id="message" style="display: inline-block; background: white; color: black; font-family: Arial, sans-serif">Message</span>
      </yt-live-chat-text-message-renderer>
      <button data-other>Button</button>`,
    )
  })
  const drawWith = async (textShadow: number) => {
    await patchOverlayStore(extension, { profile: { appearance: { textShadow } } })
    for (const part of [chat.locator('#author-name'), chat.locator('#message')]) {
      await expect.poll(() => part.evaluate(element => getComputedStyle(element).textShadow !== 'none')).toBe(textShadow > 0)
    }
    await expect(chat.locator('[data-other]')).toHaveCSS('text-shadow', 'none')
    return (await chat.locator('#message').screenshot()).toString('base64')
  }
  const [none, light, strong, noneAgain] = [await drawWith(0), await drawWith(30), await drawWith(100), await drawWith(0)]
  expect(new Set([none, light, strong]).size, 'three different pictures').toBe(3)
  expect(noneAgain === none, 'the same picture as before').toBe(true)
})

test('blurs what lies behind open panels, and colors emoji categories and members', async ({ overlay, openOverlay }) => {
  await openOverlay({
    appearance: {
      fontColor: { r: 240, g: 230, b: 220, a: 1 },
      blur: 8,
      membershipNameColor: { mode: 'custom', value: { r: 21, g: 140, b: 85, a: 1 } },
    },
  })
  const chat = overlay.chat()
  const panels = [
    'yt-emoji-picker-renderer',
    'tp-yt-iron-dropdown',
    'ytd-menu-popup-renderer',
    'yt-live-chat-action-panel-renderer',
    'ytd-sponsorships-gift-offer-renderer',
    'yt-live-chat-product-picker-panel-view-model',
    'yt-live-chat-message-buy-flow-renderer',
    'yt-live-chat-paid-sticker-panel-renderer',
    'yt-live-chat-super-sticker-preview-renderer',
    'yt-live-chat-super-sticker-pack-renderer',
  ]
  await chat.locator('body').evaluate((body, panels) => {
    const category = (name: string, attribute = '') =>
      `<yt-emoji-picker-category-button-renderer data-category="${name}" ${attribute}><svg><path /></svg></yt-emoji-picker-category-button-renderer>`
    body.insertAdjacentHTML(
      'beforeend',
      `<style>
        #fab-container { background-color: rgb(40, 40, 40); }
        [data-reaction] { color: rgb(250, 200, 10); background: rgb(6, 95, 212); }
      </style>
      <yt-live-chat-author-chip><span id="author-name" class="member yt-live-chat-author-chip">Member</span></yt-live-chat-author-chip>
      <yt-live-chat-author-chip><span id="author-name" class="viewer yt-live-chat-author-chip">Viewer</span></yt-live-chat-author-chip>
      ${panels.map(panel => `<${panel}></${panel}>`).join('')}
      <yt-reaction-control-panel-view-model><div id="fab-container"><button data-reaction>React</button></div></yt-reaction-control-panel-view-model>`,
    )
    const picker = body.querySelector('yt-emoji-picker-renderer')
    if (picker) picker.innerHTML = category('other') + category('active', 'active') + category('selected', 'aria-selected="true"')
    const poll = body.querySelector('yt-live-chat-action-panel-renderer')
    if (poll) poll.innerHTML = '<yt-live-chat-poll-renderer></yt-live-chat-poll-renderer>'
  }, panels)
  await expectStyles(chat, 'backdrop-filter', 'blur(8px)', panels)
  await expectStyles(chat, 'color', 'rgb(21, 140, 85)', ['#author-name.member'])
  await expectStyles(chat, 'color', 'rgba(240, 230, 220, 0.6)', ['#author-name.viewer'])
  await expectStyles(chat, 'fill', 'rgba(240, 230, 220, 0.6)', ['[data-category="other"] path'])
  await expectStyles(chat, 'fill', 'rgb(240, 230, 220)', ['[data-category="active"] path', '[data-category="selected"] path'])

  // The bubble of reactions belongs to the chat only while it is open. Its buttons never change.
  const reactions = chat.locator('yt-reaction-control-panel-view-model')
  const bubble = reactions.locator('#fab-container')
  await expect(bubble).toHaveCSS('background-color', 'rgb(40, 40, 40)')
  await reactions.evaluate(element => element.setAttribute('reaction-control-panel-expanded', ''))
  await expect(bubble).not.toHaveCSS('background-color', 'rgb(40, 40, 40)')
  await expect(bubble).toHaveCSS('backdrop-filter', 'blur(8px)')
  await expectStyles(chat, 'color', 'rgb(250, 200, 10)', ['[data-reaction]'])
  await expectStyles(chat, 'background-color', 'rgb(6, 95, 212)', ['[data-reaction]'])
  await reactions.evaluate(element => element.removeAttribute('reaction-control-panel-expanded'))
  await expect(bubble).toHaveCSS('background-color', 'rgb(40, 40, 40)')
})

test('stops the moving light at the edges of the chat, only while the chat has the extension’s look', async ({ overlay, openOverlay }) => {
  await openOverlay()
  const chat = overlay.chat()
  await chat.locator('yt-live-chat-renderer').evaluate(renderer => {
    renderer.insertAdjacentHTML(
      'beforeend',
      `<style>
        yt-live-chat-renderer #chat::before, yt-live-chat-renderer #chat::after {
          content: ''; background-image: linear-gradient(red, blue); animation: shimmer 1s infinite;
        }
      </style>
      <div id="chat"></div>`,
    )
  })
  const edges = () =>
    chat.locator('#chat').evaluate(element =>
      ['::before', '::after'].map(edge => {
        const { backgroundImage, animationName } = getComputedStyle(element, edge)
        return `${backgroundImage.split('(')[0]}, ${animationName}`
      }),
    )
  expect(await edges()).toEqual(['none, none', 'none, none'])
  await chat.locator('body').evaluate(body => body.classList.remove('custom-yt-app-live-chat-extension'))
  expect(await edges()).toEqual(['linear-gradient, shimmer', 'linear-gradient, shimmer'])
})
