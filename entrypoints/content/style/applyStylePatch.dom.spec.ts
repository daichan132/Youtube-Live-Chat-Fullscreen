import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_CHAT_PROFILE } from '@/shared/settings/defaults'
import { IFRAME_CHAT_BODY_CLASS } from '../features/YTDLiveChatIframe/constants/styleContract'
import { applyStylePatch, prepareChatProfile, readYouTubeMembershipDefaultColor } from './applyStylePatch'
import { YLC_FONT_COLOR_PROPERTIES } from './chatStyleProperties'
import type { ChatStylePatch } from './compileStylePatch'

const patch = {
  documentProperties: {
    '--test-chat-color': 'rgba(12, 34, 56, 0.8)',
    'font-family': 'Roboto, Arial, sans-serif',
  },
  bodyProperties: {
    opacity: '0.8',
    'backdrop-filter': 'none',
  },
  fontFamily: null,
} satisfies ChatStylePatch

describe('applyStylePatch', () => {
  it('applies document and body properties and loads only the selected font', () => {
    const iframeDocument = document.implementation.createHTMLDocument('')

    applyStylePatch(iframeDocument, {
      documentProperties: { '--test-document-property': 'value' },
      bodyProperties: { 'background-color': 'transparent' },
      fontFamily: 'Noto Sans',
    })

    expect(iframeDocument.documentElement.style.getPropertyValue('--test-document-property')).toBe('value')
    expect(iframeDocument.body.style.backgroundColor).toBe('transparent')
    expect(iframeDocument.head.querySelectorAll('#custom-font-style')).toHaveLength(1)
    expect(iframeDocument.head.querySelector('#custom-font-style')?.textContent).toContain('family=Noto+Sans')

    applyStylePatch(iframeDocument, {
      documentProperties: {},
      bodyProperties: {},
      fontFamily: 'Roboto Slab',
    })

    expect(iframeDocument.head.querySelectorAll('#custom-font-style')).toHaveLength(1)
    expect(iframeDocument.head.querySelector('#custom-font-style')?.textContent).toContain('family=Roboto+Slab')
    expect(iframeDocument.head.querySelector('#custom-font-style')?.textContent).not.toContain('Noto+Sans')
  })

  it.each(['rgb(22, 163, 74)', '#16a34a'])('resolves the membership color %s of YouTube without mutating settings', color => {
    const iframeDocument = document.implementation.createHTMLDocument('')
    iframeDocument.documentElement.style.setProperty('--yt-live-chat-sponsor-color', color)
    const profile = {
      ...DEFAULT_CHAT_PROFILE,
      appearance: {
        ...DEFAULT_CHAT_PROFILE.appearance,
        membershipNameColor: { mode: 'youtube-default' as const },
      },
    }

    expect(readYouTubeMembershipDefaultColor(iframeDocument)).toEqual({ r: 22, g: 163, b: 74, a: 1 })

    prepareChatProfile(profile).apply(iframeDocument)

    expect(iframeDocument.documentElement.style.getPropertyValue('--extension-yt-live-membership-name-color')).toBe('rgba(22, 163, 74, 1)')
    expect(profile.appearance.membershipNameColor).toEqual({ mode: 'youtube-default' })
  })

  it('applies configured blur to the iframe document', () => {
    const iframeDocument = document.implementation.createHTMLDocument('')
    const profile = {
      ...DEFAULT_CHAT_PROFILE,
      appearance: {
        ...DEFAULT_CHAT_PROFILE.appearance,
        blur: 12,
      },
    }

    prepareChatProfile(profile).apply(iframeDocument)

    expect(iframeDocument.documentElement.style.getPropertyValue('--extension-yt-live-backdrop-filter')).toBe('blur(12px)')
    expect(iframeDocument.body.style.getPropertyValue('backdrop-filter')).toBe('blur(12px)')
  })
})

describe('applyStylePatch DOM writes', () => {
  it('does not read YouTube computed styles for a custom membership color across repeated profile applications', () => {
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    const doc = iframe.contentDocument
    if (!doc?.defaultView) throw new Error('Missing iframe document')
    const computedStyle = vi.spyOn(doc.defaultView, 'getComputedStyle')
    const profile = {
      ...DEFAULT_CHAT_PROFILE,
      appearance: {
        ...DEFAULT_CHAT_PROFILE.appearance,
        membershipNameColor: { mode: 'custom' as const, value: { r: 12, g: 34, b: 56, a: 0.8 } },
      },
    }

    try {
      const prepared = prepareChatProfile(profile)
      const first = prepared.apply(doc)
      for (let index = 1; index < 100; index += 1) expect(prepared.apply(doc)).toBe(first)

      expect(computedStyle.mock.calls.length).toBe(0)
      expect(doc.documentElement.style.getPropertyValue('--extension-yt-live-membership-name-color')).toBe('rgba(12, 34, 56, 0.8)')
    } finally {
      iframe.remove()
    }
  })

  it('keeps resolving the YouTube membership color after a document theme change', () => {
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    const doc = iframe.contentDocument
    if (!doc?.defaultView) throw new Error('Missing iframe document')
    const theme = doc.createElement('style')
    theme.textContent = `
      :root { --yt-live-chat-sponsor-color: rgb(22, 163, 74); }
      :root.dark { --yt-live-chat-sponsor-color: rgb(42, 183, 94); }
    `
    doc.head.append(theme)
    const computedStyle = vi.spyOn(doc.defaultView, 'getComputedStyle')

    try {
      const prepared = prepareChatProfile(DEFAULT_CHAT_PROFILE)
      const first = prepared.apply(doc)
      expect(prepared.apply(doc)).toBe(first)
      expect(doc.documentElement.style.getPropertyValue('--extension-yt-live-membership-name-color')).toBe('rgba(22, 163, 74, 1)')
      doc.documentElement.classList.add('dark')

      expect(prepared.apply(doc)).not.toBe(first)

      expect(computedStyle).toHaveBeenCalledTimes(3)
      expect(doc.documentElement.style.getPropertyValue('--extension-yt-live-membership-name-color')).toBe('rgba(42, 183, 94, 1)')
      theme.remove()
      prepared.apply(doc)
      expect(doc.documentElement.style.getPropertyValue('--extension-yt-live-membership-name-color')).toBe(
        'var(--yt-live-chat-sponsor-color)',
      )
    } finally {
      iframe.remove()
    }
  })

  it('avoids repeated property writes for the runtime default profile, including unsupported aliases', () => {
    const doc = document.implementation.createHTMLDocument('')
    const rootWrite = vi.spyOn(doc.documentElement.style, 'setProperty')
    const bodyWrite = vi.spyOn(doc.body.style, 'setProperty')
    const prepared = prepareChatProfile(DEFAULT_CHAT_PROFILE)
    const compiled = prepared.apply(doc)
    expect(rootWrite).toHaveBeenCalledTimes(Object.keys(compiled.documentProperties).length)
    expect(bodyWrite).toHaveBeenCalledTimes(Object.keys(compiled.bodyProperties).length)
    rootWrite.mockClear()
    bodyWrite.mockClear()

    expect(prepared.apply(doc)).toBe(compiled)

    expect(rootWrite).not.toHaveBeenCalled()
    expect(bodyWrite).not.toHaveBeenCalled()
  })

  it('skips declaration reads for an unchanged profile but rechecks a modified root', () => {
    const doc = document.implementation.createHTMLDocument('')
    const root = doc.documentElement
    const prepared = prepareChatProfile(DEFAULT_CHAT_PROFILE)
    prepared.apply(doc)
    const rootPriority = vi.spyOn(root.style, 'getPropertyPriority')
    const bodyPriority = vi.spyOn(doc.body.style, 'getPropertyPriority')

    prepareChatProfile(structuredClone(DEFAULT_CHAT_PROFILE)).apply(doc)
    expect(rootPriority).not.toHaveBeenCalled()
    expect(bodyPriority).not.toHaveBeenCalled()

    root.style.setProperty('font-family', 'serif', 'important')
    rootPriority.mockClear()
    prepared.apply(doc)
    expect(rootPriority).toHaveBeenCalledWith('font-family')
    expect(root.style.fontFamily).toBe('Roboto, Arial, sans-serif')
    expect(bodyPriority).not.toHaveBeenCalled()
  })

  it('does not treat a reused properties object as an unchanged patch', () => {
    const doc = document.implementation.createHTMLDocument('')
    const mutable = { ...patch, bodyProperties: { opacity: '0.8' } }
    applyStylePatch(doc, mutable)
    mutable.bodyProperties.opacity = '0.4'
    applyStylePatch(doc, mutable)
    expect(doc.body.style.opacity).toBe('0.4')
  })

  it('uses CSSOM serialization while still repairing changed values and priority', () => {
    const doc = document.implementation.createHTMLDocument('')
    const normalizedPatch = { ...patch, bodyProperties: { opacity: '0.80' } }
    applyStylePatch(doc, normalizedPatch)
    expect(doc.body.style.getPropertyValue('opacity')).toBe('0.8')
    const bodyWrite = vi.spyOn(doc.body.style, 'setProperty')

    applyStylePatch(doc, normalizedPatch)
    expect(bodyWrite).not.toHaveBeenCalled()

    doc.body.style.setProperty('opacity', '0.4')
    bodyWrite.mockClear()
    applyStylePatch(doc, normalizedPatch)
    expect(bodyWrite).toHaveBeenCalledExactlyOnceWith('opacity', '0.80')
    expect(doc.body.style.getPropertyValue('opacity')).toBe('0.8')

    doc.body.style.setProperty('opacity', '0.8', 'important')
    bodyWrite.mockClear()
    applyStylePatch(doc, normalizedPatch)
    expect(bodyWrite).toHaveBeenCalledExactlyOnceWith('opacity', '0.80')
    expect(doc.body.style.getPropertyPriority('opacity')).toBe('')

    bodyWrite.mockClear()
    applyStylePatch(doc, { ...normalizedPatch, bodyProperties: { opacity: '0.60' } })
    expect(bodyWrite).toHaveBeenCalledExactlyOnceWith('opacity', '0.60')
    expect(doc.body.style.getPropertyValue('opacity')).toBe('0.6')
  })

  it('does not write or emit mutations when a newly compiled patch has the same values', () => {
    const doc = document.implementation.createHTMLDocument('')
    const rootWrite = vi.spyOn(doc.documentElement.style, 'setProperty')
    const bodyWrite = vi.spyOn(doc.body.style, 'setProperty')
    applyStylePatch(doc, patch)
    expect(rootWrite).toHaveBeenCalledTimes(2)
    expect(bodyWrite).toHaveBeenCalledTimes(2)
    rootWrite.mockClear()
    bodyWrite.mockClear()

    const observer = new MutationObserver(() => {})
    observer.observe(doc.documentElement, { attributes: true, childList: true, subtree: true })
    try {
      applyStylePatch(doc, {
        ...patch,
        documentProperties: { ...patch.documentProperties },
        bodyProperties: { ...patch.bodyProperties },
      })

      expect(rootWrite).not.toHaveBeenCalled()
      expect(bodyWrite).not.toHaveBeenCalled()
      expect(observer.takeRecords()).toHaveLength(0)
    } finally {
      observer.disconnect()
    }
  })

  it('repairs externally changed and removed properties while preserving unrelated inline styles', () => {
    const doc = document.implementation.createHTMLDocument('')
    applyStylePatch(doc, patch)
    doc.documentElement.style.setProperty('--test-chat-color', 'red')
    doc.documentElement.style.setProperty('--youtube-owned', 'unchanged')
    doc.body.style.removeProperty('opacity')
    const rootWrite = vi.spyOn(doc.documentElement.style, 'setProperty')
    const bodyWrite = vi.spyOn(doc.body.style, 'setProperty')

    applyStylePatch(doc, patch)

    expect(rootWrite).toHaveBeenCalledExactlyOnceWith('--test-chat-color', patch.documentProperties['--test-chat-color'])
    expect(bodyWrite).toHaveBeenCalledExactlyOnceWith('opacity', '0.8')
    expect(doc.documentElement.style.getPropertyValue('--test-chat-color')).toBe(patch.documentProperties['--test-chat-color'])
    expect(doc.documentElement.style.getPropertyValue('--youtube-owned')).toBe('unchanged')
    expect(doc.body.style.getPropertyValue('opacity')).toBe('0.8')
  })

  it('removes an external important priority even when the property value is unchanged', () => {
    const doc = document.implementation.createHTMLDocument('')
    applyStylePatch(doc, patch)
    doc.documentElement.style.setProperty('--test-chat-color', patch.documentProperties['--test-chat-color'], 'important')
    doc.body.style.setProperty('opacity', '0.8', 'important')
    const rootWrite = vi.spyOn(doc.documentElement.style, 'setProperty')
    const bodyWrite = vi.spyOn(doc.body.style, 'setProperty')

    applyStylePatch(doc, patch)

    expect(rootWrite).toHaveBeenCalledExactlyOnceWith('--test-chat-color', patch.documentProperties['--test-chat-color'])
    expect(bodyWrite).toHaveBeenCalledExactlyOnceWith('opacity', '0.8')
    expect(doc.documentElement.style.getPropertyPriority('--test-chat-color')).toBe('')
    expect(doc.body.style.getPropertyPriority('opacity')).toBe('')
  })

  it('applies the current patch after YouTube replaces the body', () => {
    const doc = document.implementation.createHTMLDocument('')
    applyStylePatch(doc, patch)
    const nextBody = doc.createElement('body')
    doc.body.replaceWith(nextBody)
    const rootWrite = vi.spyOn(doc.documentElement.style, 'setProperty')
    const bodyWrite = vi.spyOn(nextBody.style, 'setProperty')

    applyStylePatch(doc, patch)

    expect(rootWrite).not.toHaveBeenCalled()
    expect(bodyWrite).toHaveBeenCalledTimes(2)
    expect(nextBody.style.getPropertyValue('opacity')).toBe('0.8')
    expect(nextBody.style.getPropertyValue('backdrop-filter')).toBe('none')
  })
})

const primaryColorPatch = (color: string): ChatStylePatch => ({
  documentProperties: { [YLC_FONT_COLOR_PROPERTIES[0]]: color },
  bodyProperties: {},
  fontFamily: null,
})

const pinnedContentMarkup = `
  <yt-live-chat-banner-renderer>
    <yt-live-chat-text-message-renderer in-collapsed-banner>
      <div id="content" data-target="collapsed"><span id="message-container"><span id="message">Pinned sample</span></span></div>
    </yt-live-chat-text-message-renderer>
    <yt-live-chat-text-message-renderer><div id="content" data-target="expanded">Expanded sample</div></yt-live-chat-text-message-renderer>
    <span data-target="badge" style="color: purple">Badge</span>
  </yt-live-chat-banner-renderer>
  <yt-live-chat-text-message-renderer in-collapsed-banner><div id="content" data-target="outside">Ordinary sample</div></yt-live-chat-text-message-renderer>
`

const createPinnedDocument = (styled = true) => {
  const doc = document.implementation.createHTMLDocument('')
  if (styled) doc.body.classList.add(IFRAME_CHAT_BODY_CLASS)
  doc.body.innerHTML = pinnedContentMarkup
  const target = doc.querySelector<HTMLElement>('[data-target="collapsed"]')
  if (!target) throw new Error('Missing pinned content fixture')
  return { doc, target }
}

const observePinnedLayout = (element: HTMLElement) => {
  const read = vi.fn(() => {
    expect(element.style.getPropertyValue('text-overflow')).toBe('clip')
    expect(element.style.getPropertyPriority('text-overflow')).toBe('important')
    return 344
  })
  Object.defineProperty(element, 'offsetWidth', { configurable: true, get: read })
  return read
}

describe('applyStylePatch pinned ellipsis refresh boundary', () => {
  it('refreshes only collapsed content inside the styled banner on the first color patch', () => {
    const { doc, target } = createPinnedDocument()
    const read = observePinnedLayout(target)
    const unrelatedReads = Array.from(
      doc.querySelectorAll<HTMLElement>('[data-target]:not([data-target="collapsed"])'),
      observePinnedLayout,
    )

    applyStylePatch(doc, primaryColorPatch('rgb(255, 255, 255)'))

    expect(read).toHaveBeenCalledTimes(1)
    for (const unrelatedRead of unrelatedReads) expect(unrelatedRead).not.toHaveBeenCalled()
    expect(target.hasAttribute('style')).toBe(false)
    expect(doc.querySelector<HTMLElement>('[data-target="badge"]')?.style.color).toBe('purple')
  })

  it('does not read layout or mutate pinned content for identical or background-only patches', () => {
    const { doc, target } = createPinnedDocument()
    const read = observePinnedLayout(target)
    const color = primaryColorPatch('rgb(255, 255, 255)')
    applyStylePatch(doc, color)
    read.mockClear()
    const write = vi.spyOn(target.style, 'setProperty')
    const observer = new MutationObserver(() => {})
    observer.observe(target, { attributes: true, subtree: true, childList: true })
    try {
      for (let index = 0; index < 100; index += 1) {
        applyStylePatch(doc, { ...color, documentProperties: { ...color.documentProperties } })
      }
      applyStylePatch(doc, {
        ...color,
        documentProperties: { ...color.documentProperties, '--extension-yt-live-panel-background-color': 'rgba(30, 40, 50, 0.8)' },
      })

      expect(read).not.toHaveBeenCalled()
      expect(write).not.toHaveBeenCalled()
      expect(observer.takeRecords()).toHaveLength(0)
    } finally {
      observer.disconnect()
    }
  })

  it('refreshes for a changed primary color while preserving native inline values and priorities', () => {
    const { doc, target } = createPinnedDocument()
    target.style.setProperty('text-overflow', 'ellipsis', 'important')
    target.style.setProperty('--youtube-owned', 'preserved')
    target.style.setProperty('color', 'purple')
    const original = target.getAttribute('style')
    const read = observePinnedLayout(target)
    applyStylePatch(doc, primaryColorPatch('rgb(255, 255, 255)'))
    applyStylePatch(doc, primaryColorPatch('rgba(220, 80, 180, 0.6)'))

    expect(read).toHaveBeenCalledTimes(2)
    expect(target.getAttribute('style')).toBe(original)
    expect(target.style.getPropertyPriority('text-overflow')).toBe('important')
  })

  it('preserves an existing empty style attribute after the temporary refresh', () => {
    const { doc, target } = createPinnedDocument()
    target.setAttribute('style', '')
    const read = observePinnedLayout(target)

    applyStylePatch(doc, primaryColorPatch('rgb(255, 255, 255)'))

    expect(read).toHaveBeenCalledTimes(1)
    expect(target.getAttribute('style')).toBe('')
  })

  it('refreshes when the same early patch is applied after the body receives the extension class', () => {
    const { doc, target } = createPinnedDocument(false)
    const read = observePinnedLayout(target)
    const color = primaryColorPatch('rgb(255, 255, 255)')
    applyStylePatch(doc, color)
    expect(read).not.toHaveBeenCalled()

    doc.body.classList.add(IFRAME_CHAT_BODY_CLASS)
    applyStylePatch(doc, color)

    expect(read).toHaveBeenCalledTimes(1)
  })

  it('refreshes the first classified patch after body replacement even when the color is unchanged', () => {
    const { doc, target } = createPinnedDocument()
    const previousRead = observePinnedLayout(target)
    const color = primaryColorPatch('rgb(255, 255, 255)')
    applyStylePatch(doc, color)
    const nextBody = doc.createElement('body')
    nextBody.classList.add(IFRAME_CHAT_BODY_CLASS)
    nextBody.innerHTML = pinnedContentMarkup
    doc.body.replaceWith(nextBody)
    const nextTarget = nextBody.querySelector<HTMLElement>('[data-target="collapsed"]')
    if (!nextTarget) throw new Error('Missing replacement pinned content fixture')
    const nextRead = observePinnedLayout(nextTarget)

    applyStylePatch(doc, color)

    expect(previousRead).toHaveBeenCalledTimes(1)
    expect(nextRead).toHaveBeenCalledTimes(1)
    expect(nextTarget.hasAttribute('style')).toBe(false)
  })
})
