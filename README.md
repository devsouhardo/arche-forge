# Arche Forge

**Build. Share. Get seen.**

A discovery and collaboration platform for developers — not another code host.
Submit a project (released, beta, WIP, or seeking testers), get discovered,
get feedback on unfinished work, and get testers, with a backlink to the real
thing. Full product spec: [`docs/product.md`](docs/product.md).

> **Status:** planning complete, implementation not started. See
> [Where things stand](#where-things-stand) below.

## Diagrams

Self-contained, interactive HTML — pan/zoom, light/dark, click a diagram to
open it. Built with [Archify](https://github.com/tt-a1i/archify) from the
docs below, so they stay traceable back to real decisions, not just pictures.

| Diagram | Shows |
|---|---|
| [System architecture](docs/diagrams/architecture.html) | Astro on Vercel, React islands, Astro Actions as the one write path, Neon Postgres + Neon Auth, Vercel Blob for images |
| [Milestone build order](docs/diagrams/build-order.html) | M0 → M6, why M0 blocks everything, and how the 38 issues split between the two devs |
| [Core user flow](docs/diagrams/user-flow.html) | Submit → discover → comment → test, traced back to the GitHub issues that implement each step |

## Stack

Astro (SSR) + React islands · Neon Postgres + Drizzle ORM · Neon Auth ·
Vercel Blob · deployed on Vercel. Full rationale, data model, and folder
structure: [`docs/arche-forge-plan.md`](docs/arche-forge-plan.md).

## Design

Dark-mode-only, pixel-art brand illustrations over a quiet monospace UI, one
accent color. Full design system (colors, type, components) derived from the
reference mockup: [`docs/design.md`](docs/design.md).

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
