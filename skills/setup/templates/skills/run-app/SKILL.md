---
name: run-app
description: Run this project locally to see a change working. Start the services it needs, boot the app, sign in or get a token, call an endpoint, take a screenshot, then clean up. Use when asked to run, start, boot, smoke-test or screenshot the app, hit an endpoint live, check that a change works, or debug something that needs the real app.
---

# Run the app locally

Use this before you say a change works. Run against local or throwaway services only: never point
the app at production or shared data unless the user explicitly allows it.

## 1. Pick free ports

```bash
lsof -iTCP -sTCP:LISTEN -nP | grep -E ':(<fill: the ports this app and its services use, as a regex, e.g. 3000|5432>) '
```

Other projects or other sessions may hold the default ports. Many dev servers silently move to
another port when theirs is busy: read the port from the startup output instead of assuming it.

## 2. Services

<fill: what the app needs besides itself (database, cache, queue, object storage) and how to start
each: the project's own compose file, script or documented setup. When the project has none, use a
throwaway container you name yourself, pinned to the version production runs, e.g.
`docker run -d --name <name> -p 127.0.0.1:<port>:5432 -e POSTGRES_PASSWORD=dev postgres:<version>`,
and suggest adding a compose file in the plan.>

Never stop, reset or reuse containers or databases you did not start, and never point two
containers at one volume.

## 3. Environment

<fill: how to get the right runtime and dependencies: the project's virtualenv, version manager or
container, and the install command.>

<fill: the env file the app reads, how to create it (an example file or setup script), and the
variables it must have to boot. Say which ones cost money or reach real services (LLM keys,
payment or email providers) so they stay unset or point at test accounts.>

Put throwaway files (a dev database file, logs) under `${TMPDIR:-/tmp}`. Pass per-run values on the command line (<fill: one real override in the form this app reads, e.g.
`DATABASE_URL=... <command>`>) instead of editing a shared env file.

## 4. Boot the app

```bash
<fill: the dev command, with the database URL and port>
```

Run it as a background task and wait for <fill: the log line or health endpoint that means it is
ready>. <fill: anything that goes wrong on boot in this project (migrations, seed order, a runtime it
must use), or drop this marker.> Dev servers are memory-heavy: keep one running and stop it when done.

## 5. Use it

<fill: how to get in and look around: the sign-in page and a test account (or how to create one),
an API login or token for scripted calls, a health endpoint, and seed or fixture data. Drop what the
app does not have.>

Snapshot any rows you change and restore them afterwards.

## 6. Clean up

Stop the dev server with its child processes (reloaders start a second one: stop the task or the
process group, then check the port is free), delete throwaway files, and stop what you started for
this run: `docker rm -f <name>` for a throwaway
container, `docker compose stop <service>` for a compose service that was not running before.

## 7. Production build

<fill: the build and start commands, and what only shows up in the built app or its container
image (files loaded at runtime, native modules). No separate build: drop this section.>
