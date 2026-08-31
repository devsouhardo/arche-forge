# Arche Forge — Core Platform Plan

## Context

Arche Forge is a developer project discovery + collaboration platform: developers
submit projects (released, beta, WIP, or seeking testers), the community discovers
them, gives feedback on unfinished work, and volunteers to test them. The repo is
currently empty (no commits) — this is a from-scratch build.

The two things that make this different from "another project directory":
1. **SEO/discoverability is the product.** Projects need to rank and generate
   backlinks to the original site — that's the whole pitch to developers submitting.
2. **It's a community/CMS-heavy app**, not a content site — comments, likes,
   bookmarks, follows, testing workflows, reputation, admin moderation.

Stack decisions (confirmed with user):
- **Astro** (SSR mode, `@astrojs/vercel` adapter) for all pages — SEO-first, ships
  minimal JS by default. Interactive pieces (comments, likes, bookmarks, testing
  hub, dashboards) are React islands.
- **Neon** (serverless Postgres) + **Neon Auth** for the database and auth.
- **Drizzle ORM** — lighter than Prisma, no binary engine, plays well with Neon's
  serverless driver on Vercel functions.
- **Cloudflare R2** for screenshots/logos — S3-compatible API, no egress fees,
  generous free tier; keeps blob storage off Vercel's paid tier.
- **Deploy target: Vercel.**
- **Moderation: auto-publish.** No admin-approval gate before content goes live.
  Projects get a `status` field and admins can flag/unpublish after the fact. This
  cuts the entire "Admin Review → Validation → Publish" gate from the MVP — a
  moderation *queue* (report projects, admin flags them) is still built, it just
  doesn't block publishing.

Two more scope cuts to keep the MVP lazy, flagged here so they're a deliberate
choice, not an oversight:
- **No analytics event pipeline.** "Views" and "click-throughs" are simple
  incrementing counters on the `projects` row, not a logged events table. Add a
  real events table later only if trend/time-series analytics are actually needed.
- **No reputation rules engine.** Reputation is a computed weighted sum
  (projects submitted, feedback given, tests completed) recalculated inline on
  write and stored as a column. No configurable scoring system.

## Data Model (Drizzle schema, one file: `src/db/schema.ts`)

```
users            (from Neon Auth — id, email, ...)
profiles         (user_id FK, username, bio, avatar_url, reputation_score)
projects         (id, owner_id FK, title, description, category, tech_stack[],
                  external_url, logo_url, screenshots[] jsonb, status: released|
                  beta|wip|seeking_testers, is_featured, view_count, click_count,
                  created_at)
tags             (id, name)
project_tags     (project_id, tag_id) — join table
comments         (id, author_id, target_type: project|wip_update, target_id,
                  body, created_at) — one polymorphic table, not one per feature
likes            (user_id, target_type, target_id) — composite PK
bookmarks        (user_id, project_id) — composite PK
follows          (follower_id, followee_id) — composite PK
wip_updates      (id, project_id, body, progress_stage, created_at) — feed IS
                  the version history, no separate versioning table
test_requests    (id, project_id, notes, status: open|closed, created_at)
test_reports     (id, test_request_id, tester_id, summary, bugs_found, created_at)
reports          (id, target_type, target_id, reporter_id, reason, status:
                  open|resolved) — the moderation queue
```

Reasoning for collapsing tables: `comments` is polymorphic instead of
`project_comments` + `wip_comments` because the shape and behavior are identical —
one table, one API surface, filtered by `target_type`. Same logic for `likes`.
`wip_updates` doubles as the "version history" the spec asks for — each row is a
timeline entry, no separate `versions` table needed.

## Folder Structure

```
src/
  db/
    schema.ts       — Drizzle schema (above)
    client.ts        — Neon serverless client + Drizzle instance
  actions/            — Astro Actions (server functions) for all mutations:
                        submitProject, postComment, toggleLike, toggleBookmark,
                        follow, postWipUpdate, requestTesting, submitTestReport,
                        reportContent, adminFlagProject
  pages/
    index.astro                    — homepage: featured/trending
    projects/[slug].astro          — project detail (SSR, SEO metadata, JSON-LD)
    projects/index.astro           — browse/filter (category, tech, status)
    category/[category].astro
    search.astro
    u/[username].astro             — creator profile
    wip/[slug].astro               — WIP feedback thread
    testing/index.astro            — testing hub: open requests
    testing/[id].astro             — test request detail + report form
    admin/index.astro              — admin dashboard (auth-gated)
    submit.astro                   — project submission form
  components/
    islands/                       — React islands: CommentThread, LikeButton,
                                      BookmarkButton, FollowButton, SubmitForm,
                                      TestReportForm, AdminModerationQueue
  lib/
    auth.ts                        — Neon Auth session helpers / middleware
    reputation.ts                  — computeReputation(profileId) — pure fn, one
                                      `assert`-based self-check per ponytail rule
```

Mutations use **Astro Actions**, not hand-rolled `/api/*` routes — it's the native
framework mechanism for typed server functions callable from islands, so there's
no separate API layer to design or maintain.

## MVP Build Order

1. **Foundation** — Astro scaffold (SSR + Vercel adapter), Neon project + Drizzle
   schema + migrations, Neon Auth wired into Astro middleware, Vercel deploy.
2. **Project submission + detail pages** — `submit.astro` → `submitProject`
   action (auto-publish) → `projects/[slug].astro` with SEO meta tags, OpenGraph
   image, JSON-LD structured data, sitemap (`@astrojs/sitemap`).
3. **Discovery** — browse/category/search pages, homepage featured/trending
   (trending = simple recency + view_count ranking query, no separate ranking
   service).
4. **Creator profiles** — `u/[username].astro`, submitted projects list.
5. **Community layer** — comments, likes, bookmarks, follows as React islands
   backed by Astro Actions.
6. **WIP Feedback Hub** — WIP status on projects, `wip_updates` feed +
   comment threads reused from step 5.
7. **Testing Hub** — test requests, tester sign-up (a request is just a row a
   tester "claims" — no matching algorithm needed for MVP), bug/UX reports.
8. **Reputation** — `computeReputation()` recalculated on the writes that affect
   it (submit project, give feedback, submit test report), stored on `profiles`.
9. **Admin dashboard** — moderation queue (`reports` table), flag/unpublish,
   featured-project toggle. No approval gate (per scope decision above).
10. **Polish** — view/click counters, basic stats display on project pages.

## Verification

- `astro dev` locally; no test framework needed beyond targeted checks.
- One `assert`-based self-check for `computeReputation()` (non-trivial scoring
  logic) — smallest thing that fails if the formula breaks.
- End-to-end manual walkthrough before calling any phase done:
  sign up → submit project → verify it appears on discovery + category pages →
  comment/like/bookmark from another account → verify profile page reflects
  activity → post a WIP update → request testing → submit a test report →
  verify reputation score changed → report a project → verify it shows in the
  admin queue → flag/unpublish → verify it disappears from discovery.
- Run Lighthouse/PageSpeed on a project detail page after step 2 to confirm the
  SEO bet (minimal JS, good LCP) is actually paying off before building further.
