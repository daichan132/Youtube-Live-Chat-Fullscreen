import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SettingColorPicker } from './SettingColorPicker'

describe('SettingColorPicker', () => {
  it('describes the current color and isolates technical values in a right-to-left field', () => {
    const { getByRole, getByText } = render(
      <div dir='rtl'>
        <SettingColorPicker rgba={{ r: 1, g: 2, b: 3, a: 0.4 }} label='Background color' onChange={vi.fn()} />
      </div>,
    )
    const trigger = getByRole('button', { name: /^Background color/ })
    expect(trigger).toHaveAccessibleDescription('rgba(1, 2, 3, 0.4)')
    expect(getByText('#010203 · 40%').closest('[dir]')).toHaveAttribute('dir', 'ltr')
    expect(document.getElementById(trigger.getAttribute('aria-describedby') ?? '')).toHaveAttribute('dir', 'ltr')
  })

  it('renders the color picker dialog only while open', () => {
    const { getByRole, queryByRole } = render(
      <SettingColorPicker rgba={{ r: 1, g: 2, b: 3, a: 0.4 }} label='Background color' onChange={vi.fn()} />,
    )

    const trigger = getByRole('button', { name: /^Background color/ })
    expect(queryByRole('dialog')).toBeNull()
    expect(trigger).not.toHaveAttribute('aria-controls')

    fireEvent.click(trigger)
    const dialog = getByRole('dialog', { name: 'content.aria.colorPicker' })
    expect(dialog).toHaveClass('ylc-theme-popover')
    expect(dialog).toHaveAccessibleDescription('Background color')
    expect(dialog.id).not.toBe('')
    expect(trigger).toHaveAttribute('aria-controls', dialog.id)
    const hue = getByRole('slider', { name: 'Hue' })
    expect(hue.closest('[lang]')).toHaveAttribute('lang', 'en')
    expect(hue.closest('[dir]')).toHaveAttribute('dir', 'ltr')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(queryByRole('dialog')).toBeNull()
    expect(trigger).not.toHaveAttribute('aria-controls')
  })

  it('ends the interaction once when Escape closes the picker', () => {
    const onInteractionEnd = vi.fn()
    const { getByRole, queryByRole } = render(
      <SettingColorPicker
        rgba={{ r: 1, g: 2, b: 3, a: 0.4 }}
        label='Background color'
        onChange={vi.fn()}
        onInteractionEnd={onInteractionEnd}
      />,
    )

    fireEvent.click(getByRole('button', { name: /^Background color/ }))
    fireEvent.keyDown(getByRole('slider', { name: 'Hue' }), { key: 'Escape' })

    expect(queryByRole('dialog')).not.toBeInTheDocument()
    expect(onInteractionEnd).toHaveBeenCalledOnce()
  })

  it('closes the dialog on outside click', () => {
    const { getByRole, queryByRole } = render(
      <div>
        <SettingColorPicker rgba={{ r: 1, g: 2, b: 3, a: 0.4 }} label='Background color' onChange={vi.fn()} />
        <button type='button'>Outside</button>
      </div>,
    )

    fireEvent.click(getByRole('button', { name: /^Background color/ }))
    expect(getByRole('dialog', { name: 'content.aria.colorPicker' })).not.toBeNull()

    fireEvent.mouseDown(getByRole('button', { name: 'Outside' }))
    expect(queryByRole('dialog')).toBeNull()
  })

  it('keeps the selected hue and saturation at black until brightness increases', () => {
    const onChange = vi.fn()
    const view = render(<SettingColorPicker rgba={{ r: 0, g: 0, b: 0, a: 0.6 }} label='Text' onChange={onChange} />)
    fireEvent.click(view.getByRole('button', { name: /^Text/ }))
    const hue = view.getByRole('slider', { name: 'Hue' })
    const plane = view.getByRole('slider', { name: 'Color' })
    fireEvent.keyDown(hue, { key: 'ArrowRight' })
    fireEvent.keyDown(plane, { key: 'ArrowRight' })
    expect(hue).toHaveAttribute('aria-valuenow', '18')
    expect(plane).toHaveAttribute('aria-valuetext', 'Saturation 5%, Brightness 0%')
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.keyDown(plane, { key: 'ArrowUp' })
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ r: 13, g: 12, b: 12, a: 0.6 })
  })

  it('keeps the red endpoint on the right through a preview and accepts an external replacement', () => {
    const onChange = vi.fn()
    const picker = (r: number, g: number, b: number) => <SettingColorPicker rgba={{ r, g, b, a: 1 }} label='Text' onChange={onChange} />
    const view = render(picker(255, 0, 0))
    fireEvent.click(view.getByRole('button', { name: /^Text/ }))
    const hue = view.getByRole('slider', { name: 'Hue' })
    for (let i = 0; i < 21; i++) fireEvent.keyDown(hue, { key: 'ArrowRight' })
    expect(onChange).toHaveBeenNthCalledWith(1, { r: 255, g: 77, b: 0, a: 1 })
    expect(onChange).toHaveBeenCalledTimes(20)
    expect(onChange).toHaveBeenLastCalledWith({ r: 255, g: 0, b: 0, a: 1 })
    view.rerender(picker(255, 0, 0))
    expect(hue).toHaveAttribute('aria-valuenow', '360')
    view.rerender(picker(0, 255, 0))
    expect(hue).toHaveAttribute('aria-valuenow', '120')
    expect(onChange).toHaveBeenCalledTimes(20)
  })

  it('ends a drag only once, even when cancellation is followed by lost capture', () => {
    const start = vi.fn()
    const end = vi.fn()
    const view = render(
      <SettingColorPicker
        rgba={{ r: 0, g: 0, b: 0, a: 1 }}
        label='Text'
        onChange={vi.fn()}
        onInteractionStart={start}
        onInteractionEnd={end}
      />,
    )
    fireEvent.click(view.getByRole('button', { name: /^Text/ }))
    const alpha = view.getByRole('slider', { name: 'Alpha' })
    vi.spyOn(alpha, 'setPointerCapture').mockImplementation(() => {})
    const touch = { pointerId: 3, pointerType: 'touch', button: 0, isPrimary: true }
    fireEvent.pointerDown(alpha, touch)
    fireEvent.pointerDown(alpha, { ...touch, pointerId: 4, isPrimary: false })
    fireEvent.pointerUp(alpha, { ...touch, pointerId: 4, isPrimary: false })
    expect(start).toHaveBeenCalledOnce()
    expect(end).not.toHaveBeenCalled()
    fireEvent.pointerCancel(alpha, touch)
    fireEvent.lostPointerCapture(alpha, touch)
    expect(end).toHaveBeenCalledOnce()
  })
})
