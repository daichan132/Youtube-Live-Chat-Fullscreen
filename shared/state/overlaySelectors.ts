import { atom } from 'jotai'
import { selectAtom } from 'jotai/utils'
import { areRGBAEqual } from '@/shared/settings/equality'
import { effectiveProfileAtom } from './atoms'

// Normalization recreates colors during a gesture. Both overlay and settings
// subscribers need value equality to ignore unrelated previews.
export const backgroundColorAtom = selectAtom(effectiveProfileAtom, profile => profile.appearance.backgroundColor, areRGBAEqual)
export const fontColorAtom = selectAtom(effectiveProfileAtom, profile => profile.appearance.fontColor, areRGBAEqual)
export const blurAtom = atom(get => get(effectiveProfileAtom).appearance.blur)
export const idleVisibilityAtom = atom(get => get(effectiveProfileAtom).display.idleVisibility)
