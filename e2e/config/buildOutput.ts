/** The build that the browser tests load. Production checks name the unpacked production package instead. */
export const E2E_EXTENSION_OUTPUT_DIR = process.env.YLC_EXTENSION_OUTPUT_DIR ?? '.output/chrome-mv3-testing'
