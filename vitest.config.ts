import { defineConfig } from 'vitest/config'
import { WxtVitest } from 'wxt/testing/vitest-plugin'
import { coverageConfig } from './vitest.coverage.ts'

// The word before `.spec` decides where a test runs. `docs/testing/contracts.md` lists them.
export default defineConfig({
  // WXT resolves its dev URL for Vitest but never starts a server. Skip the localhost port probe in restricted environments.
  plugins: [WxtVitest({ dev: { server: { port: 3000, strictPort: true } } })],
  test: {
    clearMocks: true,
    restoreMocks: true,
    // WXT's plugin setup must run for each project to initialize the extension API mock.
    sharedViteServer: false,
    allowOnly: process.env.YLC_ALLOW_ONLY === '1',
    coverage: coverageConfig,
    exclude: ['**/node_modules/**', '**/.git/**', '.cache/**', '.output/**', '.wxt/**'],
    projects: [
      {
        extends: true,
        test: { name: 'core', environment: 'node', include: ['**/*.unit.spec.{ts,tsx}'] },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          environmentOptions: { jsdom: { url: 'https://www.youtube.com/' } },
          include: ['**/*.dom.spec.{ts,tsx}'],
          setupFiles: ['./tests/setup/dom.ts', './tests/setup/extension.ts'],
        },
      },
      {
        extends: true,
        test: { name: 'contracts', environment: 'node', include: ['**/*.contract.spec.{ts,tsx,mjs}'] },
      },
    ],
  },
})
