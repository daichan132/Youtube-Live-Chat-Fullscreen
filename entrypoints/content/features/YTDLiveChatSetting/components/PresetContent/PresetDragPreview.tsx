import { useAtomValue } from 'jotai'
import { createPortal } from 'react-dom'
import { TbGripVertical } from '@/shared/components/icons'
import { CONTENT_UI_LAYER } from '@/shared/constants/zIndex'
import { useLocaleDirection } from '@/shared/i18n/react'
import type { ChatProfile } from '@/shared/settings/model'
import { themeModeAtom } from '@/shared/state'
import { useResolvedThemeMode } from '@/shared/theme'
import { PresetSample } from './PresetSample'
import type { PresetPointerPreview } from './usePresetReorder'

export const PresetDragPreview = ({ preview, name, profile }: { preview: PresetPointerPreview; name: string; profile?: ChatProfile }) => {
  const theme = useResolvedThemeMode(useAtomValue(themeModeAtom))
  const direction = useLocaleDirection()
  return createPortal(
    <div
      data-ylc-preset-drag-preview
      data-ylc-theme={theme}
      dir={direction}
      aria-hidden='true'
      className='ylc-preset-drag-preview'
      style={{ top: preview.top, left: preview.left, width: preview.width, height: preview.height, zIndex: CONTENT_UI_LAYER.nestedModal }}
    >
      <TbGripVertical size={20} />
      {profile ? <PresetSample profile={profile} /> : null}
      <span className='ylc-preset-drag-name'>{name}</span>
    </div>,
    document.body,
  )
}
