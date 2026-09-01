<p align="center">
  <img src="docs/design/logo.png" alt="" width="220">
</p>
<p align="center">
  <img src="docs/design/wordmark.png" alt="Arché Forge" width="360">
</p>

# Arche Forge

A discovery and collaboration platform for developers — not another code host.
Submit a project (released, beta, WIP, or seeking testers), get discovered,
get feedback on unfinished work, and get testers, with a backlink to the real
thing. Full product spec: [`docs/product.md`](docs/product.md).

> **Status:** planning complete, implementation not started. See
> [Where things stand](#where-things-stand) below.

## Diagrams

Each one is also a self-contained interactive HTML file — pan/zoom, light/dark,
guided views, click the caption below an image to open the live version.

### System architecture

Astro on Vercel, React islands, Astro Actions as the one write path, Neon
Postgres + Neon Auth, Cloudflare R2 for images.

[![System architecture](docs/diagrams/architecture.png)](docs/diagrams/architecture.html)

### Milestone build order

M0 → M6, why M0 blocks everything, and how the 38 issues split between the
two devs.

[![Milestone build order](docs/diagrams/build-order.png)](docs/diagrams/build-order.html)

### Core user flow

Submit → discover → comment → test, traced back to the GitHub issues that
implement each step.

[![Core user flow](docs/diagrams/user-flow.png)](docs/diagrams/user-flow.html)

## Stack

Astro (SSR) + React islands · Neon Postgres + Drizzle ORM · Neon Auth ·
Cloudflare R2 · deployed on Vercel. Full rationale, data model, and folder
structure: [`docs/arche-forge-plan.md`](docs/arche-forge-plan.md).

## Design

Dark-mode-only, pixel-art brand illustrations over a quiet monospace UI, one
accent color. Full design system (colors, type, components) derived from the
reference mockup: [`docs/design.md`](docs/design.md).

## Deployment

Live on Vercel, linked to this repo via the GitHub integration (team
`sou-hardo`, project `arche-forge`): pushes to `main` deploy to production
at **https://arche-forge-chi.vercel.app**, and every PR gets its own preview
deployment automatically.

Environment variables (`DATABASE_URL`, `NEON_AUTH_URL`) are confirmed set in
the Vercel project — the production deployment serves real content and its
sign-in action reaches the live Neon Auth service. `NEON_AUTH_JWKS_URL` and
the 5 Cloudflare R2 vars (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
`R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`) still need manual
confirmation/setup in the Vercel dashboard (Project Settings → Environment
Variables) — no code path exercises them yet (R2 isn't wired into the app),
so this isn't blocking for M0, but set them before any issue that uploads to
R2 ships.

## Where things stand

Nothing is built yet — this repo currently holds the plan, not the app. The
full MVP is scoped as 38 GitHub issues across 7 milestones (M0–M6), each
issue self-contained enough to hand to a coding agent: Context, Implementation
Plan, Acceptance Criteria, Out of Scope. See the
[milestones](https://github.com/Sou-hardo/arche-forge/milestones) and the
[build order diagram](docs/diagrams/build-order.html) above.

Work splits between two devs along a platform/product line: `sou-hardo` owns
infra, DB, auth, and every server action; `nasifsafwan` owns every page and
island built on top. GitHub's issue-dependency graph enforces build order —
each issue's **Blocked by** list won't clear until its prerequisites close.

## Contributing

Every issue is scoped to one PR. The full procedure — picking an issue,
branch naming, the PR template, merge policy — is in
[`CONTRIBUTING.md`](CONTRIBUTING.md).

## Docs

- [`docs/product.md`](docs/product.md) — product spec: features, user flows, non-goals
- [`docs/design.md`](docs/design.md) — design system
- [`docs/arche-forge-plan.md`](docs/arche-forge-plan.md) — stack, data model, build order, verification plan
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — issue-to-merge workflow

<p align="center">
  <img src="docs/design/tagline.png" alt="Build. Share. Get seen." width="560">
</p>
