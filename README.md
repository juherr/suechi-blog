# Le fourre-tout de Sue

Le blog https://blog.sue-chi.fr, migré de WordPress vers [Astro](https://astro.build)
avec son thème d'origine (Spun) et ses adresses d'origine. Voir
`MIGRATION-NOTES.md` pour le détail de la migration.

## Lancer le site en local

Node.js 22.23 ou plus récent (Astro 7).

```sh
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
npm run test:unit  # Vitest : commentaires, dates, pagination
npm run build      # génère les vignettes, puis le site (échoue sans vignettes)
npm run test:thumbs  # chaque vignette générée est affichée et présente dans dist/
npm run format     # corrige la mise en forme
```

Le corpus WordPress (`src/content/`, `src/data/comments/`) n'est ni formaté
ni linté : il est gardé tel qu'exporté.

## Mise en ligne

Chaque push sur `main` construit le site et le publie sur GitHub Pages
(`.github/workflows/deploy.yml`). Réglages à faire une fois dans le dépôt :

- Settings > Pages > Source : « GitHub Actions ».
- Settings > Pages > Custom domain : le domaine de `public/CNAME`
  (`nouveau.sue-chi.fr` pour l'instant). GitHub ignore le fichier `CNAME`
  quand c'est un workflow qui publie.
- Chez l'hébergeur DNS : un enregistrement CNAME de ce domaine vers
  `juherr.github.io`.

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
  avant `.goatcounter.com`.

La recherche (Pagefind) ne demande aucun service : l'index est construit à
chaque `npm run build`.
