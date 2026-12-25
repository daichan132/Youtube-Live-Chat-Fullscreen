export const FIXTURE_PROJECT_NAME = 'fixture'
export const PRODUCTION_CHROME_PROJECT_NAME = 'production-chrome'
export const CANARY_PROJECT_NAME = 'canary'
export const STORE_ASSETS_PROJECT_NAME = 'store-assets'

/** These projects never reach the network. */
export const DETERMINISTIC_PROJECT_NAMES = [FIXTURE_PROJECT_NAME, PRODUCTION_CHROME_PROJECT_NAME] as const
