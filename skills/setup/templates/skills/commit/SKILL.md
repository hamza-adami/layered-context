---
name: commit
description: Prepare and create a git commit in this repo. Stages files by name, checks what is staged for secrets, runs the checks for the areas the diff touches, fixes context the change made wrong, then writes the commit in this repo's style. Use when asked to commit, for /commit, or before any commit you make here.
---

# Commit

Commit only when asked; never push unless asked.

## 1. Branch and stage

- On `<fill: default branch>`? Branch first: `<fill: the branch naming the history or docs use. None:
  follow the message style, e.g. <ticket>-<short-description> for ticket prefixes, else
  <type>/<short-description>>`.
- Stage by name: `git add <path>...`. Never `git add -A` or `git add .`: checkouts carry
  untracked notes, local env files and runtime data.

## 2. Check what is staged for secrets

<fill: the project's secret scanner and its command (gitleaks, a pre-commit hook, a script). None:
keep the check below and suggest adding a scanner to the pre-commit hook.>

```bash
git diff --cached --name-only
git diff --cached -U0 | grep -nEi '(api[_-]?key|secret|token|passw(or)?d)["'"'"' ]*[:=]|-----BEGIN [A-Z ]*PRIVATE KEY|://[^/ ]+:[^@/ ]+@'
```

Look for env files other than the examples, key and state files, and added lines that hold a real
key, token, password or a URL with a password in it. Also look for what a pattern cannot see:
customer documents and exports, and real names or emails in fixtures.

On a hit: stop, unstage it (`git restore --staged <path>`) and tell the user. A test value that
only looks like a secret goes through only after the user confirms it. A secret that was already
pushed must be rotated where it is used; deleting the file does not undo the leak.

## 3. Run the checks for what changed

<fill: what CI runs, so the rest is on you.> Pick by staged paths:

| Staged | Run |
|---|---|
| <fill: one row per area, from the project's scripts and CI: source → typecheck and lint; files with tests next to them → those test files only; schema or migrations → the migration check; UI text → the i18n check. Drop rows the project has no check for.> | <fill: command> |

Never skip hooks with `--no-verify`. A failing check blocks the commit.

## 4. Context and decisions

- Search the context files for what the change touched and fix what is now wrong in the same commit
  (`context-maintenance` skill).
- If the change picks one approach over credible alternatives and someone could undo it later
  without knowing why, write the why where the next editor will read it: 1-2 lines in the rule for
  that area, or a comment at the spot when it is local. <fill: the project's decision records folder,
  if it has one, or drop this marker.>

## 5. Message and commit

- <fill: the message format the history uses (`git log --oneline -30`): conventional commits, a
  ticket prefix, plain sentences. No clear format: conventional commits, `type(scope): description`.>
  When the format needs a ticket number you do not know, ask for it; if you cannot ask, use a
  visible placeholder and say so in your reply.
- The body says why, not which files.
- <fill: attribution from setup: "No Co-Authored-By or other attribution trailer.", or drop this line.>
- Commit with `git commit -F - <<'EOF' ... EOF`, then check `git status`. <fill: the project has a
  pre-commit hook that formats files: add "it may have re-staged or changed files". None: drop this marker.>
