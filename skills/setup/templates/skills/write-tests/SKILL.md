---
name: write-tests
description: Decide what a change needs tested, write few well-aimed tests and prove they can fail. Use when adding a feature or changing what code returns, stores, sends, renders or allows, when fixing a bug (reproduce it in a test first), when the Stop hook reports source changes without a test change, or when asked to add, improve, review or prune tests. Covers sizing tests by risk, what not to test, picking the level, the red-then-green check and what to report.
---

# Write tests

A test earns its place by catching a bug a user or caller would notice. More tests are not better:
each one is code someone reads, runs and fixes when the behaviour changes on purpose. Size the tests
by what breaks if the code is wrong, write them at the highest seam that is still fast, and prove
each one can fail. <fill: where the runners, the one-file commands and the quality bar live, e.g. the tests rule.>

## 1. Size it by risk

Pick the tier before you write anything, and name it in your report.

| Tier | What goes wrong if the code is wrong | Tests |
|---|---|---|
| Critical | Security or access control, data of one user or customer reaching another, data loss or corruption, money or usage counts, a core flow stops working (<fill: this project's core flows, e.g. sign-in, checkout, upload>) | Thorough: the happy path, every failure or boundary case that applies (wrong owner, missing role, empty or missing id, malformed input, limit + 1) and a control case for a guard. Isolation needs two users or accounts. Prefer a real database or the framework's test server over mocks. |
| Medium | A user sees something wrong but nothing is lost or exposed: formatting, a UI state, a mapping, a parser of trusted input, which error message shows | 1 to 3 tests: the main behaviour, plus at most two of the branches most likely to break. Several inputs to one function are one table-driven test. |
| Low | Copy, translations, styling or markup, constants, config, logging, types, renames and moves, refactors that keep behaviour, dependency bumps, docs and context files | None. Say which case applies in one sentence. |

A bug fix gets one test that reproduces it, in any tier. Pick the higher tier only when you can name
the security, data or broken-flow failure; "it could matter" is medium.

## 2. Look for existing coverage first

Search the tests for the function, route or component before you write one
(`git grep -l <name> -- <fill: the project's test paths>`).

- A test already drives this path at a higher level: add an assertion or a table row to it, or
  write nothing.
- There is a test file or table for this code: extend it rather than starting a new file.
- A mechanism many callers share (error mapping, a guard, email rendering) is tested once at the
  shared code plus one caller-level case, not once per caller.
- A mock or fixture setup you would copy from another file: move it to a shared test helper and
  import it. Copy a harness at most once.

## 3. Pick the level

Use the highest seam that is still fast and where the result a user or caller sees is visible.
Extract a pure helper only when the logic stands on its own.

| Change | Test | File |
|---|---|---|
| <fill: one row per kind of change in this project, from its existing tests. Typical rows: data access scoped per user (integration test against a real database, two users); a route's auth or role rule (request-level test against the app); a service with branching (unit test, mocks only at boundaries); pure logic (unit test)> | <fill: runner and style> | <fill: path pattern> |

Do not add a test stack (a new runner, component testing, coverage or mutation tools) without
asking.

## 4. Do not write these

They pass whatever the code does, or fail only when someone changes something on purpose.

- A constant, list contents, copy or translation, CSS class, icon name, log level, prompt wording
  or config default. Exception: a default that is a security decision (deny by default, approval
  required).
- An expected value worked out the same way the code works it out.
- Library behaviour: the parser parses, the validator rejects a wrong type.
- Only that a mock was called, or with which arguments, unless that argument is the decision (a
  permission, an owner id, an approval mode). Assert the result.
- One test per enum value or state. Make it one table-driven test.
- A control case when another test already runs the normal path.
- Existence, "does not throw" or snapshot-only checks.
- The same path again at a lower level when a higher-level test already covers it.

## 5. List the tests before you write them

Before writing any test code, list the tests you plan, each with the realistic bug it would catch,
one line each. Then drop:

- a test with no realistic bug to name;
- a test that would only fail when the code changes how it works, not what it returns, stores,
  sends or renders (plan it against the result instead, or drop it);
- a test on the list in section 4.

Medium tier with more than three left: keep the three that catch the likeliest bugs, or give the
reason in the report. Write only what survives; the list is what you report in section 9.

## 6. Write the test

- Name it after the behaviour (`'a user cannot read another account's invoices'`). Several
  assertions on one result belong in one test.
- Assert what a user or caller sees: the return value, stored rows, status and error code, the
  rendered text, the message sent.
- Bug fix: write the reproduction first and see it fail on the current code for the reason in the
  report, then fix. Name it after the invariant the bug broke; no dates, ticket numbers or PR
  history in names or comments.
- When you change or delete code, delete the tests that only pinned its old shape in the same change.

## 7. Prove it can fail

Run only the one file. Never run whole suites for this.

- Changed existing code: `git diff -- <files> > "${TMPDIR:-/tmp}/red.patch" && git checkout -- <files>`,
  rerun the file and see the new assertions fail, then `git apply "${TMPDIR:-/tmp}/red.patch"`, rerun and
  see green. Never use `git stash` (the stash list is shared by every worktree). Move new untracked
  files aside instead.
- New code with no old version: break one line (invert the key condition, return a constant, drop
  the owner filter), rerun and see red, then undo.
- The red must come from your assertion, not from an import, mock or setup error. If it stays
  green, the test does not cover the change: fix the test.
- If the file cannot be run here (it needs a database or service that is not running), say so in
  the report and do not claim it went red. Give the command the reviewer should run.
- Heavily mocked test: also turn the production call into a no-op. If it still passes, it is
  testing the mock.

## 8. Make sure CI runs it

<fill: how test files are picked up, and anything that must be registered by hand.>

## 9. Report

One line `Tier: <critical|medium|low>, <why in a few words>`. For each test: the bug it catches (the
list from section 5), and what you left untested and why. Then one line
`Red check: <what you reverted or broke> -> <the assertion that failed>` (or `Red check: not run here,`
followed by the command a reviewer should run). The Stop hook looks for that line; answer it, do
not argue with it. A low-tier reason is a valid answer.
