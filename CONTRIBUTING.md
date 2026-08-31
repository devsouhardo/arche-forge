# Contributing to Arche Forge

Every unit of work is a GitHub issue (see the [milestones](https://github.com/Sou-hardo/arche-forge/milestones)).
This doc is the exact procedure for taking one from "assigned to me" to "merged
and closed" — written so a coding agent can follow it as literally as a human
can.

## 1. Pick an issue

- Only work an issue assigned to you.
- Check its **Blocked by** list in the right sidebar. If anything there isn't
  closed yet, don't start — pick a different unblocked issue instead, or wait.
  (This is enforced by GitHub's issue-dependency feature, not just convention —
  it'll warn you on close if a blocker is still open, but check *before* you
  start, not after.)
- Read the whole issue body once before writing anything: Context, Task,
  Implementation Plan, Acceptance Criteria, Out of Scope, References.

## 2. Branch

```
git checkout -b issue-<number>-<short-kebab-slug>
```

Example: `issue-7-submit-project-action`. Branch off `main`, always.

## 3. Do the work

- Follow the issue's Implementation Plan step by step.
- If the plan turns out to be wrong or you find a better approach mid-work,
  **comment on the issue explaining the deviation before or as you make it** —
  don't silently go off-plan. The issue is the source of truth for *why* the
  code looks the way it does; if the code diverges from it silently, the next
  person (or agent) reading the issue is misled.
- Stay inside "Out of Scope" — if you find yourself wanting to do one of those
  things, file a new issue instead of expanding this one.
- Hit a blocker (missing dependency, external decision needed, something the
  issue assumed exists but doesn't) or find necessary follow-up work you can't
  fold into this issue's scope? **Open a new issue for it** — same shape as
  any issue (Context, Task, Implementation Plan, Acceptance Criteria, Out of
  Scope, References), correct milestone/labels, and set the dependency link
  (`Blocked by` / `blocking`) in the sidebar if this issue can't finish
  without it. Comment on the current issue linking the new one before
  continuing — don't just work around the blocker silently.
- Before opening a PR, **check off every Acceptance Criteria box on the issue
  that's actually satisfied.** Don't check a box speculatively — this is the
  record, for yourself and anyone reading the issue later, of what's really done.

## 4. Commit

- Small, focused commits. Message = what changed, imperative mood
  ("Add submitProject action", not "Added submitProject action").
- No need to put the issue number in every commit message — the PR handles
  that once.

## 5. Open the PR

```
gh pr create --title "<issue title> (#<issue number>)" --base main
```

Example title: `Action: submitProject (#7)`.

Opening a PR (via `gh pr create` or the GitHub UI) auto-fills the body from
[`.github/pull_request_template.md`](.github/pull_request_template.md) — fill
in every section, don't leave the placeholders in. The template's `Closes
#<number>` line is load-bearing: that exact keyword is what makes GitHub
auto-close the issue when this PR merges into `main`. **Get the issue number
right** — a typo there silently leaves the issue open forever.

If the PR only partially addresses the issue (rare — issues are scoped to be
one PR), use `Contributes to #<number>` instead of `Closes`, and explain why
in Implementation Notes.

No review gate — merge your own PR once the Verify Evidence section actually
backs up every Acceptance Criteria box you checked. That evidence requirement
*is* the check; don't skip filling it in just because no one's blocking on it.

## 6. Merge

- Squash merge into `main` (keeps history one-commit-per-issue, matches how
  work is scoped).
- Delete the branch after merge.
- Confirm the linked issue actually closed (GitHub does this automatically off
  the `Closes #N` line — double check it fired, since a typo'd issue number
  fails silently).

## PR body template reference

The live template is [`.github/pull_request_template.md`](.github/pull_request_template.md).
Shape:

```
## Summary
1-3 sentences: what this PR does and why.

## Closes
Closes #<issue-number>

## Implementation Notes
Anything worth flagging: deviations from the issue's plan (and why), decisions
made where the issue left room for judgment, follow-up issues filed.

## Verify Evidence
The real output for every checkbox in the issue's Acceptance Criteria — the
command you ran and what it actually printed/showed. A claim without its
output doesn't count.

## Screenshots
Before/after for any UI change. Delete this section if there's no UI change.
```
