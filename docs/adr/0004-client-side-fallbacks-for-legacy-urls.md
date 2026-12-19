---
title: 'Use client-side fallbacks for legacy URLs that GitHub Pages cannot redirect'
description: 'Old query-string and comment-page addresses are sent on with location.replace(), documented as fallbacks and never as HTTP 301s.'
type: adr
category: migration
tags:
  - redirects
  - seo
  - github-pages
status: accepted
created: 2026-12-19
updated: 2026-12-19
author: Claude (agent), for Julien Herr
project: suechi-blog
technologies:
  - github-pages
  - astro
audience:
  - developers
  - maintainers
related:
  - 0001-keep-the-catch-all-route.md
  - 0005-noindex-preproduction.md
---

# ADR-0004: Use client-side fallbacks for legacy URLs that GitHub Pages cannot redirect

## Status

Accepted

## Context

### Background and Problem Statement

WordPress links such as /?p=123, /?page_id=45, /?s=word, /?cat=6, /comment-page-1/ and pages past the end of an archive have no static file. GitHub Pages serves files only: no rewrite rules, no configurable redirects. The brief forbids presenting a JavaScript redirect or a meta refresh as an HTTP 301.

### Current Limitations

1. **No server redirects**: GitHub Pages only redirects /x to /x/.
2. **Query strings**: Static files cannot depend on a query string.

## Decision Drivers

### Primary Decision Drivers

1. **Visitors land on the right content**: Old links shared on other sites keep working for people.
2. **Honesty**: The documentation says what is and is not a 301.

### Secondary Decision Drivers

1. **No new service**: The brief allows no new external service without a decision.

## Considered Options

### Browser fallbacks in the home and 404 pages

**Description**: src/lib/legacy.ts computes the target; the home page and 404 page call location.replace().

**Advantages**:

- Works on GitHub Pages alone.
- Unit-tested.

**Disadvantages**:

- Search engines may not treat them as permanent redirects.

**Risk Assessment**:

- **Technical Risk**: Low.
- **Schedule Risk**: Low.
- **Ecosystem Risk**: Medium. Engines handle JavaScript redirects less reliably.

### A proxy or CDN with real 301s

**Description**: Put Cloudflare or another proxy in front of Pages.

**Advantages**:

- Real HTTP redirects.

**Disadvantages**:

- A new service and DNS change that Julien has not decided.

**Disqualifying Factor**: Out of scope until Julien decides; tracked as a follow-up issue.

**Risk Assessment**:

- **Technical Risk**: Low.
- **Schedule Risk**: Medium.
- **Ecosystem Risk**: Low.

## Decision

Serve every legacy path that can be a file as a real page. For the rest, use the browser fallbacks of src/lib/legacy.ts, and document them in docs/migration/redirections.md as fallbacks, not HTTP 301s.

## Consequences

### Positive

1. **No dead links for people**: The checked legacy links reach their content.

### Negative

1. **Weaker SEO signal**: Fallbacks are not 301s; a proxy remains an option.

### Neutral

1. **Visible in tests**: Playwright tests cover ?p=, ?s=, ?cat=, comment links and pages past the end.

## Decision Outcome

test:site checks 1,166 legacy URLs; the remaining 439 are absent by design and listed with their reason.

Mitigations:

- Follow-up issue on real 301s through a proxy if Julien chooses one.

## Related Decisions

- [ADR-0001](0001-keep-the-catch-all-route.md) - paths that are served as real pages
- [ADR-0005](0005-noindex-preproduction.md) - indexing at cutover

## Links

- [GitHub Pages custom 404](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-custom-404-page-for-your-github-pages-site) - the only hook for unknown paths

## More Information

- **Date:** 2026-12-19
- **Source:** Astro L1 standard (Notion), migration validation
- **Related ADRs:** 0001-keep-the-catch-all-route.md, 0005-noindex-preproduction.md

## Audit

### 2026-12-19

**Status:** Compliant

**Findings:**

| Finding        | Files                          | Lines | Assessment |
| -------------- | ------------------------------ | ----- | ---------- |
| Fallback logic | src/lib/legacy.ts              | -     | compliant  |
| Documentation  | docs/migration/redirections.md | -     | compliant  |

**Summary:** Implemented in PR 4.

**Action Required:** None.
