# How Claude Code loads context

Checked against the official docs on 2026-11-24 and live on Claude Code 2.1.331. Loading behaviour
changes between versions: when a decision depends on it, check what a session really loaded with
`/context all`, `/memory` or an `InstructionsLoaded` hook.

## 1. Always loaded at session start (paid on every request, so keep it small)

- `~/.claude/CLAUDE.md`: personal instructions for all projects.
- `~/.claude/rules/*.md`: personal rules. They load every session unless they have `paths:` frontmatter.
- `./CLAUDE.md` or `./.claude/CLAUDE.md`: project instructions, shared with the team.
  `./CLAUDE.local.md`: personal project notes. Claude Code does not ignore it for you: add it to
  .gitignore. It exists only in the worktree where you created it. CLAUDE.md and CLAUDE.local.md
  files in parent folders load too.
- `.claude/rules/*.md` WITHOUT `paths:` frontmatter.
- `AGENTS.md`: read only when there is no CLAUDE.md, `.claude/CLAUDE.md` or CLAUDE.local.md in the
  working directory or above it (`~/.claude/CLAUDE.md` does not count). To keep one file for several
  agents, put a line `@AGENTS.md` in CLAUDE.md: it then loads every session as an import.
- Auto memory index: `~/.claude/projects/<project folder>/memory/MEMORY.md`, one line per memory.
  Only the first 200 lines or 25 KB load. All worktrees of a repo share it.
- The name and description (plus `when_to_use`) of every skill Claude may invoke, not its body. They
  share a budget of about 1% of the context window; past it, Claude Code drops the descriptions of
  the least-used skills.
- The name and description of every subagent (`.claude/agents/`, `~/.claude/agents/`, plugins).
- MCP servers: tool names and server instructions. Full tool schemas load on demand.
- Anything pulled in with `@path` imports in a CLAUDE.md. Imports organise a file but save nothing,
  because they load together with the CLAUDE.md.

After `/compact` the root CLAUDE.md is re-read from disk, nested CLAUDE.md files and path rules
load again when needed, and instructions given only in the conversation are gone.

## 2. Loaded on demand (costs nothing until used)

- CLAUDE.md files in subfolders: load when Claude reads, writes or edits a file in that folder.
- `.claude/rules/*.md` WITH `paths:` globs: load when Claude reads, writes or edits a matching file.
  `paths` is the only frontmatter field a rule uses; broken YAML makes the rule load always.
- Skills: `~/.claude/skills/<name>/SKILL.md` (personal) or `.claude/skills/<name>/SKILL.md`
  (project). The body loads when a task matches the description or the user types `/<name>`. Extra
  .md files in the skill folder load only when SKILL.md points to them and they are needed. Scripts
  in the folder are run, not loaded.
  - `disable-model-invocation: true` hides the description too (manual `/<name>` only).
  - `context: fork` runs the skill in a subagent, so what it reads stays out of the main context.
  - A skill's `paths:` field does not load the skill. In practice it keeps the skill out of Claude's
    list until a matching file is touched, so leave it off skills that should always be findable.
  - After compaction a used skill comes back only in part (its first ~5,000 tokens): put the key
    instructions at the top of SKILL.md.
- Subagent bodies (`.claude/agents/<name>.md`): load only when that subagent runs.
- Memory topic files next to MEMORY.md: read when relevant.
- Plain reference files (e.g. `docs/`): read when CLAUDE.md or a skill names their path. Write the
  path in backticks, not as an `@import`.

## 3. Zero context

- Hooks in settings.json run on events (before or after a tool call, session start, end of turn,
  ...). They cost nothing unless they return output, and only some output reaches Claude. Plain
  stdout does only on SessionStart, UserPromptSubmit, UserPromptExpansion and PostModelSwitch.
  Elsewhere use JSON `additionalContext`, or exit code 2 with a message on stderr: Claude sees it,
  PreToolUse also blocks the tool call, Stop makes Claude continue. Use hooks for anything that
  must always happen, since Claude does not decide whether a hook runs.
- HTML comments (`<!-- ... -->`) in a CLAUDE.md are stripped before it loads: free notes for maintainers.

## Subagents

Subagents start fresh. They get the CLAUDE.md files, rules, the auto memory index and a git status
snapshot like the main session, plus the full text of the skills in their `skills:` field, and they
can still load other skills themselves. The built-in Explore and Plan agents start without the
CLAUDE.md files, rules, memory and git status, but a subfolder's CLAUDE.md and matching path rules
still load when they work on files there. (The docs say subagents skip the auto memory; on 2.1.331 a
general-purpose subagent got MEMORY.md anyway.) No subagent gets the parent conversation or the files it read, so whatever
it needs goes in the prompt.

## Where new information goes

- Needed in almost every session (hard rules, commands, current shape, pointers): CLAUDE.md. Under
  ~200 lines, less is better. A rule that must change behaviour belongs here even when a skill holds
  the procedure, because the skill may never load.
- Only relevant to certain files or folders: a path-scoped rule, or a CLAUDE.md in that subfolder.
- Only relevant to one kind of task: a skill. SKILL.md under 500 lines; long reference material in
  separate files in the skill folder, linked from SKILL.md.
- Big reference material used across tasks: a file in docs/, with a one-line pointer in CLAUDE.md or
  the relevant skill.
- Must happen every time, no exceptions: a hook, not an instruction.
- How the user wants work done, in-flight status, machine-specific setup: auto memory (one file per
  fact plus one line in MEMORY.md), never the repo.
- Personal to one developer (local ports, paths, preferences): CLAUDE.local.md or
  `.claude/settings.local.json`, never a shared file. No secrets in any of them.

## Keeping it right

- Each fact lives in exactly one place. Update that place; do not copy it into another layer.
- Contradicting instructions get followed at random. Remove the stale one when you add a new one.
- When a change alters something the context states (a command, path, env var, convention,
  procedure step), update the context in the same change. Edits that follow existing patterns need none.
- A skill's description plus `when_to_use` is cut off at 1,536 characters. Put the main use case
  first, with concrete trigger words; vague or overlapping descriptions load the wrong skill.

Docs: https://code.claude.com/docs/en/memory · https://code.claude.com/docs/en/skills ·
https://code.claude.com/docs/en/features-overview · https://code.claude.com/docs/en/hooks ·
https://code.claude.com/docs/en/sub-agents
