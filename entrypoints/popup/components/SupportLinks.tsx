import { FaChrome, FaFirefox, FaGithub, TbHeart } from '@/shared/components/icons'
import { useT } from '@/shared/i18n/react'

/** A line may otherwise end at the hyphen inside "Ko-fi". */
const keepNameWhole = (label: string) =>
  label.split(/(Ko-fi)/).map(part =>
    part === 'Ko-fi' ? (
      <span key={part} className='whitespace-nowrap'>
        {part}
      </span>
    ) : (
      part
    ),
  )

export const SupportLinks = () => {
  const t = useT()
  const firefox = import.meta.env.FIREFOX
  const StoreIcon = firefox ? FaFirefox : FaChrome
  const storeUrl = firefox
    ? 'https://addons.mozilla.org/firefox/addon/youtube-live-chat-fullscreen/'
    : 'https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd/reviews'
  const OtherIcon = firefox ? FaChrome : FaFirefox
  const otherUrl = firefox
    ? 'https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd'
    : 'https://addons.mozilla.org/firefox/addon/youtube-live-chat-fullscreen/'
  return (
    <section className='ylc-support' aria-label={t('popup.supportTitle')}>
      <div className='ylc-support-heading'>{t('popup.supportTitle')}</div>
      <p className='ylc-support-message'>{t('popup.supportMessage')}</p>
      <div className='ylc-support-actions'>
        <a href={storeUrl} target='_blank' rel='noopener noreferrer' className='ylc-support-action'>
          <StoreIcon size={19} aria-hidden='true' />
          <span>{t('popup.reviewAction')}</span>
        </a>
        <a href={otherUrl} target='_blank' rel='noopener noreferrer' className='ylc-support-action'>
          <OtherIcon size={19} aria-hidden='true' />
          <span>{t(firefox ? 'popup.chromeEdition' : 'popup.firefoxEdition')}</span>
        </a>
        <a
          href='https://github.com/daichan132/Youtube-Live-Chat-Fullscreen'
          target='_blank'
          rel='noopener noreferrer'
          className='ylc-support-action'
        >
          <FaGithub size={19} aria-hidden='true' />
          <span>{t('popup.starAction')}</span>
        </a>
        <a href='https://ko-fi.com/daichan132' target='_blank' rel='noopener noreferrer' className='ylc-support-action'>
          <TbHeart size={19} aria-hidden='true' />
          <span>{keepNameWhole(t('popup.donateAction'))}</span>
        </a>
      </div>
    </section>
  )
}
