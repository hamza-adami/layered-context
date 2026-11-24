// node --test .claude/hooks/post-edit.test.mjs
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const HOOK = join(import.meta.dirname, 'post-edit.mjs')

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'post-edit-'))
  const session = `selftest-${process.pid}-${Math.random().toString(36).slice(2)}`
  mkdirSync(join(dir, 'src/lib'), { recursive: true })
  mkdirSync(join(dir, '.claude/rules'), { recursive: true })
  writeFileSync(join(dir, 'CLAUDE.md'), 'Entry point: `src/app.ts`.\n')
  writeFileSync(join(dir, '.claude/rules/src.md'), 'See src/app.ts and src/lib/util.ts.\n')
  writeFileSync(join(dir, 'notes.md'), 'src/app.ts is also named outside the context files.\n')
  execFileSync('git', ['init', '-q'], { cwd: dir })
  const edit = (file, id = session) => {
    const env = { ...process.env }
    delete env.CLAUDE_PROJECT_DIR
    const input = JSON.stringify({ session_id: id, cwd: dir, hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_input: { file_path: join(dir, file) } })
    const out = spawnSync(process.execPath, [HOOK], { input, env, encoding: 'utf8' }).stdout
    return out ? JSON.parse(out).hookSpecificOutput.additionalContext : ''
  }
  const cleanup = () => {
    rmSync(dir, { recursive: true, force: true })
    for (const f of readdirSync(tmpdir()).filter((f) => f.includes(session))) rmSync(join(tmpdir(), f), { force: true })
  }
  return { dir, edit, cleanup }
}

test('names the context files that mention the edited path, once per file per session', () => {
  const r = repo()
  try {
    const first = r.edit('src/app.ts')
    assert.match(first, /^src\/app\.ts is named in /)
    assert.match(first, /(^| )CLAUDE\.md/)
    assert.match(first, /\.claude\/rules\/src\.md/)
    assert.doesNotMatch(first, /notes\.md/, 'only context files count')
    assert.equal(r.edit('src/app.ts'), '', 'the same file is not nudged twice in one session')
    assert.match(r.edit('src/lib/util.ts'), /\.claude\/rules\/src\.md/, 'another file still is')
  } finally {
    r.cleanup()
  }
})

test('matches whole repo-relative paths only', () => {
  const r = repo()
  try {
    assert.equal(r.edit('src/app.test.ts'), '')
    assert.equal(r.edit('app.ts'), '')
    assert.equal(r.edit('lib/util.ts'), '')
  } finally {
    r.cleanup()
  }
})

test('edits to context files and to files outside the project are silent', () => {
  const r = repo()
  try {
    assert.equal(r.edit('CLAUDE.md'), '')
    assert.equal(r.edit('.claude/rules/src.md'), '')
    assert.equal(r.edit('../elsewhere/src/app.ts'), '')
  } finally {
    r.cleanup()
  }
})

test('without a session id every edit is nudged', () => {
  const r = repo()
  try {
    assert.match(r.edit('src/app.ts', null), /CLAUDE\.md/)
    assert.match(r.edit('src/app.ts', null), /CLAUDE\.md/)
  } finally {
    r.cleanup()
  }
})
