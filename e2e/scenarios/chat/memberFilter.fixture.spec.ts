import { expect, test } from '@e2e/fixtures'
import { liveStream } from '@e2e/support/youtubeScenario'

test('keeps the viewer and members visible as messages arrive and returns the unfiltered chat', async ({
  scenario,
  openOverlay,
  overlay,
}) => {
  await openOverlay({ youtube: liveStream({ native: { state: 'playable' } }), appearance: { hideRegularMessages: true } })
  const chat = overlay.chat()
  await chat.locator('yt-live-chat-item-list-renderer').evaluate(list => {
    list.insertAdjacentHTML('beforeend', '<div id="items"></div>')
    list.insertAdjacentHTML(
      'afterend',
      `<yt-live-chat-message-input-renderer>
        <yt-live-chat-author-chip><span id="author-name">@viewer</span></yt-live-chat-author-chip>
      </yt-live-chat-message-input-renderer>`,
    )
  })
  const rows = chat.locator('#items > yt-live-chat-text-message-renderer')
  await chat.locator('#items').evaluate(items => {
    for (const name of ['viewer', 'other', 'member']) {
      const row = document.createElement('yt-live-chat-text-message-renderer')
      if (name === 'member') row.setAttribute('author-type', 'member')
      row.innerHTML = `<yt-live-chat-author-chip><span id="author-name">@${name}</span></yt-live-chat-author-chip><span id="message">Text</span>`
      items.append(row)
    }
  })
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toBeVisible()
  await expect(rows.nth(1)).toBeHidden()
  await expect(rows.nth(2)).toBeVisible()

  await chat.locator('yt-live-chat-message-input-renderer #author-name').evaluate(label => {
    label.textContent = '@other'
  })
  await expect(rows.nth(0)).toBeHidden()
  await expect(rows.nth(1)).toBeVisible()
  await expect(rows.nth(2)).toBeVisible()

  await scenario.exitFullscreen()
  await overlay.expectNothing()
  await expect(scenario.nativeChat().locator('#items > yt-live-chat-text-message-renderer:visible')).toHaveCount(3)
  await expect(scenario.nativeChat().locator('[data-ylc-own-message]')).toHaveCount(0)
})
