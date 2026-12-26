import { posix } from 'node:path'

// Path hints for docs/testing/contracts.md. Keep CI independent of this advice.
const matches =
  (...patterns) =>
  file =>
    patterns.some(pattern => posix.matchesGlob(file, pattern))
const isDoc = file => file.endsWith('.md') || posix.matchesGlob(file, 'docs/**/*.{avif,gif,jpg,jpeg,png,svg,webp}')
const isLocale = matches('shared/i18n/{assets,generated}/**', 'shared/i18n/language_codes.json', 'public/{locales,_locales}/**')
const isPackageOrRelease = matches(
  'package.json',
  'yarn.lock',
  '.yarnrc.yml',
  '.yarn/releases/**',
  'mise.toml',
  'wxt.config.ts',
  'config/{packagePolicy,yarnRelease}.ts',
  'entrypoints/content/index.tsx',
  'scripts/{generate-locales,locales/compiler,cws-v2-submit}.mjs',
  'scripts/verify/{*firefox-source*,*release-*,check-package-contracts,extension-csp,prepare-production-smoke}.mjs',
  '.github/workflows/{cd,publish}.yml',
)
const isAssetDelivery = matches(
  'entrypoints/background.ts',
  'entrypoints/content/bootstrap/createContentSession.tsx',
  'shared/runtime/{serveExtensionAsset,extensionAssets}.ts',
  'shared/i18n/loader.ts',
  'scripts/verify/connection-policy.browser-test.mjs',
)

const topics = [
  ['session', matches('entrypoints/content/{bootstrap,runtime,platform,utils,chat}/**')],
  [
    'chat',
    matches(
      'entrypoints/content/{chat,style,features/YTDLiveChatIframe}/**',
      'entrypoints/content/runtime/resources/{ChatChrome*,MemberFilter*,ChatScroll*}',
    ),
  ],
  ['overlay', matches('entrypoints/content/{overlay,hooks}/**', 'entrypoints/content/content.css')],
  ['settings', matches('entrypoints/{settings,content/settings,content/features/YTDLiveChatSetting}/**', 'shared/settings/**')],
  ['popup', matches('entrypoints/popup/**', 'shared/settings/backup.ts')],
]

// Only include ordinary paths in copyable shell commands. Other changes still select the full gate.
const safePath = file => /^[\w.][\w./-]*$/.test(file)
const projects = { unit: 'test:core', dom: 'test:dom', contract: 'test:contracts' }
const focusedTests = (files, exists) => {
  const commands = new Set()
  for (const file of files.filter(safePath)) {
    if (!/\.(?:tsx?|mjs)$/.test(file)) continue
    const changedSpec = file.match(/\.(unit|dom|contract)\.spec\./)?.[1]
    if (changedSpec && exists(file)) commands.add(`yarn ${projects[changedSpec]} ${file}`)
    if (file.includes('.spec.')) continue
    const stem = file.replace(/\.(?:tsx?|mjs)$/, '')
    for (const [kind, project] of Object.entries(projects)) {
      for (const ext of kind === 'contract' ? ['ts', 'tsx', 'mjs'] : ['ts', 'tsx']) {
        const candidate = `${stem}.${kind}.spec.${ext}`
        if (exists(candidate)) commands.add(`yarn ${project} ${candidate}`)
      }
    }
  }
  return [...commands].sort()
}

const browserCheck = (source, files, exists) => {
  const runtime = source.filter(
    file => posix.matchesGlob(file, '{entrypoints,shared}/**') && !isLocale(file) && file !== 'shared/state/testUtils.ts',
  )
  const fixtures = files.filter(matches('e2e/**/*.fixture.spec.ts'))
  if (source.some(matches('e2e/**', 'playwright.config.ts'))) return 'yarn e2e'
  if (!runtime.length && !fixtures.length) return
  if (runtime.some(file => !topics.some(([, owns]) => owns(file)))) return 'yarn e2e'
  if (fixtures.some(file => !safePath(file) || !exists(file))) return 'yarn e2e'

  const dirs = topics.filter(([, owns]) => runtime.some(owns)).map(([name]) => `e2e/scenarios/${name}`)
  const extra = fixtures.filter(file => !dirs.some(dir => file.startsWith(`${dir}/`)))
  return ['yarn e2e', ...dirs, ...extra].join(' ')
}

export const planVerification = (files, exists) => {
  const checks = []
  const review = []
  const add = (command, reason) => checks.push({ command, reason })
  const focused = focusedTests(files, exists)
  if (!files.length) return { focused, checks, review }

  if (files.some(isDoc)) review.push('Review the changed instructions, images and diff.')
  if (files.some(matches('AGENTS.md', '.agents/skills/**'))) {
    review.push('Compare an affected request with a nearby case in docs/testing/agent-workflows.md.')
  }
  if (files.some(matches('README.md', 'docs/{user-guide,troubleshooting}.md', 'docs/translations/*.md'))) {
    review.push('Compare the English, Japanese and Traditional Chinese guides. See docs/README.md#maintain-translated-guides.')
  }
  const other = files.filter(file => !isDoc(file))
  if (!other.length) {
    add('yarn docs:check', 'Documentation only')
    if (files.some(matches('docs/store-listing/**'))) add('yarn store:check', 'Store listing copy')
    return { focused, checks, review }
  }
  const example = other.length < files.length && other.find(safePath)
  add('yarn verify', example ? `Besides documentation, the change includes ${example}` : 'Source, configuration, dependencies or tests')

  const source = other.filter(file => !file.includes('.spec.'))
  if (source.some(isLocale)) {
    review.push(
      'Regenerate with node scripts/generate-locales.mjs before yarn verify. Edit shared/i18n/assets/, never the generated files.',
    )
  }
  const production = files.some(matches('e2e/**/*.production.spec.ts'))
  if (source.some(isPackageOrRelease)) {
    add('yarn test:package', 'Build and inspect both production ZIPs')
    add('yarn verify:firefox-source', 'Rebuild the Firefox source ZIP from the previous step')
  } else if (production || source.some(matches('public/icon/**', 'config/**', 'tsconfig.json', 'shared/i18n/language_codes.json'))) {
    add('yarn test:package', 'Check production packages and their inputs')
  }

  const browser = browserCheck(source, files, exists)
  if (browser) {
    add(browser, 'Check behavior on local pages. Adjust the scenarios to the actual change.')
    review.push('Read test-results/fixture-summary.json for failures, skips and retries. See docs/testing/contracts.md#browser-results.')
  }
  if (production) {
    add('yarn e2e:production:chrome', 'Start the freshly built Chrome ZIP')
    review.push('Check test-results/production-chrome-summary.json after the production smoke test.')
  }
  if (files.some(matches('e2e/**/*.canary.spec.ts'))) {
    review.push(
      'Check YouTube prerequisites separately. Local fixtures cannot establish live compatibility. See docs/testing/contracts.md#canary.',
    )
  }
  if (source.some(isAssetDelivery)) {
    add('yarn verify:asset-delivery', 'Check packaged CSS and locales under all three connection policies')
  }
  if (
    source.some(matches('config/packagePolicy.ts', 'wxt.config.ts', 'scripts/verify/{extension-csp,settings-embedding.browser-test}.mjs'))
  ) {
    add('yarn verify:settings-embedding', 'Check allowed settings frames and a hostile outer ancestor')
  }
  if (source.some(matches('scripts/verify/{inspect-overlay,inspect-overlay.browser-test,overlay-summary,overlay-state-reader}.mjs'))) {
    add('yarn verify:overlay-cli', 'Check anonymous diagnostics, exit codes and tab selection')
  }
  if (source.includes('scripts/verify/capture-background.browser-test.mjs')) {
    add('yarn verify:background-capture', 'Check fullscreen capture and focus restoration')
  }
  if (
    source.some(matches('entrypoints/content/style/refreshPinnedMessageEllipsis.ts', 'scripts/verify/pinned-ellipsis.browser-test.mjs'))
  ) {
    add('yarn verify:pinned-ellipsis', 'Check the painted marker after a color change')
  }
  return { focused, checks, review }
}
