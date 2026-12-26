import { writeFile } from 'node:fs/promises'
import { switchButtonContainerSelector, switchButtonSelector } from '@e2e/utils/selectors'
import type { Page, TestInfo } from '@playwright/test'

type BrowserLogCounts = {
  consoleCount: number
  pageErrorCount: number
}

export const observeBrowserLogs = (page: Page) => {
  const counts: BrowserLogCounts = { consoleCount: 0, pageErrorCount: 0 }
  const onConsole = () => {
    counts.consoleCount++
  }
  const onPageError = () => {
    counts.pageErrorCount++
  }
  page.on('console', onConsole)
  page.on('pageerror', onPageError)
  return {
    counts,
    dispose() {
      page.off('console', onConsole)
      page.off('pageerror', onPageError)
    },
  }
}

const readExtensionDiagnostics = (selectors: { switchContainer: string; switchButton: string }) => {
  const helpers = window.__ylcHelpers
  const nativeIframe = helpers.getNativeIframe()
  const extensionIframe = helpers.getExtensionIframe()
  const host = document.getElementById('shadow-root-live-chat')
  const root = host?.shadowRoot ?? null
  const controls = root?.querySelector('[data-ylc-control-rail]')
  return {
    fullscreen: document.fullscreenElement !== null,
    runtime: {
      fullscreen: document.fullscreenElement !== null,
      layoutClass: document.documentElement.classList.contains('ylc-fullscreen-chat-fix'),
      layoutStyle: document.getElementById('ylc-fullscreen-chat-layout-fix') !== null,
    },
    portals: {
      shadowHost: Boolean(host),
      shadowRoot: Boolean(root),
      overlayContainers: root?.querySelectorAll('[data-ylc-overlay-container]').length ?? 0,
      switchContainers: document.querySelectorAll(selectors.switchContainer).length,
      switchButtons: document.querySelectorAll(selectors.switchButton).length,
      controlsAcceptPointer: controls ? getComputedStyle(controls).pointerEvents === 'auto' : null,
      settingsFrame: Boolean(root?.querySelector('iframe[data-ylc-settings-frame]')),
    },
    nativeIframe: nativeIframe
      ? {
          documentReady: Boolean(helpers.readIframeHref(nativeIframe)),
          connected: nativeIframe.isConnected,
          unavailable: helpers.isDocUnavailable(nativeIframe.contentDocument),
        }
      : null,
    extensionIframe: extensionIframe
      ? {
          documentReady: Boolean(helpers.readIframeHref(extensionIframe)),
          owned: extensionIframe.getAttribute('data-ylc-owned') === 'true',
          directLive: extensionIframe.getAttribute('data-ylc-source') === 'live_direct',
          connected: extensionIframe.isConnected,
          unavailable: helpers.isDocUnavailable(extensionIframe.contentDocument),
        }
      : null,
  }
}

export const attachFailureDiagnostics = async (page: Page, testInfo: TestInfo, logs: BrowserLogCounts) => {
  if (testInfo.status === testInfo.expectedStatus) return
  const pageState = await page
    .evaluate(readExtensionDiagnostics, {
      switchContainer: switchButtonContainerSelector,
      switchButton: switchButtonSelector,
    })
    .catch(() => ({ captureError: 'unavailable' }))
  const path = testInfo.outputPath('extension-diagnostics.json')
  await writeFile(path, JSON.stringify({ page: pageState, logs }, null, 2))
  await testInfo.attach('extension-diagnostics', { path, contentType: 'application/json' })
}
