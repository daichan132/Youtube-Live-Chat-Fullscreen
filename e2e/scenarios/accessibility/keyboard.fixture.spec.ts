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

for (const { key, direction } of [
  { key: 'Tab', direction: 'down' },
  { key: 'Shift+Tab', direction: 'up' },
]) {
  test(`shows the whole line around a control that ${key} has scrolled ${direction} to`, async ({ page, openSettingsPage }) => {
    const settings = await openSettingsPage({ viewport: { width: 420, height: 420 } })
    const panel = settings.body()
    if (direction === 'up') await panel.evaluate(body => body.scrollTo(0, body.scrollHeight))
    const cutOff: string[] = []
    let scrolled = 0
    let before = await panel.evaluate(body => body.scrollTop)
    for (let stop = 0; stop < 30; stop++) {
      await page.keyboard.press(key)
      const { name, room, top } = await panel.evaluate(body => {
        const focused = document.activeElement
        if (!focused || !body.contains(focused)) return { name: '', room: Number.POSITIVE_INFINITY, top: body.scrollTop }
        const [inner, outer] = [focused.getBoundingClientRect(), body.getBoundingClientRect()]
        return {
          name: focused.getAttribute('aria-label') ?? focused.id,
          room: Math.min(inner.top - outer.top, outer.bottom - inner.bottom),
          top: body.scrollTop,
        }
      })
      // The line is 2 pixels wide and 2 pixels away from the control.
      if (room < 4) cutOff.push(`${name}: ${room}`)
      if (top !== before) scrolled++
      before = top
    }
    expect(scrolled).toBeGreaterThan(2)
    expect(cutOff).toEqual([])
  })
}
