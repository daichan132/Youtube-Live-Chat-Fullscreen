import { expect, type FrameLocator } from '@playwright/test'
import { expectToStay } from './steady'

const MARK = 'data-fixture-same-page'

/**
 * Marks the page inside a chat, so that a test can tell later whether it is still the same one. An iframe that is
 * moved in the ordinary way, or gets its address again, loads a new page: an unsent message, the place in the
 * list and the sign-in are gone, and so is the mark.
 */
export const markPage = (chat: FrameLocator) => chat.locator('body').evaluate((body, mark) => body.setAttribute(mark, ''), MARK)

export const expectSamePage = async (chat: FrameLocator) => {
  await expect(chat.locator(`body[${MARK}]`), 'the page inside the chat was loaded again').toBeAttached()
  // A new page takes a moment to come, and the marked one is there until then.
  await expectToStay(() => chat.locator(`body[${MARK}]`).count(), 150)
}
