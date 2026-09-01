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
