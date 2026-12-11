# Changelog

Each version lists the project files it changes, so `/layered-context:update` can update a project
that was set up with an older version without touching what the project added.

## 0.3.0

- `/layered-context:update` brings a project to the current version: it applies the changes below
  since the version the project records, as edits you approve first. Projects from 0.1.0 have no
  record; their installed hooks are detected.
- Setup and update first check GitHub for a newer plugin version and ask whether to update; you can
  say no and continue with the installed one.
- Optional workflow skills, chosen during setup and filled from how the project already works:
  `pr-review` and `pr-comments` (report only what would break, answer review comments),
  `run-app` (run the project locally) and `commit` (secret check, checks per changed area, the
  repo's message style).
- `write-tests` sizes tests by risk (critical, medium, low), looks for existing coverage first and
  lists the planned tests before writing them, so changes get fewer, better-aimed tests.

Project files to update:

- `.claude/skills/write-tests/SKILL.md` (test module): adopt the new sections (risk tiers, existing
  coverage, what not to test, list before writing) as edits, keeping the project's level table, test
  paths and CI notes.
- `.claude/hooks/turn-checks.mjs` (test module): the "Source changed with no test change" note now
  asks for a test sized by risk and accepts a one-sentence low-risk reason. Change only that text.
- `.claude/rules/verify-claims.md`, if installed: it now points to the `run-app` skill.
- Offer the workflow skills; they install with `install.mjs --skills`.

## 0.2.0

- Setup installs templates with one script (`scripts/install.mjs`) instead of re-typing them, and
  only edits the project-specific parts. In a test on a sample project, installing the skills and
  hooks generated about 70% fewer tokens.
- Rerunning setup now updates a project from the version it records in `.claude/layered-context.json`.
- Fixed the `.gitignore` check: `git check-ignore -v` also printed the re-included paths.

- Optional working rules, chosen during setup and loaded every session: `comments` (comment only
  the non-obvious why, never history) and `verify-claims` (run it locally before claiming it works,
  never test against production without permission).

Project files to update:

- Offer the two working rules. They install with `install.mjs --rules`. When the project takes
  `comments`, delete the Comments bullet from Hard rules in `CLAUDE.md`, and add the working rules
  line under Context layout.
- `.gitignore`: add `!.claude/layered-context.json` (the install script does this).

## 0.1.0

First release.
