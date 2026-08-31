# Arche Forge — Product Spec

Tagline (from mockup hero): **"Build. Share. Get seen."**

## What it is

A discovery + collaboration platform for developers, not a code host. You
already have GitHub for code — Arche Forge is where you send people once it's
built (or half-built), to get an audience, feedback, and testers, with a
backlink to the real thing. Brand identity: a blacksmith's forge — you bring
raw ideas here to be shaped into something shipped.

## Who it's for

- **Builders** — indie devs, hobbyists, students shipping side projects who
  want visibility, feedback, and testers they don't already have.
- **Explorers** — developers browsing for interesting tools/apps to use, or
  for projects worth testing/commenting on. Often the same people as
  Builders, wearing a different hat.

## Core features

1. **Project Showcase** — submit a project with metadata, screenshots, tags,
   and a link back to the live site/repo. Status reflects reality: Released,
   Beta, WIP, or Seeking Testers.
2. **Discovery Engine** — browse by category/tech stack/popularity, search,
   featured collections, trending ranking.
3. **WIP Feedback Hub** — post unfinished work, get community comments and
   suggestions, track progress over time via update posts.
4. **Testing Hub** — request testers for a project, community members claim a
   test request, file bug/UX reports back to the owner.
5. **Creator Profiles** — a builder's portfolio: their submitted projects,
   feedback given, testing participation, reputation.
6. **Community layer** — comments, likes, bookmarks, follows.
7. **Reputation** — a score reflecting contribution (projects shipped,
   feedback given, tests completed), visible on profiles.
8. **Analytics (per project)** — views, click-throughs to the original site,
   feedback/testing stats. Owner-facing, not public.

## Primary user flows

- **Submit a project**: sign in → fill submission form (title, description,
  category, tech stack, screenshots, external URL, status) → goes live
  immediately, appears in discovery.
- **Discover a project**: browse/search/filter → project detail page (SEO
  page, public, shareable) → click through to the live project.
- **Get feedback on WIP**: mark project as WIP → post progress updates →
  community comments → conversation continues as project evolves.
- **Get testers**: open a test request on a project → testers claim it → they
  file a report → owner sees bugs/UX notes, closes the request.
- **Build reputation**: every project shipped, comment/feedback given, and
  test completed nudges the profile's reputation score upward.

## Explicit non-goals (v1)

- Not a code host — no repo browsing, no file storage beyond
  screenshots/logos, no CI.
- Not a pre-publish moderation gate — projects go live immediately on
  submission; moderation is post-hoc (reports queue + admin flag/unpublish).
  See [`arche-forge-plan.md`](arche-forge-plan.md) for why.
- No configurable reputation-scoring engine — a fixed formula, not an admin
  setting.
- No real-time features (live chat, presence) — comments/feedback are
  async, page-refresh-driven.

## Brand & visual identity

See [`design.md`](design.md) for the full design system (colors, typography,
component specs) derived from the reference mockup at
[`design/homepage-mockup.png`](design/homepage-mockup.png). Short version:
dark-mode-only, one accent orange, two monospace fonts (a pixel display font
for headlines/wordmark, a regular monospace for everything else), pixel-art
brand illustrations against a flat, quiet UI.

## Technical plan

Stack, data model, folder structure, and MVP build order are in
[`arche-forge-plan.md`](arche-forge-plan.md) — Astro (SSR) + Neon Postgres +
Neon Auth + Drizzle ORM, deployed on Vercel.
