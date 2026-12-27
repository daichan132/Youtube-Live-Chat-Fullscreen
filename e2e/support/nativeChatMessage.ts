import type { FrameLocator } from '@playwright/test'

const MESSAGE = '[data-fixture-message]'

/** The parts of a message whose typography can differ from the surrounding chat. */
export const MESSAGE_TEXTS = [`${MESSAGE} #message`, `${MESSAGE} #message a`, `${MESSAGE} #author-name`, `${MESSAGE} #timestamp`]

/** Adds a member's message to the chat, with the parts and the styles that YouTube gives it. */
export const addMessage = async (chat: FrameLocator) => {
  await chat.locator('body').evaluate(body => {
    const list = body.querySelector('yt-live-chat-item-list-renderer')
    if (!list) throw new Error('The local chat has no list of messages.')
    document.documentElement.setAttribute('live-chat-typography-migration', '')
    document.head.insertAdjacentHTML(
      'beforeend',
      `<style>
        :root { --yt-live-chat-sponsor-color: rgb(15, 157, 88); }
        body { font-family: Arial, sans-serif; }
        html[live-chat-typography-migration] yt-live-chat-renderer,
        html[live-chat-typography-migration] yt-live-chat-text-message-renderer[enable-improved-visibility-style],
        html[live-chat-typography-migration] #timestamp.yt-live-chat-text-message-renderer { font-family: Roboto, Arial, sans-serif; }
        yt-live-chat-text-message-renderer { display: block; line-height: 20px; }
        :is(#content, #message).yt-live-chat-text-message-renderer { font-size: 13px; line-height: 20px; }
        yt-live-chat-author-chip, #author-name.yt-live-chat-author-chip { font-size: 13px; line-height: 20px; }
        #timestamp.yt-live-chat-text-message-renderer { font-size: 11px; line-height: 16px; }
      </style>`,
    )
    if (!body.querySelector('#items')) list.insertAdjacentHTML('beforeend', '<div id="items"></div>')
    body.querySelector('#items')?.insertAdjacentHTML(
      'afterbegin',
      `<yt-live-chat-text-message-renderer data-fixture-message enable-improved-visibility-style>
        <span id="author-photo" class="yt-live-chat-text-message-renderer">Picture</span>
        <span id="timestamp" class="yt-live-chat-text-message-renderer">12:34</span>
        <div id="content" class="yt-live-chat-text-message-renderer">
          <yt-live-chat-author-chip class="yt-live-chat-text-message-renderer">
            <span id="author-name" class="member yt-live-chat-author-chip">A member</span>
          </yt-live-chat-author-chip>
          <span id="message" class="yt-live-chat-text-message-renderer">A message with a <a href="https://example.invalid/">link</a></span>
        </div>
      </yt-live-chat-text-message-renderer>`,
    )
  })
  return chat.locator(MESSAGE)
}
