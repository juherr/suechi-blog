# Dérogations

Écarts assumés au standard Astro Site L1, avec leur justification, les mesures
qui compensent et la date de revue. Chaque dérogation est revue à sa date, ou
plus tôt si le périmètre du site change (backend, service tiers, données
utilisateur).

## D1 — TypeScript 6 au lieu de TypeScript 7

- **Écart** : le dépôt reste sur TypeScript 6.0.3.
- **Justification** : `@astrojs/check` 0.9.12, qui fait tourner `astro check`,
  ne prend en charge que TypeScript jusqu'à la version 6.
- **Mesures compensatoires** : preset `astro/tsconfigs/strict`, `astro check`
  et typescript-eslint bloquants en CI.
- **Revue** : 2027-03-19, ou dès qu'une version de `@astrojs/check` accepte
  TypeScript 7 (Dependabot la proposera).

## D2 — Erreurs html-validate connues dans le corpus historique

- **Écart** : 1 440 erreurs html-validate (1 443 au départ) dans 245 pages, toutes dans le HTML
  des articles importés de WordPress.
- **Justification** : la consigne interdit de reformater le corpus dans ce
  chantier (ADR-0002).
- **Mesures compensatoires** : cliquet `tests/html-validate-known.json` ; toute
  nouvelle erreur fait échouer la CI. Seules trois règles sont coupées pour
  tout le site, chacune justifiée dans `.htmlvalidate.mjs`.
- **Revue** : 2027-06-19, avec l'issue de nettoyage du corpus.

## D3 — Avis `css-what` (gravité modérée) ignoré

- **Écart** : OSV-Scanner ignore les avis `css-what` (`osv-scanner.toml`).
- **Justification** : dépendance de `svgo` par Astro, utilisée seulement au
  build sur des fichiers du dépôt ; la seule correction proposée revient à
  Astro 5.
- **Mesures compensatoires** : `npm audit --audit-level=high` reste bloquant ;
  Dependabot.
- **Revue** : 2027-03-19 (date d'expiration dans `osv-scanner.toml`).

## D4 — Redirections côté navigateur, pas de 301

- **Écart** : les anciennes adresses à paramètres (`?p=`, `?s=`, `?cat=`…) et
  les pages de commentaires sont redirigées par JavaScript.
- **Justification** : GitHub Pages ne permet aucune redirection configurable
  (ADR-0004).
- **Mesures compensatoires** : tests Playwright de chaque cas, documentation
  `docs/migration/redirections.md`, qui ne les présente pas comme des 301.
- **Revue** : à la bascule DNS (choix éventuel d'un proxy).

## D5 — Pas de `BreadcrumbList`

- **Écart** : les données structurées décrivent `Blog` et `BlogPosting`, pas
  de fil d'Ariane.
- **Justification** : le thème n'affiche pas de fil d'Ariane ; des données
  structurées doivent décrire ce que la page montre.
- **Revue** : si un fil d'Ariane visible est ajouté.

## D6 — Pas de couverture de code publiée (Codecov)

- **Écart** : Vitest tourne en CI sans rapport de couverture envoyé à un
  service.
- **Justification** : pas de nouveau service externe sans décision ; la
  logique testée est petite (`src/lib`).
- **Mesures compensatoires** : tests unitaires de `src/lib`, tests de parité
  et de bout en bout sur le site construit.
- **Revue** : 2027-06-19.

## D7 — Pas de REUSE, pas de code de conduite

- **Écart** : pas d'en-têtes SPDX par fichier ni de `CODE_OF_CONDUCT.md`.
- **Justification** : le dépôt n'est pas un projet open source et n'attend pas
  de contributions extérieures ; les droits sont décrits dans
  `PROPRIETE-INTELLECTUELLE.md`.
- **Revue** : si une licence libre est choisie pour le code.

## D8 — Protection de `main` non vérifiée par le code

- **Écart** : le ruleset de `main` et la règle de l'environnement
  `github-pages` sont des réglages GitHub qu'un agent ne peut pas poser.
- **Justification** : réglages réservés à Julien (`AGENTS.md`).
- **Mesures compensatoires** : déploiement seulement après le job
  **Quality gate** ; réglages attendus listés dans `CONTRIBUTING.md`.
- **Revue** : levée dès que Julien a posé les réglages.
