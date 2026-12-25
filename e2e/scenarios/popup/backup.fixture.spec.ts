import { readFile } from 'node:fs/promises'
import { expect, test } from '@e2e/fixtures'
import { Popup } from '@e2e/pages/Popup'
import { addMessage, MESSAGE_TEXTS } from '@e2e/support/nativeChatMessage'
import { boundsOf, centerOf, expectInside } from '@e2e/utils/bounds'
import { savedAppearance } from '@e2e/utils/storageHelper'
import { expectStyles } from '@e2e/utils/styles'

// Backups through a real file chooser and a real download. Which files are taken, and what is made of the values in
// them, is covered in `backup.unit.spec.ts` and `DataTransfer.dom.spec.tsx`.

test('takes over a backup of the first version, and saves the same choices to a new file', async ({ page, openPopupPage }) => {
  const popup = await openPopupPage()
  await popup.importBackup({
    version: 1,
    exportedAt: '2024-01-01T00:00:00.000Z',
    globalSetting: { ytdLiveChat: false, themeMode: 'dark' },
    ytdLiveChat: {
      fontSize: 24,
      blur: 10,
      alwaysOnDisplay: false,
      presetItemIds: ['mine'],
      presetItemStyles: { mine: { fontSize: 18 } },
      presetItemTitles: { mine: 'My preset' },
    },
  })

  await page.reload()
  await expect(popup.chat()).not.toBeChecked()
  await expect(popup.theme('Dark')).toBeChecked()

  const downloading = page.waitForEvent('download')
  await popup.exportButton().click()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(/^yt-livechat-fullscreen-backup-\d{4}-\d{2}-\d{2}\.json$/)
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(backup).toEqual({
    version: 2,
    exportedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    globalSetting: { ytdLiveChat: false, themeMode: 'dark' },
    chatSettings: expect.objectContaining({
      profile: expect.objectContaining({
        appearance: expect.objectContaining({ fontSize: 24, blur: 10 }),
        display: expect.objectContaining({ idleVisibility: 'auto-hide' }),
      }),
      presets: [expect.objectContaining({ kind: 'custom', id: 'mine', name: 'My preset' })],
    }),
  })
})

test('changes a chat that is open: its look, its place and its presets', async ({
  page,
  extension,
  openOverlay,
  overlay,
  openPopupBehind,
}) => {
  await openOverlay()
  await addMessage(overlay.chat())
  const popup = await openPopupBehind()
  const importChat = (fontSize: number, rect: { x: number; y: number; width: number; height: number }, preset: string) =>
    popup.importBackup({
      version: 2,
      globalSetting: {},
      chatSettings: {
        profile: { appearance: { fontSize } },
        geometry: { reference: 'player', rect, pinned: true },
        presets: [{ kind: 'custom', id: preset, name: preset, profile: {} }],
      },
    })
  const savedPresets = async () => (await savedAppearance(extension))?.presets.map(preset => preset.id)

  await importChat(22, { x: 0.125, y: 0.125, width: 0.25, height: 0.375 }, 'first')
  await page.bringToFront()
  await expectStyles(overlay.chat(), 'font-size', '22px', MESSAGE_TEXTS)
  await overlay.expectLayout({ x: 160, y: 90, width: 320, height: 270 })
  await expect.poll(savedPresets).toEqual(['first'])

  await importChat(31, { x: 0.25, y: 0.25, width: 0.375, height: 0.5 }, 'second')
  await page.bringToFront()
  await expectStyles(overlay.chat(), 'font-size', '31px', MESSAGE_TEXTS)
  await overlay.expectLayout({ x: 320, y: 180, width: 480, height: 360 })
  await expect.poll(savedPresets).toEqual(['second'])
})

test('asks first, and leaves everything as it was without a yes', async ({ page, extension, openPopupPage }) => {
  const popup = await openPopupPage()
  const { dialog, cancel } = popup.confirmation()
  const before = await extension.storage.get()
  for (const refuse of [() => page.keyboard.press('Escape'), () => cancel.click()]) {
    await popup.chooseBackup({ version: 2, globalSetting: { ytdLiveChat: false }, chatSettings: {} })
    await expect.poll(() => dialog.evaluate(element => element.contains(document.activeElement))).toBe(true)

    await refuse()

    await expect(dialog).toHaveCount(0)
    await expect(popup.importButton()).toBeFocused()
    expect(await extension.storage.get()).toEqual(before)
  }
})

test('has its place in the middle of the tab that Firefox opens for a backup', async ({ page, extension }) => {
  const popup = new Popup(page)
  await page.goto(`${extension.url('popup.html')}?backup`)
  await expect(popup.importButton()).toBeFocused()
  expect((await centerOf(popup.card())).x).toBeCloseTo(640, 0)
  await expectInside(popup.card(), { width: 1280, height: 720 })

  await popup.chooseBackup({ version: 2, globalSetting: {}, chatSettings: {} })
  const { x, y } = await centerOf(popup.confirmation().dialog.locator('.ylc-popup-sheet'))
  expect([x, y]).toEqual([expect.closeTo(640, 0), expect.closeTo(360, 0)])

  await popup.confirmation().apply.click()
  // The result sits under the card, so the button that receives the focus stays in view.
  await expectInside(popup.result(), { width: 1280, height: 720 })
  const card = await boundsOf(popup.card())
  expect((await boundsOf(popup.result())).y).toBeGreaterThanOrEqual(card.y + card.height)
})
