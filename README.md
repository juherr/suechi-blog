# Le fourre-tout de Sue

Le blog https://blog.sue-chi.fr, migré de WordPress vers [Astro](https://astro.build)
avec son thème d'origine (Spun) et ses adresses d'origine. Voir
`MIGRATION-NOTES.md` pour le détail de la migration.

## Lancer le site en local

Node.js 26 (LTS active) et les outils de contrôle, aux versions de
`mise.toml` :

```sh
mise install
npm install
npm run dev        # http://localhost:4321
npm run build      # site complet dans dist/, avec l'index de recherche
npx astro preview  # sert dist/ (la recherche ne marche qu'après un build)
```

## Contrôles qualité

```sh
npm run verify     # les contrôles qui suivent, dans cet ordre (ni format ni audit)
npm run check      # types : astro check, TypeScript strict
npm run lint       # ESLint (astro, typescript-eslint, jsx-a11y) et Prettier
npm run check:adr  # décisions de docs/adr conformes à Structured MADR
npm run test:unit  # Vitest : commentaires, dates, pagination, liens d'images
npm run build      # génère les vignettes, puis le site (échoue sans vignettes)
npm run test:thumbs  # chaque vignette générée est affichée et présente dans dist/
npm run test:html  # html-validate sur dist/ (voir ci-dessous)
npm run test:seo   # indexation, sitemap, titres, descriptions, données structurées
npm run test:site  # liens, ancres et parité WordPress de dist/ (docs/migration/parite.md)
npm run test:e2e   # Playwright et axe (WCAG 2.2 AA), ordinateur et mobile
npm run test:lighthouse  # budgets Lighthouse sur dist/ (pas dans verify, voir docs/seo.md)
npm run audit      # npm audit, vulnérabilités hautes et critiques
npm run format     # corrige la mise en forme
```

`test:e2e` lance Chromium (`npx playwright install chromium` la première
fois). `test:html` n'accepte aucune erreur dans le HTML du thème. Il tolère
seulement les erreurs déjà présentes dans le HTML WordPress des articles et
des commentaires, listées une par une dans `tests/html-validate-known.json`
sous une empreinte « règle | message | balise visée, telle qu'écrite ».
Une erreur nouvelle fait échouer le contrôle, même si elle remplace une
erreur corrigée de la même règle sur la même page ; une erreur corrigée doit
être retirée de la liste (`node scripts/validate-html.mjs --update`). Seule
exception : un article qui laisse une balise ouverte rend invalide la suite
de sa page ; ces erreurs sont listées avec les siennes, marquées `cascade`.

La CI (`.github/workflows/ci.yml`) lance les mêmes commandes, plus
actionlint, zizmor, gitleaks et OSV-Scanner (exceptions motivées et datées
dans `osv-scanner.toml`). Le contrôle « Quality gate » ne passe que si tous
les autres passent.

Le corpus WordPress (`src/content/`, `src/data/comments/`) n'est ni formaté
ni linté : il est gardé tel qu'exporté.

## Mise en ligne

Bascule du domaine : `docs/migration/bascule-dns.md`. Redirections des
anciennes adresses : `docs/migration/redirections.md`. Contrôle de
l'hébergement en ligne : `npm run check:hosting -- https://nouveau.sue-chi.fr`.

Chaque push sur `main` est contrôlé puis, si le « Quality gate » passe,
publié sur GitHub Pages (`.github/workflows/ci.yml`). Réglages à faire une fois dans le dépôt :

- Settings > Pages > Source : « GitHub Actions ».
- Settings > Rules > Rulesets : sur `main`, exiger le contrôle
  « Quality gate » et interdire les push forcés.
- Settings > Pages > Custom domain : le domaine de `public/CNAME`
  (`nouveau.sue-chi.fr` pour l'instant). GitHub ignore le fichier `CNAME`
  quand c'est un workflow qui publie.
- Chez l'hébergeur DNS : un enregistrement CNAME de ce domaine vers
  `juherr.github.io`.

Tant que la variable `SITE_ENV` vaut `preproduction` (par défaut), chaque page
demande aux moteurs de ne pas l'indexer. À la bascule DNS vers
`blog.sue-chi.fr`, créer la variable de dépôt `SITE_ENV` = `production`
(Settings > Secrets and variables > Actions > Variables) : procédure complète
et suivi après migration dans [docs/seo.md](docs/seo.md).

## Contenu

- Articles dans `src/content/posts/`, pages dans `src/content/pages/` : en-tête
  (titre, date, catégories, étiquettes, `permalink`) puis le HTML de WordPress.
- Commentaires historiques, en lecture seule : `src/data/comments/<id>.json`.
- Images dans `public/wp-content/uploads/`, aux mêmes chemins que sur WordPress.
- Menu, liens (blogroll) et services : `src/data/site.json`.
- Thème : `src/styles/spun.css`, `src/layouts/Base.astro`, `src/components/`.

Réimporter depuis un export WordPress (Outils, puis Exporter) :

```sh
npm run import:content -- export.xml
npm run import:comments -- export.xml
node scripts/fetch-missing-images.mjs   # images manquantes, depuis l'ancien site
```

## Services optionnels (`services` dans `src/data/site.json`)

Chacun reste désactivé tant que ses réglages sont vides.

- **Giscus** (nouveaux commentaires et réactions « J'aime », dans GitHub
  Discussions) : le dépôt indiqué doit être public, avoir Discussions activé et
  l'application https://github.com/apps/giscus installée. Les valeurs `repo`,
  `repoId`, `category` et `categoryId` sont données par https://giscus.app.
- **GoatCounter** (statistiques de visite sans cookie) : code du site, la partie
  avant `.goatcounter.com`. Actif seulement sur un build `SITE_ENV=production`.

La recherche (Pagefind) ne demande aucun service : l'index est construit à
chaque `npm run build`.

## Documentation et gouvernance

- [AGENTS.md](AGENTS.md) : ce qu'un agent peut et ne peut pas faire, commandes de validation.
- [CONTRIBUTING.md](CONTRIBUTING.md) : déroulé d'une modification, vérifications manuelles d'accessibilité, réglages GitHub attendus.
- [SECURITY.md](SECURITY.md) : signaler une vulnérabilité.
- [PROPRIETE-INTELLECTUELLE.md](PROPRIETE-INTELLECTUELLE.md) : droits sur les contenus, le thème et les polices.
- [DEROGATIONS.md](DEROGATIONS.md) : écarts assumés au standard, avec leur date de revue.
- [CHANGELOG.md](CHANGELOG.md), [docs/adr/](docs/adr/) (décisions), [docs/seo.md](docs/seo.md), [docs/migration/](docs/migration/).
