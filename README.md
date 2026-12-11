# layered-context

A Claude Code plugin that sets up a project's Claude Code context in layers: a short CLAUDE.md that
loads every session, path-scoped rules that load only when matching files are touched, skills for
repeated tasks, and hooks that flag context the code just made wrong. Then it checks the result
against the code, and optionally with fresh sessions.

It works in three situations:

- **New project**: a small, honest CLAUDE.md plus the machinery that keeps it growing in the right
  places.
- **Existing code, no context**: the full build, with every command run and every path checked.
- **Restructure**: a CLAUDE.md of hundreds of lines, or instructions scattered over AGENTS.md,
  Cursor or Copilot rules, conventions docs and READMEs. Every statement gets one destination or a
  reason to delete it, and you see that mapping before anything changes.

The setup comes from a production codebase where it went through several review rounds and live
tests with fresh headless sessions. What those iterations taught ships with it in
`skills/setup/references/lessons.md`.

## What's inside

```
layered-context/
├── CHANGELOG.md                    # per version: what changed and which project files it touches
├── .claude-plugin/
│   ├── plugin.json
│   └── marketplace.json
├── skills/update/SKILL.md          # /layered-context:update: bring a project to the current version
└── skills/setup/
    ├── SKILL.md                    # the procedure: orient, ask, plan, build, hooks, verify, test, hand over
    ├── references/
    │   ├── layers.md               # how Claude Code loads each kind of file (checked against docs and live)
    │   ├── restructure.md          # turning a huge or scattered context into layers without losing anything
    │   ├── lessons.md              # what the iterations taught, by topic
    │   └── hooks.md                # the three hooks: install, tailor, test, write your own
    ├── scripts/install.mjs (+ test) # copies templates, fixes .gitignore, merges settings, records the version
    └── templates/
        ├── CLAUDE.md, rule.md, gitignore, settings.json
        ├── rules/comments.md, rules/verify-claims.md  # optional working rules, picked during setup
        ├── skills/context-maintenance/SKILL.md   # copied into every project
        ├── skills/write-tests/SKILL.md           # optional test module
        ├── skills/pr-review, pr-comments, run-app, commit  # optional workflow skills
        └── hooks/
            ├── post-edit.mjs (+ test)    # names the context files that mention the file just edited
            └── turn-checks.mjs (+ test)  # optional: asks for a test and a red check when source changed
```

The commit-time context check is an agent hook defined in `templates/settings.json`: before each
`git commit` it blocks a commit that leaves a context statement wrong, naming the file, the line
and the fix.

## Install

```
/plugin install layered-context --marketplace hamza-adami/layered-context
```

On Claude Code older than 2.1.275, add the marketplace first:

```
/plugin marketplace add hamza-adami/layered-context
/plugin install layered-context
```

## Use

In the project:

```
/layered-context:setup
```

The skill is manual-only, so it adds nothing to your sessions until you run it. It picks the mode,
asks what the code cannot tell it (hard rules, which hooks, attribution), shows its plan and waits
for a yes before it writes anything.

## Update

Update the plugin (`/plugin`, then `/reload-plugins`), then run this in each project:

```
/layered-context:update
```

It reads the version the project was set up with (`.claude/layered-context.json`; projects from
0.1.0 have none and are detected), shows the changes since then from `CHANGELOG.md` as a diff, asks
about new optional modules and applies it all as small edits after your yes. Your own rules, skills,
hook settings and tailored values stay as they are.

## Design principles

- **Small always-loaded layer.** Everything in CLAUDE.md is paid on every request. Background for
  one area goes in a rule for that area, steps for one task in a skill, big references in docs.
- **One fact, one place.** Contradicting instructions get followed at random.
- **Rules that must change behaviour live in CLAUDE.md**, even when a skill holds the procedure:
  the skill may never load.
- **Hooks for what must always happen**, written to be safe for a team: exec form, PowerShell
  twins, per-session state, fail open, and their own tests.
- **Verified, not assumed.** Every path, command and glob is checked against the code. Loading
  behaviour was checked against the docs and live; where the two disagree, `layers.md` says so.
- **The project keeps itself current.** A `context-maintenance` skill and the hooks stay in the
  project, so later sessions know where new information goes without this plugin.

## Requirements

Claude Code (loading behaviour verified on 2.1.331), git, and Node 22 or newer on the PATH for the
hooks and their tests.

## License

MIT, see [LICENSE](LICENSE). Provided as is, without warranty of any kind.
