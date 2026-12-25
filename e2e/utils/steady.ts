import { expect } from '@playwright/test'

/**
 * Reads a value again and again for a while, and fails as soon as it changes: for tests that
 * something does not move, hide or open by itself. One look at the end would miss a short change.
 * Returns the value that stayed.
 */
export const expectToStay = async <Value>(read: () => Promise<Value>, milliseconds: number) => {
  const first = await read()
  const end = Date.now() + milliseconds
  while (Date.now() < end) {
    await new Promise(resolve => setTimeout(resolve, 25))
    expect<unknown>(await read()).toEqual(first)
  }
  return first
}
