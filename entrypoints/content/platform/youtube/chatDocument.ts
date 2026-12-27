import { chatDocumentTags } from './selectorCatalog'

// Each root has a bounded set of native tags from the selector catalog.
// Share live collections, never snapshots of the nodes or their visibility.
const chatTags = new WeakMap<Document | HTMLElement, Map<string, HTMLCollectionOf<HTMLElement>>>()

export const chatElementsByTag = (root: Document | HTMLElement, tag: string) => {
  let tags = chatTags.get(root)
  if (!tags) {
    tags = new Map()
    chatTags.set(root, tags)
  }
  let elements = tags.get(tag)
  if (!elements) {
    elements = root.getElementsByTagName(tag) as HTMLCollectionOf<HTMLElement>
    tags.set(tag, elements)
  }
  return elements
}

export const getLiveChatDocument = (iframe: HTMLIFrameElement) => {
  try {
    const doc = iframe.contentDocument ?? null
    const href = doc?.location?.href ?? ''
    if (!doc || !href || href.includes('about:blank')) return null
    return doc
  } catch {
    // CORS restriction or iframe removed - cannot access document
    return null
  }
}

const hasUnavailableText = (doc: Document) => {
  const bodyText = doc.body?.textContent?.toLowerCase() ?? ''
  if (!bodyText) return false
  return (
    bodyText.includes('live chat replay is not available') ||
    bodyText.includes('chat is disabled') ||
    bodyText.includes('live chat is disabled')
  )
}

export const observeLiveChatDocument = (doc: Document) => {
  const hasTag = (tag: string) => chatElementsByTag(doc, tag).item(0) !== null
  const renderer = hasTag(chatDocumentTags.renderer)
  const ready = renderer && hasTag(chatDocumentTags.itemList)
  // Ready chat messages can quote unavailable text. Skip their accumulated
  // body text while retaining plain error pages before the item list is ready.
  return {
    ready,
    unavailable:
      hasTag(chatDocumentTags.unavailable) || (!ready && ((!renderer && hasTag(chatDocumentTags.status)) || hasUnavailableText(doc))),
  }
}
