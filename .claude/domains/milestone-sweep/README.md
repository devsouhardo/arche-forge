---
kind: domain
domain: milestone-sweep
status: active
goal: Drive a GitHub milestone to completion by dispatching each newly-unblocked issue to an orchestrated coding subagent, merging its PR, and repeating until no open issues remain.
cadence: manual
---

# milestone-sweep — clear a milestone's issue backlog via orchestrated workers

Consumes: open issues in a milestone (`gh issue list --milestone`), their `Depends on: #N`
dependency lines, and the `blocked` label maintained by
`.github/workflows/unblock-issues.yml`. Produces: merged PRs (squash, branch deleted, per
`CONTRIBUTING.md`), closed issues, and this README's `## Timeline` as the run log.

Loop shape per sweep: list open issues in the milestone → filter to those without `blocked` →
dispatch each to an Orca-orchestrated subagent (one per issue, worked sequentially in one
worktree unless told otherwise, or in parallel via separate top-level worktrees when the issues
touch disjoint files and the user asks for parallelism) with the issue body as the task spec →
wait for `worker_done` → verify the PR via `gh pr view` (and a real trial merge —
`git merge-tree` — when two in-flight PRs touch the same file) → squash-merge + delete branch →
confirm the issue auto-closed → re-list open issues (the unblock-issues workflow fires on
`issues: closed` and clears `blocked` off newly-unblocked issues) → repeat until the milestone
has zero open issues.

## Current focus
M0 fully closed (6/6). M5 (Reputation & Admin) fully closed (4/4: #28→#31, #32→#33→#34 chain
complete). M4 (Testing Hub) fully closed (#26→#27→#28→#29 chain complete). M1 has 10 issues
merged; M2/M3/M6 frontend pages (#20, #21, #23, #25, #36) also landed. Cross-milestone
unblocked backend/frontend issues keep landing out of milestone order on user request — worth
periodically re-scanning *all* open issues (not just the current milestone) for anything
unblocked. The repo-wide Vercel team-access block noted in an earlier run is confirmed
resolved as of the #29/#36 sweep — both PRs' Vercel checks went green with no intervention.
Two more gaps found by the #38 E2E QA walkthrough (#100 request-testing UI, #101 unpublish
status) swept and merged (PR #103, #104) — both milestone-less/cross-cutting bug fixes, not
tied to a numbered milestone.

## Backlog
- [ ] Continue sweeping M1's remaining open issues (or re-scan across all milestones for
  unblocked issues, per this run's finding).
- [x] **Vercel deploys repo-wide block** — resolved as of the #29/#36 sweep (both PRs' Vercel
  checks went green with no intervention). Prior note for reference: it was a Vercel
  team-access issue (missing invite acceptance), not a code defect, confirmed identically
  across PR #72/#73.
- [ ] Codex CLI can block `worker-start` with `agent_readiness` failure +
  `Agent startup blocked: codex-update-prompt` when a new codex version is available — Orca
  refuses to script past this exact prompt (its default option runs `brew upgrade --cask
  codex`, a real system change) via `terminal send`, returning `agent_prompt_blocked`. Requires
  a human to dismiss it (Skip) or accept the upgrade in the Orca terminal UI directly; once
  resolved, retry with `worker-start --retry-of <failed_dispatch_id>` (creates a fresh
  terminal/dispatch, doesn't inherit the stale one). Close the leftover bare-shell terminal
  the failed attempt created.
- [ ] Codex CLI has at least two more startup-blocking prompts beyond the update prompt above:
  a "Hooks need review" trust prompt (2+ new/changed hooks; options are review, trust-all, or
  continue-without-trusting) — this is a real trust decision (hooks can run outside the
  sandbox), so ask the user rather than defaulting to trust-all. The first occurrence let a
  scripted `terminal send` of the menu digit through (`accepted: true`); on later terminals
  Orca correctly refused the same send with `agent_prompt_blocked`, so don't rely on the
  scripted path working — be ready to ask the user to click it in the Orca app directly.
  Separately hit a `codex-interactive-prompt` block on a *reused* terminal that had a leftover
  hooks-summary overlay ("Press enter to view hooks; esc to close") still open after trusting;
  a scripted Escape keypress didn't visibly clear it and `worker-start --retry-of` kept
  reporting the same block. Cheapest recovery both times: abandon the dispatch, `terminal
  close` the stuck pane, reset the task to `ready` via `task-update`, and start a brand-new
  terminal rather than trying to unstick the existing one.
- [ ] Mid-sweep account/credential swaps can happen (this run: user said "i changed accounts,
  stop it and send a new worker" while a worker was mid-flight). Before abandoning, check
  `git status`/`git diff` on the worker's branch — if it's clean (worker hadn't started
  editing yet), abandon + fresh dispatch is safe with no data-loss risk; if there's real
  uncommitted work, that needs handling (stash or ask) before abandoning. A worker terminal's
  preview text can reveal *why* an account got swapped (this run: a "premium limit" usage-cap
  line was visible in the terminal preview right before the user's message) — worth checking
  `worker-show`'s terminal preview when a stop request arrives without an explicit reason.
- [ ] Recurring pain point: every M1 backend issue registers its action in
  `src/actions/index.ts`. Confirmed a real conflict twice (#45/#46, #47/#48, always trivial
  "keep both") — but a 4-way sweep (#19/#22/#26/#30) showed it's not guaranteed: 3 of the 4
  touched `index.ts` and git's 3-way merge auto-resolved all of them cleanly with zero manual
  conflict, likely because each PR's diff hunk landed on non-adjacent lines this time. Still
  worth flagging to the user as a candidate for a decision (e.g. per-feature action barrel
  files) if a real conflict keeps recurring — but don't assume every sweep needs manual
  resolution; always do the real trial merge to find out first.
- [ ] Reminder: when reusing a worker's terminal for the next task in the same worktree, the
  terminal is left on the PREVIOUS task's feature branch — always `git checkout main && git
  pull` (or instruct the worker to) before/immediately after dispatching the next task, ideally
  before dispatch rather than racing a mid-flight correction message.
- [ ] Worth a `doc` on the coordinator-session-scoped MCP connector issue (a connector can go
  stale in the coordinator's own session while a freshly-dispatched worker session picks up a
  working, and possibly differently-scoped, connection) if it recurs on another sweep.
- [ ] `dispatch_capability_invalid` rejections on `worker_done` have now shown up twice with
  different causes: once from a genuine app-restart PTY duplication (needed manual
  abandon-and-settle recovery), once with the dispatch still provably live per `worker-show`
  (the worker's own retry a few seconds later succeeded on its own, no intervention needed).
  Check `worker-show --dispatch <id>` before assuming manual recovery is required. Promote to
  a `doc` if a third instance clarifies the actual root cause.
- [ ] Every delivery returned by `check`/`check --wait`/`check --ack` needs its own explicit
  `--ack`, even one that arrives attached to a *different* call's response (e.g. riding in on
  an `--ack <prior_id>` call) — otherwise it replays on the next wait.
- [ ] True parallel dispatch needs one top-level worktree per worker (`orca worktree create
  --no-parent --agent codex --setup run`), not N terminals sharing one worktree — concurrent
  agents can't safely `git checkout -b`/commit in the same working directory. Attach the task
  with `worker-start --task <id> --worktree <exact full id> --terminal <handle>` (both flags
  required together; `--terminal` alone errors `terminal_worktree_mismatch`). `gh pr merge
  --delete-branch` will fail the *local* branch delete while the worktree still holds it
  checked out (remote deletes fine) — clean up with `orca worktree rm --worktree path:<path>`
  after the PR merges, then `git push origin --delete <branch>` if it didn't already go.
- [ ] The "checkout main && pull" instruction baked into task specs is for the shared-worktree
  sequential pattern only — it's actively wrong for a fresh isolated worktree (main is already
  checked out in the primary worktree, so the command errors there). Either omit that line from
  specs when pre-creating per-task worktrees, or send a correcting `orchestration send` right
  after dispatch; the worker recovered fine on its own both times this came up, but it's a
  wasted round-trip.
- [ ] A worker's `gh pr create --body "...\n..."` can literally embed backslash-n instead of a
  real newline if the body isn't passed through proper shell quoting/heredoc — this can silently
  break GitHub's `Closes #N` auto-link (PR #71 merged but #37 didn't auto-close; had to close it
  manually). Spot-check `gh pr view <n> --json body` for literal `\n` text before trusting
  auto-close, especially on PRs opened by a worker's own `gh` invocation rather than a template.
- [ ] Since Biome landed (#80/#98), a worker's own `npm run check` (astro check) passing is not
  proof `npm run lint` (the actual CI `verify` gate) passes — #101's worker never ran `biome
  check` and its new Drizzle-generated migration meta files (`0005_snapshot.json`,
  `_journal.json`) weren't Biome-formatted, failing CI with 2 real lint errors (pre-existing
  meta files from before Biome landed were untouched, so this was the first migration to hit
  the gate). Root cause was purely generated-file formatting, not a design defect, so fixed
  directly on the PR branch (`biome check --write` on just those two files, then re-ran
  `npm run lint`/`check`/`build` clean) rather than looping back to the worker — cheaper than a
  round trip for a mechanical fix. Worth baking "run `npm run lint` yourself before opening the
  PR, especially after any migration" into future task specs that touch `src/db/migrations/`.

## Evidence & analysis
(none yet — first real run's findings are below in the Timeline; promote to a `doc` if a
recurring failure mode emerges, e.g. the Orca-restart dispatch-identity issue hit during this run)

## Metrics
`metrics/` — TBD. Candidate numbers: issues closed per sweep, PRs merged, worker escalations
per issue, wall-clock time per issue.

## Timeline
2026-09-01 | test run — swept M0: dispatched #2 and #4 (independent, no shared deps) to one
Claude Sonnet high-effort worker via Orca orchestration, sequentially. Hit a real gap: the
worker's fresh child worktree didn't inherit the gitignored `.env`, so it escalated instead of
guessing credentials — coordinator copied `.env` in and it resumed. Both merged (PR #40, #41),
branches deleted, issues auto-closed, which flipped `blocked` off #3 and #5 via the repo's
unblock-issues workflow. Dispatched #3 and #5 to the same worker next; mid-run the Orca app
auto-updated and restarted, which desynced the dispatch's terminal identity (`worker_done`
got rejected as `dispatch_capability_invalid`) and briefly left two duplicate live PTYs in the
same worktree. Recovered by verifying the real outcome via `gh pr view` (work was genuinely
done), abandoning the stale dispatch, manually settling the task, and closing the duplicate
terminal — no data loss, but this is the loop's first known failure mode worth watching for on
future sweeps. #3 and #5 merged (PR #42, #43); #6 is now the only open M0 issue.
2026-09-01 | test run (cont.) — user switched default dispatch agent to codex for future
sweeps. #6 (Vercel deploy) needed a human decision first: the coordinator's Vercel MCP
connector 403'd linking Sou-hardo/arche-forge under the wrong team (ledgercross-team), then
went fully unreachable ("not connected") for several minutes — turned out to be scoped to the
coordinator's own session, not a real outage; a freshly-dispatched Claude worker's session had
a working connector authenticated to a different, correct team ("sou-hardo"). Re-dispatched
#6 to a fresh Claude worker (codex has no access to this Claude-native connector) using that
team; found Vercel was *already* linked with a working production deploy on main and preview
deployments on PRs — both acceptance criteria already true. Coordinator declined to hand the
worker a VERCEL_TOKEN for the remaining unverifiable env vars (NEON_AUTH_JWKS_URL, 5 R2 vars —
R2 isn't wired into app code yet so non-blocking); worker documented the gap in PR #44 and
closed the issue on the verified criteria. Merged, M0 is now 6/6 closed, 0 open.
2026-09-01 | swept M1's first two independent, unblocked issues (#7 `submitProject` action,
#8 R2 image upload) — user asked for the codex worker via `/orchestration` explicitly rather
than the loop's own default-agent choice. One `run-create`, two `task-create`, dispatched #7
via `worker-start --agent codex`; on `worker_done` reused the same terminal for #8 via
`worker-start --terminal <handle>` (had to `git checkout main && git pull` between the two —
the first worker left the worktree on its feature branch, and main was 3 commits behind
origin). Both landed real Verify Evidence (curl + Neon queries for #7; curl + live R2 public
URL fetch for #8) and came back `MEMORY.md`-clean/mergeable with green Vercel checks. Held
both PRs unmerged per explicit instruction (user wants to review first) — first sweep run
where merge was deliberately not the coordinator's call. Checked for conflicts since both
touch `src/lib/auth.ts`/`src/actions/index.ts` (same `requireUser` fix): `auth.ts` diffs are
byte-identical, `index.ts` additions are independent lines: confirmed via `git merge-tree`
that #46 applies cleanly on top of #45 with zero conflicts — this check turned out to be
wrong (see Backlog). User then asked to merge and delete both branches: squash-merged #45
clean, but #46 then showed a real GitHub `CONFLICTING` state on `src/actions/index.ts` (both
PRs inserted an import + registry line at the same spot). Resolved by merging `origin/main`
into `issue-8-image-upload` locally, keeping both entries, verifying `npm run build`, and
pushing before the squash-merge succeeded. Both branches deleted (local + remote), #7 and #8
auto-closed. PR #45 (merged), PR #46 (merged).
2026-09-01 | swept M1's next two unblocked issues (#16 postComment/deleteComment, #17
toggleLike), again with codex per user instruction, same worktree/terminal reused
sequentially. Forgot to `git checkout main` before dispatching #17 to the reused terminal —
it was left on `issue-16-comment-actions`; caught it at "Working (0s)" via `terminal read`
and corrected with both an orchestration `send --to dispatch:<id>` (mailbox, may not be
checked mid-task) and a direct `terminal send` (guaranteed seen); worker's PR #48 correctly
based off `main`, so the direct terminal nudge is the reliable one for this failure mode.
Both PRs (#47, #48) had real Verify Evidence and green checks. Hit the now-expected
`src/actions/index.ts` conflict between the two sibling PRs again; resolved the same "keep
both" way in a throwaway trial-merge branch first, then on the real branch, verified `npm run
build`, pushed, merged. Both branches deleted, issues closed. PR #47 (merged), PR #48
(merged).
2026-09-01 | swept M1's next four unblocked issues (#19 bookmark/follow, #22 postWipUpdate,
#26 test requests, #30 computeReputation) with codex, same worktree/terminal reused four
times sequentially. Baked the "git checkout main && git pull first" instruction directly into
each task spec this time (last sweep's lesson) — no branch mixups across all four dispatches.
All four landed real Verify Evidence with green checks. Merged in dependency-light order: #49
first (clean), #52 next (independent `reputation.ts` file, no conflict), then #50 and #51 each
merged with `origin/main` beforehand — this time git's 3-way merge auto-resolved the
`src/actions/index.ts` overlap on all three with zero manual conflict-editing (different from
the #45–48 sweeps, which needed manual "keep both" edits — see Backlog). Verified every trial
merge locally before pushing/merging regardless, and ran a final `npm run build` on merged
main. All branches deleted, issues closed. PR #49, #50, #51, #52 (all merged).
2026-09-01 | user asked to sweep three specific cross-milestone issues (#28 M4, #32 M5, #35
M6) instead of continuing M1 in order — all three were unblocked (deps already closed: #26,
#3/#2, #10) despite not being in the current milestone. One codex worker, one worktree,
reused sequentially across all three via `worker-start --terminal <handle>`, each task spec
baking in "checkout main && pull first". #32's worker asked a real scoping question: main
has no merged comment UI yet (#18 still open), so how to satisfy "affordance visible on
comments"? Answered: build a reusable `ReportButton` now, wire it onto the project detail
page (real evidence), leave it ready for #18 to mount in the comment thread later, verified
at the component level — building a throwaway comment UI just to host the button would have
been scope creep. All three landed real Verify Evidence (Neon queries, SSR output, a 20x
concurrent-load check for #35's atomic view_count) with green Vercel checks and merged
clean — no `src/actions/index.ts` conflicts this run since each merge fast-forwarded before
the next dispatch. All branches deleted, issues closed. PR #57, #61, #62 (all merged).
2026-09-01 | swept two more unblocked M5 issues (#31 reputation recompute, #33 admin actions
+ auth guard), one codex worker reused across both. Hit the documented Orca dispatch-identity
desync again on #31: `worker_done` was rejected as `dispatch_capability_invalid` even though
the terminal was never actually stale this time — `worker-show`/`dispatch-show` proved the
dispatch was still live and correctly bound to the sending terminal, so the rejection looked
like a one-off pane-identity glitch rather than the earlier "app restart duplicated the PTY"
case. Didn't intervene: the worker itself noticed the rejection, said so out loud in its
transcript, re-resolved its runtime identity, and resent `worker_done` a few seconds later —
this retry was accepted cleanly and the dispatch/task both settled to `completed`. Lesson:
this failure mode doesn't always need manual recovery (abandon + manually settle) — check
`worker-show` first; if the dispatch is still live, a short wait can let the worker's own
retry resolve it. Also had to manually re-ack a replayed delivery for #31 that got returned
again on the next `check --wait` (never explicitly acked the batch that arrived attached to
an earlier `--ack` call's response) — a reminder that every returned delivery needs its own
explicit ack, even one that rode in on another command's response. Both PRs had real Verify
Evidence (Neon smoke checks: reputation scores before/after, non-admin FORBIDDEN rejections)
with green checks, no merge conflicts (sequential fast-forwards). Branches deleted, issues
closed. PR #65, #66 (both merged).
2026-09-01 | first genuinely parallel sweep, at explicit user request: #15 (sitemap), #20
(bookmark/follow islands), #23 (wip/[slug] page), #34 (admin dashboard) all unblocked and
file-disjoint enough to run concurrently, so each got its own fresh top-level worktree
(`worktree create --no-parent --agent codex --setup run`) instead of the usual shared-worktree
sequential pattern — sharing one worktree across simultaneous git checkouts/commits isn't
safe. Attaching a task to a pre-created worktree's terminal needs `worker-start --task <id>
--worktree <exact-full-id> --terminal <handle>` together; `--terminal` alone 400s with
`terminal_worktree_mismatch`. The baked-in "checkout main && pull" spec line is wrong for a
fresh isolated worktree (main's already checked out in the primary worktree) — sent a
same-message correction to all four dispatches right after starting them; #34's worker hit
the error before the correction landed and escalated, confirmed and told to proceed on its
already-correct branch. #34's worker also hit a real scope question (no `unpublished` status
in the schema for the issue's "Unpublish" action) — resolved by mapping Unpublish to the
existing `wip` status rather than extending the schema, matching #32's precedent of staying
inside an already-merged action's contract. #20 and #23 both touched
`src/pages/projects/[slug].astro`; ran a real `git merge-tree` trial (not just trusting
GitHub's `mergeable` flag) before merging #20 second and it came back clean. All four PRs
(#68, #67, #70, #69) merged squash+delete-branch; local branch deletion failed each time
because the dedicated worktree still held the branch checked out (remote delete succeeded
regardless) — cleaned up after each merge with `orca worktree rm`. Ran #37 (Lighthouse/SEO
audit) sequentially afterward, in the shared main worktree, deliberately *not* parallel with
the other four since it audits the live homepage/detail pages they modify — real Lighthouse
before/after scores (homepage 89/96/96/90 → 99/100/96/100, detail 87/95/96/100 →
99/100/96/100, CLS 0.21-0.22 → 0). PR #71 merged clean, but issue #37 didn't auto-close: its
`gh pr create` body had literal `\n` text instead of real newlines, breaking GitHub's `Closes
#N` keyword parsing — closed #37 manually. All five issues closed, final `npm run build` on
merged main verified clean.
2026-09-01 | swept two more cross-milestone unblocked issues at explicit user request (#21
creator profile page, #25 WipUpdateForm island — both M2/M3, deps already closed), via the
`new-loop` skill's own reuse rule (recognized these as milestone-sweep work rather than
scaffolding a duplicate domain). One codex worker, shared worktree, sequential. First
`worker-start` failed at `agent_readiness` with a new failure mode: codex had a pending CLI
update prompt (`v0.151.0 -> v0.152.0`) that Orca refuses to script past (`agent_prompt_blocked`)
since its default option runs `brew upgrade --cask codex`; user manually accepted the update in
the Orca terminal, then `worker-start --retry-of <failed_dispatch>` succeeded on a fresh
terminal. #21 landed PR #72 in ~11 min; reused the terminal for #25 (PR #73, ~7 min), both with
real Verify Evidence (Astro diagnostics 0 errors, `npm run build` complete) and no literal-`\n`
PR-body bug this time. Independently re-verified both diffs against their issues' acceptance
criteria before merging (not just trusting worker self-reports) — both correct: owner/visitor
gating verified in the actual rendered logic, prop shapes matched existing components, ID
comparisons matched the codebase's established `.toLowerCase()` convention. Both PRs' Vercel
checks failed identically ("Deployment was blocked"); root-caused via `gh api
.../commits/main/status` (not just the PR check) to a repo-wide Vercel team-access problem
dated before this run even started (commit c934f6a, 10:01 UTC) — GitHub's own Vercel status
supplied a direct invite-acceptance link. Confirmed via local `npm run build` on merged main
that the code itself was clean, then asked the user how to proceed given the loop's usual
"don't merge on a red Vercel check" bar didn't fit a proven non-code failure; user chose to
merge both now. PR #72, #73 merged (squash + delete-branch), #21 and #25 auto-closed.
2026-09-01 | swept two more unblocked cross-milestone issues (#29 testing request detail page,
#36 owner/admin stats panels) via one reused codex worker. First `worker-start` hit a new
"Hooks need review" trust prompt; asked the user, who chose trust-all — a scripted
`terminal send` of the menu digit worked once, but the same send on a later fresh terminal was
correctly refused by Orca (`agent_prompt_blocked`), needing the user to click it in the Orca
app directly. Mid-run the user said "i changed accounts, stop it and send a new worker" for
the in-flight #29 dispatch; `git status` on its branch showed a clean tree (worker hadn't
started editing), and its terminal preview showed a "premium limit" usage-cap line —
explaining the account swap. Abandoned cleanly (no data loss), closed the stale terminal,
reset the task to `ready`, and started fresh — which hit the hooks prompt again on the new
terminal, this time correctly blocked from scripting; user dismissed it manually. A third
`worker-start --retry-of` attempt then hit a `codex-interactive-prompt` block from a leftover
hooks-summary overlay stuck on screen; a scripted Escape didn't clear it, so closed that
terminal too and started a genuinely fresh one, which worked cleanly. Both issues then landed
real Verify Evidence: #29 with grep-based code checks confirming existing `closeTestRequest`/
`submitTestReport` actions were reused correctly and owner-gating matched the codebase's
established `.toLowerCase()` convention; #36 with a live read-only DB query comparing the
owner-panel counts against platform aggregates. #36's worker also independently caught a real
product-spec violation — project view/click counts were publicly visible (including via
JSON-LD) despite docs/product.md marking analytics owner-facing, not public — and fixed it by
removing the public exposure while adding the owner-only panel; verified against
docs/product.md before merging. Both PRs' Vercel checks were green, confirming the earlier
repo-wide Vercel access block (noted in the previous run) is now resolved. No merge conflicts
(disjoint files: `testing/[id].astro` + 2 new islands vs. `projects/[slug].astro` +
`admin/index.astro`). PR #74, #75 merged (squash + delete-branch), #29 and #36 auto-closed;
final `npm run build` on merged main verified clean.
2026-09-02 | swept the two feature gaps the #38 E2E QA walkthrough filed (#100 request-testing
UI, #101 real unpublished status) via one reused codex worker, sequential, current worktree.
#100 landed clean: owner-only `RequestTestingForm` on `/wip/[slug]` beside `WipUpdateForm`, a
server-side CONFLICT guard against a second concurrent open request, and existing-request
view/close controls — real Verify Evidence (npm run check/build, targeted Biome, a live
localhost flow hitting `/_actions/requestTesting` and confirming the 409 duplicate-guard and
`/testing` listing). Diff-reviewed against all three acceptance boxes before merging (PR #103,
squash + delete-branch, #100 auto-closed). #101 (a real `unpublished` project status + DB
CHECK constraint + filtering it out of `/projects`, category pages, homepage counts/featured,
search, and public profile queries) came back with a genuinely failing CI `verify` check —
first time a lint-only failure showed up rather than a Vercel/platform one. Root-caused via
`gh run view --log-failed`: the worker's new Drizzle-generated migration meta files weren't
Biome-formatted (2 real errors), because the worker only ran `npm run check` (astro), never
`npm run lint` (the actual gate) — and this was the first migration touched since Biome landed
in #80/#98, so no prior meta file had ever needed reformatting. Fixed directly on the PR branch
(`biome check --write` on just the two generated files, re-verified lint/check/build clean,
pushed) rather than looping back to the worker — cheaper for a purely mechanical fix. Then
diff-reviewed the schema/discovery-query changes directly (confirmed the new CHECK constraint,
the `unpublished` exclusion in all five discovery surfaces, and that `adminFlagProject`'s
existing `z.enum(projectStatusValues)` validation picked up `unpublished` with no code change
needed) before merging (PR #104, squash + delete-branch, #101 auto-closed). Worker terminal
released, final `npm run build` on merged main verified clean. Both issues were
milestone-less/cross-cutting bug fixes rather than part of a numbered milestone.
