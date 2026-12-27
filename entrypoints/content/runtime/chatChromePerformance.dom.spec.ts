import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  IFRAME_CHAT_ONLY_CLASS,
  IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR,
} from '@/entrypoints/content/features/YTDLiveChatIframe/constants/styleContract'
import { readChatLayout } from '../chat/shared/chatChromeVisibility'
import { hasOpenChatPurchaseUI } from '../chat/shared/chatPurchaseActivity'
import { chatChromeSelector } from '../platform/youtube/selectorCatalog'
import { createChatChromeLease } from './resources/ChatChromeLease'

const createIframeDocument = () => {
  const iframe = document.createElement('iframe')
  document.body.append(iframe)
  const doc = iframe.contentDocument
  if (!doc) throw new Error('iframe document unavailable in test')
  doc.body.append(doc.createElement('yt-live-chat-item-list-renderer'))
  return { iframe, doc }
}

afterEach(() => {
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

describe('chat chrome mutation work', () => {
  it('checks shared layout and header ancestry once per burst on a single message list', async () => {
    const { iframe, doc } = createIframeDocument()
    const items = doc.createElement('div')
    items.id = 'items'
    doc.body.firstElementChild?.append(items)
    const header = doc.createElement('yt-live-chat-header-renderer')
    const panel = doc.createElement('div')
    panel.id = 'input-panel'
    doc.body.append(header, panel)
    const lease = createChatChromeLease()
    try {
      lease.sync(iframe, 'collapsed')
      await Promise.resolve()
      const layout = vi.spyOn(items, 'contains')
      const chrome = vi.spyOn(header, 'contains')
      for (let index = 0; index < 100; index++) items.append(doc.createElement('yt-live-chat-text-message-renderer'))
      await Promise.resolve()
      expect(layout.mock.calls.length).toBeLessThanOrEqual(3)
      expect(chrome.mock.calls.length).toBeLessThanOrEqual(1)

      // The same target still needs a fresh check in a later delivery.
      const next = doc.createElement('yt-live-chat-header-renderer')
      vi.spyOn(next, 'getBoundingClientRect').mockReturnValue({ height: 71 } as DOMRect)
      header.remove()
      items.append(doc.createTextNode(''), next)
      await Promise.resolve()
      expect(next.style.getPropertyValue(IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR)).toBe('71px')
    } finally {
      lease.release()
    }
  })

  it('shares live tag collections across layout and offer checks without caching the matching elements', () => {
    const { doc } = createIframeDocument()
    const lookups = vi.spyOn(doc.body, 'getElementsByTagName')
    expect(readChatLayout(doc.body).chrome.visible).toEqual([])
    expect(hasOpenChatPurchaseUI(doc.body)).toBe(false)
    const tags = new Set(lookups.mock.calls.map(([tag]) => tag))
    expect(tags.size).toBeGreaterThan(0)

    const input = doc.createElement('yt-live-chat-message-input-renderer')
    input.setAttribute('product-picker-open', '')
    doc.body.append(input)
    expect(readChatLayout(doc.body).chrome.visible).toEqual([input])
    expect(hasOpenChatPurchaseUI(doc.body)).toBe(true)
    input.remove()
    expect(readChatLayout(doc.body).chrome.visible).toEqual([])
    expect(hasOpenChatPurchaseUI(doc.body)).toBe(false)
    expect(lookups).toHaveBeenCalledTimes(tags.size)

    const next = doc.createElement('body')
    doc.body.replaceWith(next)
    next.append(input)
    expect(hasOpenChatPurchaseUI(next)).toBe(true)
    expect(readChatLayout(next).chrome.visible).toEqual([input])
  })

  it('keeps native priority and document order for retained panels and mixed fallback inputs', () => {
    const { doc } = createIframeDocument()
    doc.body.innerHTML = `
      <yt-live-chat-item-list-renderer hidden></yt-live-chat-item-list-renderer>
      <yt-live-chat-item-list-renderer id="active"></yt-live-chat-item-list-renderer>
      <yt-live-chat-header-renderer hidden></yt-live-chat-header-renderer>
      <yt-live-chat-header-renderer id="header"></yt-live-chat-header-renderer>
      <div id="input-panel" hidden></div>
      <yt-live-chat-sign-in-prompt-renderer id="signin"></yt-live-chat-sign-in-prompt-renderer>
      <yt-live-chat-restricted-participation-renderer id="restricted">
        <yt-live-chat-message-input-renderer id="nested"></yt-live-chat-message-input-renderer>
      </yt-live-chat-restricted-participation-renderer>
      <yt-live-chat-message-input-renderer id="composer"></yt-live-chat-message-input-renderer>
      <div id="input-panel"></div>`
    const layout = readChatLayout(doc.body)
    expect(layout.content?.id).toBe('active')
    expect(layout.chrome.visible).toEqual([doc.getElementById('header'), doc.body.lastElementChild])
    doc.body.lastElementChild?.remove()
    expect(readChatLayout(doc.body).chrome.visible.map(element => element.id)).toEqual(['header', 'signin', 'restricted', 'composer'])
  })

  it('reads shared layout ancestors once per update and picks up synchronous visibility changes', () => {
    const { iframe, doc } = createIframeDocument()
    const view = doc.defaultView
    if (!view) throw new Error('Missing iframe view')
    doc.body.innerHTML = `
      <yt-live-chat-renderer>
        <yt-live-chat-header-renderer></yt-live-chat-header-renderer>
        <yt-live-chat-item-list-renderer></yt-live-chat-item-list-renderer>
        <div id="input-panel"></div>
      </yt-live-chat-renderer>`
    const renderer = doc.body.firstElementChild as HTMLElement
    const lease = createChatChromeLease()
    try {
      lease.sync(iframe, 'collapsed')
      const readStyle = vi.spyOn(view, 'getComputedStyle')
      const query = vi.spyOn(doc.body, 'querySelectorAll')
      lease.sync(iframe, 'collapsed')
      expect(doc.body).toHaveClass(IFRAME_CHAT_ONLY_CLASS)
      expect(readStyle.mock.calls.filter(([element]) => element === renderer)).toHaveLength(1)
      expect(readStyle.mock.calls.filter(([element]) => element === doc.body)).toHaveLength(1)
      expect(query).not.toHaveBeenCalledWith(chatChromeSelector)

      renderer.style.display = 'none'
      lease.sync(iframe, 'collapsed')
      expect(doc.body).not.toHaveClass(IFRAME_CHAT_ONLY_CLASS)
      renderer.style.display = ''
      lease.sync(iframe, 'collapsed')
      expect(doc.body).toHaveClass(IFRAME_CHAT_ONLY_CLASS)
    } finally {
      lease.release()
    }
  })

  it('resolves chrome and purchase controls once on attachment and measures both edges before writing heights', () => {
    const { iframe, doc } = createIframeDocument()
    const header = doc.createElement('yt-live-chat-header-renderer')
    const input = doc.createElement('div')
    input.id = 'input-panel'
    const offer = doc.createElement('yt-live-chat-message-buy-flow-renderer')
    const offerRead = vi.spyOn(offer, 'getBoundingClientRect').mockReturnValue({ width: 0, height: 0 } as DOMRect)
    doc.body.append(header, input, offer)
    const query = vi.spyOn(doc.body, 'querySelectorAll')
    const headerWrite = vi.spyOn(header.style, 'setProperty')
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({ height: 48 } as DOMRect)
    const inputRead = vi.spyOn(input, 'getBoundingClientRect').mockReturnValue({ height: 64 } as DOMRect)
    const lease = createChatChromeLease()
    try {
      lease.sync(iframe, 'collapsed')
      expect(doc.body.classList.contains(IFRAME_CHAT_ONLY_CLASS)).toBe(true)
      expect(header.style.getPropertyValue(IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR)).toBe('48px')
      expect(input.style.getPropertyValue(IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR)).toBe('64px')
      expect(inputRead).toHaveBeenCalledBefore(headerWrite)
      expect(offerRead).toHaveBeenCalledOnce()
      expect(query.mock.calls.filter(([value]) => value === '#input-panel')).toHaveLength(1)
      expect(inputRead).toHaveBeenCalledOnce()
    } finally {
      lease.release()
    }
  })

  it('skips selector searches inside text-only elements and ordinary chat rows', async () => {
    const { iframe, doc } = createIframeDocument()
    doc.body.innerHTML =
      '<yt-live-chat-item-list-renderer></yt-live-chat-item-list-renderer><yt-live-chat-header-renderer></yt-live-chat-header-renderer><div id="items"></div><div id="input-panel"></div>'
    const items = doc.getElementById('items')
    const elementPrototype = doc.defaultView?.Element.prototype
    if (!items || !elementPrototype) throw new Error('Missing chat fixture elements')
    const lease = createChatChromeLease()
    lease.sync(iframe, 'collapsed')
    const matches = vi.spyOn(elementPrototype, 'matches')
    const query = vi.spyOn(elementPrototype, 'querySelector')

    try {
      for (let batch = 0; batch < 100; batch += 1) {
        const text = doc.createElement('span')
        text.textContent = `message ${batch}`
        const message = doc.createElement('yt-live-chat-text-message-renderer')
        message.append(text.cloneNode(true))
        items.append(text, message)
        await Promise.resolve()
      }

      expect(matches).not.toHaveBeenCalled()
      expect(query).not.toHaveBeenCalled()
    } finally {
      lease.release()
    }
  })

  it('does not search the whole chat document or measure chrome for message bursts', async () => {
    const { iframe, doc } = createIframeDocument()
    doc.body.innerHTML =
      '<yt-live-chat-item-list-renderer></yt-live-chat-item-list-renderer><yt-live-chat-header-renderer></yt-live-chat-header-renderer><div id="items"></div><div id="input-panel"></div>'
    const header = doc.querySelector<HTMLElement>('yt-live-chat-header-renderer')
    const input = doc.getElementById('input-panel')
    const items = doc.getElementById('items')
    if (!header || !input || !items) throw new Error('Missing chat fixture elements')
    const headerBounds = vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({ height: 48 } as DOMRect)
    const inputBounds = vi.spyOn(input, 'getBoundingClientRect').mockReturnValue({ height: 64 } as DOMRect)
    const lease = createChatChromeLease()
    lease.sync(iframe, 'collapsed')
    headerBounds.mockClear()
    inputBounds.mockClear()
    const query = vi.spyOn(doc.body, 'querySelector')
    const queryAll = vi.spyOn(doc.body, 'querySelectorAll')
    const byTag = vi.spyOn(doc.body, 'getElementsByTagName')

    try {
      for (let batch = 0; batch < 100; batch += 1) {
        const message = doc.createElement('yt-live-chat-text-message-renderer')
        const text = doc.createElement('span')
        text.textContent = `message ${batch}`
        message.append(text)
        items.append(message)
        if (items.children.length > 20) items.firstElementChild?.remove()
        await Promise.resolve()
      }

      expect(query).not.toHaveBeenCalled()
      expect(queryAll).not.toHaveBeenCalled()
      expect(byTag).not.toHaveBeenCalled()
      expect(headerBounds).not.toHaveBeenCalled()
      expect(inputBounds).not.toHaveBeenCalled()
      expect(doc.body.classList.contains(IFRAME_CHAT_ONLY_CLASS)).toBe(true)
    } finally {
      lease.release()
    }
  })

  it('measures chrome mounted in a new wrapper after collapse', async () => {
    const { iframe, doc } = createIframeDocument()
    const lease = createChatChromeLease()
    lease.sync(iframe, 'collapsed')
    const wrapper = doc.createElement('div')
    const header = doc.createElement('yt-live-chat-header-renderer')
    const input = doc.createElement('div')
    input.id = 'input-panel'
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({ height: 48 } as DOMRect)
    vi.spyOn(input, 'getBoundingClientRect').mockReturnValue({ height: 72 } as DOMRect)
    wrapper.append(header, input)

    try {
      doc.body.append(wrapper)
      await Promise.resolve()
      expect(header.style.getPropertyValue(IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR)).toBe('48px')
      expect(input.style.getPropertyValue(IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR)).toBe('72px')
      expect(doc.body.classList.contains(IFRAME_CHAT_ONLY_CLASS)).toBe(true)
    } finally {
      lease.release()
    }
  })

  it('still discovers chrome nested in an added message-list subtree', async () => {
    const { iframe, doc } = createIframeDocument()
    doc.body.innerHTML =
      '<yt-live-chat-header-renderer></yt-live-chat-header-renderer><yt-live-chat-item-list-renderer></yt-live-chat-item-list-renderer>'
    const items = doc.querySelector('yt-live-chat-item-list-renderer')
    if (!items) throw new Error('Missing chat fixture list')
    const lease = createChatChromeLease()
    lease.sync(iframe, 'collapsed')
    const wrapper = doc.createElement('div')
    const input = doc.createElement('yt-live-chat-sign-in-prompt-renderer')
    vi.spyOn(input, 'getBoundingClientRect').mockReturnValue({ height: 72 } as DOMRect)
    wrapper.append(input)

    try {
      items.append(wrapper)
      await Promise.resolve()
      expect(input.style.getPropertyValue(IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR)).toBe('72px')
    } finally {
      lease.release()
    }
  })

  it('remeasures a chrome child change and switches to fallback input after ancestor removal', async () => {
    const { iframe, doc } = createIframeDocument()
    doc.body.innerHTML =
      '<yt-live-chat-item-list-renderer></yt-live-chat-item-list-renderer><yt-live-chat-header-renderer></yt-live-chat-header-renderer><div id="wrapper"><div id="input-panel"></div></div><yt-live-chat-sign-in-prompt-renderer></yt-live-chat-sign-in-prompt-renderer>'
    const input = doc.getElementById('input-panel')
    const fallback = doc.querySelector<HTMLElement>('yt-live-chat-sign-in-prompt-renderer')
    if (!input || !fallback) throw new Error('Missing input fixture elements')
    const inputBounds = vi.spyOn(input, 'getBoundingClientRect').mockReturnValue({ height: 64 } as DOMRect)
    vi.spyOn(fallback, 'getBoundingClientRect').mockReturnValue({ height: 84 } as DOMRect)
    const lease = createChatChromeLease()
    lease.sync(iframe, 'collapsed')

    try {
      inputBounds.mockReturnValue({ height: 96 } as DOMRect)
      input.append(doc.createElement('span'))
      await Promise.resolve()
      expect(input.style.getPropertyValue(IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR)).toBe('96px')

      doc.getElementById('wrapper')?.remove()
      await Promise.resolve()
      expect(input.style.getPropertyValue(IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR)).toBe('')
      expect(fallback.style.getPropertyValue(IFRAME_CHAT_ONLY_TARGET_HEIGHT_VAR)).toBe('84px')
      expect(doc.body.classList.contains(IFRAME_CHAT_ONLY_CLASS)).toBe(true)
    } finally {
      lease.release()
    }
  })
})
