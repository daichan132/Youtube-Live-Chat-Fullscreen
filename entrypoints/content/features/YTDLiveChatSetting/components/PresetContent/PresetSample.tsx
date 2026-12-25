import type { ChatProfile, RGBA } from '@/shared/settings/model'
import { getPreviewBorderColor } from '../YLCChangeItems/colorUtils'

const WIDTH = 48
const HEIGHT = 36
const PADDING = 6
const MESSAGE_WIDTHS = [20, 28, 16]

const toCssColor = ({ r, g, b, a }: RGBA) => `rgba(${r}, ${g}, ${b}, ${a})`

/**
 * Three miniature messages in a preset's own colors, text size, spacing and identity settings,
 * so presets can be told apart before one is applied. The row's name and buttons already say
 * everything assistive technology needs, so the sample stays decorative.
 */
export const PresetSample = ({ profile }: { profile: ChatProfile }) => {
  const { backgroundColor, fontColor, fontSize, spacing, showUserIcon, showUserName } = profile.appearance
  // The upper bounds keep every message inside the sample at the largest text size and spacing.
  const line = Math.min(Math.max(fontSize / 5, 2), 5)
  const gap = Math.min(2.5 + spacing * 0.35, 5.5)
  const top = (HEIGHT - MESSAGE_WIDTHS.length * line - (MESSAGE_WIDTHS.length - 1) * gap) / 2
  const nameStart = PADDING + (showUserIcon ? line + 3.4 : 0)
  const messageStart = nameStart + (showUserName ? 9 : 0)

  return (
    <span aria-hidden='true' data-ylc-preset-sample className='ylc-preset-sample'>
      <span
        className='ylc-color-swatch-fill'
        style={{ backgroundColor: toCssColor(backgroundColor), borderColor: getPreviewBorderColor(backgroundColor) }}
      />
      <svg
        aria-hidden='true'
        className='ylc-preset-sample-chat'
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        fill={toCssColor(fontColor)}
      >
        {MESSAGE_WIDTHS.map((messageWidth, index) => {
          const y = top + index * (line + gap)
          return (
            <g key={messageWidth}>
              {showUserIcon ? <circle cx={PADDING + line / 2 + 0.6} cy={y + line / 2} r={line / 2 + 0.6} opacity={0.55} /> : null}
              {showUserName ? <rect x={nameStart} y={y} width={7} height={line} rx={line / 2} opacity={0.55} /> : null}
              <rect
                x={messageStart}
                y={y}
                width={Math.min(messageWidth, WIDTH - PADDING - messageStart)}
                height={line}
                rx={line / 2}
                data-ylc-preset-sample-message
              />
            </g>
          )
        })}
      </svg>
    </span>
  )
}
