import { expect, it } from 'vitest'
import { hsvaToRgba, pickerHsl, rgbaToHsva } from './colorUtils'

it('rounds the final channels without snapping intermediate hue and saturation', () => {
  const color = { r: 31, g: 129, b: 212, a: 0.64 }
  const hsva = rgbaToHsva(color)
  expect(hsvaToRgba(hsva)).toEqual(color)
  expect(hsvaToRgba({ ...hsva, s: hsva.s + 5 })).toEqual({ r: 20, g: 124, b: 212, a: 0.64 })
  expect(pickerHsl(hsva)).toBe('208 74% 48%')
})

it('keeps brightness and alpha at both ends of the gray scale', () => {
  const black = { r: 0, g: 0, b: 0, a: 0 }
  const white = { r: 255, g: 255, b: 255, a: 1 }
  expect(pickerHsl(rgbaToHsva(black))).toBe('0 0% 0%')
  expect(pickerHsl(rgbaToHsva(white))).toBe('0 0% 100%')
  expect(hsvaToRgba(rgbaToHsva(black))).toEqual(black)
  expect(hsvaToRgba(rgbaToHsva(white))).toEqual(white)
})

it('uses the same red at both ends of the hue track and saves alpha in hundredths', () => {
  const red = { s: 100, v: 100, a: 0.385 }
  expect(hsvaToRgba({ ...red, h: 0 })).toEqual({ r: 255, g: 0, b: 0, a: 0.39 })
  expect(hsvaToRgba({ ...red, h: 360 })).toEqual({ r: 255, g: 0, b: 0, a: 0.39 })
})
