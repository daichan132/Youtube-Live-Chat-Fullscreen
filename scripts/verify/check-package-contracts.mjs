#!/usr/bin/env node
import { readdir, readFile, stat } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32, inflateRawSync } from 'node:zlib'
import { validateYarnRelease } from '../../config/yarnRelease.ts'
import { hasExpectedExtensionCsp } from './extension-csp.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const outputRoot = join(root, '.output')
const packageJson = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const yarnRelease = validateYarnRelease(packageJson.packageManager, await readFile(join(root, '.yarnrc.yml'), 'utf8'))
const expectedLocales = Object.keys(JSON.parse(await readFile(join(root, 'shared/i18n/language_codes.json'), 'utf8'))).sort()
const packageTargets = {
  'chrome-mv3': { browser: 'chrome' },
  'firefox-mv2': { browser: 'firefox' },
}
const expectedPermissions = ['storage']
const expectedContentScriptMatches = ['https://www.youtube.com/*']
const forbiddenProductionFiles = [
  { label: 'E2E bridge', matches: file => file === 'e2e.html' },
  { label: 'source map', matches: file => file.endsWith('.map') },
  { label: 'test file', matches: file => /\.(?:spec|test)\.[cm]?[jt]sx?$/.test(file) },
  { label: 'fixture asset', matches: file => /(^|\/)fixtures?(\/|$)/i.test(file) },
  { label: 'test bridge asset', matches: file => /(^|\/)test-bridge(?:\/|$)/i.test(file) },
]
const sourcePackagePolicy = {
  rootFiles: [
    '.yarnrc.yml',
    'LICENSE',
    'README.md',
    'SOURCE_CODE_REVIEW.md',
    'mise.toml',
    'package.json',
    'tsconfig.json',
    'wxt.config.ts',
    'yarn.lock',
  ],
  allowedPrefixes: ['.yarn/releases/', 'config/', 'entrypoints/', 'public/', 'scripts/', 'shared/'],
  requiredFiles: [
    yarnRelease,
    'config/packagePolicy.ts',
    'config/yarnRelease.ts',
    'entrypoints/content/index.tsx',
    'public/_locales/en/messages.json',
    'public/locales/_keys.json',
    'scripts/generate-locales.mjs',
    'scripts/locales/compiler.mjs',
    'shared/i18n/language_codes.json',
    'shared/i18n/generated/localeMetadata.ts',
    'shared/i18n/generated/translationTypes.ts',
    'shared/settings/repository.ts',
    ...expectedLocales.flatMap(locale => [
      `shared/i18n/assets/${locale}.json`,
      `public/locales/${locale}.json`,
      `public/_locales/${locale}/messages.json`,
    ]),
  ],
  forbiddenPrefixes: ['.github/', '.output/', 'articles/', 'docs/', 'e2e/', 'node_modules/', 'playwright-report/', 'test-results/', 'tests/'],
}

const toPosixPath = path => path.split(sep).join('/')

const collectFiles = async directory => {
  const files = []
  const visit = async current => {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const path = join(current, entry.name)
      if (entry.isDirectory()) await visit(path)
      else files.push(toPosixPath(relative(directory, path)))
    }
  }
  await visit(directory)
  return files.sort()
}

const sumFiles = async (directory, predicate) => {
  let total = 0
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) total += await sumFiles(path, predicate)
    else if (predicate(path, entry.name)) total += (await stat(path)).size
  }
  return total
}

const findEndOfCentralDirectory = buffer => {
  const minimumOffset = Math.max(0, buffer.length - 65_557)
  for (let offset = buffer.length - 22; offset >= minimumOffset; offset -= 1) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) return offset
  }
  throw new Error('ZIP end-of-central-directory record was not found')
}

const readZipEntries = async zipPath => {
  const buffer = await readFile(zipPath)
  const endOffset = findEndOfCentralDirectory(buffer)
  const entryCount = buffer.readUInt16LE(endOffset + 10)
  let offset = buffer.readUInt32LE(endOffset + 16)
  const entries = new Map()

  for (let index = 0; index < entryCount; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error(`Invalid ZIP central-directory entry at offset ${offset}`)
    const compressionMethod = buffer.readUInt16LE(offset + 10)
    const expectedCrc = buffer.readUInt32LE(offset + 16)
    const compressedSize = buffer.readUInt32LE(offset + 20)
    const fileNameLength = buffer.readUInt16LE(offset + 28)
    const extraLength = buffer.readUInt16LE(offset + 30)
    const commentLength = buffer.readUInt16LE(offset + 32)
    const localHeaderOffset = buffer.readUInt32LE(offset + 42)
    const fileName = buffer.subarray(offset + 46, offset + 46 + fileNameLength).toString('utf8')
    if (entries.has(fileName)) throw new Error(`Duplicate ZIP entry: ${fileName}`)

    if (buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) throw new Error(`Invalid ZIP local entry for ${fileName}`)
    const localFileNameLength = buffer.readUInt16LE(localHeaderOffset + 26)
    const localExtraLength = buffer.readUInt16LE(localHeaderOffset + 28)
    const dataOffset = localHeaderOffset + 30 + localFileNameLength + localExtraLength
    const compressed = buffer.subarray(dataOffset, dataOffset + compressedSize)
    const contents = fileName.endsWith('/')
      ? Buffer.alloc(0)
      : compressionMethod === 0
        ? compressed
        : compressionMethod === 8
          ? inflateRawSync(compressed)
          : null
    if (contents === null) throw new Error(`Unsupported ZIP compression method ${compressionMethod} for ${fileName}`)
    if (crc32(contents) !== expectedCrc) throw new Error(`ZIP CRC mismatch: ${fileName}`)
    entries.set(fileName, contents)
    offset += 46 + fileNameLength + extraLength + commentLength
  }

  return entries
}

const localeCodes = (files, pattern) =>
  files
    .map(file => file.match(pattern)?.[1])
    .filter(Boolean)
    .sort()

const findForbiddenFiles = files =>
  forbiddenProductionFiles.flatMap(rule => files.filter(rule.matches).map(file => `${rule.label}: ${file}`))

const hasRuntimeResources = manifest => {
  const resources = manifest.web_accessible_resources ?? []
  const expectedResources = ['settings.html']
  if (manifest.manifest_version === 2) {
    return JSON.stringify(resources) === JSON.stringify(expectedResources)
  }

  const runtimeResources = resources.filter(resource =>
    typeof resource === 'object' ? resource.resources?.includes('settings.html') : false,
  )
  if (resources.length !== 1 || runtimeResources.length !== 1) return false
  const [resource] = runtimeResources
  return (
    JSON.stringify(resource.resources) === JSON.stringify(expectedResources) &&
    JSON.stringify(resource.matches) === JSON.stringify(['https://www.youtube.com/*'])
  )
}

const measureTarget = async (target, config) => {
  const directory = join(outputRoot, target)
  const zipName = `youtube-live-chat-fullscreen-${packageJson.version}-${config.browser}.zip`
  const zipPath = join(outputRoot, zipName)
  const metrics = {
    zipBytes: await stat(zipPath)
      .then(file => file.size)
      .catch(() => null),
    contentJsBytes: await sumFiles(directory, (path, name) => name === 'content.js' && path.includes('content-scripts')),
    popupJsBytes: await sumFiles(directory, (_path, name) => name.startsWith('popup-') && name.endsWith('.js')),
    contentCssBytes: await sumFiles(directory, (path, name) => name === 'content.css' && path.includes('content-scripts')),
    popupCssBytes: await sumFiles(directory, (_path, name) => name.startsWith('popup-') && name.endsWith('.css')),
    runtimeLocaleBytes: await sumFiles(join(directory, 'locales'), (_path, name) => name.endsWith('.json')),
    manifestLocaleBytes: await sumFiles(join(directory, '_locales'), (_path, name) => name.endsWith('.json')),
  }
  return { target, directory, zipName, zipPath, config, metrics }
}

const verifyTarget = async report => {
  const failures = []
  const files = await collectFiles(report.directory)
  const manifestPath = join(report.directory, 'manifest.json')
  const manifestText = await readFile(manifestPath, 'utf8')
  const manifest = JSON.parse(manifestText)
  const expectedManifestVersion = report.target === 'chrome-mv3' ? 3 : 2

  if (manifest.version !== packageJson.version) {
    failures.push(`manifest version ${manifest.version} does not match package.json ${packageJson.version}`)
  }
  if (manifest.manifest_version !== expectedManifestVersion) {
    failures.push(`manifest_version ${manifest.manifest_version} does not match ${expectedManifestVersion}`)
  }
  if (manifest.default_locale !== 'en') failures.push(`default_locale must be en, got ${manifest.default_locale}`)
  if (JSON.stringify([...(manifest.permissions ?? [])].sort()) !== JSON.stringify([...expectedPermissions].sort())) {
    failures.push(`permissions must be ${expectedPermissions.join(', ')}, got ${(manifest.permissions ?? []).join(', ')}`)
  }
  if (manifest.host_permissions?.length) failures.push(`host_permissions must be absent, got ${manifest.host_permissions.join(', ')}`)
  if (manifest.optional_permissions?.length)
    failures.push(`optional_permissions must be absent, got ${manifest.optional_permissions.join(', ')}`)
  if (!hasRuntimeResources(manifest)) {
    failures.push('web_accessible_resources must expose only settings.html to YouTube')
  }
  if (!hasExpectedExtensionCsp(manifest)) {
    failures.push('extension CSP must permit only packaged scripts, no objects, and self or exact HTTPS YouTube frame ancestors')
  }
  if (!files.includes('settings.html')) failures.push('settings extension page is missing')
  for (const file of ['popup.html', 'content-scripts/content.css']) {
    if (!files.includes(file)) failures.push(`required extension file is missing: ${file}`)
  }
  if (files.includes('content-scripts/content.css') && !(await readFile(join(report.directory, 'content-scripts/content.css'), 'utf8')).trim()) {
    failures.push('content stylesheet must not be empty')
  }
  for (const file of ['background.js', 'content-scripts/content.js', 'popup.html', 'settings.html']) {
    if (files.includes(file) && !(await readFile(join(report.directory, file), 'utf8')).trim()) {
      failures.push(`required extension file must not be empty: ${file}`)
    }
  }
  const action = manifest.manifest_version === 3 ? manifest.action : manifest.browser_action
  if (action?.default_popup !== 'popup.html') failures.push('extension action must register popup.html')
  // WXT takes the toolbar button's tooltip from the popup page's <title>.
  if (action?.default_title !== 'YouTube Live Chat Fullscreen') failures.push('extension action must be titled with the product name')
  const backgroundRegistered = manifest.manifest_version === 3
    ? manifest.background?.service_worker === 'background.js'
    : JSON.stringify(manifest.background?.scripts) === JSON.stringify(['background.js'])
  if (!files.includes('background.js') || !backgroundRegistered) failures.push('packaged asset background handler is missing')

  const dataCollectionPermissions = manifest.browser_specific_settings?.gecko?.data_collection_permissions
  if (report.target === 'firefox-mv2') {
    if (JSON.stringify(dataCollectionPermissions?.required) !== JSON.stringify(['none'])) {
      failures.push('Firefox must declare data_collection_permissions.required as none')
    }
    if (dataCollectionPermissions?.optional?.length) {
      failures.push(`Firefox optional data collection permissions must be absent, got ${dataCollectionPermissions.optional.join(', ')}`)
    }
  } else if (dataCollectionPermissions) {
    failures.push('Chrome manifest must not contain Firefox data collection permissions')
  }

  if (manifest.content_scripts?.length !== 1) failures.push(`expected one content script, got ${manifest.content_scripts?.length ?? 0}`)
  const contentScript = manifest.content_scripts?.[0]
  if (JSON.stringify(contentScript?.matches) !== JSON.stringify(expectedContentScriptMatches)) {
    failures.push(`content script matches must be ${expectedContentScriptMatches.join(', ')}`)
  }
  const scripts = Array.isArray(contentScript?.js) ? contentScript.js : []
  if (!scripts.includes('content-scripts/content.js')) failures.push('content script must register content-scripts/content.js')
  for (const script of scripts) {
    if (!files.includes(script)) failures.push(`content script file is missing: ${script}`)
  }

  const runtimeLocales = localeCodes(files, /^locales\/([^/]+)\.json$/).filter(locale => locale !== '_keys')
  const manifestLocales = localeCodes(files, /^_locales\/([^/]+)\/messages\.json$/)
  if (JSON.stringify(runtimeLocales) !== JSON.stringify(expectedLocales)) {
    failures.push('runtime locale inventory differs from language_codes.json')
  }
  if (JSON.stringify(manifestLocales) !== JSON.stringify(expectedLocales)) {
    failures.push('manifest locale inventory differs from language_codes.json')
  }

  let localeKeys = null
  if (!files.includes('locales/_keys.json')) {
    failures.push('locales/_keys.json is missing')
  } else {
    try {
      const keys = JSON.parse(await readFile(join(report.directory, 'locales/_keys.json'), 'utf8'))
      if (!Array.isArray(keys) || keys.some(key => typeof key !== 'string')) {
        failures.push('locales/_keys.json must be an array of strings')
      } else localeKeys = keys
    } catch (error) {
      failures.push(`locales/_keys.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  for (const file of [
    ...files.filter(file => /^locales\/[^/]+\.json$/.test(file) && file !== 'locales/_keys.json'),
    ...files.filter(file => /^_locales\/[^/]+\/messages\.json$/.test(file)),
  ]) {
    try {
      const value = JSON.parse(await readFile(join(report.directory, file), 'utf8'))
      if (file.startsWith('locales/')) {
        if (!Array.isArray(value) || value.some(message => typeof message !== 'string')) {
          failures.push(`${file} must be an array of strings`)
        } else if (localeKeys && value.length !== localeKeys.length) {
          failures.push(`${file} length does not match locales/_keys.json`)
        }
      }
    } catch (error) {
      failures.push(`${file} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  // locales:check validates public against authored translations. Compare the
  // built assets independently, even when the ZIP matches the unpacked build.
  const expectedLocaleFiles = [
    'locales/_keys.json',
    ...expectedLocales.flatMap(locale => [`locales/${locale}.json`, `_locales/${locale}/messages.json`]),
  ]
  for (const file of expectedLocaleFiles) {
    if (!files.includes(file)) continue
    try {
      const [built, generated] = await Promise.all([readFile(join(report.directory, file)), readFile(join(root, 'public', file))])
      if (!built.equals(generated)) failures.push(`${file} differs from generated public asset`)
    } catch (error) {
      failures.push(`cannot compare ${file} with generated public asset: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  failures.push(...findForbiddenFiles(files))

  if (report.metrics.zipBytes === null) {
    failures.push('package ZIP is missing')
  } else {
    const zipEntries = await readZipEntries(report.zipPath)
    const zipFiles = [...zipEntries.keys()].filter(file => !file.endsWith('/')).sort()
    if (JSON.stringify(zipFiles) !== JSON.stringify(files)) failures.push('ZIP file inventory differs from the generated extension directory')
    for (const file of files) {
      const zipContents = zipEntries.get(file)
      if (zipContents && !zipContents.equals(await readFile(join(report.directory, file)))) {
        failures.push(
          file === 'manifest.json'
            ? 'ZIP manifest.json differs from the generated manifest.json'
            : `ZIP file differs from the generated extension directory: ${file}`,
        )
      }
    }
    failures.push(...findForbiddenFiles(zipFiles).map(failure => `ZIP ${failure}`))
  }

  return {
    target: report.target,
    zip: report.zipName,
    fileCount: files.length,
    localeCount: runtimeLocales.length,
    metrics: report.metrics,
    failures,
  }
}

const verifySourcePackage = async () => {
  const zipName = `youtube-live-chat-fullscreen-${packageJson.version}-sources.zip`
  const zipPath = join(outputRoot, zipName)
  const failures = []
  const zipBytes = await stat(zipPath)
    .then(file => file.size)
    .catch(() => null)

  if (zipBytes === null) {
    return { target: 'sources', zip: zipName, metrics: { zipBytes }, failures: ['sources ZIP is missing'] }
  }
  const entries = await readZipEntries(zipPath)
  const files = [...entries.keys()].filter(file => !file.endsWith('/')).sort()
  const rootFiles = new Set(sourcePackagePolicy.rootFiles)

  for (const file of sourcePackagePolicy.rootFiles) {
    if (!files.includes(file)) failures.push(`required source file is missing: ${file}`)
  }
  for (const file of new Set(sourcePackagePolicy.requiredFiles)) {
    if (!files.includes(file)) failures.push(`required rebuild input is missing: ${file}`)
  }
  for (const prefix of sourcePackagePolicy.allowedPrefixes) {
    if (!files.some(file => file.startsWith(prefix))) failures.push(`required source directory is empty: ${prefix}`)
  }
  for (const prefix of sourcePackagePolicy.forbiddenPrefixes) {
    for (const file of files.filter(file => file.startsWith(prefix))) failures.push(`unnecessary source file: ${file}`)
  }

  for (const file of files) {
    const allowed = rootFiles.has(file) || sourcePackagePolicy.allowedPrefixes.some(prefix => file.startsWith(prefix))
    if (!allowed) failures.push(`source file is outside the allowlist: ${file}`)
    if (/\.(?:spec|test)\.[cm]?[jt]sx?$/.test(file) || /(^|\/)__tests__(\/|$)/.test(file)) {
      failures.push(`test file must not be shipped in source ZIP: ${file}`)
    }
  }

  const sourceReview = entries.get('SOURCE_CODE_REVIEW.md')?.toString('utf8') ?? ''
  if (!sourceReview.includes('yarn install --immutable') || !sourceReview.includes('yarn zip:firefox')) {
    failures.push('SOURCE_CODE_REVIEW.md must document the immutable install and Firefox rebuild commands')
  }

  const sourcePackageJson = entries.get('package.json')?.toString('utf8')
  if (sourcePackageJson) {
    try {
      const parsed = JSON.parse(sourcePackageJson)
      if (parsed.version !== packageJson.version) failures.push(`source package version ${parsed.version} does not match ${packageJson.version}`)
      if (parsed.packageManager !== packageJson.packageManager) {
        failures.push(`source package manager ${parsed.packageManager} does not match ${packageJson.packageManager}`)
      }
    } catch (error) {
      failures.push(`source package.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const sourceYarnrc = entries.get('.yarnrc.yml')?.toString('utf8')
  if (sourceYarnrc !== undefined) {
    try {
      validateYarnRelease(packageJson.packageManager, sourceYarnrc)
    } catch (error) {
      failures.push(`source Yarn configuration is invalid: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  return {
    target: 'sources',
    zip: zipName,
    fileCount: files.length,
    metrics: { zipBytes },
    failures,
  }
}

const reports = await Promise.all(Object.entries(packageTargets).map(([target, config]) => measureTarget(target, config)))
const results = await Promise.all(reports.map(verifyTarget))
results.push(await verifySourcePackage())

console.log(JSON.stringify({ version: packageJson.version, results }, null, 2))
const failures = results.flatMap(result => result.failures.map(failure => `${result.target}: ${failure}`))
if (failures.length > 0) {
  // biome-ignore lint/suspicious/noConsole: CLI failures belong on stderr.
  console.error(`Package contract failed:\n- ${failures.join('\n- ')}`)
  process.exitCode = 1
} else {
  console.log('Production package contracts passed')
}
