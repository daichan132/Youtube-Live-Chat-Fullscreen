export type SelectorProbe = {
  readonly probeId: string
  readonly selectors: readonly string[]
}

export const watchSurfaceProbe = { probeId: 'watch.surface.v1', selectors: ['ytd-watch-flexy', 'ytd-watch-grid'] } as const
export const playerProbe = { probeId: 'player.v1', selectors: ['#movie_player'] } as const
export const rightControlsProbe = { probeId: 'controls.right.v1', selectors: ['.ytp-right-controls'] } as const
export const nativeChatHostProbe = { probeId: 'chat.host.v1', selectors: ['ytd-live-chat-frame'] } as const
export const chatContainerProbe = { probeId: 'chat.container.v1', selectors: ['#chat-container'] } as const
export const secondaryPanelProbe = { probeId: 'watch.secondary.v1', selectors: ['#secondary'] } as const
export const nativeChatOpenSlotProbe = { probeId: 'chat.open-slot.v1', selectors: ['#show-hide-button'] } as const
export const nativeChatPanelToggleProbe = {
  probeId: 'chat.panel-toggle.v1',
  selectors: [...nativeChatOpenSlotProbe.selectors, '#close-button'],
} as const
export const nativeChatSidebarToggleProbe = {
  probeId: 'chat.sidebar-toggle.v1',
  selectors: nativeChatHostProbe.selectors.flatMap(host => nativeChatPanelToggleProbe.selectors.map(toggle => `${host} ${toggle}`)),
} as const
export const nativeChatTriggerProbe = {
  probeId: 'chat.trigger.v1',
  selectors: [...chatContainerProbe.selectors, ...nativeChatHostProbe.selectors, ...nativeChatPanelToggleProbe.selectors],
} as const
export const chatControlMetadataBoundaryProbe = {
  probeId: 'chat.control-metadata-boundary.v1',
  selectors: [...nativeChatHostProbe.selectors, ...rightControlsProbe.selectors, ...playerProbe.selectors, 'body'],
} as const
export const chatTextMessageTag = 'yt-live-chat-text-message-renderer'
const chatMessageInputTag = 'yt-live-chat-message-input-renderer'
const chatRestrictedParticipationTag = 'yt-live-chat-restricted-participation-renderer'

/** Native active state and rendered offer boundaries; never match paid chat messages. */
export const chatPurchaseInputProbe = {
  probeId: 'chat.purchase-input.v1',
  selectors: [chatMessageInputTag, chatRestrictedParticipationTag],
} as const
// Chat chrome uses these same native tags for layout and purchase visibility.
export const chatChromeHeaderSelector = 'yt-live-chat-header-renderer'
export const chatChromeInputPanelId = 'input-panel'
export const chatChromeInputPanelSelector = `#${chatChromeInputPanelId}`
export const chatChromeInputFallbackTags: readonly string[] = [
  chatMessageInputTag,
  chatRestrictedParticipationTag,
  'yt-live-chat-sign-in-prompt-renderer',
]
export const chatChromeInputFallbackSelector = chatChromeInputFallbackTags.join(', ')
export const chatChromeSelector = `${chatChromeHeaderSelector}, ${chatChromeInputPanelSelector}, ${chatChromeInputFallbackSelector}`

export const chatPurchasePanelProbe = {
  probeId: 'chat.purchase-panel.v1',
  selectors: [
    'yt-live-chat-product-picker-panel-view-model',
    'yt-live-chat-message-buy-flow-renderer',
    'yt-live-chat-paid-sticker-panel-renderer',
    'yt-live-chat-super-sticker-preview-renderer',
    'yt-live-chat-super-sticker-pack-renderer',
    'ytd-sponsorships-gift-offer-renderer',
    'ytd-donation-amount-picker-renderer[live-chat]',
    'yt-pdg-gift-collection-view-model',
    'pdp-view-model',
  ],
} as const
export const chatPurchaseLoadingProbe = {
  probeId: 'chat.purchase-loading.v1',
  selectors: ['#panel-pages > #loading.yt-live-chat-renderer'],
} as const

// Detection requires an open picker. Observation also covers closed inputs
// and panels which just lost an attribute such as live-chat.
export const chatPurchasePickerOpenAttribute = 'product-picker-open'
export const chatPurchaseControlSelector = [
  ...chatPurchaseInputProbe.selectors.map(selector => `${selector}[${chatPurchasePickerOpenAttribute}]`),
  ...chatPurchasePanelProbe.selectors,
].join(', ')
const chatPurchaseBoundaries = [...chatPurchaseInputProbe.selectors, ...chatPurchasePanelProbe.selectors]
export const chatPurchaseBoundarySelector = [...chatPurchaseBoundaries, ...chatPurchaseLoadingProbe.selectors].join(', ')
export const chatPurchaseBoundaryTags: ReadonlySet<string> = new Set(
  chatPurchaseBoundaries.flatMap(selector => selector.match(/^[a-z][a-z0-9-]*/)?.[0] ?? []),
)
export const isChatPurchaseBoundary = (element: Element) =>
  chatPurchaseBoundaryTags.has(element.localName) || (element.id === 'loading' && element.matches(chatPurchaseLoadingProbe.selectors[0]))

export const nativeChatIframeProbe = {
  probeId: 'chat.iframe.v2',
  selectors: ['#chatframe', 'ytd-live-chat-frame iframe.ytd-live-chat-frame'],
} as const
// Readiness checks use live tag collections. Keep their names and the selectors
// used for mutation boundaries and diagnostics in sync.
export const chatDocumentTags = {
  renderer: 'yt-live-chat-renderer',
  itemList: 'yt-live-chat-item-list-renderer',
  unavailable: 'yt-live-chat-unavailable-message-renderer',
  status: 'yt-live-chat-message-renderer',
} as const
export const chatRendererProbe = { probeId: 'chat.renderer.v1', selectors: [chatDocumentTags.renderer] } as const
export const chatBaseStylesheetProbe = {
  probeId: 'chat.base-stylesheet.v1',
  selectors: ['link#base-css[rel~="stylesheet"]'],
} as const
export const collapsedPinnedMessageContentProbe = {
  probeId: 'chat.pinned-message-content.v1',
  selectors: [`yt-live-chat-banner-renderer ${chatTextMessageTag}[in-collapsed-banner] #content`],
} as const
export const chatItemListRendererProbe = { probeId: 'chat.item-list.v1', selectors: [chatDocumentTags.itemList] } as const
export const chatMessageScrollerProbe = {
  probeId: 'chat.message-scroller.v1',
  selectors: [`${chatDocumentTags.itemList} #item-scroller`],
} as const
export const chatItemsSelector = `${chatDocumentTags.itemList} #items`
export const chatMessageItemProbe = {
  probeId: 'chat.message-item.v1',
  selectors: [`${chatItemsSelector} > *`],
} as const
export const chatUnavailableMessageProbe = {
  probeId: 'chat.unavailable-message.v1',
  selectors: [chatDocumentTags.unavailable],
} as const
export const chatStatusMessageProbe = { probeId: 'chat.status-message.v1', selectors: [chatDocumentTags.status] } as const
export const fullscreenButtonProbe = { probeId: 'controls.fullscreen.v1', selectors: ['button.ytp-fullscreen-button'] } as const
export const liveTimeDisplayProbe = {
  probeId: 'player.live-time.v1',
  selectors: ['.ytp-time-display.ytp-live'],
} as const
export const liveHeadBadgeProbe = {
  probeId: 'player.live-badge.v1',
  selectors: ['.ytp-live-badge.ytp-live-badge-is-livehead'],
} as const
export const playerLiveUiBoundaryProbe = {
  probeId: 'player.live-ui-boundary.v1',
  selectors: ['.ytp-time-display', '.ytp-live-badge'],
} as const
export const captionObstacleProbe = {
  probeId: 'obstacle.caption.v1',
  selectors: ['.ytp-caption-window-container', '.caption-window'],
} as const
export const playerControlsObstacleProbe = { probeId: 'obstacle.controls.v1', selectors: ['.ytp-chrome-bottom'] } as const
export const playerMenuObstacleProbe = {
  probeId: 'obstacle.menu.v1',
  selectors: ['.ytp-popup:not(.ytp-settings-menu-hidden)', '.ytp-panel-menu'],
} as const
export const playerMenuObstacleBoundaryProbe = {
  probeId: 'obstacle.menu-boundary.v1',
  selectors: ['.ytp-popup', '.ytp-panel-menu'],
} as const
export const endScreenObstacleProbe = {
  probeId: 'obstacle.endscreen.v1',
  selectors: ['.html5-endscreen', '.ytp-ce-element'],
} as const
// Measurement and invalidation must evolve together. Menus retain a broader
// boundary so changes to a hidden menu can make it visible to measurement.
export const playerObstacleSources = [
  { kind: 'caption', probe: captionObstacleProbe, boundary: captionObstacleProbe },
  { kind: 'controls', probe: playerControlsObstacleProbe, boundary: playerControlsObstacleProbe },
  { kind: 'menu', probe: playerMenuObstacleProbe, boundary: playerMenuObstacleBoundaryProbe },
  { kind: 'end-screen', probe: endScreenObstacleProbe, boundary: endScreenObstacleProbe },
] as const
export const playerObstacleBoundarySelector = playerObstacleSources.flatMap(({ boundary }) => boundary.selectors).join(', ')

const fullBleedPanels = '#panels-full-bleed-container'
const playerContainers = `#player-container-outer, #player-container-inner, ${playerProbe.selectors[0]}`
// Keep the fullscreen variants for their specificity even when YouTube
// toggles the marker later than the player. Group only equally specific IDs.
const watchVariants = watchSurfaceProbe.selectors.flatMap(tag => [
  tag,
  `${tag}[fullscreen]`,
  `${tag}.fullscreen`,
  `${tag}[is-fullscreen]`,
  `${tag}.is-fullscreen`,
])
export const fullscreenLayoutSelectors = {
  player: '.html5-video-player.ytp-fullscreen',
  watch: `:is(${watchVariants.join(', ')})`,
  parkedAreas: `:is(${secondaryPanelProbe.selectors[0]}, ${fullBleedPanels}, #panels)`,
  secondary: secondaryPanelProbe.selectors[0],
  panels: '#panels',
  chatContainers: `:is(#secondary-inner, ${chatContainerProbe.selectors[0]})`,
  chatHost: nativeChatHostProbe.selectors[0],
  fullBleedChatContainer: `${fullBleedPanels} ${chatContainerProbe.selectors[0]}`,
  fullBleedChatHost: `${fullBleedPanels} ${nativeChatHostProbe.selectors[0]}`,
  primaryAreas: ':is(#columns, #primary, #primary-inner, #full-bleed-container)',
  columns: '#columns',
  fullWidth: `:is(#full-bleed-container, #player, ${playerContainers})`,
  fullHeight: `:is(${playerContainers})`,
  fullBleed: '#full-bleed-container',
} as const

export const runtimeBoundarySelector = [
  ...watchSurfaceProbe.selectors,
  ...playerProbe.selectors,
  ...rightControlsProbe.selectors,
  ...nativeChatHostProbe.selectors,
  ...nativeChatIframeProbe.selectors,
  ...chatContainerProbe.selectors,
  ...nativeChatOpenSlotProbe.selectors,
  ...secondaryPanelProbe.selectors,
  fullBleedPanels,
  ...playerLiveUiBoundaryProbe.selectors,
].join(', ')
const sidebarButtons = ['button', 'yt-icon-button']
const sidebarSlots = [nativeChatHostProbe.selectors[0], chatContainerProbe.selectors[0]].map(
  root => `${root} ${nativeChatOpenSlotProbe.selectors[0]}`,
)
export const archiveSidebarButtonSelector = sidebarButtons.join(', ')
export const archiveSidebarOpenControlProbe = {
  probeId: 'chat.archive.sidebar.v1',
  selectors: [...sidebarSlots.flatMap(slot => sidebarButtons.map(button => `${slot} ${button}`)), ...sidebarSlots],
} as const
export const archivePlayerRoots = [rightControlsProbe.selectors[0], playerProbe.selectors[0]]
export const archivePlayerButtonSelector = 'button[aria-pressed="false"]'
export const archivePlayerChatToggleProbe = {
  probeId: 'chat.archive.player.v2',
  selectors: archivePlayerRoots.flatMap(root =>
    ['toggle-button-view-model', 'button-view-model'].map(model => `${root} ${model} ${archivePlayerButtonSelector}`),
  ),
} as const

export const youtubeSelectorCatalog = {
  watchSurface: watchSurfaceProbe,
  player: playerProbe,
  rightControls: rightControlsProbe,
  nativeChatHost: nativeChatHostProbe,
  chatContainer: chatContainerProbe,
  secondaryPanel: secondaryPanelProbe,
  nativeChatOpenSlot: nativeChatOpenSlotProbe,
  nativeChatPanelToggle: nativeChatPanelToggleProbe,
  nativeChatSidebarToggle: nativeChatSidebarToggleProbe,
  nativeChatTrigger: nativeChatTriggerProbe,
  chatControlMetadataBoundary: chatControlMetadataBoundaryProbe,
  chatPurchaseInput: chatPurchaseInputProbe,
  chatPurchasePanel: chatPurchasePanelProbe,
  chatPurchaseLoading: chatPurchaseLoadingProbe,
  nativeChatIframe: nativeChatIframeProbe,
  chatRenderer: chatRendererProbe,
  collapsedPinnedMessageContent: collapsedPinnedMessageContentProbe,
  chatItemListRenderer: chatItemListRendererProbe,
  chatMessageScroller: chatMessageScrollerProbe,
  chatMessageItem: chatMessageItemProbe,
  chatUnavailableMessage: chatUnavailableMessageProbe,
  chatStatusMessage: chatStatusMessageProbe,
  fullscreenButton: fullscreenButtonProbe,
  liveTimeDisplay: liveTimeDisplayProbe,
  liveHeadBadge: liveHeadBadgeProbe,
  playerLiveUiBoundary: playerLiveUiBoundaryProbe,
  captionObstacle: captionObstacleProbe,
  playerControlsObstacle: playerControlsObstacleProbe,
  playerMenuObstacle: playerMenuObstacleProbe,
  playerMenuObstacleBoundary: playerMenuObstacleBoundaryProbe,
  endScreenObstacle: endScreenObstacleProbe,
  archiveSidebarOpenControl: archiveSidebarOpenControlProbe,
  archivePlayerChatToggle: archivePlayerChatToggleProbe,
} as const satisfies Record<string, SelectorProbe>

const candidateProbeId = (probe: SelectorProbe, index: number) => `${probe.probeId}.${index + 1}`

export const matchesProbe = (element: Element, probe: SelectorProbe) => probe.selectors.some(selector => element.matches(selector))

/** Find the nearest matching ancestor, independent of fallback selector order. */
export const closestProbe = <T extends Element>(element: Element, probe: SelectorProbe): T | null =>
  element.closest<T>(probe.selectors.join(', '))

export const queryFirstProbe = <T extends Element>(
  root: ParentNode,
  probe: SelectorProbe,
): { element: T | null; probeId: string | null } => {
  for (const [index, selector] of probe.selectors.entries()) {
    const element = root.querySelector<T>(selector)
    if (element) return { element, probeId: candidateProbeId(probe, index) }
  }
  return { element: null, probeId: null }
}

export const queryAllProbes = <T extends Element>(root: ParentNode, probe: SelectorProbe) => {
  const elements = new Set<T>()
  const probeIds: string[] = []
  for (const [index, selector] of probe.selectors.entries()) {
    const matches = root.querySelectorAll<T>(selector)
    if (matches.length > 0) probeIds.push(candidateProbeId(probe, index))
    for (const element of matches) elements.add(element)
  }
  return { elements: [...elements], probeIds }
}

export const chatTextRowSelector = `${chatItemsSelector} > ${chatTextMessageTag}`
export const chatAuthorHandleSelector = 'yt-live-chat-author-chip #author-name'
export const chatComposerSelector = chatMessageInputTag
