/**
 * Canonical category module for arche-forge.
 *
 * `projects.category` is a free-text `varchar(64)` that stores the category
 * *label* verbatim (e.g. `'Web App'`, `'API / Service'`). This module is the
 * single source of truth for the label list and for the label <-> URL-slug
 * mapping that `/category/[category]` relies on.
 *
 * Kept dependency-free and pure so it stays trivially unit-testable.
 *
 * NOTE: this label list is intentionally duplicated in
 * `src/components/islands/SubmitForm.tsx` (its `CATEGORIES` array). That file
 * belongs to an already-shipped PR and is out of scope here; a follow-up should
 * collapse the submit form onto this module so there is one list, not two.
 */

/**
 * The ordered, canonical list of category labels — exactly the options offered
 * by the submit form, stored verbatim in `projects.category`.
 */
export const CATEGORY_LABELS = [
  'Web App',
  'Mobile App',
  'Desktop App',
  'CLI Tool',
  'Library',
  'Developer Tool',
  'API / Service',
  'Game',
  'Other',
] as const;

/** A category label — one of the fixed MVP values stored in `projects.category`. */
export type CategoryLabel = (typeof CATEGORY_LABELS)[number];

/** A category label paired with its URL slug. */
export interface Category {
  label: CategoryLabel;
  slug: string;
}

/**
 * Convert a category label to its URL slug: lower-case, and every run of
 * non-alphanumeric characters becomes a single `-` (trimmed at the ends).
 *
 *   `'Web App'`       -> `'web-app'`
 *   `'API / Service'` -> `'api-service'`
 *   `'CLI Tool'`      -> `'cli-tool'`
 */
export function slugify(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Every category label paired with its slug, in canonical order. */
export const CATEGORIES: readonly Category[] = CATEGORY_LABELS.map((label) => ({
  label,
  slug: slugify(label),
}));

// slug -> label, built once from the canonical list.
const LABEL_BY_SLUG: ReadonlyMap<string, CategoryLabel> = new Map(
  CATEGORIES.map(({ label, slug }) => [slug, label]),
);

/**
 * Resolve a URL slug back to its canonical category label, or `undefined` when
 * the slug matches no known category. Matching is case-insensitive so a
 * hand-typed `/category/Web-App` still resolves.
 */
export function categoryFromSlug(slug: string): CategoryLabel | undefined {
  return LABEL_BY_SLUG.get(slug.toLowerCase());
}

/** True when `slug` maps to a known category label. */
export function isKnownCategorySlug(slug: string): boolean {
  return LABEL_BY_SLUG.has(slug.toLowerCase());
}
