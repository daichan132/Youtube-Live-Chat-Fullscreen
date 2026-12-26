import { SettingsWindow } from '@e2e/pages/SettingsWindow'
import { TIMEOUT } from '@e2e/support/constants'
import { isExtensionArchiveChatPlayable, isExtensionChatLoaded } from '@e2e/support/diagnostics'
import { reliableClick, waitForFramePointerTarget } from '@e2e/utils/actions'
import { type Box, boundsOf, centerOf, expectInside } from '@e2e/utils/bounds'
import { MOVIE_PLAYER, SHADOW_HOST, switchButtonContainerSelector, switchButtonSelector } from '@e2e/utils/selectors'
import { expect, type Locator, type Page } from '@playwright/test'

const CHAT_FRAME = `${SHADOW_HOST} iframe[data-ylc-chat]`
const SETTINGS_FRAME = `${SHADOW_HOST} iframe[data-ylc-settings-frame]`

/** The chat over the video, as a viewer sees and uses it. Tests name its parts here, not by selector. */
export class ExtensionOverlay {
  constructor(private page: Page) {}

  private part(attribute: string) {
    return this.page.locator(`${SHADOW_HOST} [${attribute}]`)
  }

  /** The window with the chat, which the viewer moves and resizes. */
  frame() {
    return this.part('data-ylc-resizable')
  }

  chatViewport() {
    return this.part('data-ylc-chat-viewport')
  }

  /** What the window shows until its chat is ready. */
  loading() {
    return this.part('data-ylc-loading-overlay')
  }

  /** The inside of the chat: YouTube's own document. */
  chat() {
    return this.page.frameLocator(CHAT_FRAME)
  }

  chatIframe() {
    return this.page.locator(CHAT_FRAME)
  }

  /** The strip of buttons next to the window. */
  controls() {
    return this.part('data-ylc-control-rail')
  }

  settingsButton() {
    return this.part('data-ylc-settings-btn')
  }

  moveButton() {
    return this.part('data-ylc-drag-handle')
  }

  placementButton() {
    return this.part('data-ylc-placement-button')
  }

  /** The menu that moves and resizes the window step by step. */
  placementPanel() {
    return this.part('data-ylc-placement-panel')
  }

  placementAction(name: string) {
    return this.placementPanel().getByRole('button', { name, exact: true })
  }

  /** The help that appears next to a button of the strip. */
  tooltip() {
    return this.part('data-ylc-control-tooltip')
  }

  settingsWindow() {
    return this.page.locator(SETTINGS_FRAME)
  }

  /** The inside of the settings window: the extension's own document. */
  settingsFrame() {
    return this.page.frameLocator(SETTINGS_FRAME)
  }

  settingsDialog() {
    return this.settingsFrame().getByRole('dialog')
  }

  switchButton() {
    return this.page.locator(switchButtonSelector)
  }

  async expectSwitchReady(options?: { timeout?: number }): Promise<void> {
    const timeout = options?.timeout ?? TIMEOUT.SWITCH_VISIBLE
    // A playing video (and especially an ad transition) can keep the player
    // bounding box "unstable" indefinitely. Revealing controls does not need
    // Playwright's stability wait, so keep this action bounded.
    await this.page.locator(MOVIE_PLAYER).hover({ force: true, timeout: 5000 })
    await expect(this.switchButton()).toBeVisible({ timeout })
  }

  async toggleOn() {
    const btn = this.switchButton()
    const pressed = await btn.getAttribute('aria-pressed')
    if (pressed !== 'true') {
      await reliableClick(btn, async () => (await btn.getAttribute('aria-pressed')) === 'true')
    }
    await expect(btn).toHaveAttribute('aria-pressed', 'true', { timeout: TIMEOUT.SWITCH_ATTRIBUTE })
  }

  async toggleOff() {
    const btn = this.switchButton()
    const pressed = await btn.getAttribute('aria-pressed')
    if (pressed !== 'false') {
      await reliableClick(btn, async () => (await btn.getAttribute('aria-pressed')) === 'false')
    }
    await expect(btn).toHaveAttribute('aria-pressed', 'false', { timeout: TIMEOUT.SWITCH_ATTRIBUTE })
  }

  async expectChatLoaded(options?: { timeout?: number }): Promise<void> {
    const timeout = options?.timeout ?? TIMEOUT.LOCAL_PAGE
    await expect.poll(async () => this.page.evaluate(isExtensionChatLoaded), { timeout }).toBe(true)
  }

  async expectArchiveChatPlayable(options?: { timeout?: number }): Promise<void> {
    const timeout = options?.timeout ?? TIMEOUT.LOCAL_PAGE
    await expect.poll(async () => this.page.evaluate(isExtensionArchiveChatPlayable), { timeout }).toBe(true)
  }

  /** The chat is YouTube's own, whose iframe the extension has moved from its place on the page. */
  async expectBorrowedChat(url: string) {
    await expect(this.chatIframe()).toHaveAttribute('id', 'chatframe')
    await this.expectChatUrl(url)
  }

  /** The chat is one that the extension opened by itself, for this video. */
  async expectOwnChat(videoId: string) {
    await expect(this.chatIframe()).toHaveAttribute('data-ylc-owned', 'true')
    await this.expectChatUrl(`/live_chat?v=${videoId}`)
  }

  private async expectChatUrl(url: string) {
    await expect(this.chat().locator('html')).toHaveJSProperty('ownerDocument.URL', `https://www.youtube.com${url}`)
    await this.expectChatLoaded()
  }

  /** Nothing of the extension is on the page: no chat, and no button in the player. */
  async expectNothing(options?: { timeout?: number }) {
    await expect(this.page.locator(SHADOW_HOST)).toHaveCount(0, options)
    await expect(this.page.locator(switchButtonContainerSelector)).toHaveCount(0, options)
  }

  async emulateDocumentFocus(focused: boolean) {
    const cdp = await this.page.context().newCDPSession(this.page)
    const executionContexts = new Set<number>()
    cdp.on('Runtime.executionContextCreated', event => executionContexts.add(event.context.id))
    try {
      await cdp.send('Runtime.enable')
      await expect.poll(() => executionContexts.size).toBeGreaterThan(1)
      await Promise.all(
        [...executionContexts].map(contextId =>
          cdp
            .send('Runtime.evaluate', {
              contextId,
              expression: `Object.defineProperty(document, 'hasFocus', { configurable: true, value: () => ${focused} }); window.dispatchEvent(new Event('${focused ? 'focus' : 'blur'}'))`,
            })
            .catch(() => null),
        ),
      )
      await expect.poll(() => this.page.evaluate(() => document.hasFocus())).toBe(focused)
    } finally {
      await cdp.send('Runtime.disable').catch(() => null)
      await cdp.detach()
    }
  }

  async getGeometry() {
    return this.frame().evaluate(element => {
      const rect = element.getBoundingClientRect()
      return {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      }
    })
  }

  getResizeDirections() {
    return this.frame()
      .locator('[data-ylc-resize-direction]')
      .evaluateAll(elements => elements.map(element => element.getAttribute('data-ylc-resize-direction')))
  }

  /** Waits until the window has this place and size, in pixels of the player. */
  async expectLayout(layout: Partial<Box>, message?: string) {
    await expect.poll(() => this.getGeometry(), { message }).toMatchObject(layout)
  }

  /** Where there is room below the chat, its buttons are 6 pixels under its lower right corner. */
  async expectControlsUnder(chat: Box) {
    await expect(this.controls()).toHaveCSS('opacity', '1')
    await expect(async () => {
      const controls = await boundsOf(this.controls())
      expect(controls.y).toBeCloseTo(chat.y + chat.height + 6, 1)
      expect(controls.x + controls.width).toBeCloseTo(chat.x + chat.width, 1)
    }).toPass({ timeout: 3000 })
  }

  async revealControls() {
    // A closing settings iframe can still receive the pointer. The hidden rail keeps its buttons in the layout.
    await this.frame().hover()
    await expect(this.controls()).toHaveCSS('pointer-events', 'auto')
    await expect(this.moveButton()).toBeVisible()
    await expect(this.moveButton()).toBeEnabled()
  }

  async openPlacement() {
    await this.revealControls()
    await this.placementButton().click()
    await expect(this.placementPanel()).toBeVisible()
  }

  /** Opens the support menu inside a local chat with purchases, and chooses an item. */
  async openPurchase(item: string) {
    await this.frame().hover({ position: { x: 100, y: 100 } })
    const support = this.chat().getByRole('button', { name: 'Open support menu' })
    await expectInside(support, this.chatIframe())
    await support.click()
    await expectInside(this.chat().locator('yt-live-chat-product-picker-panel-view-model'), this.chatIframe())
    await this.chat()
      .getByRole('button', { name: `Open ${item}`, exact: true })
      .click()
  }

  async openSettings() {
    await this.revealControls()
    await this.settingsButton().click()
    const settings = new SettingsWindow(this.settingsFrame())
    await expect(settings.panel()).toBeVisible()
    // The window can be seen a moment before the pointer reaches into its iframe. A click in between is lost.
    await waitForFramePointerTarget(settings.body())
    return settings
  }

  /**
   * Close the settings window with Escape and let go of the key once the window
   * is gone. `keyboard.press` lets go within milliseconds, while Chromium is still
   * removing the window's iframe. Chromium may never answer a key sent to an iframe
   * that is going away, and the press then hangs until the test times out.
   */
  async closeSettingsWithEscape() {
    // The answer to the key going down can be lost in the same way: wait for the
    // window, not for the key.
    this.page.keyboard.down('Escape').catch(() => null)
    await expect(this.settingsWindow()).toHaveCount(0)
    await this.page.keyboard.up('Escape')
  }

  /** The strip along an edge or in a corner of the window that resizes it, partly outside its border. */
  resizeEdge(direction: string) {
    return this.frame().locator(`[data-ylc-resize-direction="${direction}"]`)
  }

  async startResize(direction: string, delta: { x: number; y: number }) {
    await this.startPointerGesture(this.resizeEdge(direction), delta)
  }

  finishPointerGesture() {
    return this.page.mouse.up()
  }

  async clickPlayerBoundaryProbe() {
    await this.page.getByRole('button', { name: 'Player boundary probe' }).click()
  }

  boundaryProbeClicks() {
    return this.page
      .getByRole('button', { name: 'Player boundary probe' })
      .getAttribute('data-ylc-clicks')
      .then(value => Number(value ?? 0))
  }

  private async startPointerGesture(target: Locator, delta: { x: number; y: number }) {
    const start = await centerOf(target)
    await this.page.mouse.move(start.x, start.y)
    await this.page.mouse.down()
    await this.page.mouse.move(start.x + delta.x, start.y + delta.y)
  }
}
