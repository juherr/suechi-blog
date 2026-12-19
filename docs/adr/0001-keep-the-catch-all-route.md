---
title: 'Keep one catch-all route for WordPress permalinks'
description: 'Serve posts, pages and archives from src/pages/[...path].astro and fail the build on any route collision.'
type: adr
category: architecture
tags:
  - routing
  - migration
  - wordpress
status: accepted
created: 2026-12-19
updated: 2026-12-19
author: Claude (agent), for Julien Herr
project: suechi-blog
technologies:
  - astro
  - typescript
audience:
  - developers
  - maintainers
---

# ADR-0001: Keep one catch-all route for WordPress permalinks

## Status

Accepted

## Context

### Background and Problem Statement

The WordPress blog used several URL shapes in one namespace: posts at /YYYY/MM/DD/slug/, pages at /slug/, archives at /category/x/, /tag/x/, /author/x/, date archives and /page/N/ pagination. Every historical address must keep working after the migration, and the Astro L1 standard asks to keep the catch-all route only if it is the best option and to detect collisions.

### Current Limitations

1. **Shared namespace**: A page slug, a category slug and a date archive can claim the same path; separate file-based routes would not see each other.
2. **Silent overwrite**: Without a check, two entries with the same path build to one file and the last one wins.

## Decision Drivers

### Primary Decision Drivers

1. **URL fidelity**: Every permalink of the WordPress export must build to the same path.
2. **Safety**: A collision must stop the build, not ship a wrong page.

### Secondary Decision Drivers

1. **Simplicity**: One place that lists every generated path is easier to audit.
2. **Type safety**: The route props must be a discriminated union checked by astro check.

## Considered Options

### One catch-all route with a typed Route union

**Description**: src/pages/[...path].astro builds every post, page and archive; getStaticPaths returns entry, archive or home routes and throws on a duplicate path.

**Advantages**:

- All paths are known in one function, so collisions are detectable.
- Props are typed with InferGetStaticPropsType.

**Disadvantages**:

- One larger route file instead of several small ones.

**Risk Assessment**:

- **Technical Risk**: Low. Covered by unit and e2e tests.
- **Schedule Risk**: Low. Already in place.
- **Ecosystem Risk**: Low. Rest parameters are a stable Astro feature.

### One file-based route per URL shape

**Description**: src/pages/[year]/[month]/[day]/[slug].astro, src/pages/category/[slug].astro and so on.

**Advantages**:

- Closer to the usual Astro layout.

**Disadvantages**:

- Pages at /slug/ still need a rest route that can shadow the others.
- No single place to detect collisions.

**Disqualifying Factor**: Astro resolves conflicting routes by priority instead of failing, which hides collisions.

**Risk Assessment**:

- **Technical Risk**: Medium. Shadowing is silent.
- **Schedule Risk**: Medium. Large refactor.
- **Ecosystem Risk**: Low.

## Decision

Keep src/pages/[...path].astro as the only content route. getStaticPaths builds a discriminated Route union (entry, archive, home), checks the paths against a reserved set (search, feed, sitemaps) and throws `Route collision: /x/ is claimed by A and by B` when two routes claim the same path.

## Consequences

### Positive

1. **Collisions fail the build**: A new post or tag can never silently replace another page.
2. **Typed props**: The three route kinds are narrowed by their kind field.

### Negative

1. **Larger file**: The route file mixes three kinds of pages; helpers in src/lib keep it readable.

### Neutral

1. **Same output**: The generated HTML did not change (byte-for-byte comparison against the baseline).

## Decision Outcome

The 1,174 pages of the baseline still build at the same paths, and scripts/check-site.mjs checks 1,166 legacy URLs against the WordPress inventory.

Mitigations:

- Unit tests in tests/unit/content.test.ts cover paging and paths.
- test:site compares the built site with tests/legacy-urls.json.

## Related Decisions

- [ADR-0004](0004-client-side-fallbacks-for-legacy-urls.md) - addresses that no page can serve

## Links

- [Astro routing](https://docs.astro.build/en/guides/routing/) - rest parameters and route priority

## More Information

- **Date:** 2026-12-19
- **Source:** Astro L1 standard (Notion), section on native conventions
- **Related ADRs:** none

## Audit

### 2026-12-19

**Status:** Compliant

**Findings:**

| Finding                           | Files                     | Lines | Assessment |
| --------------------------------- | ------------------------- | ----- | ---------- |
| Collision check in getStaticPaths | src/pages/[...path].astro | -     | compliant  |

**Summary:** Implemented in PR 1.

**Action Required:** None.
