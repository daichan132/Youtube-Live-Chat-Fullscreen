import { expect, type Locator } from '@playwright/test'

export type Point = { x: number; y: number }
export type Size = { width: number; height: number }
export type Box = Point & Size

/** Where an element is painted. An element that is not painted fails here, by its own name. */
export const boundsOf = async (locator: Locator): Promise<Box> => {
  const bounds = await locator.boundingBox()
  if (!bounds) throw new Error(`Not painted: ${locator}`)
  return bounds
}

export const centerOf = async (locator: Locator): Promise<Point> => {
  const { x, y, width, height } = await boundsOf(locator)
  return { x: x + width / 2, y: y + height / 2 }
}

/** Waits until an element is painted entirely inside another one, or inside a window of that size. */
export const expectInside = async (inner: Locator, outer: Locator | Size, { tolerance = 0 } = {}) => {
  await expect(async () => {
    const box = await boundsOf(inner)
    const frame = 'boundingBox' in outer ? await boundsOf(outer) : { x: 0, y: 0, ...outer }
    expect(box.x, `left edge of ${inner}`).toBeGreaterThanOrEqual(frame.x - tolerance)
    expect(box.y, `top edge of ${inner}`).toBeGreaterThanOrEqual(frame.y - tolerance)
    expect(box.x + box.width, `right edge of ${inner}`).toBeLessThanOrEqual(frame.x + frame.width + tolerance)
    expect(box.y + box.height, `bottom edge of ${inner}`).toBeLessThanOrEqual(frame.y + frame.height + tolerance)
  }).toPass({ timeout: 5000 })
}
