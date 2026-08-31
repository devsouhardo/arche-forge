# Arche Forge — Design System

Reference: [`design/homepage-mockup.png`](design/homepage-mockup.png)

Aesthetic: **retro pixel-art meets dark developer terminal.** A blacksmith/forge
motif (the anvil-and-hammer mark, "forge your ideas") rendered in 8-bit pixel
art, dropped into an otherwise clean, monospace, dark-mode SaaS layout. Think
old-school arcade cabinet crossed with a CLI tool's marketing site.

## Color Palette

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#0B0A0A` | Page background (near-black, warm) |
| `--bg-dotted` | `#0B0A0A` w/ `rgba(255,255,255,0.04)` dot grid | Page background texture (repeating radial dots, ~24px grid) |
| `--surface` | `#161412` | Card / panel background |
| `--surface-border` | `#2A2622` | Card borders, dividers |
| `--accent` | `#E8623D` | Primary brand color — logo, links, buttons, active states, icons, star ratings |
| `--accent-hover` | `#F4744F` | Hover state on accent elements |
| `--text-primary` | `#F5F3EF` | Headings, primary text (warm off-white, not pure white) |
| `--text-secondary` | `#8F8A83` | Body copy, descriptions, muted labels |
| `--text-on-accent` | `#0B0A0A` | Text on filled-orange buttons (dark, for contrast) |

Notes:
- Palette is deliberately narrow: near-black, warm off-white, and one accent
  orange. No secondary accent color — badges, links, icons, and buttons all
  reuse `--accent` at full or reduced opacity rather than introducing new hues.
- Card thumbnail backgrounds (per-project icon tile) are the one place color
  varies freely — each project's icon sits on its own flat color chip (navy,
  cream, black, purple in the mockup). Treat these as per-project accent
  colors, not part of the core system.

## Typography

Two-font system, both monospace — this is a CLI-flavored brand, not a
humanist one.

- **Display / pixel font** — `Press Start 2P` (Google Fonts). Used only for:
  the wordmark ("ARCHE FORGE"), hero headline ("BUILD. SHARE. GET SEEN."),
  and project card titles ("LUNAR", "CODELY"). Always uppercase. This font is
  wide and heavy — use it sparingly, never for body copy or it becomes
  unreadable.
- **UI / body font** — `JetBrains Mono` (Google Fonts). Used for everything
  else: nav links, buttons, tag pills, paragraph copy, stats, card
  descriptions. Nav links, buttons, and tag pills are uppercase with wide
  letter-spacing (`letter-spacing: 0.08em`); body paragraphs are normal case.

```css
@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&family=JetBrains+Mono:wght@400;500;700&display=swap');

--font-display: 'Press Start 2P', monospace;
--font-body: 'JetBrains Mono', monospace;
```

Type scale (approximate, from the mockup):
- Hero headline: 56–64px, `--font-display`, 1.3 line-height (pixel fonts need
  extra leading)
- Card title: 16px, `--font-display`
- Nav / button labels: 13px, `--font-body`, uppercase, wide tracking
- Body / description: 15px, `--font-body`, `--text-secondary`
- Stats numbers: 14px, `--font-body`, `--text-primary`, bold

## Spacing & Shape

- Border radius: **8px** on buttons and cards — soft enough to not fight the
  pixel-art sharpness, not fully rounded (this isn't a pill-button brand).
- Card padding: ~20px.
- Section vertical rhythm: generous — hero and featured-projects sections
  each get ~80–100px of breathing room.
- Dividers: thin (1px), dotted or dashed, `--surface-border` — used under the
  main nav and between card sections instead of solid rules.

## Components

**Buttons**
- Primary: filled `--accent`, `--text-on-accent` label, 8px radius, no
  border.
- Secondary: transparent fill, 1px `--accent` border, `--accent` label.
- Both uppercase, `--font-body`, wide tracking, small chevron/arrow icon
  optional on primary CTA.

**Nav bar**
- Logo (pixel anvil icon + wordmark) left, links centered, utility icons
  (search, submit button, avatar) right.
- Active link gets a short underline in `--accent` directly beneath it, not a
  background pill.
- Thin dotted divider under the whole bar.

**Tag pill**
- 1px `--accent` border, transparent fill, `--accent` uppercase text, small
  radius (~4px), used for category/tech labels ("WEB APP", "CLI TOOL").

**Project card**
- Square icon tile (rounded corners, flat background color) top-left,
  title (`--font-display`) + description (`--font-body`, `--text-secondary`)
  beside/below it, one tag pill, then a divider, then a stats row (star
  count, comment count, external-link icon) in `--text-secondary`.
- Card background `--surface`, 1px `--surface-border`, 8px radius.

**Decorative corner brackets**
- Small ⌐-shaped bracket marks (just top-left/top-right/bottom-left/
  bottom-right corner strokes, `--accent`, ~16px) used to frame callout text
  next to the hero illustration. A recurring motif — reuse for any "quote" or
  highlighted-stat callout elsewhere in the product.

**Background texture**
- Full-page subtle dot grid (radial-gradient dots on a repeating background,
  very low opacity) — not a solid flat black. Apply site-wide, not just the
  hero.

**Iconography**
- Brand illustrations (hero anvil+hammer, per-project icons) are pixel art —
  commission/generate these as small sprite PNGs or SVGs, not a live icon
  font.
- Functional UI icons (search, external-link, star, comment bubble, folder,
  people) are simple 1–1.5px line icons — a normal icon set (e.g. Lucide)
  works fine here; they don't need to be pixelated, they just need to be
  small and quiet next to the pixel-art brand moments.

## Implementation notes

- This is a dark-mode-only brand per the mockup — don't build a light theme
  unless asked; if one is ever needed, invert `--bg`/`--surface` toward warm
  off-whites and keep `--accent` unchanged.
- Both fonts load from Google Fonts — fine for `astro:assets`/global CSS,
  no new dependency.
