import { areRGBAEqual } from '@/shared/settings/equality'
import type { ChatProfile, RGBA } from '@/shared/settings/model'
import { IFRAME_CHAT_BODY_CLASS, IFRAME_HIDE_POLLS_AND_PINS_CLASS } from '../features/YTDLiveChatIframe/constants/styleContract'
import { YLC_FONT_COLOR_PROPERTIES } from './chatStyleProperties'
import { type ChatStylePatch, compileStylePatch } from './compileStylePatch'
import { ensureFontLoaded } from './fontLoader'
import { refreshPinnedMessageEllipsis } from './refreshPinnedMessageEllipsis'

const SPONSOR_COLOR_PROPERTY = '--yt-live-chat-sponsor-color'

const parseCssColor = (value: string): RGBA | null => {
  const color = value.trim()
  const rgbaMatch = color.match(
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d+(?:\.\d+)?%?))?\s*\)$/i,
  )
  if (rgbaMatch) {
    const alphaValue = rgbaMatch[4]
    const alpha = alphaValue?.endsWith('%') ? Number(alphaValue.slice(0, -1)) / 100 : Number(alphaValue ?? 1)
    return {
      r: Number(rgbaMatch[1]),
      g: Number(rgbaMatch[2]),
      b: Number(rgbaMatch[3]),
      a: alpha,
    }
  }

  const hexMatch = color.match(/^#([\da-f]{6})([\da-f]{2})?$/i)
  if (!hexMatch) return null

  const hex = hexMatch[1]
  if (!hex) return null
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16),
    a: hexMatch[2] ? Number.parseInt(hexMatch[2], 16) / 255 : 1,
  }
}

export const readYouTubeMembershipDefaultColor = (document: Document): RGBA | null => {
  try {
    const inlineValue = document.documentElement.style.getPropertyValue(SPONSOR_COLOR_PROPERTY)
    const computedValue = document.defaultView?.getComputedStyle(document.documentElement).getPropertyValue(SPONSOR_COLOR_PROPERTY) ?? ''
    return parseCssColor(computedValue) ?? parseCssColor(inlineValue)
  } catch {
    return null
  }
}

type AppliedProperty = { requested: string; serialized: string; priority: string }
type AppliedStyle = {
  attribute: string | null
  requested: Readonly<Record<string, string>>
  normalized: Map<string, AppliedProperty>
}
const appliedStyles = new WeakMap<HTMLElement, AppliedStyle>()
const refreshedPrimaryColors = new WeakMap<HTMLElement, string>()

const applyProperties = (element: HTMLElement, properties: Readonly<Record<string, string>>) => {
  const applied = appliedStyles.get(element)
  // Prepared patches have immutable properties. Fresh or mutable patches
  // still need a value comparison. Check the inline attribute in both cases
  // so edits by YouTube, including changes to CSS priorities, are repaired.
  if (
    applied &&
    element.getAttribute('style') === applied.attribute &&
    (applied.requested === properties || Object.keys(properties).every(key => properties[key] === applied.requested[key]))
  ) {
    return
  }
  const style = element.style
  const normalized = applied?.normalized ?? new Map<string, AppliedProperty>()
  for (const [property, value] of Object.entries(properties)) {
    const currentValue = style.getPropertyValue(property)
    const currentPriority = style.getPropertyPriority(property)
    if (currentValue === value && currentPriority === '') continue
    // CSSOM may normalize values or ignore an unsupported alias.
    const previous = normalized.get(property)
    if (previous?.requested === value && previous.serialized === currentValue && previous.priority === currentPriority) continue
    style.setProperty(property, value)
    const serialized = style.getPropertyValue(property)
    const priority = style.getPropertyPriority(property)
    if (serialized === value && priority === '') normalized.delete(property)
    else normalized.set(property, { requested: value, serialized, priority })
  }
  const requested = Object.isFrozen(properties) ? properties : { ...properties }
  appliedStyles.set(element, { attribute: element.getAttribute('style'), requested, normalized })
}

export const applyStylePatch = (document: Document, patch: ChatStylePatch) => {
  const primaryColorProperty = YLC_FONT_COLOR_PROPERTIES[0]
  const previousPrimaryColor = document.documentElement.style.getPropertyValue(primaryColorProperty)
  applyProperties(document.documentElement, patch.documentProperties)
  if (document.body) {
    applyProperties(document.body, patch.bodyProperties)
  }
  ensureFontLoaded(document, patch.fontFamily)
  const primaryColor = patch.documentProperties[primaryColorProperty]
  const body = document.body
  if (
    primaryColor !== undefined &&
    body?.classList.contains(IFRAME_CHAT_BODY_CLASS) &&
    (refreshedPrimaryColors.get(body) !== primaryColor || previousPrimaryColor !== primaryColor)
  ) {
    refreshPinnedMessageEllipsis(document)
    refreshedPrimaryColors.set(body, primaryColor)
  }
}

const sameColor = (a: RGBA | null, b: RGBA | null) => (a && b ? areRGBAEqual(a, b) : a === b)

// One lazy patch per effective profile. YouTube's membership color can
// change without a settings update, even in the same chat document.
export const prepareChatProfile = (profile: ChatProfile) => {
  let cached: { color: RGBA | null; patch: ChatStylePatch } | undefined
  const { appearance, display } = profile
  return {
    display,
    hideRegularMessages: appearance.hideRegularMessages,
    apply(document: Document) {
      const color = appearance.membershipNameColor.mode === 'youtube-default' ? readYouTubeMembershipDefaultColor(document) : null
      if (!cached || !sameColor(cached.color, color)) {
        const patch = compileStylePatch(profile, { membershipDefaultColor: color })
        Object.freeze(patch.documentProperties)
        Object.freeze(patch.bodyProperties)
        cached = { color, patch: Object.freeze(patch) }
      }
      document.body?.classList.toggle(IFRAME_HIDE_POLLS_AND_PINS_CLASS, !appearance.showPollsAndPinnedMessages)
      applyStylePatch(document, cached.patch)
      return cached.patch
    },
  }
}
