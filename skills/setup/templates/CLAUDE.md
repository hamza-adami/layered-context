# <fill: project name>

<fill: one paragraph: what the project is, who uses it, and any other name the code uses for it.>

## Shape

- <fill: the main parts (app, services, workers, packages) and how they talk to each other.>
- <fill: what a newcomer would assume wrongly, e.g. "X is gone; treat docs that mention it as outdated".>

## Runtime and commands

```bash
<fill: install>
<fill: dev>
<fill: build>
<fill: typecheck and lint>
<fill: tests, and how to run one file>
```

<fill: what CI runs and what it skips, so Claude runs the rest itself. Every command above was run.>

## Hard rules

- <fill: rules that matter in almost every task (data boundaries, security, API conventions, config).
  Say what to do, and for a tempting wrong fix, what not to do and why.>
- **Comments.** None by default. When one is needed: 1-2 lines on the non-obvious why. Never
  narrate history ("changed from X"). <fill: drop this bullet if ~/.claude/CLAUDE.md or a team file already says it.>
- **Tests.** New or changed behaviour ships with a test in the same change, and you show it failing
  without the change: revert the change (or break one line), run only that test file, see your
  assertion fail, restore. Report it in a `Red check:` line. A bug fix starts with a test that
  reproduces the bug. Procedure and no-test cases: `write-tests` skill. <fill: test module only.>

## Where things live

- <fill: `folder/`: what is in it. One line each, only the folders people touch.>

## Context layout

- `.claude/rules/*.md` load when you touch matching paths: <fill: rule names>.
- `.claude/skills/`: <fill: skill names>, `context-maintenance`.
- Reference docs (read when relevant): <fill: backticked docs/ paths, a few words each>.

## Keeping this context current

- Before you commit or open a PR, search the context files for every path, symbol, script, env var
  and number your change touched (`git grep -n <name> -- '*CLAUDE.md' .claude docs README.md`), fix
  what is now wrong in the one place that states it, and report it in your reply in a
  `Context check: <what you searched> -> <what you updated, or nothing affected>` line.
- After you edit a file, a hook names the context files that mention its full repo path. Treat that
  as a prompt to check, not an instruction to edit. <fill: edit nudge only.>
- Stage and commit in separate commands: a hook checks each commit against this context and blocks
  the whole command line, so a `git add` chained before `git commit` would not run either.
  <fill: commit check only.>
- Where new information belongs and how to edit context files: the `context-maintenance` skill.
  Other sessions may work in the same checkout; leave changes you did not make alone.
