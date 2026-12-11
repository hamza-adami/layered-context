import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Tailor to the project: what counts as a test, as source, and as source that needs no test.
const TEST = /(^|\/)(__tests__|tests?|spec)\/|\.(test|spec)\.[cm]?[jt]sx?$|_test\.(go|py)$|(^|\/)test_[^/]+\.py$/
const SOURCE = /\.([cm]?[jt]sx?|vue|svelte|py|go|rb|rs|java|kt|scala|php|cs|swift|dart|exs?|c|cc|cpp|h|hpp)$/
const NO_TEST_NEEDED = /\.d\.ts$|\.config\.[cm]?[jt]s$|(^|\/)(docs|\.github|\.claude|migrations?)\//

// GIT_OPTIONAL_LOCKS=0 keeps status from taking index.lock while Claude's own git commands run.
const git = (root, args) => execFileSync('git', args, {
  cwd: root, encoding: 'utf8', timeout: 5000, maxBuffer: 1 << 26, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
})
const tmp = (name) => join(tmpdir(), name)

const READ_ONLY = new Set(['cd', 'ls', 'cat', 'head', 'tail', 'grep', 'rg', 'wc', 'pwd', 'which', 'stat', 'du', 'df', 'echo',
  'printf', 'cut', 'tr', 'jq', 'date', 'true'])
const GIT_READ = new Set(['status', 'log', 'diff', 'show', 'grep', 'ls-files', 'rev-parse', 'blame', 'reflog', 'remote'])

// A command that cannot write needs no snapshot, so another session's edits during it are not
// counted as ours. Any doubt (a redirect, substitution, unknown program) means it may write.
function readOnly(command) {
  const c = String(command ?? '').replace(/\d?>&\d|\d?>\s*\/dev\/null/g, '')
  if (!c.trim() || /[>`]|\$\(/.test(c)) return false
  return c.split(/&&|\|\||[;|\n]/).every((part) => {
    const [cmd, ...args] = part.trim().split(/\s+/)
    if (!cmd) return true
    if (cmd === 'git') return GIT_READ.has(args[0]) && !args.some((a) => a.startsWith('--output'))
    return READ_ONLY.has(cmd)
  })
}
const key = (v) => String(v ?? '').replace(/[^\w-]/g, '')

function stamp(root, p) {
  try {
    const s = statSync(join(root, p))
    return `${s.mtimeMs}:${s.size}`
  } catch {
    return 'gone'
  }
}

function state(root) {
  const files = {}
  for (const e of git(root, ['status', '--porcelain', '-z', '--untracked-files=all', '--no-renames']).split('\0')) {
    if (e) files[e.slice(3)] = stamp(root, e.slice(3))
  }
  return { head: git(root, ['rev-parse', 'HEAD']).trim(), files }
}

// What one Bash command of this session changed. Snapshotting around each command, not per turn,
// keeps edits by other sessions in the same checkout out. A checkout, pull or reset also moves
// HEAD but is not an edit, so only reflog "commit" entries count as committed files.
function changedBy(root, before) {
  const now = state(root)
  const paths = new Set([...Object.keys(before.files), ...Object.keys(now.files)])
  const changed = [...paths].filter((p) => (before.files[p] ?? 'clean') !== (now.files[p] ?? 'clean'))
  const committed = now.head !== before.head && git(root, ['reflog', '-1', '--format=%gs']).startsWith('commit')
    ? git(root, ['diff', '--name-only', '-z', before.head, now.head]).split('\0').filter(Boolean)
    : []
  return { changed: [...changed, ...committed], now }
}

// No event marks the end of a background command, so its snapshot is compared at every Stop for
// 30 minutes. Edits other sessions make in that window count as this session's.
function background(id, root) {
  const edits = []
  for (const f of readdirSync(tmpdir()).filter((f) => f.startsWith(`claude-bg-${id}-`))) {
    try {
      const before = JSON.parse(readFileSync(tmp(f), 'utf8'))
      const { changed, now } = changedBy(root, before)
      edits.push(...changed)
      if (Date.now() - before.started > 30 * 60_000) unlinkSync(tmp(f))
      else writeFileSync(tmp(f), JSON.stringify({ ...now, started: before.started }))
    } catch {
      unlinkSync(tmp(f))
    }
  }
  return edits
}

function append(file, paths) {
  if (paths.length) appendFileSync(tmp(file), paths.map((p) => `${p}\n`).join(''))
}

function take(file) {
  if (!existsSync(tmp(file))) return []
  const lines = readFileSync(tmp(file), 'utf8').split('\n').filter(Boolean)
  unlinkSync(tmp(file))
  return [...new Set(lines)]
}

// A Bash call the permission check refuses gets PreToolUse but no Post event; its snapshot would
// stay forever. 30 minutes leaves a still-running background subagent's command alone.
function sweep(id) {
  for (const f of readdirSync(tmpdir())) {
    if (f.startsWith(`claude-bash-${id}-`) && Date.now() - statSync(tmp(f)).mtimeMs > 30 * 60_000) unlinkSync(tmp(f))
  }
}

function stop(input, id, root) {
  sweep(id)
  append(`claude-edited-${id}`, background(id, root))
  // post-edit.mjs logs Edit/Write paths to the same list, also for background subagents.
  const edited = take(`claude-edited-${id}`)
  const notes = check(root, edited, String(input.last_assistant_message ?? ''))
  if (!notes.length) return
  // A continuation started by the last nudge is not nudged again; its edits wait for the next Stop.
  if (input.stop_hook_active) return append(`claude-edited-${id}`, edited)
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'Stop', additionalContext: notes.join('\n\n') },
  }))
}

function check(root, edited, reply) {
  const tests = edited.filter((f) => TEST.test(f))
  const source = edited.filter((f) => SOURCE.test(f) && !TEST.test(f) && !NO_TEST_NEEDED.test(f))
  const notes = []
  if (source.length && !tests.length) {
    const shown = source.slice(0, 5).join(', ') + (source.length > 5 ? ` and ${source.length - 5} more` : '')
    notes.push(`Source changed with no test change: ${shown}. If this changes what a user or caller can `
      + 'observe, extend the nearest test or add one sized by risk, and show it failing (write-tests skill). '
      + 'Low-risk changes (copy, constants, config, logging, types, refactors that keep behaviour) need no '
      + 'test: say which in one sentence and finish.')
  }
  if (source.length && tests.length && !/red check:/i.test(reply)) {
    notes.push('Tests changed with the source, but your reply has no "Red check:" line. Show each new or '
      + 'changed test failing without the change (revert it or break one line, run only that file, restore) '
      + 'and report it as "Red check: <what you reverted> -> <assertion that failed>" (write-tests skill).')
  }
  return notes
}

function main() {
  if (process.env.CI) return
  const input = JSON.parse(readFileSync(0, 'utf8'))
  const id = key(input.session_id)
  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd
  if (!id || !root) return
  const event = input.hook_event_name
  if (event === 'Stop') return stop(input, id, root)

  const pre = `claude-bash-${id}-${key(input.tool_use_id)}.json`
  if (event === 'PreToolUse') {
    if (!readOnly(input.tool_input?.command)) writeFileSync(tmp(pre), JSON.stringify(state(root)))
    return
  }
  if (event !== 'PostToolUse' && event !== 'PostToolUseFailure') return
  const [before] = take(pre)
  if (!before) return
  if (input.tool_input?.run_in_background) {
    const bg = `claude-bg-${id}-${key(input.tool_use_id)}.json`
    return writeFileSync(tmp(bg), JSON.stringify({ ...JSON.parse(before), started: Date.now() }))
  }
  append(`claude-edited-${id}`, changedBy(root, JSON.parse(before)).changed)
}

try {
  main()
} catch {
  // a broken hook must never block a tool call or keep a session from stopping
}
