import { useAtomValue } from 'jotai'
import { useCallback } from 'react'
import type { RgbaColor } from 'react-colorful'
import type { TranslationKey } from '@/shared/i18n/generated/translationTypes'
import { useT } from '@/shared/i18n/react'
import { effectiveColorAtoms } from '@/shared/state/profileSelectors'
import { useStyleHistoryCommands } from '../../styleHistoryCommands'
import { fromRgba } from './colorUtils'
import { SettingColorPicker } from './SettingColorPicker'

type ColorSettingKey = 'backgroundColor' | 'fontColor' | 'membershipNameColor'

type YLCColorPickerProps = {
  settingKey: ColorSettingKey
  labelKey: TranslationKey
}

export const YLCColorPicker = ({ settingKey, labelKey }: YLCColorPickerProps) => {
  const t = useT()
  const rgba = useAtomValue(effectiveColorAtoms[settingKey])
  const { beginYLCStyleGesture, finishYLCStyleGesture, previewYLCStyleUpdate } = useStyleHistoryCommands()
  const gestureId = `color:${settingKey}`

  const onChange = useCallback(
    (color: RgbaColor) => {
      const rgb = fromRgba(color)
      previewYLCStyleUpdate(gestureId, {
        appearance: {
          [settingKey]: settingKey === 'membershipNameColor' ? { mode: 'custom', value: rgb } : rgb,
        },
      })
    },
    [gestureId, previewYLCStyleUpdate, settingKey],
  )
  const onInteractionStart = useCallback(() => beginYLCStyleGesture(gestureId), [beginYLCStyleGesture, gestureId])
  const onInteractionEnd = useCallback(() => finishYLCStyleGesture(gestureId), [finishYLCStyleGesture, gestureId])

  return (
    <SettingColorPicker
      rgba={rgba}
      label={t(labelKey)}
      onChange={onChange}
      onInteractionStart={onInteractionStart}
      onInteractionEnd={onInteractionEnd}
    />
  )
}
