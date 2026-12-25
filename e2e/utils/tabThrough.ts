import { changedPixels, decodePng } from '@e2e/support/pixelMetrics'
import type { Page } from '@playwright/test'

type Stop = {
  control: string
  /** How much of a line of two pixels around the control, or around the thumb of a slider, appears with the focus. */
  ring: number
}

/** Presses Tab once around the page or a dialog, and compares a picture of each control with one without the focus. */
export const tabThrough = async (page: Page, { contrast = 3 } = {}) => {
  const stops: Stop[] = []
  const visited = await page.evaluateHandle(() => new Set<Element>([document.body]))
  for (;;) {
    await page.keyboard.press('Tab')
    const focused = await page.evaluateHandle(() => document.activeElement as HTMLElement)
    const seen = await focused.evaluate((element, visited) => {
      if (visited.has(element)) return null
      visited.add(element)
      const label = element.closest('label')
      // A radio button is invisible itself. Its label is what the viewer sees.
      const painted = label && element.matches('[type="radio"]') ? label : element
      // The edge of a scrolling list can cut off a part of the line.
      painted.scrollIntoView({ block: 'center' })
      const { x, y, width, height } = painted.getBoundingClientRect()
      const [left, top] = [Math.max(0, Math.floor(x) - 6), Math.max(0, Math.floor(y) - 6)]
      return {
        control: element.getAttribute('aria-label') ?? (label ?? element).textContent ?? '',
        size: element.matches('[type="range"]') ? { width: 14, height: 14 } : { width, height },
        clip: {
          x: left,
          y: top,
          width: Math.min(innerWidth, Math.ceil(x + width) + 6) - left,
          height: Math.min(innerHeight, Math.ceil(y + height) + 6) - top,
        },
      }
    }, visited)
    if (!seen) return stops
    const picture = async () => decodePng(await page.screenshot({ clip: seen.clip, animations: 'disabled' }))
    const marked = await picture()
    await focused.evaluate(element => element.blur())
    const line = 2 * 2 * (seen.size.width + seen.size.height + 4)
    stops.push({ control: seen.control, ring: changedPixels(await picture(), marked, contrast) / line })
    // The next Tab goes on from here.
    await focused.evaluate(element => element.focus())
  }
}
