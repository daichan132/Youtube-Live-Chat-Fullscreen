import { expect, test } from '@e2e/fixtures'
import type { ExtensionOverlay } from '@e2e/pages/ExtensionOverlay'
import { liveStream } from '@e2e/support/youtubeScenario'
import { type Box, boundsOf, centerOf, expectInside, type Size } from '@e2e/utils/bounds'
import { expectToStay } from '@e2e/utils/steady'
import { PLAYER, patchOverlayStore, savedLayout, saveTheme } from '@e2e/utils/storageHelper'
import { colorOf, contrast } from '@e2e/utils/styles'
import type { Locator, Page } from '@playwright/test'

// The help that names a button of the strip next to the chat. Its delay, and when it gives way to
// a menu or a drag, are covered without a browser, in `overlayMenuUsability.dom.spec.tsx`.

const SETTINGS_HELP = 'Open settings'
const MOVE_HELP = 'Drag to move · Use arrow keys to move'
const PLACEMENT_HELP = 'Adjust position and size'
const roomy = { x: 100, y: 80, width: 400, height: 300 }

const pointAtVideo = (page: Page) => page.mouse.move(1200, 30)

/** The keyboard continues from the button that was clicked last: here it goes from the third button to the second. */
const reachMoveButtonByKeyboard = async (page: Page, overlay: ExtensionOverlay) => {
  await overlay.revealControls()
  await overlay.placementButton().click()
  await overlay.placementButton().click()
  await pointAtVideo(page)
  await page.keyboard.press('Shift+Tab')
  await expect(overlay.moveButton()).toBeFocused()
}

const expectHelpAt = async (overlay: ExtensionOverlay, button: Locator, side: 'top' | 'bottom', player: Size) => {
  const help = overlay.tooltip()
  await expect(help).toHaveAttribute('data-ylc-tooltip-side', side)
  await expect(async () => {
    const [bounds, strip, { x: center }] = [await boundsOf(help), await boundsOf(overlay.controls()), await centerOf(button)]
    // In the middle of its button, unless the edge of the player is too close. The extension rounds
    // to whole pixels, so what is painted may be off by one.
    const left = Math.max(8, Math.min(center - bounds.width / 2, player.width - 8 - bounds.width))
    const top = side === 'bottom' ? strip.y + strip.height + 6 : strip.y - 6 - bounds.height
    expect(Math.abs(bounds.x - left)).toBeLessThanOrEqual(1)
    expect(Math.abs(bounds.y - top)).toBeLessThanOrEqual(1)
  }).toPass({ timeout: 3000 })
  await expectInside(help, player, { tolerance: -7.9 })
}

const places: { place: string; side: 'top' | 'bottom'; layout: Box; player?: Size }[] = [
  { place: 'at the left edge', side: 'bottom', layout: { x: 10, y: 10, width: 240, height: 180 } },
  { place: 'at the right edge', side: 'bottom', layout: { x: 1030, y: 10, width: 240, height: 180 } },
  { place: 'above a chat at the bottom edge', side: 'bottom', layout: { x: 100, y: 530, width: 240, height: 180 } },
  { place: 'with no room below the strip', side: 'top', layout: { x: 100, y: 480, width: 240, height: 180 } },
  {
    place: 'in a small player',
    side: 'bottom',
    layout: { x: 10, y: 10, width: 240, height: 180 },
    player: { width: 320, height: 240 },
  },
]
for (const { place, side, layout, player = PLAYER } of places) {
  test(`names each button next to it, ${place}`, async ({ overlay, openOverlay }) => {
    await openOverlay({ viewport: player, layout })
    await overlay.revealControls()
    for (const [button, help] of [
      [overlay.settingsButton(), SETTINGS_HELP],
      [overlay.moveButton(), MOVE_HELP],
      [overlay.placementButton(), PLACEMENT_HELP],
    ] as const) {
      await button.hover()
      await expect(overlay.tooltip()).toHaveText(help)
      await expectHelpAt(overlay, button, side, player)
      expect(await overlay.frame().evaluate(({ parentElement }) => [parentElement?.scrollLeft, parentElement?.scrollTop])).toEqual([0, 0])
    }
    await overlay.placementButton().click()
    await expect(overlay.tooltip()).toHaveCount(0)
  })
}

test('moves along when the arrow keys move the chat', async ({ page, extension, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy })
  await reachMoveButtonByKeyboard(page, overlay)
  await expect(overlay.tooltip()).toHaveText(MOVE_HELP)
  const before = await boundsOf(overlay.tooltip())

  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')

  await expect(overlay.moveButton()).toBeFocused()
  await expect(async () => {
    const after = await boundsOf(overlay.tooltip())
    expect(after.x - before.x).toBeCloseTo(10, 1)
    expect(after.y - before.y).toBeCloseTo(10, 1)
  }).toPass({ timeout: 3000 })
  const moved = { ...roomy, x: 110, y: 90 }
  await overlay.expectLayout(moved)
  await expect.poll(() => savedLayout(extension)).toEqual({ ...moved, pinned: true })
})

test('changes to the button that the keyboard reaches, although the pointer rests on another', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy })
  await overlay.revealControls()
  await overlay.placementButton().click()
  await overlay.placementButton().click()
  await overlay.settingsButton().hover()
  await expect(overlay.tooltip()).toHaveText(SETTINGS_HELP)
  await page.keyboard.press('Shift+Tab')
  await expect(overlay.moveButton()).toBeFocused()
  await expect(overlay.tooltip()).toHaveText(MOVE_HELP)
})

test('leaves with the pointer when the button was clicked, and returns with the keyboard', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy })
  await overlay.openPlacement()
  await overlay.placementAction('Close').click()
  await pointAtVideo(page)
  await expect(overlay.placementButton()).toBeFocused()
  await expect(overlay.tooltip()).toHaveCount(0)

  await page.keyboard.press('Shift+Tab')
  await expect(overlay.moveButton()).toBeFocused()
  await expect(overlay.tooltip()).toHaveText(MOVE_HELP)

  await overlay.moveButton().click()
  await pointAtVideo(page)
  await expect(overlay.moveButton()).toBeFocused()
  await expect(overlay.tooltip()).toHaveCount(0)

  await page.keyboard.press('ArrowRight')
  await expect(overlay.tooltip()).toHaveText(MOVE_HELP)
})

test('goes away with Escape until the focus moves on', async ({ page, scenario, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy })
  await reachMoveButtonByKeyboard(page, overlay)
  await overlay.moveButton().hover()
  await expect(overlay.tooltip()).toHaveText(MOVE_HELP)

  await page.keyboard.press('Escape')
  await expect(overlay.tooltip()).toHaveCount(0)
  await expect(overlay.moveButton()).toBeFocused()
  expect(await scenario.isFullscreen()).toBe(true)
  await pointAtVideo(page)
  await page.keyboard.press('ArrowRight')
  await overlay.expectLayout({ ...roomy, x: 110 })
  await expect(overlay.tooltip()).toHaveCount(0)

  await page.keyboard.press('Tab')
  await expect(overlay.placementButton()).toBeFocused()
  await expect(overlay.tooltip()).toHaveText(PLACEMENT_HELP)
})

test('leaves the first Escape to the message box when that uses it', async ({ page, scenario, overlay, openOverlay }) => {
  await openOverlay({ layout: { x: 100, y: 80, width: 480, height: 360 }, youtube: liveStream({ chat: 'purchases' }) })
  const composer = overlay.chat().locator('[aria-label="Chat draft"]')
  await composer.click({ position: { x: 12, y: 8 } })
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('unsent draft')
  await overlay.settingsButton().hover()
  await expect(overlay.tooltip()).toHaveText(SETTINGS_HELP)
  await expect(composer).toBeFocused()
  await composer.evaluate(element => element.addEventListener('keydown', event => event.preventDefault(), { once: true }))

  await page.keyboard.press('Escape')
  await expectToStay(() => overlay.tooltip().count(), 100)
  await expect(overlay.tooltip()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(overlay.tooltip()).toHaveCount(0)
  await expect(composer).toBeFocused()
  await expect(composer).toHaveText('unsent draft')
  expect(await scenario.isFullscreen()).toBe(true)
})

for (const { surface, layout } of [
  { surface: 'video', layout: roomy },
  { surface: 'chat', layout: { x: 100, y: 530, width: 240, height: 180 } },
]) {
  test(`stays readable under the pointer over the ${surface}, which receives the clicks`, async ({
    page,
    scenario,
    overlay,
    openOverlay,
  }) => {
    await openOverlay({ layout })
    await overlay.revealControls()
    await overlay.settingsButton().hover()
    const help = overlay.tooltip()
    await expect(help).toHaveText(SETTINGS_HELP)
    const bounds = await boundsOf(help)
    const onChat = surface === 'chat'
    if (onChat) await expectInside(help, overlay.chatIframe(), { tolerance: 1 })
    const origin = onChat ? await boundsOf(overlay.chatIframe()) : { x: 0, y: 0 }
    const behind = onChat ? overlay.chat().locator('body') : page.locator('#movie_player')
    await behind.evaluate(
      (parent, { x, y, width, height }) => {
        const button = parent.ownerDocument.createElement('button')
        button.dataset.behindHelp = '0'
        button.style.cssText = `position: fixed; left: ${x}px; top: ${y}px; width: ${width}px; height: ${height}px`
        button.addEventListener('click', event => {
          if (event.isTrusted) button.dataset.behindHelp = String(Number(button.dataset.behindHelp) + 1)
        })
        parent.append(button)
      },
      { ...bounds, x: bounds.x - origin.x, y: bounds.y - origin.y },
    )

    const middle = await centerOf(help)
    await page.mouse.move(middle.x, middle.y, { steps: 4 })
    await expectToStay(() => help.count(), 250)
    await expect(help).toBeVisible()
    await page.mouse.click(middle.x, middle.y)
    await expect(behind.locator('[data-behind-help]')).toHaveAttribute('data-behind-help', '1')
    await expect(help).toBeVisible()

    await pointAtVideo(page)
    await expect(help).toHaveCount(0)
    await overlay.revealControls()
    await overlay.settingsButton().hover()
    await expect(help).toBeVisible()
    await page.mouse.move(middle.x, middle.y, { steps: 4 })
    await page.keyboard.press('Escape')
    await expect(help).toHaveCount(0)
    expect(await scenario.isFullscreen()).toBe(true)
  })
}

test('keeps readable colors of its own, whatever the colors of the chat', async ({ page, extension, overlay, openOverlay }) => {
  await openOverlay({ layout: roomy })
  await overlay.revealControls()
  await overlay.settingsButton().hover()
  await expect(overlay.tooltip()).toBeVisible()
  for (const theme of ['light', 'dark'] as const) {
    await saveTheme(extension, theme)
    await expect(page.locator('[data-ylc-overlay-container]')).toHaveAttribute('data-ylc-theme', theme)
    for (const color of [
      { r: 255, g: 255, b: 255, a: 1 },
      { r: 0, g: 0, b: 0, a: 1 },
      { r: 255, g: 0, b: 255, a: 0 },
    ]) {
      await patchOverlayStore(extension, { profile: { appearance: { backgroundColor: color, fontColor: color } } })
      await expect(overlay.controls()).toHaveCSS('background-color', `rgb(${color.r}, ${color.g}, ${color.b})`)
      const background = await colorOf(overlay.tooltip(), 'background-color')
      const text = await colorOf(overlay.tooltip())
      expect([background[3], text[3]], 'opaque').toEqual([1, 1])
      expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5)
    }
  }
})
