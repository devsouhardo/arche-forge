# arche-forge

Developer project discovery + collaboration platform. Product spec, design system, and
technical plan live in `docs/` (`product.md`, `design.md`, `arche-forge-plan.md`).

## Knowledge base (`.claude/`, full model: `.claude/ARCHITECTURE.md`)

Agent/operator state lives under `.claude/`, not repo-root `docs/` — that root folder is the
product spec suite. **Artifacts** are global, foldered by kind: `.claude/signals/`
(feedback, ideas, observations) and `.claude/docs/` (durable knowledge: analyses, decisions,
learnings). `domain:` is a frontmatter field, never a folder. **Domains** (`.claude/domains/*/`)
are agent loops whose `README` holds the loop's live state — goal, current focus, backlog, a
`## Timeline`, and links to its artifacts. Each folder's `README` is its schema.

Reuse before creating: default to a `domain:` tag on an existing loop and a `doc` or `signal`
over a new kind; spin up a new domain only via the `new-loop` skill.

`.claude/LOG.md` — global feed; append ONE entry right before the commit/PR that ships major
work. Detail belongs in each artifact's `## Timeline`.

Kinds (now): signal + doc. Domains (now): none yet.
