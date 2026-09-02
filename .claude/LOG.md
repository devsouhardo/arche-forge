# Work log

Append-only journal of finished work bulks, so anyone (human or agent) can catch up fast.
Newest at the BOTTOM. Append an entry whenever a bulk of work wraps (ideally right before
the commit that ships it). Keep entries SHORT: header line + What + Refs, nothing else.

**Entry grammar** (strict, one header line per entry):
```
## YYYY-MM-DD · Short title · #tag1 #tag2
What: 1-2 lines, outcome first.
Refs: [doc](path) (new|updated), repo PR/commit links.
```

**Tags** (reuse before inventing): add your own as loops emerge, e.g.
#product #content #infra #skill #research #ops #growth

**Retrieval recipes** (macOS; entry headers always start `## 20`):
```bash
# index of all entries (one line each)
grep '^## 20' LOG.md
# last 5 entries, full
tail -r LOG.md | awk '{print} /^## 20/{c++; if(c==5) exit}' | tail -r
# all entries about a topic
awk '/^## 20/{p=/#product/} p' LOG.md
# entries from a month
awk '/^## 20/{p=/^## 2026-06/} p' LOG.md
```

---

## 2026-09-01 · M1 submission & discovery pages · #product #frontend
What: Shipped the three M1 page surfaces — auth-gated submit form island, SEO/JSON-LD project
detail page with atomic view_count increment, and the paginated browse/filter list plus the
shared ProjectCard. Built by three parallel Sonnet workers; DB-backed ACs still need a live DB.
Refs: [#54](https://github.com/Sou-hardo/arche-forge/pull/54) (#9),
[#53](https://github.com/Sou-hardo/arche-forge/pull/53) (#10),
[#55](https://github.com/Sou-hardo/arche-forge/pull/55) (#11).

## 2026-09-01 · M1 discovery surfaces + comment/like islands · #product #frontend
What: Category landing pages (with a canonical `src/lib/categories.ts` slug<->label module), the
search page, the real homepage (hero/stats/featured), and the CommentThread + LikeButton islands
wired into project detail. Four parallel Sonnet workers, disjoint diffs; DB-backed ACs still unproven.
Refs: [#56](https://github.com/Sou-hardo/arche-forge/pull/56) (#12),
[#59](https://github.com/Sou-hardo/arche-forge/pull/59) (#13),
[#60](https://github.com/Sou-hardo/arche-forge/pull/60) (#14),
[#58](https://github.com/Sou-hardo/arche-forge/pull/58) (#18).

## 2026-09-01 · milestone-sweep loop created + first run · #ops
What: New loop to clear a GitHub milestone's issue backlog via Orca-orchestrated subagents (dispatch → verify PR → squash-merge → delete branch → repeat). First run swept M0 issues #2, #4, #3, #5 (all merged); #6 is the last open M0 issue and is now unblocked. Surfaced a real failure mode: an Orca app auto-restart mid-sweep desynced dispatch identity and briefly duplicated the worker's terminal — recovered without data loss.
Refs: [milestone-sweep](domains/milestone-sweep/README.md) (new), PR #40, #41, #42, #43.

## 2026-09-01 · M0 milestone fully closed · #ops
What: Closed out M0 (6/6 issues) by dispatching #6 (Vercel deploy pipeline) to a fresh Claude worker after the coordinator's own Vercel MCP connector went stale (403'd on the wrong team, then dropped entirely — scoped to that one session, not a real outage). Found Vercel was already linked with a working prod deploy + PR previews; merged PR #44 on that basis, deferring unverifiable env vars (JWKS, R2 — R2 unused so far) to manual dashboard confirmation.
Refs: [milestone-sweep](domains/milestone-sweep/README.md) (updated), PR #44.

## 2026-09-01 · M1 sweep: #7, #8 dispatched to codex, merged · #ops
What: Swept M1's first two unblocked issues (submitProject action #7, R2 image upload #8) via
Orca orchestration with codex as the explicitly-requested worker agent, one worktree
sequentially. Both landed real Verify Evidence with green checks. `git merge-tree` falsely
predicted no conflict between the two PRs' shared `src/actions/index.ts` edit; the real
squash-merge hit a genuine conflict, resolved by merging main into the PR branch, keeping
both entries, and re-verifying the build before merging. Both branches deleted, issues closed.
Refs: [milestone-sweep](domains/milestone-sweep/README.md) (updated), PR #45, #46.

## 2026-09-01 · M1 sweep: #16, #17 dispatched to codex, merged · #ops
What: Swept M1's next two unblocked issues (comment actions #16, toggleLike #17) via codex
workers in one reused worktree/terminal. Caught the reused terminal starting on the prior
task's leftover branch at "Working (0s)" and corrected it via a direct terminal nudge before
it committed anything. Hit the same `src/actions/index.ts` conflict pattern as #45/#46 between
sibling action PRs — same trivial "keep both" fix, verified with a real trial merge first.
Refs: [milestone-sweep](domains/milestone-sweep/README.md) (updated), PR #47, #48.

## 2026-09-01 · M1 sweep: #19, #22, #26, #30 dispatched to codex, merged · #ops
What: Swept four more M1 issues (bookmark/follow #19, postWipUpdate #22, test requests #26,
computeReputation #30) via one codex worker reused sequentially across all four. Fixed last
sweep's branch-mixup gap by baking "checkout main && pull first" into each task spec directly
— no correction needed this run. Merged in an order that minimized conflict churn; the
recurring `src/actions/index.ts` overlap across three of the four PRs auto-resolved via git's
3-way merge this time with no manual edits needed (unlike prior sweeps).
Refs: [milestone-sweep](domains/milestone-sweep/README.md) (updated), PR #49, #50, #51, #52.

## 2026-09-01 · cross-milestone sweep: #28, #32, #35 dispatched to codex, merged · #ops
What: Swept three specific unblocked issues spanning M4/M5/M6 (submitTestReport #28,
reportContent + report affordance #32, view/click counters #35) via one codex worker reused
sequentially in one worktree. #32's worker flagged that main has no merged comment UI yet
(#18 open); resolved by building a reusable `ReportButton` now and deferring comment-thread
integration to #18 rather than building throwaway UI. All three landed real Verify Evidence
(DB queries, SSR output, a 20x concurrent-load check) with green checks; no merge conflicts.
Refs: [milestone-sweep](domains/milestone-sweep/README.md) (updated), PR #57, #61, #62.

## 2026-09-01 · M5 sweep: #31, #33 dispatched to codex, merged · #ops
What: Swept two more unblocked M5 issues (reputation recompute #31, admin actions + auth
guard #33) with one codex worker reused sequentially. Hit the known Orca dispatch-identity
`worker_done` rejection again on #31, but this time the dispatch was provably still live
(`worker-show`) and the worker's own retry succeeded seconds later with no manual recovery
needed — a milder variant than the earlier app-restart PTY-duplication case. Both PRs landed
real Verify Evidence (Neon before/after reputation scores, FORBIDDEN rejections for
non-admins) with green checks; no merge conflicts.
Refs: [milestone-sweep](domains/milestone-sweep/README.md) (updated), PR #65, #66.

## 2026-09-01 · parallel sweep: #15, #20, #23, #34, #37 · #ops
What: First genuinely parallel sweep, at user request. Ran #15/#20/#23/#34 concurrently in
four separate top-level worktrees (file-disjoint enough to be safe), then #37 (Lighthouse/SEO
audit) sequentially afterward since it audits the pages the other four modified. #20 and #23
both touched `projects/[slug].astro`; verified with a real `git merge-tree` trial before
merging rather than trusting GitHub's `mergeable` flag. Real Lighthouse before/after scores
for #37 (homepage 89→99 perf/90→100 SEO, detail 87→99 perf, CLS →0). Issue #37 didn't
auto-close on merge (PR body had literal `\n` instead of real newlines, breaking GitHub's
`Closes #N` parsing) — closed manually. All five PRs merged, worktrees cleaned up, final
build verified clean on merged main.
Refs: [milestone-sweep](domains/milestone-sweep/README.md) (updated), PR #68, #67, #70, #69, #71.

## 2026-09-01 · Creator profile + WIP update form landed, Vercel deploy access broken repo-wide · #ops
What: Dispatched #21 (creator profile page) and #25 (WipUpdateForm island) to a codex worker
via orchestration; both merged (PR #72, #73) after independent diff review against acceptance
criteria. Discovered Vercel deploys are blocked repo-wide since commit c934f6a (GitHub author
"nasifsafwan" lacks Vercel team access) — not a code defect, confirmed by identical failures on
both PRs plus a clean local `npm run build`. Needs the user to accept a Vercel team invite;
user chose to merge both PRs despite the red check given the proven root cause.
Refs: [milestone-sweep](domains/milestone-sweep/README.md) (updated), PR #72, #73.

## 2026-09-01 · M4/M6 sweep: #29, #36 dispatched to codex, merged · #ops
What: Swept two more unblocked cross-milestone issues (testing request detail page + report
form #29, owner/admin stats panels #36) via one codex worker reused sequentially. Hit two new
Codex CLI startup blockers not seen before: a "Hooks need review" trust prompt (needed a
user decision on trusting repo hooks) and a stuck interactive-prompt state on a reused
terminal that Orca refused to script past — recovered both times by closing the terminal and
starting fresh rather than fighting the stuck pane. Mid-run the user swapped codex accounts
and asked to stop the in-flight worker; it had only just created its branch (no uncommitted
work), so abandon + fresh dispatch was clean. Both PRs landed real Verify Evidence (grep-based
code checks, a live read-only DB query comparing owner-panel counts to platform aggregates,
build/typecheck/tests) with green Vercel checks — confirmed the earlier repo-wide Vercel
access block is resolved. #36's worker also caught and fixed a real product-spec violation:
project view/click counts were being shown publicly (including via JSON-LD) despite
docs/product.md saying analytics are owner-facing, not public — removed the public exposure
while adding the owner-only panel. Independently verified both diffs against their acceptance
criteria and against the schema before merging. No merge conflicts (disjoint files). Final
`npm run build` on merged main verified clean.
Refs: [milestone-sweep](domains/milestone-sweep/README.md) (updated), PR #74, #75.

## 2026-09-02 · E2E QA walkthrough (#38): two real gaps found, no page-level bugs · #product
What: Ran the full manual verification checklist from docs/arche-forge-plan.md end-to-end in a
real browser (two fresh accounts, one submitted project) — every page rendered and every action
round-tripped cleanly, no crashes. Found two genuine feature gaps rather than broken pages:
requesting testing has no UI at all (requestTesting action exists, nothing calls it), and admin
"Unpublish" doesn't actually remove a project from discovery (no unpublished status exists in
the schema — a known compromise from #34's build, now tracked properly). Filed #100 and #101 for
both; worked around #100 via direct action call to keep verifying downstream (report submission,
reputation recompute, admin queue) rather than stopping the walkthrough.
Refs: [e2e-qa-walkthrough-2026-09](docs/e2e-qa-walkthrough-2026-09.md) (new), #38, #100, #101.

## 2026-09-02 · #100/#101 swept: request-testing UI + real unpublished status · #ops
What: Closed both gaps found by the #38 walkthrough. #100: owner-only Request Testing form on
`/wip/[slug]` wired to `requestTesting`, with a duplicate-open-request guard. #101: added a
real `unpublished` project status (DB CHECK constraint) and filtered it out of every public
discovery surface, so admin UNPUBLISH now actually removes a project from `/projects`,
category pages, the homepage, and search. #101's PR failed CI on Biome-unformatted
Drizzle-generated migration meta files (first migration since #80/#98 wired Biome into CI) —
fixed directly on the branch rather than looping back to the worker.
Refs: [milestone-sweep](domains/milestone-sweep/README.md) (updated), PR #103, #104, #100, #101.

## 2026-09-02 · Navbar: all four links now go somewhere real · #product
What: User reported "navbar clicking does not work." Root cause: `Layout.astro`'s `navHrefs`
still had TESTING hardcoded to `#` even though `/testing` (#27) had existed for a while — fixed
first (#105, PR #106), then the user asked to also fix UNFINISHED and ABOUT rather than leave
them as placeholders. Built `/wip` (#107, PR #109), a real Unfinished Work Hub listing
wip/seeking_testers projects with their latest progress-update snippet, mirroring
`testing/index.astro`'s hub-page pattern; and `/about` (#108, PR #110), a static page adapting
`docs/product.md`'s existing spec copy (tagline, who it's for, core features) rather than
inventing new marketing content. Did this work directly rather than via milestone-sweep
orchestration (reactive same-session bug fixing, not a backlog sweep) — filed a real issue for
each fix first per CONTRIBUTING.md rather than committing straight to main (caught and reverted
one accidental direct-to-main commit before it was pushed). All three PRs merged clean with
green CI; final `npm run build` on merged main verified after each.
Refs: #105, #106, #107, #109, #108, #110.
