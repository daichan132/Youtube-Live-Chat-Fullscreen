import { useId } from 'react'
import { useT } from '@/shared/i18n/react'
import type { ThemeMode } from '@/shared/theme'

interface ThemeModeSegmentedControlProps {
  value: ThemeMode
  onChange: (themeMode: ThemeMode) => void
  ariaLabel?: string
}

const themeModes: ThemeMode[] = ['system', 'light', 'dark']

export const ThemeModeSegmentedControl = ({ value, onChange, ariaLabel }: ThemeModeSegmentedControlProps) => {
  const t = useT()
  const groupName = useId()

  return (
    <fieldset className='ylc-theme-segment'>
      <legend className='ylc-visually-hidden'>{ariaLabel ?? t('content.setting.theme')}</legend>
      {themeModes.map(mode => {
        const label = t(`content.setting.themeMode.${mode}`)
        return (
          <label key={mode} className='ylc-theme-segment-option'>
            <input type='radio' name={groupName} value={mode} checked={value === mode} aria-label={label} onChange={() => onChange(mode)} />
            <span>{label}</span>
          </label>
        )
      })}
    </fieldset>
  )
}
