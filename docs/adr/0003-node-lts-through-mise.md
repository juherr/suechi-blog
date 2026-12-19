---
title: 'Pin Node 26 LTS and the tools through mise, and keep TypeScript 6'
description: 'One mise.toml pins Node, npm and the CI tools for local runs and CI; TypeScript stays on 6 until @astrojs/check supports 7.'
type: adr
category: tooling
tags:
  - node
  - mise
  - typescript
  - ci
status: accepted
created: 2026-12-19
updated: 2026-12-19
author: Claude (agent), for Julien Herr
project: suechi-blog
technologies:
  - mise
  - node
  - typescript
audience:
  - developers
  - maintainers
---

# ADR-0003: Pin Node 26 LTS and the tools through mise, and keep TypeScript 6

## Status

Accepted

## Context

### Background and Problem Statement

The repository had a .nvmrc with Node 22.23. The standard asks for a consistent Node LTS, mise, and identical local and CI commands. On 2026-12-19 Node 26 is the Active LTS. @astrojs/check 0.9.12 declares TypeScript up to 6.

### Current Limitations

1. **Two sources of truth**: The Node version lived in .nvmrc and in the workflow.
2. **Tool drift**: actionlint, zizmor and gitleaks had no pinned version.

## Decision Drivers

### Primary Decision Drivers

1. **Reproducibility**: The same versions run on a laptop and in CI.
2. **Support window**: An Active LTS gets fixes for the longest time.

### Secondary Decision Drivers

1. **Compatibility**: astro check must keep working.

## Considered Options

### mise.toml with Node 26.15.1

**Description**: mise pins node, npm, actionlint, zizmor, gitleaks and osv-scanner; CI reads the same file.

**Advantages**:

- One file for every tool.
- engines in package.json matches.

**Disadvantages**:

- Contributors need mise or the same versions by hand.

**Risk Assessment**:

- **Technical Risk**: Low.
- **Schedule Risk**: Low.
- **Ecosystem Risk**: Low.

### Keep .nvmrc and Node 22

**Description**: No change.

**Advantages**:

- Nothing to do.

**Disadvantages**:

- Node 22 leaves maintenance earlier.
- Tools stay unpinned.

**Disqualifying Factor**: Does not meet the standard.

**Risk Assessment**:

- **Technical Risk**: Low.
- **Schedule Risk**: Low.
- **Ecosystem Risk**: Medium.

## Decision

Use mise.toml as the single source of tool versions (Node 26.15.1, npm 11.21.3 and the CI tools) and remove .nvmrc. Keep TypeScript 6.0.3, the newest version that @astrojs/check supports, and record TypeScript 7 as a dated derogation.

## Consequences

### Positive

1. **Same commands everywhere**: npm run verify runs the same way locally and in CI.

### Negative

1. **TypeScript 7 deferred**: Its faster checker is not used yet; see DEROGATIONS.md.

### Neutral

1. **Dependabot**: Dependabot raises npm and GitHub Actions updates; mise versions are bumped by hand.

## Decision Outcome

CI and local runs use Node 26.15.1; astro check reports 0 errors.

Mitigations:

- Follow-up issue to move to TypeScript 7 once @astrojs/check supports it.

## Related Decisions

- [DEROGATIONS.md](../../DEROGATIONS.md) - TypeScript 7 derogation

## Links

- [Node.js releases](https://nodejs.org/en/about/previous-releases) - LTS schedule
- [mise](https://mise.jdx.dev/) - tool version manager

## More Information

- **Date:** 2026-12-19
- **Source:** Astro L1 standard (Notion), CI/CD
- **Related ADRs:** none

## Audit

### 2026-12-19

**Status:** Compliant

**Findings:**

| Finding       | Files        | Lines | Assessment |
| ------------- | ------------ | ----- | ---------- |
| Tool versions | mise.toml    | -     | compliant  |
| Engines       | package.json | -     | compliant  |

**Summary:** Implemented in PR 2.

**Action Required:** None.
