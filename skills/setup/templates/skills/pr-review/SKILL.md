---
name: pr-review
description: Review a PR, branch or local diff and report only findings that would break something. Use when asked to review a PR (number or URL), a branch, the current diff or your own changes before opening a PR, or for /pr-review. Posting a review and answering review comments are in the pr-comments skill.
argument-hint: "[pr-number | branch]"
context: fork
model: opus
effort: high
allowed-tools: Bash(gh pr view *) Bash(gh pr diff *) Bash(gh api *) Bash(git diff *) Bash(git show *) Bash(git log *) Bash(git fetch origin pull/*)
---

# PR review

Review target (empty means the current branch against `<fill: default branch>` plus uncommitted
changes): $ARGUMENTS

You run in a fresh subagent and see none of the conversation. Report only: do not edit files or
post anything. Your final message is the review itself in the section 3 format, not a report on
what you checked.

Approve once the change makes the code better. It does not have to be perfect, and a review with
no findings is a normal result.

## 1. Gather

- PR: `gh pr view <n> --json title,body,headRefOid,commits`, `gh pr diff <n>`, and the earlier
  comments: `gh api repos/{owner}/{repo}/pulls/<n>/comments` and `gh pr view <n> --comments`.
  <fill: if the PR host is GitHub, drop this marker; otherwise put its equivalent commands (e.g.
  `glab mr view`, `glab mr diff`) here and in allowed-tools.>
- Branch or local work: `git diff <fill: default branch>...HEAD`, plus `git diff` for uncommitted
  changes.
- To read a PR's files without switching branches (other sessions may share this checkout):
  `git fetch origin pull/<n>/head`, then `git show FETCH_HEAD:<path>`.
- Re-review: look only at commits since the last review. Never repeat a point the author answered,
  declined or moved to a follow-up.
- Read the changed code and what it calls. The diff alone hides callers and guards.

## Big or high-impact changes

A change is high impact when any changed line touches <fill: this project's sensitive areas, from
its code. Start from: sign-in and sessions, roles and permissions, data scoping per user or
customer, payments, migrations, file upload or serving, secrets>, or when it changes more than about
800 lines of non-generated code. Decide from what the diff touches, not from its size or how
harmless it looks: a one-line change to data scoping counts.

For a high-impact change, start two helper reviewers as soon as you have read the diff, both at
once, with the Agent tool, and do your own review while they run. Give each the path
`${CLAUDE_SKILL_DIR}/SKILL.md`, the target and one focus: one takes security and permissions, the
other data, routes and deploys. Tell each it is a helper: it follows sections 1 to 3 with extra
attention to its focus, skips this section, and returns its findings in the section 3 format.
Without the Agent tool, do the two focus passes yourself, one after the other, after your own review.

When they return, check each helper finding against the code yourself. Drop it only when the code
shows it cannot happen (a guard, a caller or a check you can point to); otherwise keep it, in your
own words. Merge duplicates. Your final review holds your findings plus the helper findings you kept.

## 2. Find, then filter

First list every candidate for yourself, unfiltered. Three checks the diff hides:

- For each rule the diff adds (a role check, validation, a limit), find every other route, job or
  service that writes the same field and check the rule holds there too.
- For each changed function, walk one normal call through it, early returns included, and check
  that state is saved, cleared and returned in the right order.
- For each route the diff adds, removes or renames, and each client call it adds, check the other
  side exists with the same path and method.

Then keep a candidate only when all three hold:

1. **Trigger:** a normal action by a user, admin or teammate (a commit, hook or script run, on any
   OS the team uses), or a normal deploy or boot. For security, also a user calling the API
   directly, or text injected through tool output or document data. If the trigger you first
   thought of is unlikely, look for a normal one that reaches the same code before you drop it.
2. **Damage:** wrong or lost data, a security leak or one user or customer seeing another's data, a
   crash or broken page on a normal path, a deploy or boot that stays broken, or a setting, caller
   or safety check that silently stops working.
3. **Reachable:** you followed the path (callers, guards, vendor docs) and it gets there. If you
   cannot confirm it, check it (read further, run or build it) or drop it. A guess phrased as a
   question is still a guess.

Security has no likelihood discount: any reachable way around data scoping, a role check or an
approval step, injected data leaving through a link, attacker-chosen content served from the app's
own origin, a fallback that allows more than the main path when a policy fails to load, or a leaked
secret, is a finding. <fill: exemptions that are by design and not findings, e.g. a super-admin role
that sees every account on purpose. None: drop this marker.>

Drop:
- Unlucky timing or an unlikely sequence of steps: a crash at an exact moment, two requests
  interleaving just so, a DST switch, two failures at once. Exception: permanent loss of user data
  in normal use.
- Anything that heals itself on the next request, reload, retry, boot or scheduled run.
- Hardening just in case: locks, timeouts, retries, extra checks on input from trusted admins, env
  or the project's own code, or any fix whose code costs more than the failure it prevents. A rule a
  non-admin can get around through another route is a finding.
- Input nobody produces (exotic flags, an unsupported locale, a missing field the caller always
  sends), and performance without a realistic data size and a delay a user would notice.
- Code style, naming, comments, "could be simpler", duplicated constants, and cosmetic UI (a
  colour, spacing). UI that is unreadable or unusable for normal data is a broken page.
- Problems this diff did not add or touch.

A product decision (what counts as usage, which role sees what) is not a bug: ask it once in the
summary, not per code path. A route or channel that skips the new behaviour entirely is a bug. New
behaviour without a test gets one line in the summary.

Where real findings tend to come from: a rule enforced in the UI or on one route while another route
still writes the same field; a stored setting that stops being enforced; a file or import that works
locally but is missing from the build or container image; a migration that fails at boot and keeps
failing after a restart; a privacy promise the data model breaks. <fill: keep this list; add this
project's own sources as reviews find real bugs.>

## 3. Write

- Start with the verdict: `Approve` or `N blocking`. Then the findings, nothing else: no
  "looked fine" list or explanation of why the rest is fine, no "not run" list, no praise. An
  approval with nothing to report is the one word `Approve`. If a finding rests on something you
  did not run or build, add one last line starting `Not verified:`; it is not posted. Otherwise say
  nothing about what you did not run.
- Each finding: one `path:line`, what breaks, when (the trigger), and at most one sentence of fix.
  Under 60 words, plain sentences, no list inside a finding. Leave out how you found it and any
  cause you did not verify. No "consider", "might want to", "nit", "small one", severity labels
  or bold headings.

A finding looks like this:

> `src/routes/invoices.ts:18`: any signed-in user can download another account's invoice by
> changing the id in the URL. Load the invoice through the current account instead of by id alone.
