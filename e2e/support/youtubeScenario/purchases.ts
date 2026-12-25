import type { FrameLocator } from '@playwright/test'

type PurchaseEvents = {
  /** What the viewer opened, in order. */
  opened: string[]
  /** Clicks that did not reach YouTube as the viewer made them. */
  alteredClicks: number
  newWindows: number
  /** How often the last button of a purchase was pressed. Nothing can be bought on the local pages. */
  confirmed: number
}

declare global {
  interface Window {
    __ylcPurchaseEvents?: PurchaseEvents
  }
}

export const NO_PURCHASE_EVENTS: PurchaseEvents = { opened: [], alteredClicks: 0, newWindows: 0, confirmed: 0 }

/** What has happened to the support menu of a local chat so far. */
export const purchaseEvents = (chat: FrameLocator) =>
  chat.locator('body').evaluate((): PurchaseEvents => {
    if (!window.__ylcPurchaseEvents) throw new Error('This local chat has no support menu.')
    return { ...window.__ylcPurchaseEvents }
  })

/** The script of a local chat with purchases starts with this, and calls `opened` in its handlers. */
export const purchaseEventsScript = `
  const purchases = window.__ylcPurchaseEvents = ${JSON.stringify(NO_PURCHASE_EVENTS)};
  const opened = (name, event) => {
    purchases.opened.push(name);
    queueMicrotask(() => { if (!event.isTrusted || event.defaultPrevented) purchases.alteredClicks++; });
  };
  window.open = () => { purchases.newWindows++; return null; };`
