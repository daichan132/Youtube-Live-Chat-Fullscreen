// A replay can only borrow YouTube's own iframe. Keep the DOM target and
// the managed URL out of decisions and runtime plans.
export type AvailableDecision = { kind: 'available'; videoId: string } & (
  | { ownership: 'borrowed'; mode: 'live' | 'archive' }
  | { ownership: 'managed'; mode: 'live' }
)

export type OverlayInteractionState = 'idle' | 'hovering-chat' | 'hovering-controls' | 'dragging' | 'resizing' | 'settings-open'
