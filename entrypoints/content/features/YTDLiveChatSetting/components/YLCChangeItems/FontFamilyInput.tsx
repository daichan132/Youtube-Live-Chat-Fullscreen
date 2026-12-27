import { useAtomValue } from 'jotai'
import { type KeyboardEvent, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ensureFontLoaded } from '@/entrypoints/content/style/fontLoader'
import { TbCheck, TbSearch } from '@/shared/components/icons'
import { useShadowClickAway } from '@/shared/hooks/useShadowClickAway'
import { formatMessage } from '@/shared/i18n/format'
import { useLocaleCode, useT } from '@/shared/i18n/react'
import { effectiveAppearanceAtoms } from '@/shared/state/profileSelectors'
import { cn } from '@/shared/utils/cn'
import { toQuotedFontFamily } from '@/shared/utils/fontFamilyFormat'
import { ALLOWED_FONT_FAMILIES, normalizeFontFamily } from '@/shared/utils/fontFamilyPolicy'
import { createFontSearch } from '@/shared/utils/fontFamilySearch'
import { sampleColumns } from '@/shared/utils/fontSamples'
import { useStyleHistoryCommands } from '../../styleHistoryCommands'
import { useEnsureSettingPanelVisibility } from './useEnsureSettingPanelVisibility'

const PREVIEW_FALLBACK_FONT_FAMILY = 'Roboto, Arial, sans-serif'

const toFontFamilyStyleValue = (fontFamily: string) => `${toQuotedFontFamily(fontFamily)}, ${PREVIEW_FALLBACK_FONT_FAMILY}`

// Keep whole rows above and below the current font for comparison when space allows.
const centerFontOption = (list: HTMLElement | null, option: Element | null | undefined) => {
  if (!list || !(option instanceof HTMLElement) || !option.offsetHeight) return
  const rowsAbove = Math.floor((list.clientHeight / option.offsetHeight - 1) / 2)
  list.scrollTop = option.offsetTop - Math.max(0, rowsAbove) * option.offsetHeight
}

export const FontFamilyInput = () => {
  const fontFamily = useAtomValue(effectiveAppearanceAtoms.fontFamily)
  const { commitYLCStyleUpdate } = useStyleHistoryCommands()

  const handleCommit = useCallback(
    (nextFontFamily: string) => {
      commitYLCStyleUpdate({ appearance: { fontFamily: nextFontFamily || null } })
    },
    [commitYLCStyleUpdate],
  )

  return <FontFamilyInputUI value={fontFamily ?? ''} onCommit={handleCommit} />
}

const FontFamilyInputUI = ({ value, onCommit }: { value: string; onCommit: (fontFamily: string) => void }) => {
  const t = useT()
  const locale = useLocaleCode()
  const [isOpen, setIsOpen] = useState(false)
  const [searchValue, setSearchValue] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const listboxId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const optionsRef = useRef<HTMLDivElement>(null)
  const activeOptionRef = useRef<HTMLButtonElement>(null)
  const centerActiveOption = useCallback(() => centerFontOption(optionsRef.current, activeOptionRef.current), [])
  useEnsureSettingPanelVisibility({ isOpen, anchorRef: triggerRef, popupRef: menuRef, onResize: centerActiveOption })

  const defaultLabel = t('content.setting.fontFamilyDefault')
  const normalizedValue = useMemo(() => normalizeFontFamily(value), [value])
  const search = useMemo(() => (isOpen ? createFontSearch(locale, t) : null), [isOpen, locale, t])
  const filteredOptions = useMemo(() => search?.(searchValue) ?? [], [search, searchValue])
  const optionId = (row: number) => `${listboxId}-option-${row + 1}`
  const hasSuggestions = filteredOptions.length > 0
  const activeOption = filteredOptions[activeIndex]
  const activeOptionId = activeOption ? optionId(activeOption.row) : undefined

  useLayoutEffect(() => {
    if (!isOpen) return
    const list = optionsRef.current
    const option = activeOptionRef.current
    if (!list || !option) return
    const bounds = list.getBoundingClientRect()
    const activeBounds = option.getBoundingClientRect()
    if (activeBounds.top < bounds.top) list.scrollTop += activeBounds.top - bounds.top
    else if (activeBounds.bottom > bounds.bottom) list.scrollTop += activeBounds.bottom - bounds.bottom
  }, [activeIndex, filteredOptions, isOpen])

  useEffect(() => {
    ensureFontLoaded(document, normalizedValue, 'ylc-selected-font-preview-style')
  }, [normalizedValue])

  useLayoutEffect(() => {
    if (!isOpen) return
    const index = Math.max(
      0,
      filteredOptions.findIndex(option => option.value === normalizedValue),
    )
    setActiveIndex(index)
    const list = optionsRef.current
    centerFontOption(list, list?.children[index])
  }, [filteredOptions, isOpen, normalizedValue])

  useEffect(() => {
    if (!isOpen) return
    const id = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus({ preventScroll: true })
      searchInputRef.current?.select()
    })
    return () => {
      window.cancelAnimationFrame(id)
    }
  }, [isOpen])

  const closeMenu = useCallback((returnFocus = false) => {
    setIsOpen(false)
    setSearchValue('')
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true })
  }, [])
  useShadowClickAway(rootRef, () => closeMenu(), isOpen)

  const commitFontFamily = useCallback(
    (nextFontFamily: string) => {
      const normalizedFontFamily = normalizeFontFamily(nextFontFamily)
      closeMenu(true)
      if (normalizedFontFamily === normalizedValue) return
      onCommit(normalizedFontFamily)
    },
    [closeMenu, normalizedValue, onCommit],
  )

  const handleSearchKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.nativeEvent.isComposing) return
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const count = filteredOptions.length
        if (!count) return
        const step = event.key === 'ArrowDown' ? 1 : -1
        setActiveIndex(index => (index + step + count) % count)
        return
      }

      if (event.key === 'Enter') {
        event.preventDefault()
        if (activeOption) commitFontFamily(activeOption.value)
      }
    },
    [activeOption, commitFontFamily, filteredOptions.length],
  )

  const handleToggleMenu = useCallback(() => {
    setSearchValue('')
    setIsOpen(prev => !prev)
  }, [])

  const currentValue = normalizedValue || defaultLabel

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape bubbles from the focusable trigger and search within this composite.
    <div
      className='ylc-font-combobox ylc-action-fill'
      ref={rootRef}
      data-ylc-font-combobox='true'
      onKeyDown={event => {
        if (!isOpen || event.defaultPrevented || event.nativeEvent.isComposing || event.key !== 'Escape') return
        event.preventDefault()
        event.stopPropagation()
        closeMenu(true)
      }}
      onBlur={event => {
        if (!isOpen) return
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
        closeMenu()
      }}
    >
      <button
        ref={triggerRef}
        type='button'
        className='ylc-font-combobox-trigger ylc-action-fill ylc-theme-focus-ring'
        onClick={handleToggleMenu}
        aria-label={`${t('content.setting.fontFamily')} ${currentValue}`}
        aria-haspopup='listbox'
        aria-expanded={isOpen && hasSuggestions}
        aria-controls={isOpen && hasSuggestions ? listboxId : undefined}
        data-ylc-font-combobox-trigger='true'
      >
        <span
          className='ylc-font-combobox-trigger-text'
          style={normalizedValue ? { fontFamily: toFontFamilyStyleValue(normalizedValue) } : undefined}
        >
          {currentValue}
        </span>
      </button>

      {isOpen && (
        <div ref={menuRef} className='ylc-font-combobox-menu ylc-theme-shadow-md' data-ylc-font-combobox-menu='true'>
          <label className='ylc-font-combobox-query'>
            <TbSearch size={17} />
            <input
              ref={searchInputRef}
              className='ylc-font-combobox-search'
              type='search'
              autoComplete='off'
              spellCheck={false}
              value={searchValue}
              onChange={event => setSearchValue(event.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={t('content.setting.fontSearchHint')}
              role='combobox'
              aria-expanded={isOpen && hasSuggestions}
              aria-autocomplete='list'
              aria-controls={hasSuggestions ? listboxId : undefined}
              aria-activedescendant={activeOptionId}
              aria-label={t('content.setting.fontSearch')}
              data-ylc-font-combobox-search='true'
              data-testid='font-family-search'
            />
            {searchValue && (
              <bdi dir='ltr' className='ylc-font-combobox-count' aria-hidden='true'>
                {filteredOptions.length} / {ALLOWED_FONT_FAMILIES.length + 1}
              </bdi>
            )}
          </label>
          <span aria-live='polite' className='ylc-visually-hidden'>
            {formatMessage(t('content.aria.fontsFound'), { count: filteredOptions.length })}
          </span>
          {hasSuggestions ? (
            <div
              ref={optionsRef}
              className='ylc-font-combobox-options'
              role='listbox'
              aria-label={t('content.setting.fontFamily')}
              tabIndex={-1}
              id={listboxId}
            >
              {filteredOptions.map((option, index) => {
                const isSelected = option.value === normalizedValue
                const isActive = index === activeIndex
                return (
                  <button
                    key={option.value || '__default'}
                    ref={isActive ? activeOptionRef : undefined}
                    id={optionId(option.row)}
                    type='button'
                    role='option'
                    tabIndex={-1}
                    aria-selected={isSelected}
                    className={cn(
                      'ylc-font-combobox-option ylc-theme-focus-ring-soft',
                      !option.preferred && filteredOptions[index - 1]?.preferred && 'ylc-font-combobox-option-divider',
                      isActive && 'ylc-font-combobox-option-active',
                      isSelected && 'ylc-font-combobox-option-selected',
                    )}
                    onMouseMove={() => setActiveIndex(index)}
                    onClick={() => commitFontFamily(option.value)}
                  >
                    <span
                      aria-hidden='true'
                      className={option.value ? 'ylc-font-sample' : 'ylc-font-sample-default'}
                      data-sample={option.sample}
                      style={option.value ? { maskPosition: option.maskPosition, maskSize: `${sampleColumns * 100}% auto` } : undefined}
                    />
                    <span className='ylc-font-combobox-option-label'>{option.label}</span>
                    {isSelected && <TbCheck size={16} aria-hidden='true' />}
                  </button>
                )
              })}
            </div>
          ) : (
            <div className='ylc-font-combobox-empty ylc-theme-text-muted'>{t('content.setting.fontNotFound')}</div>
          )}
        </div>
      )}
    </div>
  )
}
