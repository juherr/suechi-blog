---
title: 'Keep the imported HTML corpus unchanged and ratchet its validation errors'
description: 'The post bodies keep the HTML written by WordPress; html-validate errors are frozen in a known-errors file that may only shrink.'
type: adr
category: quality
tags:
  - html
  - validation
  - migration
status: accepted
created: 2026-12-19
updated: 2026-12-19
author: Claude (agent), for Julien Herr
project: suechi-blog
technologies:
  - html-validate
  - astro
audience:
  - developers
  - maintainers
related:
  - 0001-keep-the-catch-all-route.md
---

# ADR-0002: Keep the imported HTML corpus unchanged and ratchet its validation errors

## Status

Accepted

## Context

### Background and Problem Statement

The 354 posts were imported from the WordPress export as Markdown files holding WordPress HTML. The standard asks for html-validate on the built site and forbids both reformatting the historical corpus and disabling rules globally to get a green CI. The first html-validate run found 1,443 errors in 245 pages, all inside post bodies.

### Current Limitations

1. **Old markup**: WordPress and Dotclear wrote obsolete attributes and nesting that the validator rejects.
2. **Editorial fidelity**: Rewriting the bodies by script risks changing what readers see.

## Decision Drivers

### Primary Decision Drivers

1. **Editorial fidelity**: The published text and layout must not change.
2. **Honest gates**: Rules stay on; existing errors are visible and cannot grow.

### Secondary Decision Drivers

1. **Review effort**: A corpus cleanup is better reviewed in its own PR.

## Considered Options

### Ratchet the known errors

**Description**: scripts/validate-html.mjs runs html-validate on dist and compares the result with tests/html-validate-known.json; a new error fails, a fixed one must be removed from the file.

**Advantages**:

- New markup is fully validated.
- No rule is disabled for the theme code.

**Disadvantages**:

- 1,443 known errors remain until a cleanup.

**Risk Assessment**:

- **Technical Risk**: Low.
- **Schedule Risk**: Low.
- **Ecosystem Risk**: Low.

### Fix the corpus now

**Description**: Rewrite the post HTML so that html-validate passes.

**Advantages**:

- Clean validator output.

**Disadvantages**:

- Large diff over 354 posts, hard to review.
- Visual changes are likely.

**Disqualifying Factor**: The brief forbids reformatting the historical corpus in this work.

**Risk Assessment**:

- **Technical Risk**: Medium.
- **Schedule Risk**: High.
- **Ecosystem Risk**: Low.

### Disable the failing rules

**Description**: Turn off every rule that the corpus breaks.

**Advantages**:

- Green at once.

**Disadvantages**:

- New code would not be checked either.

**Disqualifying Factor**: The brief forbids disabling rules globally to get a green CI.

**Risk Assessment**:

- **Technical Risk**: High.
- **Schedule Risk**: Low.
- **Ecosystem Risk**: Low.

## Decision

Keep the corpus as imported. Validate the whole built site with html-validate and freeze the existing errors per page in tests/html-validate-known.json. Only three rules are off for everything (no-inline-style, void-style, long-title), each with a reason in .htmlvalidate.mjs.

## Consequences

### Positive

1. **New markup is clean**: Theme and component HTML is validated without exception.
2. **Progress is measurable**: The known-errors file can only shrink.

### Negative

1. **Known debt**: 1,443 errors stay in post bodies; a follow-up issue tracks the cleanup.

### Neutral

1. **Prettier skips the corpus**: src/content and src/data/comments are in .prettierignore.

## Decision Outcome

npm run test:html passes and fails as soon as a page gains an error.

Mitigations:

- Follow-up issue for a reviewed corpus cleanup, one category of error at a time.

## Related Decisions

- [ADR-0001](0001-keep-the-catch-all-route.md) - the route that renders the corpus

## Links

- [html-validate](https://html-validate.org/) - validator used on dist

## More Information

- **Date:** 2026-12-19
- **Source:** Astro L1 standard (Notion), quality gates
- **Related ADRs:** 0001-keep-the-catch-all-route.md

## Audit

### 2026-12-19

**Status:** Compliant

**Findings:**

| Finding        | Files                          | Lines | Assessment |
| -------------- | ------------------------------ | ----- | ---------- |
| Ratchet script | scripts/validate-html.mjs      | -     | compliant  |
| Known errors   | tests/html-validate-known.json | -     | compliant  |

**Summary:** Implemented in PR 2.

**Action Required:** None.
