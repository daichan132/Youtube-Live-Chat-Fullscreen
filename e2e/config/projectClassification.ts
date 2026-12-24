export const FIXTURE_PROJECT_NAME = 'fixture'
export const CANARY_PROJECT_NAME = 'canary'
export const VISUAL_PROJECT_NAME = 'visual'
export const ACCESSIBILITY_PROJECT_NAME = 'accessibility'
export const STORE_ASSETS_PROJECT_NAME = 'store-assets'
export const PRODUCTION_CHROME_PROJECT_NAME = 'production-chrome'

export const DETERMINISTIC_PROJECT_NAMES = [
  FIXTURE_PROJECT_NAME,
  VISUAL_PROJECT_NAME,
  ACCESSIBILITY_PROJECT_NAME,
  PRODUCTION_CHROME_PROJECT_NAME,
] as const

/**
 * Playwright scenarios are classified explicitly so adding a spec cannot
 * silently place a real-YouTube test in the pull-request gate.
 *
 * Paths are relative to e2e/scenarios.
 */
export const FIXTURE_SPECS = [
  'archive/borrowRestore.fixture.spec.ts',
  'archive/replayUnavailable.fixture.spec.ts',
  'live/channelLiveEntry.fixture.spec.ts',
  'live/chatOnlySpacing.fixture.spec.ts',
  'live/placementDesign.fixture.spec.ts',
  'live/presetUsability.fixture.spec.ts',
  'live/iframeContextPreservation.fixture.spec.ts',
  'live/nativeStylesheetReadiness.fixture.spec.ts',
  'live/managedNativeHandoff.fixture.spec.ts',
  'live/nativeChatSource.fixture.spec.ts',
  'live/nativeChatActivation.fixture.spec.ts',
  'live/noChatVideo.fixture.spec.ts',
  'live/overlayInteraction.fixture.spec.ts',
  'live/overlayControlsUsability.fixture.spec.ts',
  'live/overlayControlAccessibility.fixture.spec.ts',
  'live/settingsUsability.fixture.spec.ts',
  'live/detailSettingsUsability.fixture.spec.ts',
  'live/colorPickerUsability.fixture.spec.ts',
  'live/chatInputFocus.fixture.spec.ts',
  'live/overlayDragRelease.fixture.spec.ts',
  'live/overlayMenuUsability.fixture.spec.ts',
  'live/sliderUsability.fixture.spec.ts',
  'live/fontSize.fixture.spec.ts',
  'live/settingsApplication.fixture.spec.ts',
  'live/purchaseInteraction.fixture.spec.ts',
  'live/standardPurchaseUi.fixture.spec.ts',
  'live/spaNavigation.fixture.spec.ts',
  'popup/i18n.fixture.spec.ts',
  'popup/popup.spec.ts',
  'popup/dataTransferUsability.fixture.spec.ts',
] as const

export const CANARY_SPECS = [
  'archive/fullscreenChatVideoTransition.spec.ts',
  'archive/liveChatReplay.spec.ts',
  'live/fullscreenChatAutoOpen.spec.ts',
  'live/nativeChatClosedExtensionLoads.spec.ts',
  'live/noChatVideo.spec.ts',
] as const

export const toPlaywrightTestMatch = (specs: readonly string[]) => specs.map(spec => `**/${spec}`)
