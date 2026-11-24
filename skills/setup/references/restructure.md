# Restructuring existing context

For a project whose context already exists but in the wrong shape: a CLAUDE.md of hundreds of
lines, instructions spread over several tools, a conventions doc, commands buried in a README.
The rule: nothing is dropped silently. Every statement ends up in exactly one place, or on the
deleted list with a reason the user has seen.

## 1. Collect every source

- Claude Code: every CLAUDE.md and CLAUDE.local.md, `.claude/rules/`, `.claude/skills/`, legacy
  `.claude/commands/`, `.claude/agents/`, files pulled in with `@path` imports, and the auto memory
  folder for this project.
- Other agents: `AGENTS.md`, `GEMINI.md`, `.cursorrules`, `.cursor/rules/`,
  `.github/copilot-instructions.md`, `.github/instructions/`, `.windsurfrules`, `.clinerules`.
- Human docs that act as instructions: CONTRIBUTING, CONVENTIONS or style guides, architecture and
  getting-started docs, ADRs, README sections with commands or rules.

Find them with `git ls-files`, then grep the sources for other files they tell the reader to read.

## 2. Split into statements

Break each source into single statements: one rule, fact, command, pointer or procedure step each,
with its source `file:line`. Merge exact duplicates and keep every source reference.

## 3. Classify each statement

| Class | Destination |
|---|---|
| Needed in almost every task: hard rule, command, shape of the project, pointer | CLAUDE.md |
| Applies only to some files or folders | the rule for that area (`paths:` globs) or that folder's CLAUDE.md |
| A step of a repeated task | that task's skill |
| Large reference used across tasks | a docs/ file, with a one-line pointer |
| Must happen every time | a hook; keep at most one line saying what the hook does |
| One person's preference or machine setup | that person's auto memory or CLAUDE.local.md: name the owner in the table and ask before writing to anyone's memory |
| Generic advice the model follows anyway ("write clean code", "be careful") | delete |
| Wrong or stale against the code | fix it, or delete it |
| History or narration ("we used to", "changed from") | delete; git keeps the history |
| Contradicts another statement | ask the user which one holds |

Cursor rules (`.mdc`) carry their scope in frontmatter: `alwaysApply: true` maps to CLAUDE.md or a rule
without `paths:`, `globs:` maps to a rule's `paths:`, a rule with only a `description` maps to a
skill or a rule. Copilot's `.github/instructions/*.instructions.md` use `applyTo:` the same way as `globs:`.

Auto memory lives in `~/.claude/projects/<the project path with / replaced by ->/memory/`: one file
per fact plus one line in `MEMORY.md` (format in `layers.md`).

Check every statement that names something (a path, command, symbol, number, version) against the
code before you place it. A wrong statement moved into a neat rule file is still wrong.

## 4. The mapping table

Show the user the mapping grouped by destination: short statement, source, destination. List every
deletion in full with its reason; for a very large input, show counts per destination plus the full
deletion list. Ask one question per contradiction. Wait for a yes before writing.

## 5. Other agents' files

Creating a CLAUDE.md stops Claude Code from reading AGENTS.md (`layers.md`, section 1). If other
agents are still in use, ask which file is the source: keep AGENTS.md as the shared text and have
CLAUDE.md import it with `@AGENTS.md` plus the Claude-only lines, or make the new layout the source
and shrink the other agents' files to a pointer. Never delete them without asking.

## 6. Coverage check after the build

- Every kept statement can be found at its destination (grep a distinctive phrase); every dropped
  one is on the deletion list. Read the old CLAUDE.md once more against the new files and confirm
  nothing that was right went missing.
- For each retired or moved file, `git grep -n <old file name>` across the repo (code comments,
  package scripts, CI, other docs) and fix or redirect every hit. When code comments cite a retired
  file by section number, leave a short redirect table in its place (old section to new file).

## Large inputs

With thousands of lines across many files, hand each source (or a batch of small ones) to a
subagent on a cheap model for steps 2 and 3, with the class table above, and a second batch for the
code checks. Build the mapping table, settle contradictions and write the final files yourself:
one author keeps the voice consistent and each fact in one place.
