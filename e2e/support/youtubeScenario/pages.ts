/** The ways to a live stream. The address of a channel stays the same from one stream to the next. */
type Address = 'watch' | 'direct-live' | 'channel-live' | 'legacy-channel-live'

/** YouTube's own chat beside the video. */
type NativeChat = {
  state: 'absent' | 'playable' | 'unavailable'
  /** YouTube's button that shows and hides the chat, below it. */
  showHideControl?: boolean
  /** Styles that YouTube wrote on the iframe, and elements around it: the iframe has to come back to exactly this. */
  inlineStyle?: string
  slot?: { beforeId: string; afterId: string }
  /** `false` where YouTube does not say which video the chat belongs to. */
  hostVideoId?: boolean
  /** The iframe still has the address of the chat of this other video. */
  continuationVideoId?: string
  /** YouTube opened the chat in the iframe without writing its address there. */
  navigateWithoutSrc?: boolean
  /** The chat asks for YouTube's style sheet. The test has to answer at `/ylc-fixture-native-base.css`. */
  baseStylesheet?: boolean
}

/** What is in a chat besides an empty list of messages. */
export type ChatContent =
  /** The panels, menus and forms of YouTube whose colors the extension follows, or leaves alone. */
  | 'appearance'
  /** The button for gifts, beside the message box. */
  | 'gifts'
  /** A note where the message box would be. */
  | 'subscribers-only'
  /** A message box, the menu for supporting the channel, and simple purchases behind it. */
  | 'purchases'
  /** Super Chat, Super Stickers and memberships with all the parts that YouTube gives them. */
  | 'standard-purchases'

export type YouTubePage = {
  id: string
  title: string
  mode: 'live' | 'archive' | 'ordinary'
  address: Address
  native: NativeChat
  chat?: ChatContent
}

/** A live stream whose chat is not open on the page, so the extension loads the chat by itself. */
export const liveStream = (page: Partial<Omit<YouTubePage, 'mode'>> = {}): YouTubePage => ({
  id: 'ylc-live',
  title: 'Live stream',
  address: 'watch',
  native: { state: 'absent' },
  ...page,
  mode: 'live',
})

/** A finished stream with its replay chat open on the page, which the extension borrows. */
export const replay = (page: Partial<Pick<YouTubePage, 'id' | 'title' | 'native'>> = {}): YouTubePage => ({
  id: 'ylc-replay',
  title: 'Replay',
  native: { state: 'playable' },
  ...page,
  address: 'watch',
  mode: 'archive',
})

/** An ordinary video, which has no chat at all. */
export const videoWithoutChat = (): YouTubePage => ({
  id: 'ylc-no-chat',
  title: 'Video without a chat',
  address: 'watch',
  native: { state: 'absent' },
  mode: 'ordinary',
})
