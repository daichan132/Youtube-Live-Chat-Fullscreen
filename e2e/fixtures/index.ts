import { fullscreenTest } from '@e2e/fixtures/fullscreen'
import { Popup } from '@e2e/pages/Popup'
import { SettingsWindow } from '@e2e/pages/SettingsWindow'
import type { Extension } from '@e2e/support/extension/extensionIdentity'
import { liveStream, type YouTubePage, YouTubeScenario } from '@e2e/support/youtubeScenario'
import type { Box, Size } from '@e2e/utils/bounds'
import { geometryOf, patchOverlayStore, saveLanguage, saveTheme } from '@e2e/utils/storageHelper'
import { expect, type Page } from '@playwright/test'
import type { ChatAppearance, ChatDisplay, ChatGeometryV2, PresetEntry } from '../../shared/settings/model'
import type { ThemeMode } from '../../shared/theme/themeMode'

export type { Extension } from '@e2e/support/extension/extensionIdentity'
export { expect } from '@playwright/test'

type WindowSetup = {
  /** The size of the browser window, and so of the player in fullscreen. */
  viewport?: Size
  appearance?: Partial<ChatAppearance>
  display?: Partial<ChatDisplay>
  presets?: PresetEntry[]
  language?: string
  theme?: ThemeMode
}

type OverlaySetup = WindowSetup & {
  /** What YouTube shows: an ordinary live stream unless the test needs something else. */
  youtube?: YouTubePage
  /** Where the viewer left the chat, in pixels of the player. */
  layout?: Box
  /** `false` lets the chat make room for captions and menus. */
  pinned?: boolean
  /** Runs when the page has loaded, before the player goes fullscreen. */
  beforeFullscreen?: () => Promise<unknown>
}

type LocalPageFixtures = {
  /** YouTube, played by local pages. */
  scenario: YouTubeScenario
  /** Saves the settings, opens the video, goes fullscreen and waits for the chat. */
  openOverlay: (setup?: OverlaySetup) => Promise<void>
  /** Saves the settings and opens the settings window on a page of its own, without YouTube. */
  openSettingsPage: (setup?: WindowSetup) => Promise<SettingsWindow>
  /** Saves the settings and opens the toolbar popup on a page of its own. */
  openPopupPage: (setup?: WindowSetup) => Promise<Popup>
}

const prepare = async (page: Page, extension: Extension, setup: WindowSetup, geometry?: ChatGeometryV2) => {
  const { viewport, appearance, display, presets, language, theme } = setup
  if (viewport) await page.setViewportSize(viewport)
  if (language) await saveLanguage(extension, language)
  if (theme) await saveTheme(extension, theme)
  if (geometry || appearance || display || presets) {
    await patchOverlayStore(extension, { geometry, profile: { appearance, display }, presets })
  }
}

/** The `test` for everything that runs on local pages. Tests on the real YouTube use `./canary`. */
export const test = fullscreenTest.extend<LocalPageFixtures>({
  scenario: async ({ page }, use) => {
    await use(new YouTubeScenario(page))
  },

  openOverlay: async ({ page, extension, scenario, overlay }, use) => {
    await use(async (setup = {}) => {
      const { youtube = liveStream(), layout, pinned, beforeFullscreen } = setup
      await prepare(page, extension, setup, layout && geometryOf(layout, { player: setup.viewport, pinned }))
      await scenario.load(youtube)
      await beforeFullscreen?.()
      await scenario.enterFullscreen()
      await overlay.expectChatLoaded()
    })
  },

  openSettingsPage: async ({ page, extension }, use) => {
    await use(async (setup = {}) => {
      await prepare(page, extension, setup)
      await page.goto(extension.url('settings.html'))
      const settings = new SettingsWindow(page)
      await expect(settings.body()).toBeVisible()
      return settings
    })
  },

  openPopupPage: async ({ page, extension }, use) => {
    await use(async (setup = {}) => {
      await prepare(page, extension, setup)
      await page.goto(extension.url('popup.html'))
      const popup = new Popup(page)
      await expect(popup.language()).toBeVisible()
      return popup
    })
  },
})
