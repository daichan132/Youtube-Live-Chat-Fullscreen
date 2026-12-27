import { useAtomValue, useSetAtom } from 'jotai'
import { useCallback } from 'react'
import { useStyleHistoryCommands } from '@/entrypoints/content/features/YTDLiveChatSetting/styleHistoryCommands'
import { TbPlus } from '@/shared/components/icons'
import { useT } from '@/shared/i18n/react'
import { MAX_CUSTOM_PRESETS } from '@/shared/settings/persistConfig'
import { presetsAtom } from '@/shared/state'
import { addPresetAtom } from '@/shared/state/commands'

export const AddPresetItem = ({ onCreated }: { onCreated?: (id: string) => void }) => {
  const presets = useAtomValue(presetsAtom)
  const addPreset = useSetAtom(addPresetAtom)
  const { getEffectiveChatProfile } = useStyleHistoryCommands()
  const t = useT()
  const atLimit = presets.filter(preset => preset.kind === 'custom').length >= MAX_CUSTOM_PRESETS
  const addItem = useCallback(() => {
    if (atLimit) return
    const id = crypto.randomUUID()
    const added = addPreset({
      kind: 'custom',
      id,
      name: t('content.preset.addItemTitle'),
      profile: getEffectiveChatProfile(),
    })
    if (added) onCreated?.(id)
  }, [addPreset, atLimit, getEffectiveChatProfile, onCreated, t])

  return (
    <button type='button' data-ylc-add-preset className='ylc-add-preset' onClick={addItem} disabled={atLimit}>
      <TbPlus size={18} aria-hidden='true' />
      {t('content.preset.addMessage')}
    </button>
  )
}
