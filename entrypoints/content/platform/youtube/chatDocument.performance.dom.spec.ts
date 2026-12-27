import { describe, expect, it, vi } from 'vitest'
import { observeLiveChatDocument } from './chatDocument'

const unavailablePhrases = ['Live chat replay is not available', 'Chat is disabled', 'Live chat is disabled']

const createChatDocument = (html: string) => {
  const doc = document.implementation.createHTMLDocument('chat')
  doc.body.innerHTML = html
  return doc
}

describe('chat availability observation', () => {
  it('reads readiness and availability together without duplicate renderer queries or stale results', () => {
    const doc = createChatDocument(
      '<yt-live-chat-renderer><yt-live-chat-item-list-renderer></yt-live-chat-item-list-renderer></yt-live-chat-renderer>',
    )
    const query = vi.spyOn(doc, 'querySelector')
    const tags = vi.spyOn(doc, 'getElementsByTagName')
    const bodyText = vi.spyOn(doc.body, 'textContent', 'get')

    for (let index = 0; index < 100; index += 1) {
      expect(observeLiveChatDocument(doc)).toEqual({ ready: true, unavailable: false })
    }

    expect(query).not.toHaveBeenCalled()
    expect(tags.mock.calls).toEqual([
      ['yt-live-chat-renderer'],
      ['yt-live-chat-item-list-renderer'],
      ['yt-live-chat-unavailable-message-renderer'],
    ])
    expect(bodyText).not.toHaveBeenCalled()

    const unavailable = doc.createElement('yt-live-chat-unavailable-message-renderer')
    doc.body.append(unavailable)
    expect(observeLiveChatDocument(doc)).toEqual({ ready: true, unavailable: true })
    unavailable.remove()
    expect(observeLiveChatDocument(doc)).toEqual({ ready: true, unavailable: false })

    // YouTube can replace a ready replay with a localized error document.
    doc.body.innerHTML = '<yt-live-chat-message-renderer>チャットは利用できません</yt-live-chat-message-renderer>'
    expect(observeLiveChatDocument(doc)).toEqual({ ready: false, unavailable: true })

    doc.body.innerHTML = '<yt-live-chat-renderer></yt-live-chat-renderer>'
    expect(observeLiveChatDocument(doc)).toEqual({ ready: false, unavailable: false })

    doc.body.innerHTML = '<yt-live-chat-renderer>Chat is disabled</yt-live-chat-renderer>'
    expect(observeLiveChatDocument(doc)).toEqual({ ready: false, unavailable: true })

    const nextBody = doc.createElement('body')
    nextBody.innerHTML =
      '<yt-live-chat-renderer><yt-live-chat-item-list-renderer></yt-live-chat-item-list-renderer></yt-live-chat-renderer>'
    doc.body.replaceWith(nextBody)
    expect(observeLiveChatDocument(doc)).toEqual({ ready: true, unavailable: false })
    expect(tags).toHaveBeenCalledTimes(4)
  })

  it.each(unavailablePhrases)('keeps a normal chat available when a viewer writes %s', phrase => {
    const doc = createChatDocument(`
      <yt-live-chat-renderer>
        <yt-live-chat-item-list-renderer>
          <yt-live-chat-text-message-renderer>${phrase}</yt-live-chat-text-message-renderer>
        </yt-live-chat-item-list-renderer>
      </yt-live-chat-renderer>
    `)

    expect(observeLiveChatDocument(doc).unavailable).toBe(false)
  })

  it.each(unavailablePhrases)('keeps a normal chat available when a system message contains %s', phrase => {
    const doc = createChatDocument(`
      <yt-live-chat-renderer><yt-live-chat-item-list-renderer></yt-live-chat-item-list-renderer></yt-live-chat-renderer>
      <yt-live-chat-message-renderer>${phrase}</yt-live-chat-message-renderer>
    `)

    expect(observeLiveChatDocument(doc).unavailable).toBe(false)
  })

  it.each(unavailablePhrases)('preserves the body error fallback while a chat renderer is still loading for %s', phrase => {
    const doc = createChatDocument(`<yt-live-chat-renderer></yt-live-chat-renderer><div>${phrase}</div>`)

    expect(observeLiveChatDocument(doc).unavailable).toBe(true)
  })

  it('does not read the accumulated chat body text during repeated observations', () => {
    const doc = createChatDocument(
      '<yt-live-chat-renderer><yt-live-chat-item-list-renderer></yt-live-chat-item-list-renderer></yt-live-chat-renderer>',
    )
    const list = doc.querySelector('yt-live-chat-item-list-renderer')
    if (!list) throw new Error('Missing message list')
    for (let index = 0; index < 1000; index += 1) {
      const message = doc.createElement('yt-live-chat-text-message-renderer')
      message.textContent = `Viewer message ${index}`
      list.append(message)
    }
    const bodyText = vi.spyOn(doc.body, 'textContent', 'get')

    for (let index = 0; index < 100; index += 1) expect(observeLiveChatDocument(doc).unavailable).toBe(false)

    expect(bodyText).not.toHaveBeenCalled()
  })

  it('still recognizes an unavailable renderer beside a normal chat renderer', () => {
    const doc = createChatDocument(`
      <yt-live-chat-renderer><yt-live-chat-item-list-renderer></yt-live-chat-item-list-renderer></yt-live-chat-renderer>
      <yt-live-chat-unavailable-message-renderer>Localized unavailable message</yt-live-chat-unavailable-message-renderer>
    `)

    expect(observeLiveChatDocument(doc).unavailable).toBe(true)
  })

  it('still recognizes a localized structural unavailable message without a normal renderer', () => {
    const doc = createChatDocument('<yt-live-chat-message-renderer>チャットは利用できません</yt-live-chat-message-renderer>')

    expect(observeLiveChatDocument(doc).unavailable).toBe(true)
  })

  it.each(unavailablePhrases)('preserves the plain body error fallback for %s', phrase => {
    const doc = createChatDocument(phrase)

    expect(observeLiveChatDocument(doc).unavailable).toBe(true)
  })
})
