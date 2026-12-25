import type { FrameLocator, Page } from '@playwright/test'

/** The settings window: in its frame over the video, or on a page of its own. */
export class SettingsWindow {
  constructor(private document: Page | FrameLocator) {}

  private button(name: string) {
    return this.document.getByRole('button', { name, exact: true })
  }

  panel() {
    return this.document.locator('.ylc-setting-panel')
  }

  header() {
    return this.panel().locator('header')
  }

  footer() {
    return this.panel().locator('footer')
  }

  settingsTab() {
    return this.document.locator('#ylc-tab-setting')
  }

  presetsTab() {
    return this.document.locator('#ylc-tab-preset')
  }

  /** What the chosen tab shows. It scrolls between the header and the footer. */
  body() {
    return this.document.getByRole('tabpanel')
  }

  undo() {
    return this.button('Undo style change')
  }

  redo() {
    return this.button('Redo style change')
  }

  closeButton() {
    return this.document.locator('[data-ylc-setting-close-button]')
  }

  slider(name: 'Blur' | 'Text Size' | 'Text Shadow' | 'Message Spacing') {
    return this.document.getByRole('slider', { name, exact: true })
  }

  /** The number that a slider shows above its thumb while it changes. */
  sliderValue() {
    return this.document.locator('.ylc-range-feedback')
  }

  switch(name: string) {
    return this.document.getByRole('switch', { name, exact: true })
  }

  /** Opens the color picker. Its name ends with the current color. */
  color(name: 'Background Color' | 'Text Color' | 'Member Name Color') {
    return this.document.getByRole('button', { name: new RegExp(`^${name} `) })
  }

  colorPicker() {
    return this.document.getByRole('dialog', { name: 'Color picker', exact: true })
  }

  pickerSlider(name: 'Color' | 'Hue' | 'Alpha') {
    return this.colorPicker().getByRole('slider', { name, exact: true })
  }

  /** Opens the list of fonts. Its name ends with the current font. */
  font() {
    return this.document.getByRole('button', { name: /^Font / })
  }

  fontSearch() {
    return this.document.getByRole('combobox', { name: 'Search fonts', exact: true })
  }

  fonts() {
    return this.document.getByRole('listbox')
  }

  presets() {
    return this.document.locator('[data-ylc-preset-item]')
  }

  /** One row of the presets, by the id that it is saved with. */
  preset(id: string) {
    const row = this.document.locator(`[data-ylc-preset-item="${id}"]`)
    return {
      row,
      grip: row.locator('.ylc-preset-grip'),
      name: row.locator('.ylc-preset-name'),
      apply: row.locator('.ylc-preset-apply'),
      remove: row.locator('.ylc-preset-del'),
    }
  }

  addPreset() {
    return this.document.locator('[data-ylc-add-preset]')
  }

  /** The question before a preset is deleted. */
  deletion() {
    const confirm = this.document.locator('.ylc-btn-danger')
    const dialog = this.document.getByRole('dialog').filter({ has: confirm })
    return { dialog, text: dialog.getByRole('region'), cancel: dialog.locator('.ylc-btn').first(), confirm }
  }
}
