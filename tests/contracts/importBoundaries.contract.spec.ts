import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'

// Exercise the actual lint configuration, including its file globs, outside the working tree.
it('keeps test helpers out of the extension and production probes out of YouTube test preconditions', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'ylc-imports-'))
  const biome = createRequire(import.meta.url).resolve('@biomejs/biome/bin/biome')
  const catalog = '../../entrypoints/content/platform/youtube/selectorCatalog'
  const files = {
    'entrypoints/content/overlay/view.tsx': "import '@e2e/fixtures'",
    'shared/runtime/state.ts': "export { renderWithStore } from '../state/testUtils'",
    'entrypoints/background.ts': "import '../e2e/utils/selectors'",
    'e2e/utils/selectors.ts': `import '${catalog}'`,
    'e2e/scenarios/session/video.fixture.spec.ts': "import '@/entrypoints/content/platform/youtube/selectorCatalog.ts'",
    'e2e/support/youtubeScenario/pages.ts': "import '@/entrypoints/content/runtime/resolveChatDecision'",
    'entrypoints/content/overlay/view.dom.spec.tsx': "import 'vitest'",
    'shared/state/testUtils.ts': "import '@testing-library/react'",
    'e2e/support/compatibilityFingerprint.ts': `import '${catalog}'`,
    'e2e/utils/buttons.ts': "import '../../entrypoints/content/constants/domIds'",
  }
  try {
    copyFileSync('biome.json', join(cwd, 'biome.json'))
    for (const [file, source] of Object.entries(files)) {
      mkdirSync(join(cwd, dirname(file)), { recursive: true })
      writeFileSync(join(cwd, file), source)
    }
    const result = spawnSync(process.execPath, [biome, 'lint', '--reporter=json', '.'], { cwd, encoding: 'utf8' })
    const { diagnostics } = JSON.parse(result.stdout) as {
      diagnostics: { category: string; severity: string; location: { path: string } }[]
    }
    const errors = diagnostics.filter(item => item.category === 'lint/style/noRestrictedImports' && item.severity === 'error')
    expect(errors.map(item => item.location.path.replaceAll('\\', '/')).sort()).toEqual([
      'e2e/scenarios/session/video.fixture.spec.ts',
      'e2e/support/youtubeScenario/pages.ts',
      'e2e/utils/selectors.ts',
      'entrypoints/background.ts',
      'entrypoints/content/overlay/view.tsx',
      'shared/runtime/state.ts',
    ])
    expect(result.status, result.stderr).toBe(1)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
