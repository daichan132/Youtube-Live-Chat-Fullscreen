// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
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
  vi.restoreAllMocks()
  filter.release()
  document.body.replaceChildren()
})

it('reuses the current composer across row bursts and follows a replacement or a late handle edit', async () => {
  const row = mount()
  const chip = '<yt-live-chat-author-chip><span id="author-name">@viewer</span></yt-live-chat-author-chip>'
  row.innerHTML = chip
  const composer = document.createElement('yt-live-chat-message-input-renderer')
  composer.innerHTML = chip
  document.body.append(composer)
  filter.sync(document.body, true)
  const findComposer = vi.spyOn(document.body, 'querySelector')
  const readViewer = vi.spyOn(composer, 'querySelector')
  const own = (element: Element) => element.hasAttribute('data-ylc-own-message')
  for (let index = 0; index < 100; index++) {
    const incoming = row.cloneNode(true) as Element
    incoming.removeAttribute('data-ylc-own-message')
    row.after(incoming)
    await Promise.resolve()
    expect(own(incoming)).toBe(true)
    incoming.remove()
  }
  expect(findComposer).not.toHaveBeenCalled()
  expect(readViewer).not.toHaveBeenCalled()

  const replacement = composer.cloneNode(true) as Element
  const handle = replacement.querySelector('#author-name')?.firstChild
  if (!handle) throw new Error('Missing replacement handle')
  handle.nodeValue = '@different'
  const wrapper = document.createElement('div')
  wrapper.append(replacement)
  composer.before(wrapper)
  await Promise.resolve()
  expect(own(row)).toBe(false)
  handle.nodeValue = '@viewer'
  await Promise.resolve()
  expect(own(row)).toBe(true)
  handle.nodeValue = '@different'
  await Promise.resolve()
  expect(own(row)).toBe(false)
  wrapper.remove()
  await Promise.resolve()
  expect(own(row)).toBe(true)
  composer.remove()
  await Promise.resolve()
  expect(own(row)).toBe(false)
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

it('handles a mixed delivery when the author marker moves while text rows arrive', async () => {
  const row = mount()
  const chip = '<yt-live-chat-author-chip><span id="author-name">@viewer</span></yt-live-chat-author-chip>'
  row.innerHTML = chip
  const composer = document.createElement('yt-live-chat-message-input-renderer')
  composer.innerHTML = chip
  document.body.append(composer)
  const author = composer.querySelector('span')
  if (!author) throw new Error('Missing composer author')
  filter.sync(document.body, true)
  expect(row.hasAttribute('data-ylc-own-message')).toBe(true)

  const added = row.cloneNode(true) as Element
  row.after(added)
  author.removeAttribute('id')
  await Promise.resolve()
  expect(row.hasAttribute('data-ylc-own-message')).toBe(false)
  expect(added.hasAttribute('data-ylc-own-message')).toBe(false)

  author.id = 'author-name'
  added.remove()
  await Promise.resolve()
  expect(row.hasAttribute('data-ylc-own-message')).toBe(true)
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
