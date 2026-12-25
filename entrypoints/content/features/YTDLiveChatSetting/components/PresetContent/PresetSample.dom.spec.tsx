import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_CHAT_SETTINGS } from '@/shared/settings/migrateSettings'
import type { ChatProfile } from '@/shared/settings/model'
import { PresetSample } from './PresetSample'

const renderSample = (appearance: Partial<ChatProfile['appearance']> = {}) => {
  const { profile } = DEFAULT_CHAT_SETTINGS
  const { container } = render(<PresetSample profile={{ ...profile, appearance: { ...profile.appearance, ...appearance } }} />)
  const sample = container.querySelector('[data-ylc-preset-sample]')
  if (!sample) throw new Error('Preset sample is missing.')
  const messages = Array.from(sample.querySelectorAll('[data-ylc-preset-sample-message]'), message => {
    const read = (name: string) => Number(message.getAttribute(name))
    return { x: read('x'), y: read('y'), width: read('width'), height: read('height') }
  })
  return { sample, messages }
}

describe('PresetSample', () => {
  it('paints the saved background and text colors without reaching assistive technology', () => {
    const { sample, messages } = renderSample({
      backgroundColor: { r: 10, g: 20, b: 30, a: 0.5 },
      fontColor: { r: 240, g: 230, b: 220, a: 0.9 },
    })

    expect(sample).toHaveAttribute('aria-hidden', 'true')
    expect(sample).toHaveTextContent('')
    expect(sample.querySelector('.ylc-preset-sample-panel')).toHaveStyle({ backgroundColor: 'rgba(10, 20, 30, 0.5)' })
    expect(sample.querySelector('svg')).toHaveAttribute('fill', 'rgba(240, 230, 220, 0.9)')
    expect(messages).toHaveLength(3)
  })

  it.each([
    { showUserIcon: true, showUserName: true, avatars: 3, names: 3 },
    { showUserIcon: true, showUserName: false, avatars: 3, names: 0 },
    { showUserIcon: false, showUserName: true, avatars: 0, names: 3 },
    { showUserIcon: false, showUserName: false, avatars: 0, names: 0 },
  ])('shows $avatars avatars and $names names for icon=$showUserIcon name=$showUserName', ({ avatars, names, ...identity }) => {
    const { sample } = renderSample(identity)

    expect(sample.querySelectorAll('circle')).toHaveLength(avatars)
    expect(sample.querySelectorAll('rect:not([data-ylc-preset-sample-message])')).toHaveLength(names)
  })

  it('reflects text size and message spacing', () => {
    const [firstSmall, secondSmall] = renderSample({ fontSize: 10, spacing: 0 }).messages
    const [firstLarge] = renderSample({ fontSize: 24, spacing: 0 }).messages
    const [firstSpaced, secondSpaced] = renderSample({ fontSize: 10, spacing: 8 }).messages
    if (!firstSmall || !secondSmall || !firstLarge || !firstSpaced || !secondSpaced) throw new Error('Sample messages are missing.')

    expect(firstLarge.height).toBeGreaterThan(firstSmall.height)
    expect(secondSpaced.y - firstSpaced.y).toBeGreaterThan(secondSmall.y - firstSmall.y)
  })

  it.each([
    { fontSize: 10, spacing: 0 },
    { fontSize: 40, spacing: 0 },
    { fontSize: 10, spacing: 40 },
    { fontSize: 40, spacing: 40 },
  ])('keeps every message inside the sample at $fontSize px text and $spacing px spacing', size => {
    const { messages } = renderSample({ ...size, showUserIcon: true, showUserName: true })

    for (const message of messages) {
      expect(message.x).toBeGreaterThanOrEqual(0)
      expect(message.y).toBeGreaterThanOrEqual(0)
      expect(message.width).toBeGreaterThan(0)
      expect(message.x + message.width).toBeLessThanOrEqual(44)
      expect(message.y + message.height).toBeLessThanOrEqual(34)
    }
  })
})
