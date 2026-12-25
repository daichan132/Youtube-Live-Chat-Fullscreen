import { expect, test } from '@e2e/fixtures'
import type { ExtensionOverlay } from '@e2e/pages/ExtensionOverlay'
import { boundsOf, expectInside } from '@e2e/utils/bounds'
import { patchOverlayStore, saveLanguage } from '@e2e/utils/storageHelper'
import { type Color, colorOf, contrast, over } from '@e2e/utils/styles'
import type { Locator, Page } from '@playwright/test'

// The strip of buttons next to the chat: its colors, keyboard, language, and where it goes in a small player.
// The side it takes for each layout is covered without a browser, in `controlRailLayout`.

const roomy = { x: 100, y: 80, width: 400, height: 300 }

/** The page and the chat have tab stops of their own before the strip. */
const tabToSettingsButton = async (page: Page, overlay: ExtensionOverlay) => {
  for (let step = 0; step < 40 && !(await overlay.settingsButton().evaluate(element => element.matches(':focus'))); step += 1) {
    await page.keyboard.press('Tab')
  }
  await expect(overlay.settingsButton()).toBeFocused()
  await expect(overlay.controls()).toHaveCSS('opacity', '1')
}

const palettes = [
  { name: 'dark', backgroundColor: { r: 24, g: 32, b: 52, a: 1 }, fontColor: { r: 224, g: 232, b: 248, a: 1 }, ink: '224, 232, 248' },
  { name: 'light', backgroundColor: { r: 248, g: 237, b: 218, a: 1 }, fontColor: { r: 72, g: 45, b: 31, a: 1 }, ink: '72, 45, 31' },
  {
    name: 'white on white',
    backgroundColor: { r: 255, g: 255, b: 255, a: 1 },
    fontColor: { r: 255, g: 255, b: 255, a: 1 },
    ink: '0, 0, 0',
  },
  { name: 'transparent', backgroundColor: { r: 255, g: 255, b: 255, a: 0 }, fontColor: { r: 255, g: 255, b: 255, a: 0 }, ink: '0, 0, 0' },
]
test('takes the colors of the chat, or readable ones where those could not be told apart', async ({
  page,
  extension,
  overlay,
  openOverlay,
}) => {
  await openOverlay({ layout: roomy })
  await tabToSettingsButton(page, overlay)
  for (const { name, backgroundColor, fontColor, ink } of palettes) {
    await patchOverlayStore(extension, { profile: { appearance: { backgroundColor, fontColor } } })
    const { r, g, b } = backgroundColor
    await expect(overlay.controls(), name).toHaveCSS('background-color', `rgb(${r}, ${g}, ${b})`)
    for (const button of [overlay.settingsButton(), overlay.moveButton(), overlay.placementButton()]) {
      await expect(button.locator('svg'), name).toHaveCSS('color', `rgb(${ink})`)
    }
    const button = overlay.settingsButton()
    await expect(button, `${name}, reached with the keyboard`).toHaveCSS('outline-color', `rgb(${ink})`)
    await button.hover()
    await expect(button, name).toHaveCSS('background-color', `rgba(${ink}, 0.1)`)
    const [strip, hover, icon] = [
      await colorOf(overlay.controls(), 'background-color'),
      await colorOf(button, 'background-color'),
      await colorOf(button.locator('svg')),
    ]
    for (const video of [
      [0, 0, 0, 1],
      [255, 255, 255, 1],
    ] satisfies Color[]) {
      const surface = over(strip, video)
      const underPointer = over(hover, surface)
      expect(contrast(over(icon, surface), surface), name).toBeGreaterThanOrEqual(3)
      expect(contrast(over(icon, underPointer), underPointer), `${name}, under the pointer`).toBeGreaterThanOrEqual(3)
    }
    await overlay.moveButton().hover()
  }
})

for (const theme of ['light', 'dark'] as const) {
  test(`can be used with the keyboard alone in the ${theme} theme`, async ({ page, overlay, openOverlay }) => {
    await openOverlay({ layout: roomy, theme })
    await expect(page.locator('[data-ylc-overlay-container]')).toHaveAttribute('data-ylc-theme', theme)
    await tabToSettingsButton(page, overlay)
    await expect(overlay.settingsButton()).toHaveCSS('outline-style', 'solid')

    await page.keyboard.press('Tab')
    await expect(overlay.moveButton()).toBeFocused()
    await expect(overlay.moveButton()).toHaveCSS('outline-style', 'solid')
    await page.keyboard.press('ArrowRight')
    await overlay.expectLayout({ ...roomy, x: 110 })
    await expect(overlay.moveButton()).toBeFocused()

    await page.keyboard.press('Tab')
    await expect(overlay.placementButton()).toBeFocused()
    await expect(overlay.placementButton()).toHaveCSS('outline-style', 'solid')
    await page.keyboard.press('Enter')
    await expect(overlay.placementPanel()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(overlay.placementPanel()).toHaveCount(0)
    await expect(overlay.placementButton()).toBeFocused()

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await expect(overlay.settingsDialog()).toBeVisible()
    await overlay.closeSettingsWithEscape()
    await expect(overlay.settingsButton()).toBeFocused()
  })
}

test('speaks the chosen language in its direction, and leaves the page in its own', async ({ page, extension, overlay, openOverlay }) => {
  await openOverlay({ layout: { x: 100, y: 80, width: 400, height: 480 } })
  await page.locator('html').evaluate(html => {
    html.setAttribute('lang', 'en')
    html.setAttribute('dir', 'ltr')
  })
  await saveLanguage(extension, 'ar')
  await expect(overlay.controls()).toHaveAttribute('lang', 'ar')
  await expect(overlay.controls()).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')

  await overlay.revealControls()
  await overlay.settingsButton().hover()
  await expect(overlay.tooltip()).toHaveCSS('direction', 'rtl')
  await overlay.placementButton().click()
  const panel = overlay.placementPanel()
  await expect(panel).toHaveCSS('direction', 'rtl')
  // Left and right are places on the screen, whatever the direction of the text.
  const left = await boundsOf(panel.locator('[data-ylc-placement-action="left"]'))
  const right = await boundsOf(panel.locator('[data-ylc-placement-action="right"]'))
  expect(left.x + left.width).toBeLessThan(right.x)
  await expect(panel.locator('.ylc-placement-step')).toHaveAttribute('dir', 'ltr')
})

test('keeps its buttons and its menu above the edges that resize the chat', async ({ page, overlay, openOverlay }) => {
  const clickOverEdge = async (button: Locator, edge: Locator) => {
    const front = await boundsOf(button)
    const back = await boundsOf(edge)
    const top = Math.max(front.y, back.y)
    const bottom = Math.min(front.y + front.height, back.y + back.height)
    expect(bottom - top, `${edge} runs behind ${button}`).toBeGreaterThan(5)
    await page.mouse.click(front.x + front.width / 2, (top + bottom) / 2)
  }
  // With this height, the first row of the menu is over the upper edge of the chat.
  const layout = { x: 300, y: 200, width: 400, height: 314 }
  await openOverlay({ layout })
  await overlay.revealControls()
  await clickOverEdge(overlay.placementButton(), overlay.resizeEdge('bottom'))
  await expect(overlay.placementPanel()).toBeVisible()
  await clickOverEdge(overlay.placementAction('Move up'), overlay.resizeEdge('top'))
  await overlay.expectLayout({ ...layout, y: 190 })
})

test('is only for the keyboard when the player has no room for it beside the chat', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ viewport: { width: 320, height: 240 }, layout: { x: 25, y: 27, width: 240, height: 180 } })
  await overlay.frame().hover()
  await expect(overlay.controls()).toHaveCSS('opacity', '0')
  await expect(overlay.controls()).toHaveCSS('pointer-events', 'none')

  await tabToSettingsButton(page, overlay)
  for (const next of [overlay.moveButton(), overlay.placementButton()]) {
    await page.keyboard.press('Tab')
    await expect(next).toBeFocused()
    await expect(overlay.controls()).toHaveCSS('opacity', '1')
  }
  await page.keyboard.press('Enter')
  await expect(overlay.placementPanel()).toBeVisible()
})

test('stands upright on the right of a tall chat, with a menu that stays in place', async ({ page, overlay, openOverlay }) => {
  const viewport = { width: 320, height: 240 }
  await openOverlay({ viewport, layout: { x: 10, y: 10, width: 240, height: 200 } })
  await overlay.revealControls()
  await expect(overlay.controls()).toHaveAttribute('data-ylc-control-rail-orientation', 'vertical')
  await expect(overlay.controls()).toHaveCSS('opacity', '1')
  await expect.poll(async () => (await boundsOf(overlay.controls())).x).toBeCloseTo(256, 1)
  await expectInside(overlay.controls(), viewport, { tolerance: -4 })

  await overlay.placementButton().click()
  const panel = overlay.placementPanel()
  await expectInside(panel, viewport)
  const panelBounds = await boundsOf(panel)
  expect(panelBounds.height).toBeGreaterThanOrEqual(100)
  await overlay.placementAction('Move down').click()
  await overlay.expectLayout({ x: 10, y: 20, width: 240, height: 200 })
  const after = await boundsOf(panel)
  for (const side of ['x', 'y', 'width', 'height'] as const) expect(after[side], side).toBeCloseTo(panelBounds[side], 1)

  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(overlay.placementButton()).toBeFocused()
})
