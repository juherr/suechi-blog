# Changelog

Changements visibles du site et de son outillage. Format
[Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).

## [Non publié]

### Ajouté

- Contrôles qualité : TypeScript strict, ESLint, Prettier, Vitest et
  `npm run verify`.
- CI unique avec job **Quality gate**, tests Playwright et axe-core,
  html-validate, OSV-Scanner, gitleaks, actionlint, zizmor, CodeQL et
  Dependabot ; déploiement seulement après validation.
- Descriptions, Open Graph et données structurées `Blog` / `BlogPosting` ;
  `robots.txt` et `noindex` selon `SITE_ENV`.
- Plans de site `/sitemap.xml` et `/wp-sitemap.xml`, contrôles de parité avec
  l'inventaire WordPress et procédure de bascule DNS.
- Décisions d'architecture (`docs/adr/`), dérogations, politique de propriété
  intellectuelle et consignes pour les agents.

### Modifié

- Polices servies par le site (API Fonts d'Astro) au lieu de Google Fonts.
- Lecteurs intégrés et Giscus chargés en différé ; cadres `http://` passés en
  HTTPS.
- Accessibilité : repères de page, lien d'évitement, focus visible,
  visionneuse en `<dialog>`, contrastes du menu et des archives légèrement
  assombris, noms des liens-photos.

### Corrigé

- Liens `http://` dans des commentaires, pages `comment-page-N` et pages au-delà
  de la fin d'une archive.

## 2026-12-19 — Migration fidèle

- Blog WordPress migré vers Astro (thème Spun, mêmes adresses, 354 articles,
  677 commentaires), recherche Pagefind, Giscus, publié sur
  nouveau.sue-chi.fr.
