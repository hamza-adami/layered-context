// node --test .claude/hooks/turn-checks.test.mjs
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const HOOK = join(import.meta.dirname, 'turn-checks.mjs')

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'turn-checks-'))
  const session = `selftest-${process.pid}-${Math.random().toString(36).slice(2)}`
  const git = (...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: dir, encoding: 'utf8' })
  let n = 0
  const hook = (event, extra = {}) => {
    const env = { ...process.env }
    delete env.CI
    delete env.CLAUDE_PROJECT_DIR
    const input = JSON.stringify({ session_id: session, cwd: dir, hook_event_name: event, ...extra })
    return spawnSync(process.execPath, [HOOK], { input, env, encoding: 'utf8' }).stdout
  }
  // One Bash tool call of this session: snapshot, run, snapshot.
  const bash = (run, command = 'sh -c edit') => {
    const tool_use_id = `toolu_${++n}`
    hook('PreToolUse', { tool_name: 'Bash', tool_use_id, tool_input: { command } })
    run()
    hook('PostToolUse', { tool_name: 'Bash', tool_use_id, tool_input: { command } })
  }
  mkdirSync(join(dir, 'server/lib'), { recursive: true })
  mkdirSync(join(dir, 'server/__tests__'), { recursive: true })
  for (const f of ['a', 'b', 'c']) writeFileSync(join(dir, `server/lib/${f}.ts`), f)
  git('init', '-q')
  git('add', '.')
  git('commit', '-q', '-m', 'init')
  const cleanup = () => {
    rmSync(dir, { recursive: true, force: true })
    for (const f of readdirSync(tmpdir()).filter((f) => f.includes(session))) rmSync(join(tmpdir(), f), { force: true })
  }
  return { dir, session, git, hook, bash, cleanup }
}

test('counts what this session changed through Bash, not what others changed meanwhile', () => {
  const r = repo()
  try {
    appendFileSync(join(r.dir, 'server/lib/a.ts'), 'uncommitted work from before')
    r.bash(() => execFileSync('sed', ['-i.bak', 's/b/bb/', 'server/lib/b.ts'], { cwd: r.dir }))
    rmSync(join(r.dir, 'server/lib/b.ts.bak'))
    appendFileSync(join(r.dir, 'server/lib/c.ts'), 'another session edits c.ts outside our commands')
    const out = r.hook('Stop')
    assert.match(out, /server\/lib\/b\.ts/)
    assert.doesNotMatch(out, /a\.ts|c\.ts/)
    assert.equal(r.hook('Stop'), '', 'each stop consumes the log')
  } finally {
    r.cleanup()
  }
})

test('a read-only command gets no snapshot, so edits by others during it are not counted', () => {
  const r = repo()
  try {
    r.bash(() => appendFileSync(join(r.dir, 'server/lib/c.ts'), 'another session'), 'git status --short; grep -n x README.md | head -5 2>&1')
    assert.equal(r.hook('Stop'), '')
    r.bash(() => appendFileSync(join(r.dir, 'server/lib/c.ts'), 'x'), 'grep -n x README.md > out.txt')
    assert.match(r.hook('Stop'), /server\/lib\/c\.ts/, 'a redirect can write, so it is snapshotted')
    for (const command of [
      'sed --in-place s/x/y/ server/lib/c.ts',
      'git diff --output=patch.txt',
      'sort -o server/lib/c.ts server/lib/c.ts',
      'uniq server/lib/a.ts server/lib/c.ts',
      'tree -o out.txt',
      'tree -ao out.txt',
      'find . -fls out.txt',
      'sed -n w out.txt server/lib/a.ts',
      'sed s/x/y/w out.txt server/lib/a.ts',
    ]) {
      r.bash(() => appendFileSync(join(r.dir, 'server/lib/c.ts'), 'y'), command)
      assert.match(r.hook('Stop'), /server\/lib\/c\.ts/, `${command} can write, so it is snapshotted`)
    }
  } finally {
    r.cleanup()
  }
})

test('stop removes this session\'s stale snapshots from denied commands, not fresh ones', () => {
  const r = repo()
  const old = join(tmpdir(), `claude-bash-${r.session}-toolu_old.json`)
  const fresh = join(tmpdir(), `claude-bash-${r.session}-toolu_fresh.json`)
  try {
    writeFileSync(old, '{}')
    writeFileSync(fresh, '{}')
    const hourAgo = Date.now() / 1000 - 3600
    utimesSync(old, hourAgo, hourAgo)
    r.hook('Stop')
    assert.equal(existsSync(old), false)
    assert.equal(existsSync(fresh), true)
  } finally {
    rmSync(old, { force: true })
    rmSync(fresh, { force: true })
    r.cleanup()
  }
})

test('edits logged by post-edit.mjs count, also after the turn (background subagents)', () => {
  const r = repo()
  try {
    appendFileSync(join(tmpdir(), `claude-edited-${r.session}`), 'server/lib/a.ts\n')
    assert.match(r.hook('Stop'), /server\/lib\/a\.ts/)
  } finally {
    r.cleanup()
  }
})

test('files this session committed count as changed, a checkout does not', () => {
  const r = repo()
  try {
    r.bash(() => {
      appendFileSync(join(r.dir, 'server/lib/a.ts'), 'x')
      r.git('add', '.')
      r.git('commit', '-q', '-m', 'feat')
    })
    assert.match(r.hook('Stop'), /Source changed with no test change: server\/lib\/a\.ts/)

    r.git('checkout', '-q', '-b', 'other', 'HEAD~1')
    r.bash(() => r.git('checkout', '-q', '-'))
    assert.equal(r.hook('Stop'), '', 'switching branches is not an edit')
  } finally {
    r.cleanup()
  }
})

test('a continuation is not nudged again; its edits wait for the next stop unless they pass', () => {
  const r = repo()
  try {
    r.bash(() => appendFileSync(join(r.dir, 'server/lib/a.ts'), 'x'))
    assert.equal(r.hook('Stop', { stop_hook_active: true }), '')
    assert.match(r.hook('Stop'), /Source changed with no test change: server\/lib\/a\.ts/)

    r.bash(() => {
      appendFileSync(join(r.dir, 'server/lib/a.ts'), 'y')
      writeFileSync(join(r.dir, 'server/__tests__/a.test.ts'), 'test')
    })
    const done = { stop_hook_active: true, last_assistant_message: 'Red check: reverted a.ts -> expected 1, got 2' }
    assert.equal(r.hook('Stop', done), '')
    assert.equal(r.hook('Stop', { last_assistant_message: 'Docs only.' }), '', 'a passing continuation carries nothing over')
  } finally {
    r.cleanup()
  }
})

test('a background command is compared at every stop for 30 minutes, since its PostToolUse fires at start', () => {
  const r = repo()
  try {
    const call = { tool_name: 'Bash', tool_use_id: 'toolu_bg', tool_input: { command: 'sh -c codemod', run_in_background: true } }
    r.hook('PreToolUse', call)
    r.hook('PostToolUse', call)
    appendFileSync(join(r.dir, 'server/lib/a.ts'), 'written after the call returned')
    assert.match(r.hook('Stop'), /server\/lib\/a\.ts/)

    appendFileSync(join(r.dir, 'server/lib/b.ts'), 'written after the first stop')
    const snapshot = join(tmpdir(), readdirSync(tmpdir()).find((f) => f.includes(r.session) && f.includes('toolu_bg')))
    writeFileSync(snapshot, JSON.stringify({ ...JSON.parse(readFileSync(snapshot, 'utf8')), started: Date.now() - 3600_000 }))
    const last = r.hook('Stop')
    assert.match(last, /server\/lib\/b\.ts/)
    assert.doesNotMatch(last, /a\.ts/, 'each change is reported once')
    assert.equal(existsSync(snapshot), false, 'tracking ends 30 minutes after the start')

    const broken = join(tmpdir(), `claude-bg-${r.session}-toolu_broken.json`)
    writeFileSync(broken, '{"head":')
    r.bash(() => appendFileSync(join(r.dir, 'server/lib/c.ts'), 'x'))
    assert.match(r.hook('Stop'), /server\/lib\/c\.ts/, 'a broken snapshot does not stop the other checks')
    assert.equal(existsSync(broken), false)
  } finally {
    r.cleanup()
  }
})

test('shell hooks cover PowerShell and pass the script path as an argument', () => {
  const { hooks = {} } = JSON.parse(readFileSync(join(import.meta.dirname, '../settings.json'), 'utf8'))
  // Only this setup's own handlers: other hooks in the project are not ours to judge.
  const ours = (h) => (h.args ?? []).some((a) => a.includes('.claude/hooks/')) || /Claude Code context/.test(h.prompt ?? '')
  for (const [event, groups] of Object.entries(hooks)) {
    for (const { matcher, hooks: handlers } of groups) {
      if (!handlers.some(ours)) continue
      if (matcher && new RegExp(`^(${matcher})$`).test('Bash')) {
        assert.ok(new RegExp(`^(${matcher})$`).test('PowerShell'), `${event} matcher "${matcher}" misses PowerShell`)
      }
      for (const h of handlers.filter(ours)) {
        if (h.type === 'command') assert.ok(h.args && !/\$CLAUDE_PROJECT_DIR/.test(h.command), `${event}: ${h.command} needs exec form`)
        if (h.if?.startsWith('Bash(')) {
          const twin = handlers.find((o) => o.if === h.if.replace(/^Bash/, 'PowerShell'))
          assert.deepEqual({ ...twin, if: '' }, { ...h, if: '' }, `${event}: ${h.if} has no identical PowerShell twin`)
        }
      }
    }
  }
})
