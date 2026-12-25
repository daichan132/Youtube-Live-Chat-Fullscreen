import { execFileSync } from 'node:child_process'
import { expect, it } from 'vitest'

// The browser tests show that these pages work. This is about the scripts in `scripts/verify`: people run them by
// hand, in plain Node, which finds the files of the pages only when they import each other with `.ts`.
it('makes the local YouTube pages in plain Node too', () => {
  const script = `
    import { compileYouTubePage } from '${new URL('./compiler.ts', import.meta.url)}'
    import { liveStream } from '${new URL('./pages.ts', import.meta.url)}'
    process.stdout.write(JSON.stringify(compileYouTubePage(liveStream({ title: 'Made in Node' }))))`
  const page = execFileSync(process.execPath, ['--input-type=module', '--eval', script], {
    encoding: 'utf8',
    env: { ...process.env, NODE_OPTIONS: '' },
  })

  expect(JSON.parse(page)).toMatchObject({
    url: 'https://www.youtube.com/watch?v=ylc-live',
    html: expect.stringContaining('<title>Made in Node</title>'),
    chat: { pattern: '**/live_chat?*', html: expect.stringContaining('yt-live-chat-item-list-renderer') },
  })
})
