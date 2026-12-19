---
title: 'Self-host the theme fonts with the Astro Fonts API'
description: 'Overlock, Quicksand and Playfair Display are served from the site through the Fonts API and @fontsource packages, latin subset only.'
type: adr
category: performance
tags:
  - fonts
  - performance
  - privacy
status: accepted
created: 2026-12-19
updated: 2026-12-19
author: Claude (agent), for Julien Herr
project: suechi-blog
technologies:
  - astro
  - fontsource
audience:
  - developers
  - maintainers
---

# ADR-0006: Self-host the theme fonts with the Astro Fonts API

## Status

Accepted

## Context

### Background and Problem Statement

The Spun theme loaded its fonts from Google Fonts. That adds a third-party request on every page, sends the visitor's IP to Google, and delayed the largest contentful paint (3,357 ms on the home page in the baseline).

### Current Limitations

1. **Third-party request**: Every visit contacted fonts.googleapis.com.
2. **Render delay**: The font CSS blocked rendering.

## Decision Drivers

### Primary Decision Drivers

1. **Visual fidelity**: Same families, weights and styles.
2. **Privacy**: No visitor data sent to a font CDN.

### Secondary Decision Drivers

1. **Performance**: Fewer origins and preloaded files.

## Considered Options

### Astro Fonts API with the local provider

**Description**: astro.config.mjs declares the four faces from @fontsource files, latin subset.

**Advantages**:

- Native Astro feature.
- Preload and fallback metrics generated.

**Disadvantages**:

- Glyphs outside latin fall back to the system font.

**Risk Assessment**:

- **Technical Risk**: Low.
- **Schedule Risk**: Low.
- **Ecosystem Risk**: Low.

### Keep Google Fonts

**Description**: No change.

**Advantages**:

- Nothing to do.

**Disadvantages**:

- Privacy and performance costs above.

**Disqualifying Factor**: The standard asks for self-hosted fonts when possible.

**Risk Assessment**:

- **Technical Risk**: Low.
- **Schedule Risk**: Low.
- **Ecosystem Risk**: Low.

## Decision

Serve Overlock 400 and 400 italic, Quicksand 300 and Playfair Display 400 italic through the Fonts API, from @fontsource packages, latin subset only.

## Consequences

### Positive

1. **Faster first paint**: Lighthouse home LCP went from 3,357 ms to 753 ms.
2. **No third-party font request**: Checked by the e2e fixtures that block external hosts.

### Negative

1. **Latin only**: Rare characters outside latin use the fallback font.

### Neutral

1. **Same look**: Screenshots before and after match.

## Decision Outcome

Lighthouse performance on the home page went from 92 to 100 in CI.

Mitigations:

- Add a subset if a post needs more glyphs.

## Related Decisions

- [PROPRIETE-INTELLECTUELLE.md](../../PROPRIETE-INTELLECTUELLE.md) - font licences

## Links

- [Astro Fonts](https://docs.astro.build/en/guides/fonts/) - Fonts API

## More Information

- **Date:** 2026-12-19
- **Source:** Astro L1 standard (Notion), native conventions
- **Related ADRs:** none

## Audit

### 2026-12-19

**Status:** Compliant

**Findings:**

| Finding           | Files            | Lines | Assessment |
| ----------------- | ---------------- | ----- | ---------- |
| Font declarations | astro.config.mjs | -     | compliant  |

**Summary:** Implemented in PR 3.

**Action Required:** None.
