import { expect, test } from '@e2e/fixtures'
import { liveStream, NO_PURCHASE_EVENTS, purchaseEvents } from '@e2e/support/youtubeScenario'
import { type Box, boundsOf, centerOf, expectInside } from '@e2e/utils/bounds'
import { expectToStay } from '@e2e/utils/steady'
import { savedLayout, saveLanguage } from '@e2e/utils/storageHelper'
import type { Locator } from '@playwright/test'

// The menu that moves and resizes the chat step by step. Timing of a held button and the limit of each
// direction are covered without a browser, in `PlacementActionButton` and `useOverlayGeometry`.

const layout = { x: 300, y: 180, width: 400, height: 360 }

for (const { viewport, size } of [
  { viewport: { width: 1280, height: 720 }, size: { width: 300, height: 540 } },
  { viewport: { width: 320, height: 240 }, size: { width: 300, height: 150 } },
]) {
  test(`arranges the directions as they move the chat in a ${viewport.width}px player`, async ({ extension, overlay, openOverlay }) => {
    await openOverlay({ viewport, layout: { x: 10, y: 10, ...size } })
    await overlay.revealControls()
    await saveLanguage(extension, 'ja')
    await overlay.placementButton().click()
    const panel = overlay.placementPanel()
    await expect(panel).toHaveAttribute('aria-label', '位置とサイズを調整')
    await expectInside(panel, viewport)
    expect(await panel.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)

    const up = await centerOf(overlay.placementAction('上へ'))
    const down = await centerOf(overlay.placementAction('下へ'))
    const left = await centerOf(overlay.placementAction('左へ'))
    const right = await centerOf(overlay.placementAction('右へ'))
    expect(up.y).toBeLessThan(left.y)
    expect(down.y).toBeGreaterThan(left.y)
    expect(left.x).toBeLessThan(up.x)
    expect(right.x).toBeGreaterThan(up.x)
    expect(left.y).toBeCloseTo(right.y, 0)
    expect(up.x).toBeCloseTo(down.x, 0)
    for (const label of ['上へ', '下へ', '左へ', '右へ', '幅を減らす', '幅を増やす', '高さを減らす', '高さを増やす']) {
      await expect(overlay.placementAction(label).locator('svg')).toHaveAttribute('aria-hidden', 'true')
    }

    await overlay.placementAction('閉じる').click()
    await expect(panel).toHaveCount(0)
    await expect(overlay.placementButton()).toBeFocused()
  })
}

test('moves or resizes the chat by ten pixels with each button and leaves the rest alone', async ({ overlay, openOverlay }) => {
  await openOverlay({ layout })
  await overlay.openPlacement()
  const expected = { ...layout }
  for (const [action, side, change] of [
    ['Move up', 'y', -10],
    ['Move down', 'y', 10],
    ['Move left', 'x', -10],
    ['Move right', 'x', 10],
    ['Decrease width', 'width', -10],
    ['Increase width', 'width', 10],
    ['Decrease height', 'height', -10],
    ['Increase height', 'height', 10],
  ] as const) {
    await overlay.placementAction(action).click()
    expected[side] += change
    await overlay.expectLayout(expected, action)
  }
})

test('repeats while a button is held and stops when it is released', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout })
  await overlay.openPlacement()
  await overlay.placementAction('Move right').hover()
  await page.mouse.down()
  await expect.poll(async () => (await overlay.getGeometry()).x).toBeGreaterThanOrEqual(330)
  await page.mouse.up()
  await expectSettled(overlay.frame())
  expect(await overlay.getGeometry()).toMatchObject({ y: layout.y, width: layout.width, height: layout.height })

  for (const key of ['Enter', 'Space']) {
    const { x } = await overlay.getGeometry()
    await overlay.placementAction('Move left').focus()
    await page.keyboard.down(key)
    await expect.poll(async () => (await overlay.getGeometry()).x, { message: key }).toBeLessThanOrEqual(x - 40)
    await page.keyboard.up(key)
    await expectSettled(overlay.frame())
  }
})

/** One more step may already be on its way when the release reaches the browser. After that, nothing moves. */
const expectSettled = async (frame: Locator) => {
  await frame.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())))
  await expectToStay(() => frame.boundingBox(), 200)
}

for (const { action, opposite, start, end } of [
  { action: 'Move right', opposite: 'Move left', start: { x: 860, y: 180, width: 400, height: 300 }, end: { x: 880 } },
  { action: 'Increase height', opposite: 'Decrease height', start: { x: 100, y: 10, width: 400, height: 638 }, end: { height: 648 } },
]) {
  test(`turns ${action} off at the limit while it is held, and on again after ${opposite}`, async ({ page, overlay, openOverlay }) => {
    await openOverlay({ layout: start })
    await overlay.expectLayout(start)
    await overlay.openPlacement()
    const button = overlay.placementAction(action)
    await expect(button).toBeEnabled()
    await button.hover()
    await page.mouse.down()
    await expect(button).toBeDisabled()
    await page.mouse.up()
    await expect(button).toHaveCSS('opacity', '0.38')
    await overlay.expectLayout({ ...start, ...end })
    await expectToStay(() => overlay.getGeometry(), 200)

    await overlay.placementAction(opposite).click()
    await expect(button).toBeEnabled()
  })
}

for (const action of ['Move up', 'Move down', 'Increase width', 'Increase height']) {
  test(`keeps ${action} under the pointer for ten clicks in one place`, async ({ page, overlay, openOverlay }) => {
    const start = { x: 100, y: 80, width: 400, height: 300 }
    await openOverlay({ layout: start })
    await overlay.openPlacement()
    const panelBounds = await boundsOf(overlay.placementPanel())
    const button = await centerOf(overlay.placementAction(action))
    for (let step = 1; step <= 10; step += 1) {
      await page.mouse.click(button.x, button.y)
      const expected = {
        x: start.x,
        y: action === 'Move up' ? Math.max(0, start.y - step * 10) : action === 'Move down' ? start.y + step * 10 : start.y,
        width: start.width + (action === 'Increase width' ? step * 10 : 0),
        height: start.height + (action === 'Increase height' ? step * 10 : 0),
      }
      await overlay.expectLayout(expected, `${action}, click ${step}`)
      await expectSameBounds(overlay.placementPanel(), panelBounds)
      await overlay.expectControlsUnder(expected)
    }
  })
}

test('keeps the menu in place at the largest size, and does not change the other side', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout: { x: 100, y: 10, width: 822, height: 638 } })
  await overlay.openPlacement()
  const panelBounds = await boundsOf(overlay.placementPanel())
  for (const [action, expected] of [
    ['Increase width', { x: 100, y: 10, width: 832, height: 638 }],
    ['Increase height', { x: 100, y: 10, width: 832, height: 648 }],
  ] as const) {
    const button = await centerOf(overlay.placementAction(action))
    for (let step = 0; step < 3; step += 1) {
      await page.mouse.click(button.x, button.y)
      await overlay.expectLayout(expected)
      await expectSameBounds(overlay.placementPanel(), panelBounds)
      await overlay.expectControlsUnder(expected)
    }
  }
})

const expectSameBounds = async (locator: Locator, expected: Box) => {
  const bounds = await boundsOf(locator)
  for (const side of ['x', 'y', 'width', 'height'] as const) expect(bounds[side], side).toBeCloseTo(expected[side], 1)
}

test('restores the place and size from when the menu was opened, each time anew', async ({ extension, overlay, openOverlay }) => {
  const opened = { x: 300, y: 180, width: 400, height: 400 }
  await openOverlay({ layout: opened })
  await overlay.openPlacement()
  const restore = overlay.placementAction('Restore previous layout')
  await expect(restore).toBeDisabled()
  await overlay.placementAction('Move right').click()
  await overlay.placementAction('Decrease height').click()
  await expect(restore).toBeEnabled()
  await restore.click()
  await overlay.expectLayout(opened)
  await expect(restore).toBeDisabled()
  expect(await savedLayout(extension)).toEqual({ ...opened, pinned: true })

  await overlay.placementAction('Move right').click()
  await overlay.expectLayout({ ...opened, x: 310 })
  await overlay.placementButton().click()
  await overlay.placementButton().click()
  await expect(restore).toBeDisabled()
  await overlay.placementAction('Move down').click()
  await restore.click()
  await overlay.expectLayout({ ...opened, x: 310 })
})

test('closes with a click on the player, which still receives the click', async ({ scenario, overlay, openOverlay }) => {
  await openOverlay({ layout: { x: 10, y: 10, width: 240, height: 180 } })
  await overlay.openPlacement()
  await expect(overlay.placementButton()).toHaveAttribute('aria-expanded', 'true')
  await overlay.clickPlayerBoundaryProbe()
  await expect(overlay.placementButton()).toHaveAttribute('aria-expanded', 'false')
  expect(await overlay.boundaryProbeClicks()).toBe(1)
  expect(await scenario.isFullscreen()).toBe(true)
})

test('closes when the viewer turns to the chat, and leaves an unsent message alone', async ({ page, extension, overlay, openOverlay }) => {
  const chatLayout = { x: 10, y: 10, width: 480, height: 360 }
  await openOverlay({ layout: chatLayout, youtube: liveStream({ chat: 'purchases' }) })
  await overlay.openPlacement()
  const composer = overlay.chat().locator('[aria-label="Chat draft"]')
  await composer.click({ position: { x: 12, y: 8 } })
  await expect(overlay.placementButton()).toHaveAttribute('aria-expanded', 'false')
  await expect(composer).toBeFocused()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('hello')
  await expect(composer).toHaveText('hello')
  expect(await purchaseEvents(overlay.chat())).toEqual(NO_PURCHASE_EVENTS)
  expect(await savedLayout(extension)).toEqual({ ...chatLayout, pinned: true })
})

test('stays closed after the settings were opened from it', async ({ overlay, openOverlay }) => {
  await openOverlay({ layout: { x: 10, y: 10, width: 240, height: 180 } })
  await overlay.openPlacement()
  await overlay.settingsButton().click()
  await overlay.settingsFrame().locator('[data-ylc-setting-close-button]').click()
  await expect(overlay.settingsWindow()).toHaveCount(0)
  await expect(overlay.placementButton()).toHaveAttribute('aria-expanded', 'false')
  await expect(overlay.placementPanel()).toHaveCount(0)
})

test('closes when Tab leaves it, without holding back the focus', async ({ page, scenario, overlay, openOverlay }) => {
  await openOverlay({ layout: { x: 10, y: 10, width: 240, height: 180 } })
  await page.locator('#shadow-root-live-chat').evaluate(host => {
    host.insertAdjacentHTML('afterend', '<button type="button">Continue watching</button>')
  })
  await overlay.openPlacement()
  await page.keyboard.press('Tab')
  await expect(overlay.placementAction('Close')).toBeFocused()
  await overlay.placementAction('Increase height').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Continue watching', exact: true })).toBeFocused()
  await expect(overlay.placementPanel()).toHaveCount(0)
  await expect(overlay.placementButton()).toHaveAttribute('aria-expanded', 'false')
  expect(await scenario.isFullscreen()).toBe(true)
})

test('follows the chat while it is resized, and back when Escape cancels', async ({ page, extension, overlay, openOverlay }) => {
  const start = { x: 100, y: 80, width: 400, height: 300 }
  await openOverlay({ layout: start })
  await overlay.openPlacement()
  const expectMenuAt = async (chat: Box) => {
    await overlay.expectControlsUnder(chat)
    await expect(async () => {
      const panel = await boundsOf(overlay.placementPanel())
      expect(panel.x + panel.width).toBeCloseTo(chat.x + chat.width, 1)
      expect(panel.y + panel.height).toBeCloseTo(chat.y + chat.height + 2, 1)
      expect(panel.y).toBeGreaterThanOrEqual(4)
    }).toPass({ timeout: 3000 })
  }
  await expectMenuAt(start)

  // The lower left corner lies outside the menu, which is aligned to the right.
  await overlay.startResize('bottomLeft', { x: 40, y: 40 })
  const resized = { x: 140, y: 80, width: 360, height: 340 }
  await overlay.expectLayout(resized)
  await expectMenuAt(resized)

  await page.keyboard.press('Escape')
  await overlay.expectLayout(start)
  await expectMenuAt(start)
  await overlay.finishPointerGesture()
  await expectMenuAt(start)
  expect(await savedLayout(extension)).toEqual({ ...start, pinned: true })
})

test('scrolls inside a small chat at the upper edge of the player', async ({ page, overlay, openOverlay }) => {
  await openOverlay({ layout: { x: 10, y: 0, width: 240, height: 180 } })
  await overlay.openPlacement()
  const panel = overlay.placementPanel()
  expect((await boundsOf(panel)).y).toBeGreaterThanOrEqual(4)
  await expect(overlay.placementAction('Move up')).toBeDisabled()
  await overlay.placementAction('Move down').click()
  await overlay.expectLayout({ x: 10, y: 10, width: 240, height: 180 })
  await panel.hover()
  await page.mouse.wheel(0, 400)
  await expect.poll(() => panel.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
  await overlay.placementAction('Close').click()
  await expect(panel).toHaveCount(0)
  await expect(overlay.placementButton()).toBeFocused()
})
