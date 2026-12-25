import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@e2e/fixtures'
import { SHADOW_HOST, switchButtonContainerSelector } from '@e2e/utils/selectors'
import type { Page } from '@playwright/test'

// Everything that a program can judge of WCAG 2.2 A and AA, on every part of the interface and in both themes.
// It includes the contrast of every text that is in view.

test.use({ reducedMotion: 'reduce' })

const expectNoViolations = async (page: Page, { part, known = [] }: { part?: string; known?: string[] } = {}) => {
  const rules = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
  // The page of YouTube around the overlay and the chat in it are not ours.
  if (part) rules.include(part).exclude('[data-ylc-chat]')
  const violations = (await rules.analyze()).violations.filter(({ id }) => !known.includes(id))
  expect(violations.map(({ id, help, nodes }) => ({ id, help, elements: nodes.map(node => node.target.join(' ')) }))).toEqual([])
}

for (const theme of ['light', 'dark'] as const) {
  test(`the popup in the ${theme} theme`, async ({ page, openPopupPage }) => {
    const popup = await openPopupPage({ theme })
    await expectNoViolations(page)
    await popup.chat().click()
    await expectNoViolations(page)

    await popup.chooseBackup({ version: 2, globalSetting: {}, chatSettings: {} })
    await expectNoViolations(page)
    await popup.confirmation().apply.click()
    await expect(popup.result()).toBeVisible()
    await expectNoViolations(page)

    await popup.failToSave()
    await popup.chat().click()
    await expect(popup.saveError()).toBeVisible()
    await expectNoViolations(page)
  })

  test(`the settings in the ${theme} theme`, async ({ page, openSettingsPage }) => {
    const settings = await openSettingsPage({ theme })
    await expectNoViolations(page)
    await settings.switch("Show Members' Messages Only").scrollIntoViewIfNeeded()
    await expectNoViolations(page)

    await settings.font().click()
    await expect(settings.fontSearch()).toBeFocused()
    await expectNoViolations(page)
    await settings.fontSearch().fill('no font has this name')
    await expect(settings.fonts().getByRole('option')).toHaveCount(0)
    await expectNoViolations(page)
    await page.keyboard.press('Escape')

    await settings.color('Background Color').click()
    await expect(settings.colorPicker()).toBeVisible()
    await expectNoViolations(page)
  })

  test(`the presets in the ${theme} theme`, async ({ page, openSettingsPage }) => {
    // The preset in use shows "Current" but is read out as "Apply Standard".
    const known = ['label-content-name-mismatch']
    const settings = await openSettingsPage({ theme })
    await settings.presetsTab().click()
    await expectNoViolations(page, { known })
    await settings.addPreset().click()
    await expect(settings.presets()).toHaveCount(8)
    await expectNoViolations(page, { known })

    await settings.preset('standard').remove.click()
    await expect(settings.deletion().dialog).toBeVisible()
    await expectNoViolations(page)
    await settings.deletion().confirm.hover()
    await expectNoViolations(page)
  })

  test(`the overlay in the ${theme} theme`, async ({ page, overlay, openOverlay }) => {
    await openOverlay({ theme })
    await overlay.openPlacement()
    await expectNoViolations(page, { part: SHADOW_HOST })
    await page.keyboard.press('Escape')
    await expectNoViolations(page, { part: switchButtonContainerSelector })
    await overlay.openSettings()
    await expectNoViolations(page, { part: SHADOW_HOST })
  })
}
