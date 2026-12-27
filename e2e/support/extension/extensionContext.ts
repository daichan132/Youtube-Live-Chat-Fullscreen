import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { E2E_EXTENSION_OUTPUT_DIR } from '@e2e/config/buildOutput'
import { resolveExtensionLaunchMode } from '@e2e/support/extensionLaunchMode'
import { PAGE_HELPERS_INIT_SCRIPT } from '@e2e/support/pageHelpers'
import { chromium, type Page } from '@playwright/test'

const extensionOutputPath = path.resolve(E2E_EXTENSION_OUTPUT_DIR)
let resolvedBrowserVersion: { executablePath: string; version: string } | null = null

const readBrowserVersion = async (executablePath: string) => {
  if (process.platform === 'win32') {
    // chrome.exe --version can open a window without writing a version to stdout.
    const browser = await chromium.launch({ executablePath, headless: true })
    try {
      return browser.version()
    } finally {
      await browser.close()
    }
  }
  const versionOutput = execFileSync(executablePath, ['--version'], { encoding: 'utf8' })
  const version = versionOutput.match(/\d+(?:\.\d+){3}/)?.[0]
  if (!version) throw new Error(`Could not resolve browser version from: ${versionOutput.trim()}`)
  return version
}

const resolveBrowserVersion = async (executablePath: string) => {
  if (resolvedBrowserVersion?.executablePath === executablePath) return resolvedBrowserVersion.version
  const version = await readBrowserVersion(executablePath)
  resolvedBrowserVersion = { executablePath, version }
  return version
}

export const launchExtensionContext = async (userDataDir: string, hasTouch = false) => {
  const customExecutablePath = process.env.YLC_BROWSER_EXECUTABLE_PATH?.trim()
  const executablePath = customExecutablePath || chromium.executablePath()
  const launchMode = resolveExtensionLaunchMode(process.env, {
    browserVersion: await resolveBrowserVersion(executablePath),
  })
  const context = await chromium.launchPersistentContext(userDataDir, {
    // Another browser brings its own version, so it gets no channel and says itself what it is.
    ...(customExecutablePath ? { headless: launchMode.headless, executablePath } : launchMode),
    hasTouch,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [`--disable-extensions-except=${extensionOutputPath}`, `--load-extension=${extensionOutputPath}`, '--mute-audio'],
  })
  await context.addInitScript(PAGE_HELPERS_INIT_SCRIPT)
  return context
}

export const registerConsentHandler = (page: Page) =>
  page.addLocatorHandler(
    page.locator('button:has-text("Accept all"), button:has-text("I agree"), button:has-text("同意する")'),
    async button => {
      await button.first().click()
    },
    { noWaitAfter: true },
  )
