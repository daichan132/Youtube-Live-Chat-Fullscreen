import { expect, type Page } from '@playwright/test'

/** The toolbar popup. Its parts have their English names here. */
export class Popup {
  constructor(readonly page: Page) {}

  private button(name: string) {
    return this.page.locator('.ylc-popup-actions').getByRole('button', { name, exact: true })
  }

  /** The card with everything in it. */
  card() {
    return this.page.locator('.ylc-popup')
  }

  chat() {
    return this.page.getByRole('switch', { name: 'Fullscreen Chat', exact: true })
  }

  theme(name: 'Auto' | 'Light' | 'Dark') {
    return this.page.getByRole('radio', { name, exact: true })
  }

  language() {
    return this.page.getByRole('combobox')
  }

  exportButton() {
    return this.button('Export')
  }

  importButton() {
    return this.button('Import')
  }

  /** The question before a backup replaces the settings. */
  confirmation() {
    const dialog = this.page.getByRole('dialog', { name: 'Import', exact: true })
    return {
      dialog,
      apply: dialog.getByRole('button', { name: 'Apply', exact: true }),
      cancel: dialog.getByRole('button', { name: 'Cancel', exact: true }),
    }
  }

  /** From now on nothing can be saved, as when the storage is full. */
  async failToSave() {
    await this.page.evaluate(() => {
      chrome.storage.local.set = async () => {
        throw new Error('The storage is full')
      }
    })
  }

  /** Says that a choice could not be saved, and offers to try again. */
  saveError() {
    return this.page.getByRole('alert')
  }

  /** What has become of the import. */
  result() {
    return this.page.getByRole('region', { name: 'Import', exact: true })
  }

  /** Chooses a file, as a viewer does, up to the question. */
  async chooseBackup(backup: unknown) {
    const chooser = this.page.waitForEvent('filechooser')
    await this.importButton().click()
    await (await chooser).setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) })
    await expect(this.confirmation().dialog).toBeVisible()
  }

  async importBackup(backup: unknown) {
    await this.chooseBackup(backup)
    await this.confirmation().apply.click()
    await expect(this.result()).toContainText('Import completed.')
  }
}
