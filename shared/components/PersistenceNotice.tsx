import { useAtomValue } from 'jotai'
import { useState } from 'react'
import { CONTENT_UI_LAYER } from '@/shared/constants/zIndex'
import { useLocaleCode, useLocaleDirection, useT } from '@/shared/i18n/react'
import { useOptionalAppRuntime } from '@/shared/runtime/AppProvider'
import { persistenceStatusAtom, themeModeAtom } from '@/shared/state/atoms'
import { useResolvedThemeMode } from '@/shared/theme'

export const PersistenceNotice = ({ compact = false }: { compact?: boolean }) => {
  const status = useAtomValue(persistenceStatusAtom)
  const runtime = useOptionalAppRuntime()
  const t = useT()
  const localeCode = useLocaleCode()
  const direction = useLocaleDirection()
  const themeMode = useAtomValue(themeModeAtom)
  const resolvedThemeMode = useResolvedThemeMode(themeMode)
  const [retrying, setRetrying] = useState(false)

  if (status.status !== 'error' && !retrying) return null

  const retry = async () => {
    if (retrying || !runtime) return
    setRetrying(true)
    try {
      await runtime.retryPersistence()
    } catch {
      // The repository keeps the error visible until a retry succeeds.
    } finally {
      setRetrying(false)
    }
  }

  return (
    <div
      role='alert'
      data-ylc-persistence-error
      data-ylc-theme={resolvedThemeMode}
      // The compact notice belongs to YouTube's document, which can be in another language.
      lang={localeCode.replaceAll('_', '-')}
      dir={direction}
      style={compact ? { zIndex: CONTENT_UI_LAYER.notice } : undefined}
      className={compact ? 'ylc-persistence-notice ylc-persistence-notice--compact' : 'ylc-persistence-notice'}
    >
      <span className='ylc-persistence-notice-message'>{t('content.saveError.message')}</span>
      <button type='button' disabled={retrying || !runtime} aria-busy={retrying} className='ylc-persistence-notice-retry' onClick={retry}>
        {t('content.saveError.retry')}
      </button>
    </div>
  )
}
