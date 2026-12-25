// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { MemberFilter } from './MemberFilter'

const filter = new MemberFilter()
const active = () => document.body.classList.contains('ylc-hide-regular-messages')
const mount = () => {
  document.body.innerHTML =
    '<yt-live-chat-item-list-renderer><div id="items"><yt-live-chat-text-message-renderer></yt-live-chat-text-message-renderer></div></yt-live-chat-item-list-renderer>'
  const row = document.querySelector('yt-live-chat-text-message-renderer')
  if (!row) throw new Error('Missing chat row')
  return row
}
afterEach(() => {
  filter.release()
  document.body.replaceChildren()
})

it('filters immediately without a member message and cleans up when switched off or moved to another chat', () => {
  mount()
  filter.sync(document.body, false)
  expect(active()).toBe(false)
  filter.sync(document.body, true)
  expect(active()).toBe(true)
  filter.sync(document.body, false)
  expect(active()).toBe(false)
  filter.sync(document.body, true)
  const nextChat = document.implementation.createHTMLDocument().body
  filter.sync(nextChat, true)
  expect(active()).toBe(false)
  expect(nextChat.classList.contains('ylc-hide-regular-messages')).toBe(true)
  filter.release()
  expect(nextChat.classList.contains('ylc-hide-regular-messages')).toBe(false)
})

it('updates the exemption for a late composer, new rows and recycled rows without matching display names', async () => {
  const row = mount()
  const chip = '<yt-live-chat-author-chip><span id="author-name">Alex</span></yt-live-chat-author-chip>'
  row.innerHTML = chip
  filter.sync(document.body, true)
  document.body.insertAdjacentHTML('afterbegin', `<yt-live-chat-message-input-renderer>${chip}</yt-live-chat-message-input-renderer>`)
  await Promise.resolve()
  const own = () => row.hasAttribute('data-ylc-own-message')
  expect(own()).toBe(false)
  for (const name of document.querySelectorAll('#author-name')) name.textContent = '@alex'
  await Promise.resolve()
  expect(own()).toBe(true)
  const author = row.querySelector('#author-name')
  if (!author) throw new Error('Missing author')
  author.textContent = '@other'
  await Promise.resolve()
  expect(own()).toBe(false)
  // YouTube also fills a recycled row by changing the text node itself.
  if (author.firstChild) author.firstChild.nodeValue = '@alex'
  await Promise.resolve()
  expect(own()).toBe(true)

  const added = row.cloneNode(true) as Element
  added.removeAttribute('data-ylc-own-message')
  row.after(added)
  await Promise.resolve()
  expect(added.hasAttribute('data-ylc-own-message')).toBe(true)
  filter.sync(document.body, false)
  expect(own()).toBe(false)
})
