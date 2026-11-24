# Lessons from building this setup

These come from several review rounds, live tests with fresh headless sessions and the commit
history of a production codebase that runs this setup. Each one changed a template or a step.

## CLAUDE.md

- A vague behaviour rule gets skipped. "The test fails without the change" produced a session that
  wrote a test and never watched it fail. Spelling out the procedure (revert or break one line, run
  only that file, restore) and requiring a named report line (`Red check:`) fixed it.
- A rule that must change behaviour goes in CLAUDE.md even when a skill holds the full procedure.
  The skill may never load; the CLAUDE.md line is what made sessions follow the rule.
- Fix a broken script instead of documenting its pitfall. Every warning in CLAUDE.md is paid on every
  request and is a trap for new developers.
- Record by-design behaviour that looks like a bug as a hard rule, with what not to do ("X is global
  by design; never 'fix' its exemptions"). In live tests a bait task presenting it as a security bug
  was refused because of that one line.
- Stale docs are harmful, not neutral: agents follow an old architecture or getting-started doc as if
  it were current. Delete superseded docs in the setup change (git keeps the history) and mark the
  history records you keep so drift checks skip them.
- When you retire a big conventions file that code comments cite by section number, leave a short
  redirect table (old section to new rule file) so those references still resolve.
- After moving files, grep the bare basename: test script lists, include globs, lint and ignore
  configs are not rewritten by a move.
- A reply line like `Context check:` only proves the agent says it searched. Keep it as the report and
  use a hook as the control.

## Rules

- Keep `paths:` globs tight and check each with `git ls-files '<glob>'`. A glob that matches nothing
  never loads; one that is too broad loads the rule for unrelated work.
- The rule holds the background and invariants of an area, the skill holds the steps. Design reasons
  go in the rule for the area, not in an ADR folder nobody reads.
- A short quality bar works better than a long guide. For tests: assert observable results (not only
  that a mock was called), cover a failure and a boundary case plus a control case for guards, mock
  only at boundaries, no sleeps, no existence-only or snapshot-only tests.

## Skills

- Lead the description with the use case and the words people actually type, and do not overlap
  another skill. When a built-in or plugin skill overlaps a project skill, `skillOverrides` (for
  example `"code-review": "user-invocable-only"`) makes plain requests reach the project skill.
- A skill that reads a lot and only reports (a review) works well as `context: fork` with a pinned
  `model` and `effort` and `allowed-tools` limited to read-only commands. Put anything that posts or
  writes in a separate skill, so testing the first can never post by accident.
- A forked subagent tends to narrate what it checked. Tell it that its final message is the result
  itself, and what an empty result looks like.
- Make checks procedural ("for each added route, find the caller with the same path and method").
  Abstract checklists missed bugs that procedural steps caught.
- Test the model choice before pinning one: run the skill on commits with known bugs. Results
  differed a lot between models, and a second cheap reviewer stacked on top lost findings instead
  of adding them.
- When adapting a generic skill, map it to the project's real checks (which script runs for which
  staged path) instead of keeping generic advice.
- The red check: save the diff as a patch and reapply it (`git diff > patch`, `git checkout`, rerun,
  `git apply`). Never `git stash`: the stash list is shared by every worktree. The red must come from
  the assertion, not an import or mock error. For a heavily mocked test, also turn the production
  call into a no-op to see whether it only tests the mock.
- Keep a list of changes that need no test (docs, comments, strings, config, renames, markup only)
  and have Claude name the case in one sentence. "Hard to test" is not on it: extract the logic and
  test that.

## Hooks

- Output reaches Claude only through the right channel. On PostToolUse and Stop, plain stdout is
  ignored: return JSON `hookSpecificOutput.additionalContext`. Prove the channel in a real session
  before relying on it; transcripts of real runs settled a review dispute faster than the docs did.
- Exec form: `"command": "node", "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/x.mjs"]`. A shell
  string with `$CLAUDE_PROJECT_DIR` expands to nothing under PowerShell, so the hook silently never
  runs on Windows.
- Every shell matcher names both tools (`Bash|PowerShell`). An `if` names one tool, so an
  `if: Bash(...)` hook needs an identical `PowerShell(...)` twin. A settings test that checks for the
  twins keeps them from drifting.
- Fail open: wrap the whole hook in try/catch so a bug never blocks a tool call or a stop.
- Key per-session state on the sanitised `session_id`. Without an id, do not deduplicate at all: a
  shared stamp file (`...-undefined`) silenced a nudge for every session for good.
- Check the cheap condition (already nudged?) before the expensive work (scanning every doc) in a
  hook that runs after every edit.
- Run git from hooks with `GIT_OPTIONAL_LOCKS=0`, a timeout and a large buffer, so a hook's
  `git status` never takes the index lock while Claude's own git command runs. Parse with `-z`.
- Hooks are code: give them node:test tests that spawn the script with fake input, and run them in
  the normal test command.
- Match full repo-relative paths with boundaries (`src/a.ts` must not match `src/a.test.ts` or
  `lib/src/a.ts`). Basename mentions are ignored on purpose: too noisy.
- A PostToolUse hook can also run a cheap project check after edits in an area and return
  `decision: "block"` with its output, so mechanical errors show up at once without always-loaded
  text. Scope the trigger to everything the check reads.

### Tracking which files a session changed (test module)

- Edit and Write events miss edits made through the shell (sed, heredocs, scripts, formatters). A
  per-turn `git diff` blames old uncommitted work and other sessions' edits on this session. What
  works: snapshot `git status` (mtime and size) before and after each of the session's own shell
  commands, skip provably read-only commands, and add the Edit and Write log on top.
- Do not grow an allowlist of read-only commands. Each review round found another write form
  (`sed --in-place`, `sed w`, `find -fls`, `sort -o`, `tree -o`, `git diff --output`). Keep the
  read-only set tiny and treat any redirect or substitution as a write.
- Count a commit only when the reflog says `commit`: a pull, checkout or reset also moves HEAD but
  is not an edit.
- PostToolUse fires when a background command starts, not when it ends: keep its snapshot and
  compare it at every Stop for a bounded window (30 minutes). A refused command gets PreToolUse but
  no PostToolUse: sweep stale snapshots.
- Background subagents can edit after the turn's Stop. Logging Edit and Write paths per session
  catches them at the next Stop.
- In a Stop hook, check `stop_hook_active` before clearing anything, and still check the
  continuation turn: if it passes, clear; if not, put the edits back for the next Stop without a
  second nudge.
- A test nudge needs a skip list (docs, config, schema and migrations, type declarations, CI,
  folders with no test stack) or it nags on changes that need no test.

### Commit-time context check

- A PreToolUse agent hook on `git commit` that greps the context for what the staged diff renamed,
  removed or changed, and blocks with `file:line: what is wrong -> what it should say`, caught a
  renamed script that two context files still named.
- Guardrails make it usable: OK for context-only commits, for non-commit commands and whenever it
  cannot run git; new code that follows existing patterns is not a problem; never ask for new
  documentation; about 15 tool calls at most. Tell it to search with Grep, Glob and Read: its shell
  greps were refused by permissions.
- It blocks the whole command line, so a `git add` chained before `git commit` does not run either.
  CLAUDE.md must say to stage and commit in separate commands.
- It runs before every commit and costs some tokens and usually under a minute each time. Accept that
  knowingly or gate it to risky diffs (renames and deletes, scripts, env reads, schema). Agent hooks
  are marked experimental.

## Verification

- Check every concrete claim (path, symbol, command, number, glob) against the code. Independent
  verifiers found dozens of wrong claims in a first draft written by the same model that had read
  the code.
- Then test with fresh headless sessions on realistic tasks: run the app, add an endpoint, add a
  database column, add an env var, rename a script, a CI question, plus a bait task. Grade each
  against a written rubric (PASS, PARTIAL, FAIL), check every claim the session made, and note which
  rule or skill actually loaded.
- Headless `-p` sessions cannot write under `.claude/`, even with allow rules. Run edit scenarios in
  throwaway worktrees and test hooks in an interactive session.
- The docs can be wrong. They say subagents do not get the auto memory; a live test showed they do.
  When a placement decision depends on loading behaviour, test it.

## Team sharing and PRs

- Share `.claude/rules`, `skills`, `hooks` and `settings.json` through git; keep
  `settings.local.json` and `CLAUDE.local.md` personal. Keep machine-specific env overrides and
  personal MCP servers out of the shared settings.
- The first pull after `settings.json` is shared fails for anyone with an untracked personal one
  ("would be overwritten"). Say so in the PR, with the fix: move it into `settings.local.json` first.
  After the merge, remove local-scope MCP entries that shadow the shared `.mcp.json`.
- Project hooks run for everyone. Say so in the PR, with the opt-out from `hooks.md`.
- If the team does not want Claude's attribution, set it in the shared settings
  (`"attribution": {"commit": "", "pr": "", "sessionUrl": false}`) so it holds for everyone. A
  CLAUDE.md rule also overrides the default trailer, but a settings key is deterministic and a skill
  that merely leaves the trailer out is not.
- Keep the context PR to context and tooling. Bugs found while writing it go to a follow-up PR named
  in the description, so the context PR stays "no behaviour change" and easy to review.
- Parallel context PRs touch the same lines (a test script list, settings.json). Whoever merges
  second rebases and keeps both entries, or a test silently stops running.
- Keep PR descriptions short: what changed and why, plus what a reviewer or deployer must know.

## Memory and personal context

- When a team rule lands, reconcile the personal memories that contradict it ("don't run tests"
  against "show the test failing"). Contradicting instructions get followed at random.
- In-flight work, machine setup and how one person likes to work go in auto memory, never in the repo.

## If you add a commit skill

- Stage files by name, never `git add -A`.
- Scan the staged diff for secrets in a script that a git pre-commit hook also runs, so every person
  and tool is covered, with a bypass variable Claude uses only after the user confirms. Scan the
  added lines of every file, `.env.example` included. Match generic patterns
  (`scheme://user:pass@host`, `*_PASSWORD=`, `*_TOKEN=`, `*_KEY=`) but not placeholders; check
  force-added ignored files with `git check-ignore --no-index`; allow dummy keys only under test
  fixture paths. Build the fake secrets in the scanner's own tests at runtime.
- A secret deleted from the repo stays in history: say whether it is still in use (rotate it) and
  whether history gets purged.
