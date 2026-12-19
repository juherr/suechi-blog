# AGENTS.md

Consignes pour les agents (et les humains) qui modifient ce dépôt : le blog
« Le fourre-tout de Sue », migré de WordPress vers Astro statique et publié
sur GitHub Pages.

## Profil L1

Ce dépôt relève du profil **Astro Site L1** : site statique, sans backend,
sans secret dans le dépôt (le seul secret Actions est la clé des empreintes des
articles protégés), sans donnée personnelle dans le dépôt. Les seuls services tiers
sont Giscus (nouveaux commentaires, sur GitHub Discussions) et, s'il est un
jour configuré, GoatCounter (`src/data/site.json`, champ `services`).

Un agent peut, sur une branche dédiée :

- modifier le code, les tests, la documentation et les scripts ;
- ouvrir une pull request et corriger la CI.

Un agent ne doit pas :

- merger, pousser sur `main` ou réécrire son historique ;
- déclencher la bascule DNS ou passer `SITE_ENV` à `production` ;
- modifier les réglages du dépôt, les environnements, les variables ou GitHub Pages ;
- désactiver, ignorer ou affaiblir un contrôle pour obtenir une CI verte ;
- ajouter un service tiers, un script externe ou un traceur sans décision de Julien ;
- modifier le texte ou les photos des articles (corpus historique) sans demande explicite ;
- **réimporter les 51 articles protégés par mot de passe** ou leurs commentaires
  (ils vivent dans un projet séparé, hors de ce dépôt) ;
- **committer l'export XML de WordPress** ou toute donnée qui en vient en dehors
  de `src/content` et `src/data/comments` : il contient les e-mails et les
  adresses IP des commentateurs.

## Commandes de validation

Toute pull request doit passer, en local comme en CI (outils installés par
`mise install`) :

```sh
npm ci
npm run verify   # check, lint, check:adr, test:unit, build, test:html, test:seo, test:site, test:canary, test:e2e
npm run audit    # vulnérabilités hautes et critiques
```

| Commande                                         | Contrôle                                                                    |
| ------------------------------------------------ | --------------------------------------------------------------------------- |
| `npm run check`                                  | Types (`astro check`, preset TypeScript strict)                             |
| `npm run lint`                                   | ESLint (astro, typescript-eslint, jsx-a11y) et Prettier                     |
| `npm run check:adr`                              | ADR de `docs/adr` conformes à Structured MADR (validateur officiel épinglé) |
| `npm run test:unit`                              | Vitest                                                                      |
| `npm run build`                                  | Vignettes, génération de `dist/`, index Pagefind                            |
| `npm run test:html`                              | html-validate, avec cliquet sur les erreurs connues du corpus               |
| `npm run test:seo`                               | Indexation, sitemap, titres, descriptions, données structurées              |
| `npm run test:site`                              | Parité avec l'inventaire WordPress, commentaires, ancres, galeries          |
| `npm run test:canary`                            | Fuite témoin : le contrôle des articles protégés la détecte (avec la clé)   |
| `npm run test:e2e`                               | Playwright et axe-core (WCAG 2.2 AA), clavier, reflow, sans JavaScript      |
| `npm run test:lighthouse`                        | Budgets Lighthouse CI                                                       |
| `actionlint`, `zizmor .github`, `gitleaks git .` | Workflows et absence de secrets                                             |

`npm run format` corrige la mise en forme (le corpus est exclu par
`.prettierignore`).

## Conventions

- Une seule route de contenu, `src/pages/[...path].astro` ; une collision
  d'adresses fait échouer le build (ADR-0001).
- Ne jamais renommer un article ni supprimer une ancre listée dans
  `tests/legacy-urls.json` : ce sont des adresses publiques.
- Le HTML des articles reste celui de WordPress (ADR-0002). Une erreur
  html-validate corrigée doit être retirée de `tests/html-validate-known.json`.
- Les images des articles restent sous `public/wp-content/uploads/`, à leurs
  adresses d'origine.
- Une redirection JavaScript n'est jamais présentée comme une redirection 301
  (ADR-0004).
- Accessibilité : objectif **WCAG 2.2 AA** ; faire les vérifications manuelles
  de `CONTRIBUTING.md` pour tout changement d'interface.
- Commentaires de code et messages de commit en anglais.

## Décisions et écarts

- Décisions d'architecture : `docs/adr/` (Structured MADR).
- Écarts assumés au standard : `DEROGATIONS.md`.
- Droits sur le code, le thème, les polices et les contenus :
  `PROPRIETE-INTELLECTUELLE.md`.
