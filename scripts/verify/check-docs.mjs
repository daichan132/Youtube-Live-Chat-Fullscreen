#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { posix as path } from 'node:path'
import { fileURLToPath } from 'node:url'

// Check the forms used by the guides and skills. Historical notes and localized store copy have separate lifecycles.
const isGuide = file => file.endsWith('.md') && !/^(?:articles|docs\/(?:store-listing|maintainers\/(?:releases|reviews)))\//.test(file)

// Only check literal paths. Vitest and Playwright also accept filters and regular expressions.
const focusedTests = new Map([
  ['test:core', 'unit'],
  ['test:dom', 'dom'],
  ['test:contracts', 'contract'],
  ['e2e', 'fixture'],
])

const headings = lines => {
  const ids = new Set()
  for (const { text, fence } of lines) {
    const heading = !fence && text.match(/^#{1,6}\s+(.+)/)?.[1]
    if (!heading) continue
    const slug = heading
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N} _-]/gu, '')
      .replaceAll(' ', '-')
    let id = slug
    for (let n = 1; ids.has(id); n++) id = `${slug}-${n}`
    ids.add(id)
  }
  return ids
}

const linesOf = source => {
  let fence
  return source.split(/\r?\n/).map((text, index) => {
    const marker = text.match(/^\s*(```|~~~)(\w*)/)
    if (marker && (!fence || marker[1] === fence.marker)) {
      fence = fence ? undefined : { marker: marker[1], shell: /^(sh|bash|zsh|shell|console)$/.test(marker[2]) }
      return { text: '', number: index + 1, fence }
    }
    return { text, number: index + 1, fence }
  })
}

export const checkDocs = (files, read) => {
  const scripts = JSON.parse(read('package.json')).scripts
  const paths = new Set(files)
  const guides = new Map()
  for (const file of files) {
    for (let dir = path.dirname(file); !paths.has(dir); dir = path.dirname(dir)) paths.add(dir)
    if (isGuide(file)) {
      const lines = linesOf(read(file))
      guides.set(file, { lines, headings: headings(lines) })
    }
  }

  const errors = []
  let links = 0
  let commands = 0
  for (const [file, guide] of guides) {
    for (const { text, fence, number } of guide.lines) {
      const fail = message => errors.push(`${file}:${number} ${message}`)
      const code = fence ? (fence.shell ? [text] : []) : [...text.matchAll(/`([^`]+)`/g)].map(match => match[1])
      for (const snippet of code) {
        for (const [, name, arg] of snippet.matchAll(/\byarn\s+(?:run\s+)?([\w:-]+)(?:\s+([\w./-]+))?/g)) {
          commands++
          if (!['install', 'playwright'].includes(name) && !Object.hasOwn(scripts, name)) {
            fail(`Unknown yarn command "${name}". Check package.json scripts.`)
          }
          if (focusedTests.has(name) && arg?.includes('/') && !arg.startsWith('-')) {
            const test = path.normalize(arg).replace(/\/$/, '')
            const kind = test.match(/\.(\w+)\.spec\.(?:tsx?|mjs)$/)?.[1]
            if (!paths.has(test)) fail(`Missing test path "${arg}" for yarn ${name}.`)
            else if (kind && kind !== focusedTests.get(name)) {
              fail(`Wrong test project for "${arg}". yarn ${name} runs *.${focusedTests.get(name)}.spec files.`)
            }
          }
        }
        for (const [, script] of snippet.matchAll(/\b(?:node|bash)\s+(?:\.\/)?(scripts\/[\w./-]+)/g)) {
          commands++
          if (!paths.has(script)) fail(`Missing script "${script}".`)
        }
      }
      if (fence) continue
      const prose = text.replace(/`[^`]*`/g, '')
      for (const [, target] of prose.matchAll(/(?:\]\(<?|<(?:a|img|source)\b[^>]*?\b(?:href|src)=["'])([^\s"')>]+)/gi)) {
        if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(target)) continue
        links++
        const [raw, fragment] = target.split('#')
        try {
          const local = decodeURIComponent(raw.split('?')[0])
          const dest = local ? path.join(path.dirname(file), local).replace(/\/$/, '') : file
          if (path.isAbsolute(local) || !paths.has(dest)) fail(`Missing local target "${target}". Check path and case.`)
          else if (fragment && guides.has(dest) && !guides.get(dest).headings.has(decodeURIComponent(fragment))) {
            fail(`Missing heading in "${target}". Check the section link.`)
          }
        } catch {
          fail(`Invalid URL encoding in "${target}".`)
        }
      }
    }
  }
  return { documents: guides.size, links, commands, errors }
}

if (import.meta.main) {
  const root = fileURLToPath(new URL('../..', import.meta.url))
  const inventory = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
  const files = inventory.split('\0').filter(file => file && existsSync(path.join(root, file)))
  const { documents, links, commands, errors } = checkDocs(files, file => readFileSync(path.join(root, file), 'utf8'))
  for (const error of errors) process.stderr.write(`${error}\n`)
  process.stdout.write(`Checked ${documents} documents, ${links} local links and ${commands} commands. ${errors.length} errors.\n`)
  if (errors.length) process.exitCode = 1
}
