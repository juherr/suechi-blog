---
title: 'Show the comment history read-only and take new comments with Giscus'
description: 'The 677 WordPress comments are rendered from JSON without personal data; new comments go to GitHub Discussions through Giscus, loaded lazily.'
type: adr
category: architecture
tags:
  - comments
  - privacy
  - giscus
status: accepted
created: 2026-12-19
updated: 2026-12-19
author: Claude (agent), for Julien Herr
project: suechi-blog
technologies:
  - giscus
  - astro
audience:
  - developers
  - maintainers
---

# ADR-0007: Show the comment history read-only and take new comments with Giscus

## Status

Accepted

## Context

### Background and Problem Statement

Julien wants to keep the comment history and to allow new comments on a static site. The WordPress export holds commenters' emails and IP addresses, which must never reach the repository.

### Current Limitations

1. **No server**: GitHub Pages cannot store new comments.
2. **Personal data**: The export holds emails and IPs.

## Decision Drivers

### Primary Decision Drivers

1. **Keep the history**: Every published comment stays visible under its post with its anchor.
2. **No personal data**: Only name, date, text and replies are kept.

### Secondary Decision Drivers

1. **No new paid service**: Giscus uses the public repository's Discussions.

## Considered Options

### Static history plus Giscus

**Description**: scripts/extract-comments.mjs writes src/data/comments/<wpId>.json without emails or IPs; Giscus is loaded when the visitor reaches it.

**Advantages**:

- History and anchors preserved.
- Free, no own server.

**Disadvantages**:

- New commenters need a GitHub account.

**Risk Assessment**:

- **Technical Risk**: Low.
- **Schedule Risk**: Low.
- **Ecosystem Risk**: Medium. Depends on giscus.app.

### History only

**Description**: No new comments.

**Advantages**:

- No external service.

**Disadvantages**:

- Julien asked for new comments.

**Disqualifying Factor**: Does not match Julien's choice.

**Risk Assessment**:

- **Technical Risk**: Low.
- **Schedule Risk**: Low.
- **Ecosystem Risk**: Low.

## Decision

Render the 677 historical comments from src/data/comments as static HTML with their #comment-N anchors, and load Giscus (GitHub Discussions, Announcements category) lazily for new ones. The XML export is never committed.

## Consequences

### Positive

1. **History kept**: test:site checks all 677 comments and their anchors.
2. **No personal data**: The JSON files hold no email or IP.

### Negative

1. **GitHub account needed**: Readers without one can only read.

### Neutral

1. **Lazy loading**: Giscus does not load until it is near the viewport.

## Decision Outcome

All historical comments are reachable by their anchors; Giscus works on nouveau.sue-chi.fr.

Mitigations:

- gitleaks and the extract script keep personal data out of the repository.

## Related Decisions

- [MIGRATION-NOTES.md](../../MIGRATION-NOTES.md) - import of the comments

## Links

- [Giscus](https://giscus.app/) - comments on GitHub Discussions

## More Information

- **Date:** 2026-12-19
- **Source:** Julien's decisions of 2026-12-19, project notes
- **Related ADRs:** none

## Audit

### 2026-12-19

**Status:** Compliant

**Findings:**

| Finding      | Files                        | Lines | Assessment |
| ------------ | ---------------------------- | ----- | ---------- |
| Comment data | src/data/comments/           | -     | compliant  |
| Extraction   | scripts/extract-comments.mjs | -     | compliant  |

**Summary:** Implemented during the migration and checked in PR 4.

**Action Required:** None.
