import { TIMEOUT } from '@e2e/support/constants'
import { acceptYouTubeConsentWithRetry } from '@e2e/utils/liveUrl'
import { FULLSCREEN_BUTTON, MOVIE_PLAYER, NATIVE_CHAT_FRAME } from '@e2e/utils/selectors'
import { expect, type Page } from '@playwright/test'

export class YouTubeWatchPage {
  constructor(private page: Page) {}

  private async revealPlayerControls(timeout: number) {
    await this.page.locator(MOVIE_PLAYER).hover({ force: true, timeout: Math.min(timeout, 5000) })
  }

  async goto(url: string, options?: { timeout?: number }) {
    const timeout = options?.timeout ?? TIMEOUT.PAGE_GOTO
    await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout })
    await acceptYouTubeConsentWithRetry(this.page)
    await this.page.waitForSelector(MOVIE_PLAYER, { state: 'attached', timeout: 10000 })
  }

  async enterFullscreen(options?: { timeout?: number }) {
    const timeout = options?.timeout ?? TIMEOUT.FULLSCREEN
    const deadline = Date.now() + timeout
    const remainingTimeout = () => Math.max(1, deadline - Date.now())

    await this.revealPlayerControls(remainingTimeout())
    await this.page.click(FULLSCREEN_BUTTON, { timeout: remainingTimeout() })
    await this.page.waitForFunction(() => document.fullscreenElement !== null, undefined, {
      timeout: remainingTimeout(),
    })
  }

  async expectFullscreenExited(options?: { timeout?: number }): Promise<void> {
    const timeout = options?.timeout ?? TIMEOUT.FULLSCREEN
    const deadline = Date.now() + timeout
    const remainingTimeout = () => Math.max(1, deadline - Date.now())

    await this.revealPlayerControls(remainingTimeout())
    await this.page.click(FULLSCREEN_BUTTON, { timeout: remainingTimeout() })
    await expect.poll(async () => this.isInFullscreen(), { timeout: remainingTimeout() }).toBe(false)
  }

  async expectNativeChat(options?: { timeout?: number }): Promise<void> {
    const timeout = options?.timeout ?? TIMEOUT.NATIVE_CHAT_FRAME
    await this.page.locator(NATIVE_CHAT_FRAME).waitFor({ state: 'attached', timeout })
  }

  async expectFullscreen(options?: { timeout?: number }): Promise<void> {
    if (!(await this.isInFullscreen())) await this.enterFullscreen(options)
    await this.page.waitForFunction(() => document.fullscreenElement !== null, undefined, {
      timeout: options?.timeout ?? TIMEOUT.FULLSCREEN,
    })
  }

  async isInFullscreen() {
    return this.page.evaluate(() => document.fullscreenElement !== null)
  }
}
