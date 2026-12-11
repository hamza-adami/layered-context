---
name: update
description: Bring a project that layered-context set up to the plugin's current version. Applies the CHANGELOG changes since the version the project records as small edits, adds new template files and settings entries, and offers new optional modules, without touching what the project added. Use after updating the plugin.
disable-model-invocation: true
---

# Update a project to the current layered-context version

Paths like `../setup/...` are relative to the folder this SKILL.md is in. `CHANGELOG.md` and
`.claude-plugin/plugin.json` are at the plugin root, two folders up.

## 0. Check for a newer version

Run `node ../setup/scripts/check-version.mjs`. When it reports a newer version, ask with AskUserQuestion whether to update
the plugin first (recommended) or continue with the installed version. Update: run the
`claude plugin update` command it printed, tell the user to run `/reload-plugins` and then this
command again, and stop. Continue, up to date, or it could not check: go on with the installed
version and name it in your report.

## 1. Find both versions

- The project's: `.claude/layered-context.json`. No file but `.claude/skills/context-maintenance/`
  exists: 0.1.0. Neither: this project was never set up; stop and suggest `/layered-context:setup`.
- The plugin's: `version` in `.claude-plugin/plugin.json`. Same as the project's: say it is up to
  date and stop.

## 2. Plan the changes

Read every `CHANGELOG.md` entry newer than the project's version, oldest first. For each line under
"Project files to update":

- Read the project's file and plan a targeted Edit. Never replace a file wholesale: it holds the
  project's own values (patterns, paths, prompts, commands) and anything the team added.
- Skip a change the project already has in its own words, and a change to a module the project
  does not have (no test module: skip `write-tests` and `turn-checks.mjs`).
- Note what was retired or moved, so the old copy goes in the same change (one fact, one place).
- Differences from the current templates that no entry lists are the project's own choices or
  older wording: leave them, and name them in the report so the user can decide.

Then ask once with AskUserQuestion about the new optional modules in those entries that the
project does not have yet (working rules, workflow skills), with one line each on what it does.
Skip the question when there are none.

## 3. Confirm

Show the plan as the exact diff per file, plus the new files to copy. Wait for a yes.

## 4. Apply

1. `node ../setup/scripts/install.mjs --rules <new ones> --skills <new ones>`. It reads what the
   project has from its record (or, without one, finds the installed hooks), copies missing template
   files, adds missing settings entries without duplicates, never overwrites a changed file, and
   writes the new version to the record. Read its output: a `kept` line is a file to update by
   Edit in the next step, not to overwrite.
2. Apply the planned edits.
3. Fill the markers in the files it copied, as the workflow-skills bullet in step 4 of
   `../setup/SKILL.md` says: from how the project already works, with a named default only where
   it has nothing.

## 5. Check

- `grep -rn '<fill:' CLAUDE.md .claude` comes back empty.
- `.claude/settings.json` is valid JSON, and with hooks `node --test ".claude/hooks/*.test.mjs"`
  passes.
- `git check-ignore .claude/rules/x.md .claude/skills/x/SKILL.md .claude/hooks/x.mjs .claude/settings.json .claude/layered-context.json`
  prints nothing.
- Every command you wrote into a file runs as written, or is reported as not run.

## 6. Report

Version from and to, what changed per file, what you skipped and why, and what was not run. Commit
only when asked.
