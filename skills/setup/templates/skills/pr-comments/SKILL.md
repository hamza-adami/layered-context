---
name: pr-comments
description: Post a pr-review result to a PR, act on review findings, and answer review comments on your own PR. Use when asked to post a review, reply to or resolve review comments, or fix what a review found.
---

# PR comments

Post or reply only when the user asks. <fill: if the PR host is GitHub, drop this marker;
otherwise replace the `gh api` calls below with its equivalents.>

## Post a review

Post the `pr-review` findings as they are, without its `Not verified:` line, as one review:
write `{"commit_id": "<headRefOid>", "event": "COMMENT", "body": "<verdict>", "comments": [{"path":
"...", "line": 42, "side": "RIGHT", "body": "..."}]}` to a file, then
`gh api repos/{owner}/{repo}/pulls/<n>/reviews --input <file>`. `event` may be `APPROVE` or
`REQUEST_CHANGES` on someone else's PR; GitHub allows only `COMMENT` on your own. One review per
round, never a string of "one more" posts. A finding without a single `path:line` (a missing test,
a product question) goes in the review body, not as an inline comment.

## Act on findings and answer comments on your own PR

- Hold each finding to the bar in section 2 of `.claude/skills/pr-review/SKILL.md`. One that fails
  it gets `Not changing: <why, under 30 words>.` Do not build locks, retries or fallbacks for it;
  the next review would only have to check them.
- A fixed one gets `Fixed in <sha>.` plus at most one clause, after the fix is pushed so the sha
  shows on the PR (push only when the user asked you to; otherwise ask before replying). Do not re-quote the finding.
- Reply in the comment's own thread:
  `gh api repos/{owner}/{repo}/pulls/<n>/comments/<comment-id>/replies -f body=<text>`.
- Findings on work you have not pushed yet: fix the ones that meet the bar and post nothing.
