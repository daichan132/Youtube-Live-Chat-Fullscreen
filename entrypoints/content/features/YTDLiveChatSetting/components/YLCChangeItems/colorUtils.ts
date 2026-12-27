import type { RGBA } from '@/shared/settings/model'

// Hue uses degrees, saturation and brightness use percentages, and alpha runs from 0 to 1.
export type HSVA = { h: number; s: number; v: number; a: number }

export const rgbaToHsva = ({ r, g, b, a }: RGBA): HSVA => {
  const max = Math.max(r, g, b)
  const range = max - Math.min(r, g, b)
  const v = (max / 255) * 100
  if (!range) return { h: 0, s: 0, v, a }

  const sector = max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range
  return { h: 60 * (sector < 0 ? sector + 6 : sector), s: (range / max) * 100, v, a }
}

export const hsvaToRgba = ({ h, s, v, a }: HSVA): RGBA => {
  const hue = (h / 360) * 6
  const sector = Math.floor(hue)
  const progress = hue - sector
  const brightness = v / 100
  const saturation = s / 100
  // Each channel follows the same six-sector hue wheel, shifted by 120 degrees.
  const channel = (offset: number) => {
    switch ((sector + offset) % 6) {
      case 1:
        return Math.round(brightness * (1 - saturation * progress) * 255)
      case 2:
      case 3:
        return Math.round(brightness * (1 - saturation) * 255)
      case 4:
        return Math.round(brightness * (1 - saturation * (1 - progress)) * 255)
      default:
        return Math.round(brightness * 255)
    }
  }
  return { r: channel(0), g: channel(4), b: channel(2), a: Math.round(a * 100) / 100 }
}

// The swatches and alpha gradient use whole HSL units. Keep that rounding out of stored colors.
export const pickerHsl = ({ h, s, v }: HSVA): string => {
  const lightness = ((200 - s) * v) / 200
  const saturation = lightness === 0 || lightness === 100 ? 0 : (v - lightness) / Math.min(lightness, 100 - lightness)
  return `${Math.round(h)} ${Math.round(saturation * 100)}% ${Math.round(lightness)}%`
}

const toHexComponent = (value: number) =>
  Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0')

export const formatColorValue = (rgba: RGBA): string => {
  const hex = `#${toHexComponent(rgba.r)}${toHexComponent(rgba.g)}${toHexComponent(rgba.b)}`.toUpperCase()
  const alpha = rgba.a
  return alpha >= 1 ? hex : `${hex} · ${Math.round(alpha * 100)}%`
}

export const getPreviewBorderColor = (rgba: RGBA) => {
  const alpha = rgba.a
  const luminance = (0.2126 * rgba.r + 0.7152 * rgba.g + 0.0722 * rgba.b) / 255

  if (alpha < 0.35) {
    return 'var(--ylc-preview-border-muted)'
  }

  return luminance > 0.82 ? 'var(--ylc-preview-border-strong)' : 'var(--ylc-preview-border-soft)'
}
