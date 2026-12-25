import { useAtomValue } from 'jotai'
import { useEffect } from 'react'
import { TbArchive, TbLanguage, TbSun } from '@/shared/components/icons'
import { PersistenceNotice } from '@/shared/components/PersistenceNotice'
import { useLocaleDirection, useT } from '@/shared/i18n/react'
import { themeModeAtom } from '@/shared/state'
import { useResolvedThemeMode } from '@/shared/theme'
import { ChatToggleCard } from './components/ChatToggleCard'
import { DataTransfer } from './components/DataTransfer'
import { LanguageSelector } from './components/LanguageSelector'
import { PopupItemRow } from './components/PopupItemRow'
import { SupportLinks } from './components/SupportLinks'
import { ThemeModeSelector } from './components/ThemeModeSelector'

export const Popup = () => {
  const t = useT()
  const direction = useLocaleDirection()
  const themeMode = useAtomValue(themeModeAtom)
  const resolvedThemeMode = useResolvedThemeMode(themeMode)

  useEffect(() => {
    document.documentElement.setAttribute('data-ylc-theme', resolvedThemeMode)
    document.body.setAttribute('data-ylc-theme', resolvedThemeMode)
  }, [resolvedThemeMode])

  return (
    <div
      data-ylc-theme={resolvedThemeMode}
      dir={direction}
      className='ylc-popup flex flex-col w-[450px] max-w-full box-border overflow-hidden ylc-theme-surface'
    >
      <PersistenceNotice />
      <header className='ylc-popup-header'>
        <img src='/icon/48.png' width={20} height={20} alt='' />
        <h1 className='ylc-popup-name'>YouTube Live Chat Fullscreen</h1>
      </header>
      <ChatToggleCard />
      <div className='ylc-popup-rows'>
        <PopupItemRow icon={TbSun} title={t('popup.theme')}>
          <ThemeModeSelector />
        </PopupItemRow>
        <PopupItemRow icon={TbLanguage} title={t('popup.language')}>
          <LanguageSelector />
        </PopupItemRow>
        <PopupItemRow icon={TbArchive} title={t('popup.dataTransfer')}>
          <DataTransfer />
        </PopupItemRow>
      </div>
      <SupportLinks />
    </div>
  )
}
