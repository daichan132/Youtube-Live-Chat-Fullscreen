import { type Extension, expect, test } from '@e2e/fixtures'
import type { SettingsWindow } from '@e2e/pages/SettingsWindow'
import { addMessage, MESSAGE_TEXTS } from '@e2e/support/nativeChatMessage'
import { boundsOf, centerOf, expectInside } from '@e2e/utils/bounds'
import { setRangeWithKeyboard } from '@e2e/utils/rangeInput'
import { savedAppearance, savedLayout } from '@e2e/utils/storageHelper'
import { expectStyles } from '@e2e/utils/styles'
import type { Page } from '@playwright/test'
import { DEFAULT_CHAT_SETTINGS } from '../../../shared/settings/migrateSettings'
import type { PresetEntry } from '../../../shared/settings/model'

// The logic of renaming, ordering and deleting is covered beside the components. Here are the parts that
// a browser decides: what typing replaces, where focus goes, what follows the pointer and what fits.

const { profile } = DEFAULT_CHAT_SETTINGS
const standard: PresetEntry = { kind: 'builtin', id: 'standard' }
const large = (id: string, name: string): PresetEntry => ({
  kind: 'custom',
  id,
  name,
  profile: { ...profile, appearance: { ...profile.appearance, fontSize: 24 } },
})

const order = (settings: SettingsWindow) =>
  settings.presets().evaluateAll(rows => rows.map(row => row.getAttribute('data-ylc-preset-item')))
const savedOrder = async (extension: Extension) => (await savedAppearance(extension))?.presets.map(({ id }) => id)

test('applies a preset to the chat without moving it, and marks every preset that looks like the chat', async ({
  extension,
  overlay,
  openOverlay,
}) => {
  await openOverlay({
    layout: { x: 100, y: 80, width: 420, height: 380 },
    presets: [standard, large('large', 'Large'), large('same', 'Same')],
  })
  const chat = overlay.chat()
  await addMessage(chat)
  const layout = await savedLayout(extension)
  const settings = await overlay.openSettings()
  const marked = () =>
    settings
      .presets()
      .evaluateAll(rows =>
        rows
          .filter(row => row.querySelector('[aria-pressed="true"].ylc-preset-apply'))
          .map(row => row.getAttribute('data-ylc-preset-item')),
      )
  await settings.presetsTab().click()
  await expect.poll(marked).toEqual(['standard'])
  const { apply } = settings.preset('large')
  await apply.click()
  await expectStyles(chat, 'font-size', '24px', MESSAGE_TEXTS)
  await expect.poll(marked).toEqual(['large', 'same'])
  await expect(apply).toHaveText('Current')
  await expect(apply).toBeFocused()
  const heights = await settings.presets().evaluateAll(rows => rows.map(row => row.getBoundingClientRect().height))
  expect(new Set(heights).size, 'the mark makes no row taller').toBe(1)
  await expect.poll(async () => (await savedAppearance(extension))?.profile.appearance.fontSize).toBe(24)
  expect(await savedLayout(extension)).toEqual(layout)

  await settings.settingsTab().click()
  await setRangeWithKeyboard(settings.slider('Text Size'), 26)
  await settings.presetsTab().click()
  await expect.poll(marked).toEqual([])
  await settings.undo().click()
  await expect.poll(marked).toEqual(['large', 'same'])
  await settings.undo().click()
  await expect.poll(marked).toEqual(['standard'])
  await expectStyles(chat, 'font-size', '13px', MESSAGE_TEXTS)
})

test('replaces the name of a new preset with what is typed at once', async ({ page, extension, openSettingsPage }) => {
  const settings = await openSettingsPage({ presets: [standard] })
  await settings.presetsTab().click()
  await settings.addPreset().click()
  await expect(settings.presets()).toHaveCount(2)
  const name = settings.presets().last().locator('.ylc-preset-name')
  await expect(name).toHaveValue('Untitled')
  await page.keyboard.type('Evening chat')
  await page.keyboard.press('Enter')
  await expect(name).toHaveValue('Evening chat')
  await expect.poll(async () => (await savedAppearance(extension))?.presets.at(-1)).toMatchObject({ kind: 'custom', name: 'Evening chat' })
})

test('moves a preset with the arrow keys, and puts it back when Tab goes on without dropping it', async ({
  page,
  extension,
  openSettingsPage,
}) => {
  const settings = await openSettingsPage({ presets: [standard, large('mine', 'Mine')] })
  await settings.presetsTab().click()
  const { grip, name } = settings.preset('mine')
  await grip.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowUp')
  await expect.poll(() => order(settings)).toEqual(['mine', 'standard'])
  await expect(grip, 'the row moved, and the focus with it').toBeFocused()
  await page.keyboard.press('Tab')
  await expect(name).toBeFocused()
  await expect(grip).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => order(settings)).toEqual(['standard', 'mine'])
  expect(await savedOrder(extension)).toEqual(['standard', 'mine'])

  await grip.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect.poll(() => savedOrder(extension)).toEqual(['mine', 'standard'])
})

test.describe('dragging', () => {
  const before = ['standard', 'mine', 'other']
  const after = ['mine', 'standard', 'other']
  const presets = [standard, large('mine', 'Mine'), large('other', 'Other')]

  /** Takes the first preset and holds it just past the middle of the second. */
  const dragFirstPastSecond = async (page: Page, settings: SettingsWindow) => {
    const rows = settings.presets()
    const { x, y } = await centerOf(rows.first().locator('.ylc-preset-grip'))
    const first = await boundsOf(rows.first())
    const past = (await centerOf(rows.nth(1))).y + 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + 2)
    await expect(page.locator('[data-ylc-preset-drag-preview]'), 'a click that shakes a little is not a drag').toHaveCount(0)
    await page.mouse.move(x, past, { steps: 8 })
    return { ...first, y: first.y + past - y }
  }

  test('follows the pointer, and saves the new order when the preset is dropped', async ({ page, extension, openSettingsPage }) => {
    const settings = await openSettingsPage({ presets })
    await settings.presetsTab().click()
    const expected = await dragFirstPastSecond(page, settings)
    const preview = page.locator('[data-ylc-preset-drag-preview]')
    await expect(async () => {
      const { x, y, width } = await boundsOf(preview)
      expect(x).toBeCloseTo(expected.x, 0)
      expect(y).toBeCloseTo(expected.y, 0)
      expect(width).toBeCloseTo(expected.width, 0)
    }).toPass({ timeout: 5000 })
    await expect.poll(() => order(settings)).toEqual(after)
    expect(await savedOrder(extension)).toEqual(before)
    await page.mouse.up()
    await expect(preview).toHaveCount(0)
    await expect(settings.preset('standard').grip).toBeFocused()
    await expect.poll(() => savedOrder(extension)).toEqual(after)
    await page.reload()
    await settings.presetsTab().click()
    await expect.poll(() => order(settings)).toEqual(after)
  })

  test('puts the preset back with Escape', async ({ page, extension, openSettingsPage }) => {
    const settings = await openSettingsPage({ presets })
    await settings.presetsTab().click()
    await dragFirstPastSecond(page, settings)
    await expect(page.locator('[data-ylc-preset-drag-preview]')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await expect(page.locator('[data-ylc-preset-drag-preview]')).toHaveCount(0)
    await expect.poll(() => order(settings)).toEqual(before)
    expect(await savedOrder(extension)).toEqual(before)
  })
})

test('stays empty after the last preset is deleted, and offers to add one', async ({ page, extension, openSettingsPage }) => {
  const settings = await openSettingsPage({ presets: [standard] })
  await settings.presetsTab().click()
  await settings.preset('standard').remove.click()
  await settings.deletion().confirm.click()
  await expect(settings.presets()).toHaveCount(0)
  await expect(settings.addPreset()).toBeFocused()
  await expect.poll(() => savedOrder(extension)).toEqual([])
  await page.reload()
  await settings.presetsTab().click()
  await expect(settings.addPreset()).toBeVisible()
  await expect(settings.presets()).toHaveCount(0)
})

test('asks before deleting a preset with a long name in a small window, with every part in reach of the keyboard', async ({
  page,
  extension,
  openSettingsPage,
}) => {
  const window = { width: 320, height: 280 }
  const name = '長いプリセット名の確認対象'.repeat(8).slice(0, 100)
  const settings = await openSettingsPage({ viewport: window, language: 'ja', presets: [large('long', name)] })
  await settings.presetsTab().click()
  const { remove } = settings.preset('long')
  const { dialog, text, cancel, confirm } = settings.deletion()
  await remove.click()
  await expect(text).toContainText(name)
  await expectInside(dialog.locator(':scope > div'), window, { tolerance: -11 })
  await expectInside(cancel, window)
  await expectInside(confirm, window)
  await page.keyboard.press('Tab')
  await expect(text).toBeFocused()
  const buttons = await boundsOf(cancel)
  await page.keyboard.press('End')
  await expect
    .poll(() => text.evaluate(({ scrollTop, scrollHeight, clientHeight }) => scrollHeight - clientHeight - scrollTop))
    .toBeLessThan(1)
  expect(await text.evaluate(({ scrollTop }) => scrollTop)).toBeGreaterThan(10)
  expect(await boundsOf(cancel), 'only the text scrolls').toEqual(buttons)

  await page.keyboard.press('Tab')
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(remove).toBeFocused()
  expect(await savedOrder(extension)).toEqual(['long'])
})
