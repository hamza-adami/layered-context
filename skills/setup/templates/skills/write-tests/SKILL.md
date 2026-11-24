---
name: write-tests
description: Write or extend tests for new or changed behaviour and prove they can fail. Use when adding a feature or changing what code returns, stores, sends or allows, when fixing a bug (reproduce it in a test first), when the Stop hook reports source changes without a test change, or when asked to add, improve or review tests. Covers when no test is needed, picking the test level and file, the red-then-green check and what to report.
---

# Write tests

New or changed behaviour ships with a test in the same change, and that test must fail without the
change. <fill: where the runners, the one-file commands and the quality bar live, e.g. the tests rule.>

## When no test is needed

Docs, comments, UI strings, styling or markup-only changes, pure renames and moves, config,
dependency bumps, logging and context files. Say which case applies in one sentence. Anything that
changes what code returns, stores, sends, renders from data or allows needs a test. "Hard to test"
is not on the list: extract the logic into a function you can call and test that.

## 1. Pick the level

| Change | Test | File |
|---|---|---|
| <fill: one row per kind of change in this project: pure helper, data access, endpoint, UI logic, ...> | <fill: runner and style> | <fill: path pattern> |

## 2. Write the test

- Bug fix: write the test that reproduces the bug first, run it, and see it fail on the current
  code for the reason in the report. Then fix.
- Feature or change: the happy path, at least one failure or boundary case (empty, missing id,
  wrong owner, malformed input, limit + 1), and for a guard a control case that proves the normal
  path still works.
- Extend the existing test file for that code when there is one.

## 3. Prove it can fail

Run only the one file. Never run whole suites for this.

- Changed existing code: `git diff -- <files> > "$TMPDIR/red.patch" && git checkout -- <files>`,
  rerun the file and see the new assertions fail, then `git apply "$TMPDIR/red.patch"`, rerun and see
  green. Never use `git stash` (the stash list is shared by every worktree). Move new untracked
  files aside instead.
- New code with no old version: break one line (invert the key condition, return a constant), rerun
  and see red, then undo.
- The red must come from your assertion, not from an import, mock or setup error. If it stays
  green, the test does not cover the change: fix the test.
- If the file cannot run here, say so and give the command a reviewer should run; do not claim red.
- Heavily mocked test: also turn the production call into a no-op. If it still passes, it is
  testing the mock.

## 4. Make sure CI runs it

<fill: how test files are picked up, and anything that must be registered by hand.>

## 5. Report

For each test: the behaviour it guards and what you left untested and why, plus one line
`Red check: <what you reverted or broke> -> <the assertion that failed>` (or `Red check: not run here,`
followed by the command to run). The Stop hook looks for that line; answer it, do not argue with it.
