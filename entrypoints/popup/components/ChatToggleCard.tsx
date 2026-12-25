import { useT } from '@/shared/i18n/react'
import { YTDLiveChatSwitch } from './YTDLiveChatSwitch'

const MESSAGES = [
  { y: 18, avatar: '#9e9bf1', width: 20 },
  { y: 31.5, avatar: '#fefdfa', width: 14 },
  { y: 45, avatar: '#9e9bf1', width: 18 },
]

/** A player with the chat over it: what the switch beside it shows and hides. */
const PlayerPicture = () => (
  <svg aria-hidden='true' viewBox='0 0 120 68' className='ylc-chat-picture'>
    <rect width='120' height='68' fill='#112366' />
    <path d='M62 0h38L58 58 14 50z' fill='#4771c8' />
    <g className='ylc-chat-picture-panel'>
      <rect x='70' y='8' width='42' height='47' rx='5' fill='#0c1845' fillOpacity='0.92' />
      {MESSAGES.map(({ y, avatar, width }) => (
        <g key={y}>
          <circle cx='78.5' cy={y} r='3.6' fill={avatar} />
          <rect x='85.5' y={y - 1.3} width={width} height='2.6' rx='1.3' fill='#fefdfa' />
        </g>
      ))}
    </g>
    <rect y='64' width='120' height='4' fill='#ffffff' fillOpacity='0.22' />
    <rect y='64' width='36' height='4' fill='#fd4b4e' />
  </svg>
)

/** The one thing most people open the popup for. The whole card is the switch's label. */
export const ChatToggleCard = () => {
  const t = useT()
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the switch component renders the <input> this label wraps
    <label className='ylc-chat-card'>
      <PlayerPicture />
      <span className='ylc-chat-card-title'>{t('popup.showChatOnFullscreen')}</span>
      <YTDLiveChatSwitch />
    </label>
  )
}
