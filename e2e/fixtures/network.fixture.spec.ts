import { expect, test } from '@e2e/fixtures'

// The tests on local pages must not depend on the network, or on what YouTube looks like today.
test('stops every request that no local page answers', async ({ page }) => {
  for (const url of ['https://www.youtube.com/watch?v=not-a-local-page', 'http://network-sentinel.invalid/']) {
    await expect(page.goto(url)).rejects.toThrow('ERR_BLOCKED_BY_CLIENT')
  }
})
