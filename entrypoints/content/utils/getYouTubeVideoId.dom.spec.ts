import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getCurrentYouTubeVideoId } from './getYouTubeVideoId'

const setLocation = (path: string) => {
  const base = window.location.origin
  window.history.pushState({}, '', `${base}${path}`)
}

const createChannelLiveSignals = (videoId: string) => {
  const moviePlayer = document.createElement('div') as HTMLElement & {
    getVideoData?: () => { video_id: string }
  }
  moviePlayer.id = 'movie_player'
  moviePlayer.getVideoData = () => ({ video_id: videoId })

  const watchFlexy = document.createElement('ytd-watch-flexy')
  watchFlexy.setAttribute('video-id', videoId)

  const chatHost = document.createElement('ytd-live-chat-frame')
  const iframe = document.createElement('iframe')
  iframe.id = 'chatframe'
  iframe.className = 'ytd-live-chat-frame'
  iframe.src = `https://www.youtube.com/live_chat?v=${videoId}`
  chatHost.appendChild(iframe)
  document.body.append(moviePlayer, watchFlexy, chatHost)

  return { iframe, moviePlayer, watchFlexy }
}

beforeEach(() => {
  document.body.innerHTML = ''
  setLocation('/watch?v=initial')
})

describe('getCurrentYouTubeVideoId', () => {
  it.each([
    ['/watch?v=urlVideo1', 'urlVideo1'],
    ['/live/urlLive2', 'urlLive2'],
    ['/watch', null],
    ['/channel/someChannel', null],
  ])('uses the URL alone outside channel live pages: %s', (path, expected) => {
    const { moviePlayer } = createChannelLiveSignals('stale-dom-id')
    const getVideoData = vi.fn(() => ({ video_id: 'stale-dom-id' }))
    moviePlayer.getVideoData = getVideoData
    setLocation(path)
    expect(getCurrentYouTubeVideoId()).toBe(expected)
    expect(getVideoData).not.toHaveBeenCalled()
  })

  it.each(['/@lofi/live', '/channel/UC123/live', '/c/lofi/live', '/user/lofi/live'])(
    'resolves matching current-page signals on channel live entry %s',
    path => {
      createChannelLiveSignals('channel-live-video')
      setLocation(path)

      expect(getCurrentYouTubeVideoId()).toBe('channel-live-video')
    },
  )

  it('returns null when channel live current-page signals conflict', () => {
    const { watchFlexy } = createChannelLiveSignals('video-a')
    watchFlexy.setAttribute('video-id', 'video-b')
    setLocation('/@lofi/live')

    expect(getCurrentYouTubeVideoId()).toBeNull()
  })

  it('tracks a video switch within the same channel live entry', () => {
    let playerVideoId = 'video-a'
    const { iframe, moviePlayer, watchFlexy } = createChannelLiveSignals(playerVideoId)
    moviePlayer.getVideoData = () => ({ video_id: playerVideoId })
    setLocation('/@lofi/live')

    expect(getCurrentYouTubeVideoId()).toBe('video-a')

    playerVideoId = 'video-b'
    watchFlexy.setAttribute('video-id', 'video-b')
    iframe.src = 'https://www.youtube.com/live_chat?v=video-b'

    expect(getCurrentYouTubeVideoId()).toBe('video-b')
  })

  it('ignores a stale extension-attached iframe when a channel live entry switches video', () => {
    let playerVideoId = 'video-a'
    const { iframe: borrowedIframe, moviePlayer, watchFlexy } = createChannelLiveSignals(playerVideoId)
    moviePlayer.getVideoData = () => ({ video_id: playerVideoId })
    borrowedIframe.setAttribute('data-ylc-chat', 'true')
    setLocation('/@lofi/live')

    expect(getCurrentYouTubeVideoId()).toBe('video-a')

    playerVideoId = 'video-b'
    watchFlexy.setAttribute('video-id', 'video-b')
    const nextHost = document.createElement('ytd-live-chat-frame')
    const nextIframe = document.createElement('iframe')
    nextIframe.className = 'ytd-live-chat-frame'
    nextIframe.src = 'https://www.youtube.com/live_chat?v=video-b'
    nextHost.appendChild(nextIframe)
    document.body.appendChild(nextHost)

    expect(getCurrentYouTubeVideoId()).toBe('video-b')
  })

  it('ignores a player API exception while resolving channel live signals', () => {
    const { moviePlayer } = createChannelLiveSignals('channel-live-video')
    moviePlayer.getVideoData = () => {
      throw new Error('player replacement in progress')
    }
    setLocation('/@lofi/live')

    expect(getCurrentYouTubeVideoId()).toBe('channel-live-video')
  })
})
