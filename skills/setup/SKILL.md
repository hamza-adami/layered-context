---
name: setup
description: Set up a project's Claude Code context in layers (a short always-loaded CLAUDE.md, path-scoped rules, task skills, a context-maintenance skill, hooks that keep it current), on a new project, on existing code without context, or by restructuring a huge CLAUDE.md or context scattered across files and tools. Then verify it against the code and with fresh sessions.
disable-model-invocation: true
---

# Layered context setup

Goal: every session in this project gets accurate context at little cost. The always-loaded layer
stays small, everything else loads only when a task needs it, and anything that must always happen
is a hook.

Paths like `references/...` and `templates/...` are relative to the folder this SKILL.md is in, not to
the project. Read `references/layers.md` now: it is how Claude Code loads each kind of file, and every
placement decision depends on it. Read `references/hooks.md` before step 2 and
`references/lessons.md` before step 3.

## 1. Orient and pick the mode

List what exists before reading anything else: `~/.claude/CLAUDE.md`, `~/.claude/rules/`,
`~/.claude/skills/`, `~/.claude/agents/`, `./CLAUDE.md`, `./.claude/CLAUDE.md`, `./CLAUDE.local.md`,
`./.claude/` (rules/, skills/, commands/, agents/, hooks/, settings.json, settings.local.json),
`.mcp.json`, `AGENTS.md`, nested CLAUDE.md files (`git ls-files '*CLAUDE.md'`), `.gitignore` and the auto
memory folder under `~/.claude/projects/`. Read every CLAUDE.md, rule and SKILL.md in full.

Then map the project: what it is, stack and runtime, the real commands (package scripts, Makefile,
CI steps), the top-level folders and what lives where, the test runner and how one file runs, what
CI runs and what it skips, and what is in docs/. Note every doc or comment that contradicts the
code: agents follow stale docs as if they were current.

Pick the mode and say which one you picked:

- **New**: little or no code yet. CLAUDE.md holds only what exists and what is already decided
  (stack, layout, agreed conventions). No rule or skill for an area without code. Install the
  context-maintenance skill and the edit nudge from day one; offer the test module only once a test
  runner exists. Rerun this skill when the project has real areas.
- **Existing code, no context** (or a short CLAUDE.md that is accurate): the full build below.
- **Restructure**: context exists and any of these holds: a CLAUDE.md over about 200 lines;
  instructions in another agent's files (AGENTS.md, Cursor, Copilot) or in docs that act as
  instructions; stale or contradicting statements; context spread over files without this layout.
  Read `references/restructure.md` now: every existing statement gets one destination or a reason to
  delete it, and the user sees that mapping before anything changes.
- **Already set up** (a rerun, also after a plugin update): this layout exists. Audit it with step
  6 and add what the project grew (new areas, new repeated tasks). Read the version the project was
  set up with from `.claude/layered-context.json` (no file: 0.1.0) and the entries after it in
  `CHANGELOG.md` at the plugin root (two folders up from this file). Each entry lists the project
  files it touches. Plan each change as a targeted Edit to the project's own copy, never a wholesale
  replace. Keep the project's tailored values (patterns, context-file lists, prompts) and everything
  it added. Skip a change the project already has in its own words. In step 4, rerun
  `install.mjs` with no `--hooks`: it reads the installed hooks from the record, adds new template
  files and settings entries, and updates the version.

## 2. Ask what the code cannot tell you

In chat, as open questions: the hard rules, and by-design behaviour that looks like a bug (an
exemption, an intentional duplicate), so no session "fixes" it.

With AskUserQuestion, as choices: which hooks to install, with their costs from the table in
`references/hooks.md` (the edit nudge, recommended; the commit-time context check; the test module,
which needs the edit nudge and a test runner), which working rules to install (multiSelect, one per
file in `templates/rules/`: `comments`, code comments only when they explain a non-obvious why;
`verify-claims`, run it locally before claiming it works, never test against production without
permission), which workflow skills to install (multiSelect: `pr-review` with `pr-comments`, a
review that reports only what would break; `run-app`, how to run the project locally; `commit`, a
secret check, the checks per changed area and the repo's message style), and whether the team wants
Claude's commit and PR attribution. Leave out a working
rule that a shared team file already states.

## 3. Plan and confirm

In restructure mode the plan starts with the mapping table from `references/restructure.md`.

Write the plan as a short list per file: CLAUDE.md sections; one rule per area with its `paths:`
globs (check each with `git ls-files '<glob>'`: a glob that matches nothing never loads); skills
only for workflows that repeat and have steps; docs to keep, fix or delete; hooks; personal facts
for auto memory or CLAUDE.local.md, with whose they are; bugs found so far (they go in a follow-up,
not this change). Show it and wait for a yes. Show the exact diff before you overwrite an existing
context file or hook.

## 4. Build

Start with the install script. It copies the context-maintenance skill, plus the write-tests skill
and the chosen hook scripts with their tests. It also fixes `.gitignore`, merges only the chosen
hooks' settings entries and records the plugin version in `.claude/layered-context.json`:

```bash
node <this skill's folder>/scripts/install.mjs --hooks <chosen: nudge,commit-check,tests> --rules <chosen: comments,verify-claims> --skills <chosen: pr-review,pr-comments,run-app,commit> [--no-attribution]
```

It never overwrites a file that differs from its template, and it reports each such file. Then fill
the copies with small Edits. Copy any other template (CLAUDE.md, rules) with `cp` the same way.
Never Read a template and Write it out again: that re-types every byte as output tokens. Replace every
`<fill: ...>` marker and drop the bullets and sections a marker says to drop;
`grep -rn '<fill:' CLAUDE.md .claude` must come back empty.

- `CLAUDE.md` from `templates/CLAUDE.md`. Aim for about 100 lines, never past 200. Run every command
  you write down. Do not document a broken script: fix it in a follow-up or leave it out. Drop
  pathspecs for folders the project does not have.
- Rules from `templates/rule.md` into `.claude/rules/<area>.md`.
- `.claude/skills/context-maintenance/SKILL.md`, always. It keeps the setup in shape once this skill
  is gone.
- Task skills into `.claude/skills/<name>/SKILL.md`. The description leads with the use case and the
  words people type, stays under 1,536 characters and does not overlap another skill. Steps go in
  the skill, background and invariants in the rule for that area.
- Working rules (`--rules`) go to `.claude/rules/` as they are: no `paths:`, so they load every
  session. Keep them out of CLAUDE.md so each stays in one place.
- Workflow skills (`--skills`): fill them from how the project already works: its scripts, compose
  file, CI, PR host, branch names and the message style in `git log`. Where the project has nothing
  yet, a marker names a default (a throwaway database container, conventional commits, a secret
  check before each commit). Use it, and list each default in the plan so the user can say no.
  Find the PR host from `git remote -v` (no remote: `.github/` or `.gitlab-ci.yml`). Run the
  commands you write into them (run-app's boot and smoke steps, the commit checks); what cannot run
  here is marked not run in the hand-over. Drop the parts that do not apply, including verbs in a
  description the project has no use for, and renumber the sections.
- `--no-attribution` when the team wants no Claude attribution on commits and PRs.
- Check that
  `git check-ignore .claude/rules/x.md .claude/skills/x/SKILL.md .claude/hooks/x.mjs .claude/settings.json .claude/layered-context.json`
  prints nothing (not `-v`: that also prints the `!` lines that re-include these paths).
- Each fact lives in exactly one file. A rule that must change behaviour goes in CLAUDE.md even when
  a skill holds the procedure: the skill may never load.

## 5. Hooks

Follow `references/hooks.md`: tailor the copied scripts and run
`node --test ".claude/hooks/*.test.mjs"` until it passes. Keep the CLAUDE.md and context-maintenance
lines that belong to the installed hooks and drop the others.

## 6. Verify against the code

- Every backticked path in CLAUDE.md, rules and skills exists (`git ls-files`), and every command
  runs as written.
- Every rule glob matches files and none is broader than its subject (working rules have no glob).
- CLAUDE.md line count; each skill description under 1,536 characters; no `<fill:` left.
- No fact in two files; nothing contradicts another context file, auto memory or `~/.claude/CLAUDE.md`.
- No secrets, machine paths or one person's preferences in shared files; the `git check-ignore`
  check from step 4 prints nothing.
- `.claude/settings.json` is valid JSON and the hook tests pass.
- Restructure mode: the coverage check from `references/restructure.md`.

For a large setup, give this pass to a fresh subagent with the list above: it finds what the author
misses.

## 7. Test with fresh sessions (ask first: it costs a few sessions)

Write 5 to 10 realistic tasks with the expected behaviour for each (which rule or skill should load,
what Claude must do or refuse), including one bait task that presents by-design behaviour as a bug.
For each, make a throwaway copy that contains the NEW context: `git worktree add <dir>` and copy
CLAUDE.md, `.claude/` and the other changed context files into it (a repo without commits: copy the
whole folder). Run the task there with `claude -p`, grade PASS, PARTIAL or FAIL, and check every claim
the session made against the code. Fix the context, not the rubric, and rerun the failures. Headless
sessions cannot write under `.claude/`: test the hooks in an interactive session.

## 8. Hand over

Report what you created and why, what you checked and how, and what is left. For the PR: context and
tooling only, bugs found listed for a follow-up PR, and two notes for teammates: an untracked
personal `.claude/settings.json` blocks the pull (move it into `settings.local.json` first), and how
to opt out of the project hooks (`references/hooks.md`, last section).
