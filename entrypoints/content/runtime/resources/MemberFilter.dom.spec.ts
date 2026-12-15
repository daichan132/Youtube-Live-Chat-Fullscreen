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

it('retains late member detection only for the same video and ignores released rows', async () => {
  filter.setVideo('first')
  const row = mount()
  filter.sync(document.body, true)
  expect(active()).toBe(false)
  row.setAttribute('author-type', 'member')
  await Promise.resolve()
  expect(active()).toBe(true)
  filter.release()
  expect(active()).toBe(false)
  const replacement = mount()
  filter.setVideo('first')
  filter.sync(document.body, true)
  expect(active()).toBe(true)
  replacement.setAttribute('author-type', 'member')
  filter.setVideo('second')
  mount()
  filter.sync(document.body, true)
  await Promise.resolve()
  expect(active()).toBe(false)
})

it('updates the exemption for a late composer and recycled chat rows without matching display names', async () => {
  filter.setVideo('third')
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
  author.textContent = '@alex'
  await Promise.resolve()
  expect(own()).toBe(true)
  filter.sync(document.body, false)
  expect(own()).toBe(false)
})
