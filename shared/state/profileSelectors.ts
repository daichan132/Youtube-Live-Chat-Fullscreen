import { atom } from 'jotai'
import { selectAtom } from 'jotai/utils'
import { LEGACY_DEFAULT_MEMBERSHIP_NAME_COLOR } from '@/shared/settings/defaults'
import { areMembershipColorsEqual } from '@/shared/settings/equality'
import { effectiveProfileAtom } from './atoms'
import { backgroundColorAtom, blurAtom, fontColorAtom, idleVisibilityAtom } from './overlaySelectors'

// Only the settings editor needs the full set of controls keyed by field.
export const effectiveAppearanceAtoms = {
  backgroundColor: backgroundColorAtom,
  fontColor: fontColorAtom,
  membershipNameColor: selectAtom(effectiveProfileAtom, profile => profile.appearance.membershipNameColor, areMembershipColorsEqual),
  fontFamily: atom(get => get(effectiveProfileAtom).appearance.fontFamily),
  fontSize: atom(get => get(effectiveProfileAtom).appearance.fontSize),
  textShadow: atom(get => get(effectiveProfileAtom).appearance.textShadow),
  blur: blurAtom,
  spacing: atom(get => get(effectiveProfileAtom).appearance.spacing),
  showUserName: atom(get => get(effectiveProfileAtom).appearance.showUserName),
  showUserIcon: atom(get => get(effectiveProfileAtom).appearance.showUserIcon),
  showSuperChatBar: atom(get => get(effectiveProfileAtom).appearance.showSuperChatBar),
  showPollsAndPinnedMessages: atom(get => get(effectiveProfileAtom).appearance.showPollsAndPinnedMessages),
  hideRegularMessages: atom(get => get(effectiveProfileAtom).appearance.hideRegularMessages),
}

export const effectiveDisplayAtoms = {
  idleVisibility: idleVisibilityAtom,
  contentMode: atom(get => get(effectiveProfileAtom).display.contentMode),
}

export const effectiveColorAtoms = {
  backgroundColor: effectiveAppearanceAtoms.backgroundColor,
  fontColor: effectiveAppearanceAtoms.fontColor,
  membershipNameColor: atom(get => {
    const color = get(effectiveAppearanceAtoms.membershipNameColor)
    return color.mode === 'custom' ? color.value : LEGACY_DEFAULT_MEMBERSHIP_NAME_COLOR
  }),
}

export const membershipNameUsesDefaultColorAtom = atom(get => get(effectiveAppearanceAtoms.membershipNameColor).mode === 'youtube-default')
