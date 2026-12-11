# Changelog

Each version lists the project files it changes, so `/layered-context:setup` can update a project
that was set up with an older version without touching what the project added.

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
