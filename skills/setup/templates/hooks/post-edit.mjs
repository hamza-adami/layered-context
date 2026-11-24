import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, sep } from 'node:path'

// Generated or history-only docs that may name paths without being instructions.
const SKIP = new Set([])

const isContextFile = (rel) => /(^|\/)(CLAUDE|CLAUDE\.local|AGENTS|README)\.md$/.test(rel)
  || rel.startsWith('.claude/') || rel.startsWith('docs/')

function contextFiles(root) {
  return execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.md'], {
    cwd: root, encoding: 'utf8', timeout: 5000, maxBuffer: 1 << 26, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  }).split('\0').filter((f) => f && isContextFile(f) && !SKIP.has(f) && existsSync(join(root, f)))
}

function main() {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd
  const abs = input.tool_input?.file_path
  if (!root || !abs) return
  const rel = relative(root, abs).split(sep).join('/')
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return

  // turn-checks.mjs reads and clears this list at the end of the turn.
  const id = String(input.session_id ?? '').replace(/[^\w-]/g, '')
  if (id) appendFileSync(join(tmpdir(), `claude-edited-${id}`), `${rel}\n`)
  if (isContextFile(rel)) return

  // Without a session id every nudge fires: a shared stamp would silence files for all sessions.
  const stamp = id ? join(tmpdir(), `claude-context-nudges-${id}`) : null
  if (stamp && existsSync(stamp) && readFileSync(stamp, 'utf8').split('\n').includes(rel)) return

  const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const mention = new RegExp(`(?<![\\w./-])${escaped}(?![\\w/-]|\\.\\w)`)
  const mentions = contextFiles(root).filter((f) => mention.test(readFileSync(join(root, f), 'utf8')))
  if (!mentions.length) return
  if (stamp) appendFileSync(stamp, `${rel}\n`)
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: `${rel} is named in ${mentions.join(', ')}. If this change alters what they say about it `
        + '(a path, command, convention or procedure step), update that place in the same change. Otherwise ignore this.',
    },
  }))
}

try {
  main()
} catch {
  // a broken hook must never block editing
}
