# Hooks

Three hooks, in `templates/hooks/` with their tests, wired up in `templates/settings.json`. Why they
are built this way: `lessons.md`, section Hooks. Follow those rules for any hook you add.

| Hook | Does | Cost |
|---|---|---|
| Edit nudge (`post-edit.mjs`) | after an edit, names the context files that mention the edited path, once per file per session | one git call per edit |
| Commit-time context check (agent hook) | before `git commit`, blocks a commit that leaves a context statement wrong, naming `file:line` and the fix | one agent run per commit: usually under a minute, hard timeout 180 s |
| Test module (`turn-checks.mjs`) | at the end of a turn, asks once for a test (or a reason) when source changed without one, and for a `Red check:` line when tests changed. Needs the edit nudge: it reads the edit log that `post-edit.mjs` writes | two `git status` calls per shell command that may write |

## Settings entries per hook

`scripts/install.mjs` merges these from `templates/settings.json` into `.claude/settings.json`
(`--hooks nudge`, `commit-check`, `tests`). It keeps what is already there and adds no duplicates:

- Edit nudge: `PostToolUse`, matcher `Edit|Write|MultiEdit`, handler `post-edit.mjs`.
- Commit check: the two `agent` handlers in `PreToolUse` (matcher `Bash|PowerShell`), one with
  `if: Bash(git commit *)` and its twin with `if: PowerShell(git commit *)`.
- Test module: the `turn-checks.mjs` handler in `PreToolUse` (matcher `Bash|PowerShell`), the
  `PostToolUse` and `PostToolUseFailure` groups with matcher `Bash|PowerShell`, and `Stop`.

## Install

1. Run `scripts/install.mjs` (SKILL.md step 4). It copies the chosen scripts and their `.test.mjs`
   files to `.claude/hooks/` and merges their settings entries.
2. Tailor the copies with small Edits:
   - What counts as a context file is defined in three places that must agree: `isContextFile` and
     the `git ls-files` pathspec in `post-edit.mjs`, and steps 2 and 4 of the commit-check prompt.
     Extend all three together, for example with `.mdc` when Cursor rules stay, or a kept
     CONVENTIONS.md. `SKIP` in `post-edit.mjs` lists generated or history-only docs.
   - The commit-check prompt exists twice (Bash and PowerShell). Edit both copies identically: the
     test requires it. Add any generated doc that must be regenerated in the same commit.
   - `turn-checks.mjs`: `TEST`, `SOURCE` and `NO_TEST_NEEDED` at the top, from the project's real
     layout. Folders with no test stack belong in `NO_TEST_NEEDED`. Keep a default that already
     matches the project's source and test paths.
3. Run `node --test ".claude/hooks/*.test.mjs"` (Node 22 or newer) and see it pass. The turn-checks
   test also checks this setup's own entries in `.claude/settings.json` (PowerShell in every shell
   matcher, exec form, identical twins); other hooks in the file are left alone.
4. Add the tests to the project's test command if it can run node:test files.
5. Edit once in a live session and see the nudge; commit once and see the check run.

`templates/CLAUDE.md` and the context-maintenance template have a conditional line for each hook
(including the Tests rule for the test module). Keep the lines of the installed hooks only.

## Opting out

Project hooks run for everyone. `"disableAllHooks": true` in `.claude/settings.local.json` turns
them off for one person. It also turns off that person's custom status line and file-suggestion
command; there is no switch per hook.
