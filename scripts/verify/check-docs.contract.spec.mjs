import { describe, expect, it } from 'vitest'
import { checkDocs } from './check-docs.mjs'

const check = (guide, files = {}) => {
  const checkout = {
    'package.json': JSON.stringify({ scripts: { verify: 'test', e2e: 'test', 'test:core': 'test', 'test:dom': 'test' } }),
    'AGENTS.md': guide,
    ...files,
  }
  return checkDocs(Object.keys(checkout), file => checkout[file])
}

describe('Maintained documentation', () => {
  it('resolves links from each source, including skill instructions, images and translated sections', () => {
    const result = check('[Start](.agents/skills/check/SKILL.md) [Tests](e2e/)', {
      '.agents/skills/check/SKILL.md': '[`Guide`](../../../docs/guide.md#状態確認)',
      'docs/guide.md': [
        '# 状態確認',
        '## Privacy & permissions',
        '## Privacy & permissions',
        '[Details](#privacy--permissions-1) [画面](#%E7%8A%B6%E6%85%8B%E7%A2%BA%E8%AA%8D)',
        '<a href="../AGENTS.md"><img src="screen%20shot.png" /></a>',
        '`yarn verify` and `yarn e2e e2e/smoke.fixture.spec.ts`',
      ].join('\n'),
      'docs/screen shot.png': '',
      'e2e/smoke.fixture.spec.ts': '',
    })
    expect(result).toEqual({ documents: 3, links: 7, commands: 2, errors: [] })
  })

  it('points to each broken target and command without executing examples', () => {
    const result = check(
      [
        '# Guide',
        '[Section](#deleted)',
        '[Wrong case](agents.md)',
        '![Escaping](../private.png)',
        '<img src="bad%2"/>',
        '```bash',
        'yarn run removed:script && node scripts/old.mjs',
        'yarn test:core shared/deleted.unit.spec.ts',
        '```',
      ].join('\n'),
    )
    expect(result.errors).toMatchObject([
      expect.stringContaining('AGENTS.md:2 Missing heading'),
      expect.stringContaining('AGENTS.md:3 Missing local target'),
      expect.stringContaining('AGENTS.md:4 Missing local target'),
      expect.stringContaining('AGENTS.md:5 Invalid URL encoding'),
      expect.stringContaining('AGENTS.md:7 Unknown yarn command'),
      expect.stringContaining('AGENTS.md:7 Missing script'),
      expect.stringContaining('AGENTS.md:8 Missing test path'),
    ])
  })

  it('catches a valid path that the named command would never run', () => {
    const result = check('`yarn test:dom shared/save.unit.spec.ts`\n`yarn e2e e2e/live.canary.spec.ts`', {
      'shared/save.unit.spec.ts': '',
      'e2e/live.canary.spec.ts': '',
    })
    expect(result.errors).toEqual([
      expect.stringContaining('AGENTS.md:1 Wrong test project'),
      expect.stringContaining('AGENTS.md:2 Wrong test project'),
    ])
  })

  it('leaves external links, code examples and historical instructions alone', () => {
    const result = check(
      [
        '[remote](https://example.invalid) `[link](sample.md)`',
        '~~~md',
        '# Example',
        '[doc](example.md) `yarn removed`',
        '~~~',
        '`yarn install --immutable` and `yarn playwright show-report`',
      ].join('\n'),
      {
        'docs/maintainers/reviews/old.md': '`yarn removed`',
        'docs/store-listing/en.md': '[doc](example.md)',
        'articles/draft.md': '[doc](example.md)',
      },
    )
    expect(result).toEqual({ documents: 1, links: 0, commands: 2, errors: [] })
  })
})
