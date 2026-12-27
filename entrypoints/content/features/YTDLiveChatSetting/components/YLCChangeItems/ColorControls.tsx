import { type PointerEvent, useLayoutEffect, useRef, useState } from 'react'
import { areRGBAEqual } from '@/shared/settings/equality'
import type { RGBA } from '@/shared/settings/model'
import { type HSVA, hsvaToRgba, pickerHsl, rgbaToHsva } from './colorUtils'

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value))
const axisMax = { Color: 100, Hue: 360, Alpha: 1 }

type ColorSliderProps = {
  label: keyof typeof axisMax
  x: number
  y?: number
  valueText?: string
  fill: string
  onMove: (x: number, y: number) => void
}

const ColorSlider = ({ label, x, y = 50, valueText, fill, onMove }: ColorSliderProps) => {
  const plane = label === 'Color'
  const max = axisMax[label]
  const ariaScale = label === 'Alpha' ? 100 : 1
  const moveToPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    if (!box.width || !box.height) return
    // Mouse input previously used integer CSS pixels. Touch positions can be fractional.
    const coordinate = (n: number) => (event.pointerType === 'mouse' ? Math.floor(n) : n)
    const left = (coordinate(event.clientX) - box.left) / box.width
    const top = (coordinate(event.clientY) - box.top) / box.height
    onMove(clamp(left * max, max), clamp(top * 100, 100))
  }

  return (
    <div
      className='ylc-color-axis'
      role='slider'
      tabIndex={0}
      aria-label={label}
      aria-valuemin={plane ? undefined : 0}
      aria-valuemax={plane ? undefined : max * ariaScale}
      aria-valuenow={Math.round(x * ariaScale)}
      aria-valuetext={valueText}
      onKeyDown={event => {
        const dx = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
        const dy = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
        if (!dx && !dy) return
        event.preventDefault()
        if (dx || plane) onMove(clamp(x + dx * (max / 20), max), clamp(y + dy * 5, 100))
      }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return
        event.currentTarget.focus({ preventScroll: true })
        event.currentTarget.setPointerCapture(event.pointerId)
        moveToPointer(event)
      }}
      onPointerMove={event => {
        if (event.isPrimary && event.currentTarget.hasPointerCapture(event.pointerId)) moveToPointer(event)
      }}
    >
      <div className='ylc-color-thumb' style={{ left: `${(x / max) * 100}%`, top: `${y}%` }}>
        <div className='ylc-color-thumb-fill' style={{ backgroundColor: fill }} />
      </div>
    </div>
  )
}

type ColorControlsProps = { color: RGBA; onChange: (next: RGBA) => void }

export const ColorControls = ({ color, onChange }: ColorControlsProps) => {
  const [hsva, setHsva] = useState(() => rgbaToHsva(color))
  const lastColor = useRef(color)

  // A round trip through RGBA loses the hue at zero saturation and the saturation at black.
  // Reset the controls only for an external change, such as Undo.
  useLayoutEffect(() => {
    if (areRGBAEqual(color, lastColor.current)) return
    lastColor.current = color
    setHsva(rgbaToHsva(color))
  }, [color])

  const update = (next: HSVA) => {
    setHsva(next)
    const rgba = hsvaToRgba(next)
    if (areRGBAEqual(lastColor.current, rgba)) return
    lastColor.current = rgba
    onChange(rgba)
  }

  const { h, s, v, a } = hsva
  const hue = `hsl(${Math.round(h)} 100% 50%)`
  const hsl = pickerHsl(hsva)
  const opacity = Math.round(a * 100)
  return (
    <div className='ylc-color-controls' lang='en' dir='ltr'>
      <div className='ylc-color-plane' style={{ backgroundColor: hue }}>
        <ColorSlider
          label='Color'
          x={s}
          y={100 - v}
          valueText={`Saturation ${Math.round(s)}%, Brightness ${Math.round(v)}%`}
          fill={`hsl(${hsl})`}
          onMove={(x, y) => update({ ...hsva, s: x, v: 100 - y })}
        />
      </div>
      <div className='ylc-color-hue'>
        <ColorSlider label='Hue' x={h} fill={hue} onMove={x => update({ ...hsva, h: x })} />
      </div>
      <span className='ylc-color-reading' aria-hidden='true'>
        {Math.round(h)}°
      </span>
      <div className='ylc-color-alpha'>
        <div className='ylc-color-alpha-gradient' style={{ backgroundImage: `linear-gradient(90deg, hsl(${hsl} / 0), hsl(${hsl}))` }} />
        <ColorSlider
          label='Alpha'
          x={a}
          valueText={`${opacity}%`}
          fill={`hsl(${hsl} / ${opacity / 100})`}
          onMove={x => update({ ...hsva, a: x })}
        />
      </div>
      <span className='ylc-color-reading' aria-hidden='true'>
        {opacity}%
      </span>
    </div>
  )
}
