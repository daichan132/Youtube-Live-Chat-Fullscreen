import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useShadowClickAway } from '@/shared/hooks/useShadowClickAway'
import { useT } from '@/shared/i18n/react'
import type { RGBA } from '@/shared/settings/model'
import { ColorControls } from './ColorControls'
import { formatColorValue, getPreviewBorderColor } from './colorUtils'
import { useEnsureSettingPanelVisibility } from './useEnsureSettingPanelVisibility'

type SettingColorPickerProps = {
  rgba: RGBA
  label: string
  onChange: (color: RGBA) => void
  onInteractionStart?: () => void
  onInteractionEnd?: () => void
}

const COLOR_ADJUSTMENT_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'])

export const SettingColorPicker = ({ rgba, label, onChange, onInteractionStart, onInteractionEnd }: SettingColorPickerProps) => {
  const t = useT()
  const descriptionId = useId()
  const fieldLabelId = useId()
  const pickerId = useId()
  const [display, setDisplay] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const dragPointer = useRef<number | null>(null)
  const previewBorderColor = getPreviewBorderColor(rgba)
  const closePicker = useCallback((returnFocus = false) => {
    setDisplay(false)
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true })
  }, [])

  useEnsureSettingPanelVisibility({ isOpen: display, anchorRef: triggerRef, popupRef: menuRef })
  useShadowClickAway(rootRef, () => closePicker(), display)

  useEffect(() => {
    if (!display) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      closePicker(true)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [closePicker, display])

  useEffect(() => {
    if (!display) return
    // Closing or removing the picker finishes the current gesture once.
    return () => {
      dragPointer.current = null
      onInteractionEnd?.()
    }
  }, [display, onInteractionEnd])

  const handleLocalKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!display || event.nativeEvent.isComposing || event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    closePicker(true)
  }
  const handleFocusLeave = (event: React.FocusEvent<HTMLElement>) => {
    if (!display) return
    if (event.relatedTarget instanceof Node && rootRef.current?.contains(event.relatedTarget)) return
    closePicker()
  }
  const finishDrag = (event: React.PointerEvent) => {
    if (dragPointer.current !== event.pointerId) return
    dragPointer.current = null
    onInteractionEnd?.()
  }

  return (
    <div ref={rootRef} className='ylc-action-fill'>
      <span id={fieldLabelId} className='ylc-visually-hidden'>
        {label}
      </span>
      <span id={descriptionId} dir='ltr' className='ylc-visually-hidden'>
        {`rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${rgba.a})`}
      </span>
      <button
        ref={triggerRef}
        type='button'
        aria-label={`${label} ${formatColorValue(rgba)}`}
        aria-describedby={descriptionId}
        aria-haspopup='dialog'
        aria-controls={display ? pickerId : undefined}
        aria-expanded={display}
        className='ylc-color-trigger ylc-action-fill'
        onClick={event => {
          if (!display) event.currentTarget.focus({ preventScroll: true })
          setDisplay(current => !current)
        }}
        onKeyDown={handleLocalKeyDown}
        onBlur={handleFocusLeave}
      >
        <span className='ylc-color-swatch'>
          <span
            className='ylc-color-swatch-fill'
            style={{
              backgroundColor: `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${rgba.a})`,
              borderColor: previewBorderColor,
            }}
          />
        </span>
        <bdi dir='ltr' className='ylc-color-value'>
          {formatColorValue(rgba)}
        </bdi>
      </button>
      {display ? (
        <div
          ref={menuRef}
          id={pickerId}
          className='absolute end-0 ylc-theme-popover ylc-color-popover'
          role='dialog'
          aria-label={t('content.aria.colorPicker')}
          aria-describedby={fieldLabelId}
          onKeyDown={handleLocalKeyDown}
          onBlur={handleFocusLeave}
          onPointerDownCapture={event => {
            if (!event.isPrimary || event.button !== 0) return
            // Presses on the numeric readouts or padding should keep the picker open.
            if (!(event.target instanceof Element && event.target.closest('[role="slider"]'))) {
              event.preventDefault()
              return
            }
            dragPointer.current = event.pointerId
            onInteractionStart?.()
          }}
          onPointerUpCapture={finishDrag}
          onPointerCancelCapture={finishDrag}
          onLostPointerCapture={finishDrag}
          onKeyDownCapture={event => {
            if (COLOR_ADJUSTMENT_KEYS.has(event.key)) onInteractionStart?.()
          }}
          onKeyUpCapture={event => {
            if (COLOR_ADJUSTMENT_KEYS.has(event.key)) onInteractionEnd?.()
          }}
        >
          <ColorControls color={rgba} onChange={onChange} />
        </div>
      ) : null}
    </div>
  )
}
