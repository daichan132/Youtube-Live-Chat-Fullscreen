import { getYouTubeMoviePlayer, getYouTubePlayerVideoId, readYouTubePlayerVideoData } from '../platform/youtube/playerVideoData'
import { nativeChatIframeProbe, queryAllProbes, watchSurfaceProbe } from '../platform/youtube/selectorCatalog'
import { getYouTubeContentSurface, type YouTubeContentSurface } from '../platform/youtube/youtubeSurface'

export const getVideoIdFromUrl = () => getYouTubeContentSurface(window.location.href)?.videoId ?? null

export const getVideoIdFromHref = (href: string | null | undefined) => {
  if (!href) return null
  try {
    return new URL(href, window.location.origin).searchParams.get('v')
  } catch {
    return null
  }
}

const addCandidate = (candidates: Set<string>, videoId: string | null | undefined) => {
  if (videoId) candidates.add(videoId)
}

type VideoSources = { playerVideoId: string | null; iframes: readonly HTMLIFrameElement[] }

const readVideoSources = (): VideoSources => {
  const player = getYouTubeMoviePlayer()
  return {
    playerVideoId: getYouTubePlayerVideoId(player, readYouTubePlayerVideoData(player)),
    iframes: queryAllProbes<HTMLIFrameElement>(document, nativeChatIframeProbe).elements,
  }
}

/** Reuse the current observation's candidates only while resolving that observation. */
export const resolveYouTubeVideoId = (surface: YouTubeContentSurface | null, sources?: VideoSources) => {
  if (surface?.route !== 'live' || surface.videoId !== null) return surface?.videoId ?? null
  const { playerVideoId, iframes } = sources ?? readVideoSources()
  const candidates = new Set<string>()
  addCandidate(candidates, playerVideoId)

  for (const watchElement of queryAllProbes<HTMLElement>(document, watchSurfaceProbe).elements) {
    addCandidate(candidates, watchElement.getAttribute('video-id'))
  }

  for (const iframe of iframes) {
    if (iframe.dataset.ylcChat === 'true') continue
    try {
      addCandidate(candidates, getVideoIdFromHref(iframe.contentDocument?.location?.href))
    } catch {
      // Cross-origin access can fail; src remains available as a fallback.
    }
    addCandidate(candidates, getVideoIdFromHref(iframe.getAttribute('src') ?? iframe.src))
  }

  return candidates.size === 1 ? (candidates.values().next().value ?? null) : null
}

export const getCurrentYouTubeVideoId = () => resolveYouTubeVideoId(getYouTubeContentSurface(window.location.href))
