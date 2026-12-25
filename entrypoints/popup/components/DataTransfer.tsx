import { useEffect, useId, useRef, useState } from 'react'
import { TbAlertCircle, TbCheck, TbDownload, TbUpload } from '@/shared/components/icons'
import { Modal } from '@/shared/components/Modal'
import { useT } from '@/shared/i18n/react'
import { useAppRuntime } from '@/shared/runtime/AppProvider'
import { normalizeSettingsBackup } from '@/shared/settings/backup'
import { MAX_SETTINGS_BACKUP_BYTES } from '@/shared/settings/persistConfig'
import { SettingsImportError } from '@/shared/settings/repository'
import { cn } from '@/shared/utils/cn'
import { BACKUP_TAB_HREF, isBackupTab } from '../backupTab'

const handleExport = (data: unknown) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `yt-livechat-fullscreen-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export const DataTransfer = () => {
  const t = useT()
  const runtime = useAppRuntime()
  const importInTab = import.meta.env.FIREFOX && !isBackupTab()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const importButtonRef = useRef<HTMLButtonElement>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const filenameId = useId()
  const [result, setResult] = useState<{ message: string; failed: boolean } | null>(null)
  const [pending, setPending] = useState<{ name: string; data: unknown } | null>(null)
  const [phase, setPhase] = useState<'idle' | 'reading' | 'confirm' | 'applying'>('idle')
  const requestRef = useRef(0)
  const applyingRef = useRef(false)
  useEffect(
    () => () => {
      requestRef.current += 1
    },
    [],
  )
  useEffect(() => {
    // The tab was opened to import a backup, so begin at the button that does it.
    if (isBackupTab()) importButtonRef.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (phase === 'idle' && result) importButtonRef.current?.focus({ preventScroll: true })
  }, [result, phase])
  const cancel = () => {
    if (applyingRef.current) return
    requestRef.current += 1
    setPending(null)
    setResult(null)
    setPhase('idle')
    if (phase === 'idle') importButtonRef.current?.focus({ preventScroll: true })
  }
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || applyingRef.current) return
    const request = ++requestRef.current
    setPending(null)
    setResult(null)
    setPhase('reading')
    try {
      if (file.size > MAX_SETTINGS_BACKUP_BYTES) throw new Error('Backup too large')
      const data: unknown = JSON.parse(await file.text())
      if (request !== requestRef.current) return
      if (!normalizeSettingsBackup(data, runtime.exportSettings())) throw new Error('Invalid backup')
      setPending({ name: file.name, data })
      setPhase('confirm')
    } catch {
      if (request !== requestRef.current) return
      setResult({ message: t('popup.importError'), failed: true })
      setPhase('idle')
    }
  }
  const apply = async () => {
    if (!pending || applyingRef.current) return
    applyingRef.current = true
    const request = ++requestRef.current
    statusRef.current?.focus({ preventScroll: true })
    setPhase('applying')
    try {
      // Keep raw data until confirmation; runtime normalizes with current settings.
      await runtime.importSettings(pending.data)
      if (request === requestRef.current) setResult({ message: t('popup.importDone'), failed: false })
    } catch (error) {
      if (request !== requestRef.current) return
      const key =
        error instanceof SettingsImportError
          ? (
              {
                'before-write': 'popup.importBeforeWrite',
                write: 'popup.importWrite',
                readback: 'popup.importReadback',
                'following-write': 'popup.importFollowingWrite',
              } as const
            )[error.phase]
          : 'popup.importError'
      setResult({ message: t(key), failed: true })
    } finally {
      applyingRef.current = false
      if (request === requestRef.current) {
        setPending(null)
        setPhase('idle')
      }
    }
  }

  return (
    <>
      <div className='ylc-popup-actions'>
        <button type='button' className='ylc-btn ylc-popup-action' onClick={() => handleExport(runtime.exportSettings())}>
          <TbDownload size={18} aria-hidden='true' />
          <span>{t('popup.export')}</span>
        </button>
        {importInTab ? (
          <a href={BACKUP_TAB_HREF} target='_blank' rel='noopener noreferrer' className='ylc-btn ylc-popup-action'>
            <TbUpload size={18} aria-hidden='true' />
            <span>{t('popup.import')}</span>
          </a>
        ) : (
          <button
            ref={importButtonRef}
            type='button'
            disabled={phase === 'applying'}
            className='ylc-btn ylc-popup-action'
            onClick={() => fileInputRef.current?.click()}
          >
            <TbUpload size={18} aria-hidden='true' />
            <span>{t('popup.import')}</span>
          </button>
        )}
        <input ref={fileInputRef} type='file' accept='.json' onChange={handleImport} style={{ display: 'none' }} />
      </div>
      <Modal
        isOpen={phase !== 'idle'}
        ariaLabelledBy={titleId}
        ariaDescribedBy={pending ? `${filenameId} ${descriptionId}` : descriptionId}
        onRequestClose={cancel}
        shouldReturnFocusAfterClose={false}
        onAfterClose={() => importButtonRef.current?.focus({ preventScroll: true })}
        overlayStyle={{ backgroundColor: 'rgba(0, 0, 0, 0.35)' }}
        contentClassName='ylc-popup-sheet'
      >
        <h2 id={titleId} className='ylc-popup-sheet-title'>
          {t('popup.import')}
        </h2>
        {pending ? (
          <p id={filenameId} className='ylc-popup-sheet-file'>
            <bdi>{pending.name}</bdi>
          </p>
        ) : null}
        <p ref={statusRef} id={descriptionId} role='status' aria-live='polite' tabIndex={-1} className='ylc-popup-sheet-text'>
          {phase === 'reading' ? t('popup.importReading') : phase === 'confirm' ? t('popup.importConfirm') : t('popup.importApplying')}
        </p>
        {phase !== 'applying' ? (
          <div className='ylc-popup-sheet-actions'>
            {pending && phase === 'confirm' ? (
              <button type='button' className='ylc-btn' onClick={() => handleExport(runtime.exportSettings())}>
                <TbDownload size={18} aria-hidden='true' />
                <span>{t('popup.export')}</span>
              </button>
            ) : null}
            <div className='ylc-popup-sheet-decision'>
              <button type='button' className='ylc-btn' onClick={cancel}>
                {t('popup.importCancel')}
              </button>
              {pending && phase === 'confirm' ? (
                <button type='button' className='ylc-btn ylc-btn-primary' onClick={apply}>
                  {t('popup.importApply')}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>
      {phase === 'idle' && result ? (
        <section
          aria-label={t('popup.import')}
          className={cn('ylc-popup-sheet ylc-popup-result', result.failed && 'ylc-popup-result--failed')}
        >
          {result.failed ? (
            <TbAlertCircle size={20} aria-hidden='true' className='ylc-popup-result-icon' />
          ) : (
            <TbCheck size={20} aria-hidden='true' className='ylc-popup-result-icon' />
          )}
          <div role='status' aria-live='polite' className='ylc-popup-result-message'>
            {result.message}
          </div>
          <button type='button' className='ylc-btn' onClick={cancel}>
            {t('popup.importClose')}
          </button>
        </section>
      ) : null}
    </>
  )
}
