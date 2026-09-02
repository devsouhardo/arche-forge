/**
 * Canonical lifecycle-status module for arche-forge.
 *
 * `projects.status` is a `varchar(32)` constrained to `projectStatusValues`
 * (`released | beta | wip | seeking_testers | unpublished`). This module is the single
 * source of truth for two things every status-badge surface needs:
 *
 *   1. the human display label (`STATUS_LABELS`), and
 *   2. the per-status visual treatment (`statusBadgeStyle`).
 *
 * Both the shared `<ProjectCard>` tile and the project detail page
 * (`src/pages/projects/[slug].astro`) render a status badge. Rather than
 * duplicate colour literals across those two files, each surface renders the
 * inline CSS custom properties returned by `statusBadgeStyle()` and its own
 * scoped CSS just reads `var(--badge-*)`. The colour mapping lives here, once.
 *
 * Palette rule (docs/design.md): the design system is deliberately narrow —
 * near-black, warm off-white, and one accent orange. No new hues are
 * introduced here; every value below is a `tokens.css` custom property. The
 * four statuses are told apart by fill vs. outline vs. dashed outline and by
 * how loud they read, not by colour:
 *
 *   released         filled neutral chip   — shipped, at rest (quietest)
 *   beta             solid accent outline  — live but provisional
 *   wip              dashed accent outline — in progress
 *   seeking_testers  filled accent         — loudest: the "seeking feedback"
 *                                            treatment, most attention-grabbing
 *
 * Kept dependency-light (only the schema's value list) and pure so it stays
 * trivially unit-testable and usable from both `.astro` and `.tsx`.
 */
import type { projectStatusValues } from '../db/schema';

/** A project lifecycle status — one of the fixed `projectStatusValues`. */
export type ProjectStatus = (typeof projectStatusValues)[number];

/**
 * Display label per status. Rendered uppercased by CSS (`text-transform`),
 * so these are stored in title case and callers that need SHOUTING should
 * rely on the stylesheet rather than pre-uppercasing.
 */
export const STATUS_LABELS: Record<ProjectStatus, string> = {
  released: 'Released',
  beta: 'Beta',
  wip: 'WIP',
  seeking_testers: 'Seeking Testers',
  unpublished: 'Unpublished',
};

/** The `--badge-*` custom-property set a status badge's scoped CSS consumes. */
interface StatusBadgeVars {
  /** Foreground (text) colour. */
  fg: string;
  /** Background fill. */
  bg: string;
  /** Border colour. */
  border: string;
  /** Border line style (`solid` / `dashed`). */
  borderStyle: 'solid' | 'dashed';
}

const STATUS_BADGE_VARS: Record<ProjectStatus, StatusBadgeVars> = {
  released: {
    fg: 'var(--text-primary)',
    bg: 'var(--surface-border)',
    border: 'transparent',
    borderStyle: 'solid',
  },
  beta: {
    fg: 'var(--accent)',
    bg: 'transparent',
    border: 'var(--accent)',
    borderStyle: 'solid',
  },
  wip: {
    fg: 'var(--accent)',
    bg: 'transparent',
    border: 'var(--accent)',
    borderStyle: 'dashed',
  },
  seeking_testers: {
    fg: 'var(--text-on-accent)',
    bg: 'var(--accent)',
    border: 'var(--accent)',
    borderStyle: 'solid',
  },
  unpublished: {
    fg: 'var(--text-secondary)',
    bg: 'var(--surface-border)',
    border: 'transparent',
    borderStyle: 'solid',
  },
};

/**
 * Inline `style` string that sets the `--badge-fg` / `--badge-bg` /
 * `--badge-border` / `--badge-border-style` custom properties for `status`.
 * Drop it on the badge element; the surface's scoped CSS reads the vars.
 */
export function statusBadgeStyle(status: ProjectStatus): string {
  const v = STATUS_BADGE_VARS[status];
  return `--badge-fg:${v.fg};--badge-bg:${v.bg};--badge-border:${v.border};--badge-border-style:${v.borderStyle};`;
}
