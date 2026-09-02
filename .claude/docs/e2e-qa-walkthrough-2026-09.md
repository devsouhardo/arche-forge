---
kind: doc
domain: []
status: adopted
links: ["https://github.com/Sou-hardo/arche-forge/issues/38", "https://github.com/Sou-hardo/arche-forge/issues/100", "https://github.com/Sou-hardo/arche-forge/issues/101"]
---

# E2E QA walkthrough result (issue #38)

Manual, real-browser walkthrough of `docs/arche-forge-plan.md`'s Verification checklist against
`astro dev` locally, two fresh accounts, one submitted project. Full step-by-step result below;
this is the record of what passed, what needed a workaround, and what's actually broken.

## Result summary

| Step | Result |
|---|---|
| Sign up | ✅ |
| Submit a project | ✅ |
| Appears on discovery + category pages | ✅ (both `/projects` filter and dedicated `/category/<slug>`) |
| Comment/like/bookmark from a second account | ✅ |
| Profile page reflects activity | ✅ |
| Post a WIP update | ✅ |
| Request testing | ⚠️ no UI entry point exists — `requestTesting` action is registered but nothing calls it. Filed [#100](https://github.com/Sou-hardo/arche-forge/issues/100). Worked around by calling `/_actions/requestTesting` directly as the signed-in owner to unblock the rest of the chain. |
| Submit a test report | ✅ (once a request existed) |
| Reputation score changed | ✅ (2 → 7 after one comment+like+test report) |
| Report a project | ✅ |
| Shows in admin queue | ✅ (`/admin`, gated by `ADMIN_EMAILS`/`ADMIN_USER_IDS` env allowlist — neither was set in local `.env`; added a throwaway `ADMIN_EMAILS` entry for the session, reverted after) |
| Flag/unpublish → disappears from discovery | ❌ does not disappear. Filed [#101](https://github.com/Sou-hardo/arche-forge/issues/101). |
| Resolve report | ✅ (not in the checklist, tested anyway — works, stats update on reload) |

No page crashed, no unhandled exception, no 500 — every page in the checklist rendered and every
action call round-tripped successfully. The two failures above are both **feature gaps**, not
broken pages: one workflow has no UI, and one workflow doesn't do what its own label promises.

## Findings in detail

**#100 — no UI to request testing.** `requestTesting` (`src/actions/testing.ts`) has been
callable since issue #26; `/testing` and `/testing/[id]` (#27, #29) both assume open requests
exist to list. But no page anywhere calls it — checked `/projects/[slug]`, `/wip/[slug]`,
`/settings`; there's no project-edit page at all. A project owner currently cannot get their
project into the Testing Hub through the app.

**#101 — "Unpublish" doesn't remove a project from discovery.** This is a *known*, previously
undocumented-as-an-issue limitation: the parallel sweep that built #34 (admin dashboard, see
[milestone-sweep](../domains/milestone-sweep/README.md) Timeline, 2026-09-01) already hit this
exact gap — no `unpublished` status exists in `projectStatusValues` — and the worker's chosen
resolution at the time was to map "Unpublish" onto the existing `wip` status rather than extend
the schema, matching #32's precedent. That decision is visible in a code comment in
`AdminModerationQueue.tsx`. It was a reasonable call to unblock #34 in isolation, but it means
the checklist's explicit "flag/unpublish → verify it disappears from discovery" step cannot
currently pass, since `/projects` has no filter that would exclude `wip`. #101 tracks giving
this a real fix (or updating the checklist's wording if demote-only is the intended final
behavior).

## Method notes

- Local `astro dev` against the shared Neon dev branch (same DB other test artifacts like
  "ISSUE 28 E2E PROJECT..." and "VIEWCOUNT TEST PROJECT" already live in) — left this run's test
  project/accounts in place rather than cleaning up, consistent with that existing precedent.
- Admin access is gated by an `ADMIN_EMAILS`/`ADMIN_USER_IDS` env allowlist
  (`src/lib/auth.ts`); neither was set locally. Added a temporary `ADMIN_EMAILS` entry to `.env`
  (gitignored, never committed) to reach `/admin`, reverted it after.
- No code changes to the app were needed or made — this issue is a QA report, not a
  feature/fix. #100 and #101 carry the actual follow-up work.
