// node --test skills/setup/scripts/install.test.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const SCRIPT = join(import.meta.dirname, 'install.mjs')
const VERSION = JSON.parse(readFileSync(join(import.meta.dirname, '../../../.claude-plugin/plugin.json'), 'utf8')).version

function project() {
  const dir = mkdtempSync(join(tmpdir(), 'install-'))
  const run = (...args) => spawnSync(process.execPath, [SCRIPT, '--project', dir, ...args], { encoding: 'utf8' })
  const read = (f) => readFileSync(join(dir, f), 'utf8')
  return { dir, run, read, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}

test('installs the chosen hooks and keeps what the project already had', () => {
  const p = project()
  try {
    writeFileSync(join(p.dir, '.gitignore'), 'node_modules\n.claude/\n')
    mkdirSync(join(p.dir, '.claude'))
    const own = { matcher: 'Write', hooks: [{ type: 'command', command: 'node', args: ['mine.mjs'] }] }
    writeFileSync(join(p.dir, '.claude/settings.json'), JSON.stringify({ permissions: { allow: ['Bash(ls)'] }, hooks: { PostToolUse: [own] } }))
    const r = p.run('--hooks', 'nudge,commit-check,tests', '--rules', 'comments,verify-claims', '--skills', 'pr-review,pr-comments,run-app,commit', '--no-attribution')
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /version none -> /)
    for (const f of ['skills/pr-review/SKILL.md', 'skills/pr-comments/SKILL.md', 'skills/run-app/SKILL.md', 'skills/commit/SKILL.md', 'rules/comments.md', 'rules/verify-claims.md', 'hooks/post-edit.mjs', 'hooks/turn-checks.test.mjs', 'skills/write-tests/SKILL.md', 'skills/context-maintenance/SKILL.md']) p.read(`.claude/${f}`)
    const gitignore = p.read('.gitignore')
    assert.doesNotMatch(gitignore, /^\.claude\/$/m)
    assert.match(gitignore, /^node_modules$/m)
    assert.match(gitignore, /^!\.claude\/layered-context\.json$/m)
    const s = JSON.parse(p.read('.claude/settings.json'))
    assert.deepEqual(s.permissions, { allow: ['Bash(ls)'] })
    assert.deepEqual(s.hooks.PostToolUse[0], own)
    assert.ok(s.hooks.PostToolUse.some((g) => g.matcher === 'Edit|Write|MultiEdit'))
    assert.equal(s.hooks.PreToolUse[0].hooks.filter((h) => h.type === 'agent').length, 2)
    assert.deepEqual(s.attribution, { commit: '', pr: '', sessionUrl: false })
    assert.deepEqual(JSON.parse(p.read('.claude/layered-context.json')), { version: VERSION, hooks: ['nudge', 'commit-check', 'tests'], rules: ['comments', 'verify-claims'], skills: ['pr-review', 'pr-comments', 'run-app', 'commit'] })
  } finally {
    p.cleanup()
  }
})

test('a rerun changes nothing and never overwrites a tailored file', () => {
  const p = project()
  try {
    assert.equal(p.run('--hooks', 'nudge').status, 0)
    writeFileSync(join(p.dir, '.claude/hooks/post-edit.mjs'), 'tailored')
    const settings = p.read('.claude/settings.json')
    const gitignore = p.read('.gitignore')
    const r = p.run()
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /kept {5}\.claude\/hooks\/post-edit\.mjs/)
    assert.match(r.stdout, /version \S+ -> /)
    assert.equal(p.read('.claude/hooks/post-edit.mjs'), 'tailored')
    assert.equal(p.read('.claude/settings.json'), settings)
    assert.equal(p.read('.gitignore'), gitignore)
  } finally {
    p.cleanup()
  }
})

test('an install from before the version record keeps its hooks, without duplicate entries', () => {
  const p = project()
  try {
    mkdirSync(join(p.dir, '.claude/hooks'), { recursive: true })
    mkdirSync(join(p.dir, '.claude/skills/context-maintenance'), { recursive: true })
    writeFileSync(join(p.dir, '.claude/skills/context-maintenance/SKILL.md'), 'tailored')
    writeFileSync(join(p.dir, '.claude/hooks/post-edit.mjs'), 'tailored')
    const old = { matcher: 'Edit|Write|MultiEdit', hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/post-edit.mjs"' }] }
    const commit = { matcher: 'Bash', hooks: [{ type: 'agent', if: 'Bash(git commit *)', prompt: 'tailored' }] }
    writeFileSync(join(p.dir, '.claude/settings.json'), JSON.stringify({ hooks: { PostToolUse: [old], PreToolUse: [commit] } }))
    const r = p.run()
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /version 0\.1\.0 \(no record\) -> /)
    const s = JSON.parse(p.read('.claude/settings.json'))
    assert.deepEqual(s.hooks.PostToolUse, [old])
    assert.equal(s.hooks.PreToolUse.flatMap((g) => g.hooks).filter((h) => h.if === 'Bash(git commit *)').length, 1)
    assert.deepEqual(JSON.parse(p.read('.claude/layered-context.json')).hooks, ['nudge', 'commit-check'])
    assert.equal(p.read('.claude/hooks/post-edit.mjs'), 'tailored')
    spawnSync('git', ['init', '-q'], { cwd: p.dir })
    writeFileSync(join(p.dir, '.gitignore'), p.read('.gitignore') + '.claude/*\n')
    assert.match(p.run().stdout, /warning {2}\.gitignore still ignores \.claude\/layered-context\.json/)
  } finally {
    p.cleanup()
  }
})

test('refuses bad input without writing anything', () => {
  const p = project()
  try {
    assert.equal(p.run('--hooks', 'tests').status, 1)
    assert.equal(p.run('--rules', 'nope').status, 1)
    assert.equal(p.run('--skills', 'pr-comments').status, 1)
    mkdirSync(join(p.dir, '.claude'))
    writeFileSync(join(p.dir, '.claude/settings.json'), '{ broken')
    assert.equal(p.run('--hooks', 'nudge').status, 1)
    assert.equal(p.read('.claude/settings.json'), '{ broken')
    assert.throws(() => p.read('.gitignore'))
  } finally {
    p.cleanup()
  }
})
