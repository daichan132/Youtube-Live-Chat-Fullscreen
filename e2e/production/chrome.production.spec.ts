import { test } from '@e2e/fixtures'
import { addMessage, MESSAGE_TEXTS } from '@e2e/support/nativeChatMessage'
import { expectStyles } from '@e2e/utils/styles'

// The other tests load a build of their own. This one loads the package that goes to the store.
test('works from the package for the store: the popup, the chat, and the settings over the video', async ({
  openPopupPage,
  openOverlay,
  overlay,
}) => {
  await openPopupPage()

  await openOverlay()
  await overlay.expectOwnChat('ylc-live')
  await addMessage(overlay.chat())

  const settings = await overlay.openSettings()
  await settings.slider('Text Size').press('ArrowRight')
  await expectStyles(overlay.chat(), 'font-size', '14px', MESSAGE_TEXTS)
})
