---
name: context-maintenance
description: Update or audit this repo's Claude Code context (CLAUDE.md files, .claude/rules, .claude/skills, hooks, .mcp.json, docs pointers, auto memory). Use after a change that alters a command, path, convention, invariant or procedure the context describes, when the post-edit hook names context files that mention an edited file, when asked to update or audit CLAUDE.md, rules, skills or memory, or when deciding where a new piece of knowledge should live.
---

# Context maintenance

## The layers

| Layer | Loads | Cost | Files here |
|---|---|---|---|
| Always loaded | every session | every request | `CLAUDE.md`, rules without `paths:`, `~/.claude/CLAUDE.md`, `~/.claude/rules/*`, the first 200 lines / 25 KB of the auto memory `MEMORY.md`, the name and description of every skill and subagent, MCP tool names |
| On demand | when a matching file is touched or a task matches | nothing until used | `.claude/rules/*.md` with `paths:`, subfolder CLAUDE.md files<fill: list them, or drop this>, skill bodies, memory topic files, docs a rule or skill names by path |
| Zero context | runs automatically | only what it returns to Claude | hooks in `.claude/settings.json`: <fill: hook scripts and what each does> |

`@path` imports inside a CLAUDE.md save nothing (they load with it). Point to files with a
backticked path instead. Subagents start with the CLAUDE.md files, rules and memory index like the
main session (the built-in Explore and Plan agents start without them), plus the skills in their
`skills:` field, but nothing from the conversation.

## Where new information goes

- Needed in almost every session (hard rule, command, current shape, pointer): root `CLAUDE.md`,
  kept under 200 lines.
- Only relevant to certain files: the matching `.claude/rules/<area>.md` (or a new rule with
  `paths:` globs), or the folder's `CLAUDE.md`.
- One kind of task with steps: a skill in `.claude/skills/<name>/SKILL.md` (under 500 lines; long
  reference in extra files linked from SKILL.md). Description plus `when_to_use` are cut at 1,536
  characters: lead with the use case and concrete trigger words, and do not overlap other skills.
- Large reference used across tasks: a file in `docs/`, with a one-line pointer from CLAUDE.md or
  the rule or skill that needs it.
- Must happen every time without exception: a hook, not prose.
- How one person wants work done, in-flight status, machine-specific setup: auto memory (one file
  per fact plus one line in `MEMORY.md`), never the repo.
- Never put secrets, personal paths, the ports of one machine or one developer's preferences in
  shared files.

## When to update (and when not)

Update the context in the same change when you alter something it states: a command or script, a
file path a rule or skill names, an env var, a convention or invariant, a step of a procedure, or
CI or deploy behaviour. Do not update it for edits that follow existing patterns (a new endpoint
shaped like the others, a bug fix inside one function, a new component).

The post-edit hook scans every CLAUDE.md and README.md, `.claude/` and `docs/` for the exact
repo-relative path of the file you edited and names the files that mention it (once per file per
session). Read the named passage and decide; most of the time nothing needs to change.
<fill: edit nudge only; drop this paragraph otherwise.>

## How to edit

1. Find the ONE place that states the fact (`git grep -n` over `*CLAUDE.md`, `.claude/`, `docs/` and
   the READMEs). Update it there; never add a second copy elsewhere.
2. If the new statement contradicts an old one anywhere, remove the old one in the same edit.
   Contradicting instructions get followed at random.
3. Verify every concrete claim against the code (grep the symbol or path, read the line).
4. Keep rule `paths:` globs tight; check them with `git ls-files '<glob>'`.
5. List the context files you changed in your summary.

## Audit procedure (when asked to check the context)

- Every backticked path in CLAUDE.md, rules and skills exists (`git ls-files`).
- Every command named exists in the project's scripts or works as written.
- No fact appears in two files; no rule contradicts CLAUDE.md, a nested CLAUDE.md or memory.
- CLAUDE.md line count; skill descriptions under the cap; rule globs still match files.
- The hook tests pass (`node --test ".claude/hooks/*.test.mjs"`). <fill: only with hooks.>
- Memory: entries describing code that changed or merged are updated or deleted.
