import { expect, test } from '@e2e/fixtures'
import { tabThrough } from '@e2e/utils/tabThrough'

// With the keyboard, every control shows clearly that it is the one in use. The controls over the video take their
// colors from the chat and are covered in `overlay/controls`.

test.use({ reducedMotion: 'reduce' })

/** Three sides of the smallest control, or all of a wide one, with some room for round corners. */
const CLEAR = 0.7

const looks = [
  { look: 'the light theme', theme: 'light', contrast: 3 },
  { look: 'the dark theme', theme: 'dark', contrast: 3 },
  // The palette is the viewer's own. The one that the browser brings for tests marks the focus in a pale blue.
  { look: 'forced colors', theme: 'light', contrast: 1.3, forcedColors: 'active' },
] as const

for (const { look, theme, contrast, ...media } of looks) {
  test.describe(look, () => {
    test.use(media)

    test(`marks the control that the keyboard has reached in ${look}`, async ({ page, openPopupPage, openSettingsPage }) => {
      const expectMarked = async (...some: string[]) => {
        const stops = await tabThrough(page, { contrast })
        expect(stops.map(({ control }) => control)).toEqual(expect.arrayContaining(some))
        expect(stops.filter(({ ring }) => ring < CLEAR)).toEqual([])
      }
      await openPopupPage({ theme })
      await expectMarked('Fullscreen Chat', 'Support on Ko-fi')

      const settings = await openSettingsPage({ theme })
      await expectMarked('Settings', 'Close', 'Show When Idle', 'Text Size', 'Donate')

      await settings.presetsTab().click()
      await expectMarked('Reorder Standard', 'Delete Colorful', 'Save Current Settings')
    })
  })
}

test('reaches every control with Tab, in the order in which they are read', async ({ page, openPopupPage }) => {
  await openPopupPage()
  expect((await tabThrough(page)).map(({ control }) => control)).toEqual([
    'Fullscreen Chat',
    'Auto',
    'Select language',
    'Export',
    'Import',
    'Write a review',
    'Firefox edition',
    'Star on GitHub',
    'Support on Ko-fi',
  ])
})
