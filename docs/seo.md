# Référencement, performances et services tiers

Ce document décrit ce que le site dit aux moteurs de recherche, comment il
est mesuré, et la marche à suivre au moment de la bascule DNS puis dans les
semaines qui suivent. Les règles sont dans le code et vérifiées à chaque
build : ce texte explique les choix, il ne les remplace pas.

| Où                                      | Quoi                                                      |
| --------------------------------------- | --------------------------------------------------------- |
| `src/lib/seo.ts`                        | politique d'indexation, robots.txt, descriptions, titres  |
| `src/layouts/Base.astro`                | balises `<head>` : robots, canonical, Open Graph, JSON-LD |
| `astro.config.mjs`                      | `SITE_ENV`, filtre du sitemap, polices                    |
| `scripts/check-seo.mjs` (`test:seo`)    | contrôle du site construit                                |
| `lighthouserc.json` (`test:lighthouse`) | budgets de performance                                    |
| `.github/workflows/live-check.yml`      | mesure informative du site déployé                        |

## Préproduction et production : `SITE_ENV`

Le site est d'abord publié sur `nouveau.sue-chi.fr`, alors que l'adresse de
référence reste `blog.sue-chi.fr`. Pour que la préproduction n'entre pas
dans les résultats de recherche (et ne fasse pas concurrence à l'ancien
blog), chaque build dépend de la variable `SITE_ENV` :

| `SITE_ENV`                          | `<meta name="robots">`                                  | `robots.txt`                | GoatCounter          |
| ----------------------------------- | ------------------------------------------------------- | --------------------------- | -------------------- |
| absente ou `preproduction` (défaut) | `noindex` sur **toutes** les pages                      | tout autorisé, sans sitemap | jamais chargé        |
| `production`                        | `noindex, follow` sur les pages exclues (voir plus bas) | tout autorisé + `Sitemap:`  | si un code est réglé |

- Une valeur inconnue (`prod`, `Production`…) fait échouer le build : pas
  d'indexation par erreur.
- `robots.txt` n'interdit rien, même en préproduction : un robot doit pouvoir
  lire une page pour voir son `noindex`. Une page bloquée par `robots.txt`
  peut au contraire apparaître dans Google, sans description.
- Les liens canoniques, le sitemap et le flux RSS pointent toujours vers
  `https://blog.sue-chi.fr` : la préproduction annonce elle-même que la page
  de référence est l'ancienne adresse. Cette origine est écrite une seule
  fois, `SITE_ORIGIN` dans `src/lib/seo.ts` (utilisée par `astro.config.mjs`
  et `test:seo`) ; `test:seo` la compare à un nom d'hôte attendu écrit à part,
  pour qu'une faute de frappe ne passe pas.
- Le sitemap n'est **annoncé** qu'en production : ni ligne `Sitemap:` dans
  `robots.txt`, ni `<link rel="sitemap">` dans les pages d'un build de
  préproduction. Le fichier `sitemap-index.xml` est quand même construit,
  pour que `test:seo` vérifie son contenu dans les deux modes ; sans annonce
  et avec `noindex` partout, il ne fait rien indexer.
- Le flux RSS (`/rss.xml`, et sa copie `/feed/`) est du XML : il ne peut pas
  porter de balise `noindex` et n'est pas couvert par le contrôle des pages
  HTML. Ses liens pointent vers `blog.sue-chi.fr`, jamais vers la
  préproduction.
- `SITE_ENV` dit comment le build a été fait, pas quel nom d'hôte le sert.
  Une préproduction encore joignable après la bascule servirait donc des
  pages indexables : la procédure de bascule (plus bas) fait disparaître
  `nouveau.sue-chi.fr` et le vérifie.
- En CI, le job « quality » (dont le site est publié) construit avec
  `SITE_ENV = ${{ vars.SITE_ENV || 'preproduction' }}`. Le job « lighthouse »
  construit en `production` pour mesurer le site tel que Google le verra ;
  ce build-là n'est jamais publié.

En local : `npm run build` donne la préproduction,
`SITE_ENV=production npm run build` la production. `npm run test:seo` lit la
même variable : lancer les deux commandes avec la même valeur.

## Politique d'indexation

Décision (revue de Julien sur la PR #11) : **garder la politique de
WordPress** tant qu'aucune donnée ne justifie d'en changer. WordPress (sans
extension SEO, seulement Jetpack) laissait indexer toutes ses archives et
n'excluait que ses résultats de recherche ; la migration fidèle (avant cette
PR) n'avait aucune balise robots. Toutes les pages restent accessibles et
leurs liens suivis (`follow`).

| Pages                                                   | Indexées | Pourquoi                                                           |
| ------------------------------------------------------- | -------- | ------------------------------------------------------------------ |
| Articles (354) et pages (3)                             | oui      | le contenu du blog                                                 |
| Accueil et `/page/N/`                                   | oui      | chaque page a sa propre liste et son canonical vers elle-même      |
| Catégories, étiquettes et leurs pages `/page/N/`        | oui      | points d'entrée par thème (Kenya, Australie…), comme sur WordPress |
| Projet photo 2012, 2013, 2014                           | oui      | entrées du menu                                                    |
| Archives par date `/2013/`, `/2013/04/`, `/2013/04/14/` | oui      | indexées sur WordPress ; à revoir avec les données (ci-dessous)    |
| Archive de l'auteur `/author/sue/`                      | oui      | indexée sur WordPress ; à revoir avec les données                  |
| Recherche `/search/`                                    | non      | WordPress l'excluait aussi ; page vide pour un robot               |
| Page 404, copie du flux à `/feed/`                      | non      | pas des pages de contenu                                           |

Résultat : 1 171 pages indexables sur 1 173, toutes dans le sitemap.

**Élagage éventuel, plus tard et à part.** Les archives par date, l'archive
de l'auteur et les étiquettes à un seul article recopient d'autres pages.
Les retirer de l'index est un changement de référencement, pas un nettoyage
technique : il ne se fera qu'avec des preuves, dans une PR séparée. Avant la
bascule, exporter de la Search Console de l'ancien blog (Performances >
Pages, 16 mois) les pages d'atterrissage avec leurs clics et impressions.
Une famille de pages qui n'apporte aucune visite pourra alors passer en
`noindex, follow` (règle `NOT_INDEXED` de `src/lib/seo.ts`), en suivant
l'effet sur 28 jours.

## Titres et descriptions

- Titre : « titre de la page | Le fourre-tout de Sue », unique sur tout le
  site (`uniqueTitles`). Quand deux pages se ressemblent, l'article garde son
  titre et l'autre est précisée : trois articles « Miam ! » reçoivent leur
  date, l'étiquette « Douceur » devient « Douceur (étiquette) », l'archive
  « Projet photo 2014 » devient « Projet photo 2014 (articles) » à côté de la
  page du même nom. Le titre affiché dans la page ne change pas.
- Description d'un article : son extrait WordPress, sinon le début de son
  texte (160 caractères, coupé à un mot), sinon, pour les pages qui n'ont
  que des photos (38 articles et la page « Projet photo 2014 »), une phrase
  factuelle : « « Paon du jour », publié le
  15 avril 2014 sur Le fourre-tout de Sue. ». Aucun texte n'est inventé.
- Description d'une archive : une phrase qui dit ce qu'elle liste
  (« Articles avec l'étiquette « Kenya » sur le blog de Sue. »), suivie du
  numéro de page au-delà de la première.
- **Description du site, à valider par Julien** (`description` dans
  `src/data/site.json`, utilisée sur l'accueil et dans le flux RSS) :
  « Le blog de Sue, de 2008 à 2014 : carnets de voyage (Australie, Kenya,
  Égypte, Rajasthan, Bretagne), projets photo et petites histoires du
  quotidien. » Elle reprend les dates du premier et du dernier article, les
  voyages de la page « Les voyages », les projets photo du menu et la
  catégorie « Sue se la raconte ».

## Partage et données structurées

- Open Graph sur chaque page : `og:type` (`article` pour un article,
  `website` sinon), `og:url` = canonical, `og:title`, `og:description`,
  `og:locale`, et `article:published_time` sur les articles.
- `og:image` : l'image mise en avant de l'article, sinon sa vignette ronde de
  la grille (360 × 360, découpée dans une de ses photos), en URL absolue.
  22 articles sans aucune photo n'en ont pas. `twitter:card` vaut
  `summary_large_image` avec une image mise en avant, `summary` sinon.
- JSON-LD : `Blog` sur l'accueil, `BlogPosting` sur chaque article (titre,
  description, dates de publication et de modification, autrice « Sue »,
  image, URL, langue). Rien d'autre n'est déclaré : ni éditeur, ni logo, ni
  note, qui n'existent pas sur le site. Pas de `BreadcrumbList` : le site
  n'affiche pas de fil d'Ariane, et des données structurées doivent décrire ce
  que la page montre.

## Ce que vérifie `npm run test:seo`

Sur `dist/`, pour le `SITE_ENV` du build : la balise robots de chaque page
suit la politique ; un seul titre et une seule description, uniques ; un
canonical vers la page elle-même ; `og:url` = canonical, `og:description` =
description, `og:image` absolue et présente dans le build ; JSON-LD valide,
avec un objet `Blog` sur l'accueil (nom, adresse, autrice) et exactement un
`BlogPosting` complet par article (titre, dates ISO 8601 dont la
modification n'est pas antérieure à la publication, `url` et
`mainEntityOfPage` = canonical, autrice, rattachement au `Blog`) ; le sitemap
liste exactement les pages indexables, chacune une fois ; il n'est annoncé
(`robots.txt` et `<link rel="sitemap">`) qu'en production ;
`robots.txt` correspond à l'environnement ; l'origine du site est bien
`https://blog.sue-chi.fr` ; chaque article du flux RSS est une
page indexable ; `/feed/` est identique à `/rss.xml`. Le contrôle tourne dans
`npm run verify` et dans les jobs CI « quality » (préproduction) et
« lighthouse » (production).

## Performances

### Mesures avant / après

Lighthouse 13, mobile, réseau et processeur simulés, médiane de 3 passages,
sur le même conteneur. Avant : tête de la PR 2 (polices Google). Après : cette
branche construite en `production`. Gravatar, Giscus et GoatCounter bloqués.

| Page                               | Perf. avant → après | SEO avant → après | FCP (ms)   | LCP (ms)    | CLS           | Poids (Ko)  |
| ---------------------------------- | ------------------- | ----------------- | ---------- | ----------- | ------------- | ----------- |
| Accueil                            | 92 → 100            | 92 → 100          | 1459 → 753 | 3357 → 753  | 0 → 0         | 812 → 795   |
| Article Melbourne                  | 100 → 100           | 100 → 100         | 1449 → 756 | 1449 → 756  | 0,010 → 0,007 | 1728 → 1711 |
| Article Projet photo 52 #11 (Bleu) | 91 → 94             | 100 → 100         | 1452 → 756 | 2484 → 2481 | 0,147 → 0,119 | 504 → 487   |
| Étiquette projet photo 52          | 93 → 100            | 92 → 100          | 1454 → 755 | 3204 → 1430 | 0 → 0         | 741 → 724   |
| Les voyages                        | 95 → 96             | 100 → 100         | 1455 → 754 | 2853 → 2704 | 0,002 → 0,002 | 676 → 659   |
| Recherche « australie »            | 76 → 79             | 92 → 69 (\*)      | 1446 → 755 | 3803 → 3682 | 0,245 → 0,224 | 1049 → 1032 |

Accessibilité (98 à 100) et bonnes pratiques (96) ne bougent pas.
(\*) La recherche est volontairement `noindex` en production : Lighthouse le
compte comme un défaut SEO. Ce n'en est pas un, et le budget SEO ne
s'applique pas à cette page.

Ce qui a changé : les polices ne viennent plus de Google (une connexion à
deux domaines en moins avant le premier affichage) et les trois premières
vignettes de la grille ne sont plus chargées en différé (la première avec
`fetchpriority="high"`) : c'est l'élément LCP de l'accueil et des archives.

### Budgets (`lighthouserc.json`)

Les budgets portent sur des mesures, pas sur la note globale : FCP ≤ 1,5 s,
TBT ≤ 200 ms, accessibilité et bonnes pratiques ≥ 95, SEO ≥ 95 (sauf la
recherche), puis par page un LCP, un CLS et un poids maximum, fixés à environ
10 à 15 % au-dessus des mesures « après ». Une régression fait échouer le job
« lighthouse », donc le « Quality gate ». Les rapports restent dans les
artefacts du job (7 jours) : rien n'est envoyé sur un serveur Lighthouse
public. En local : `npm run build && npm run test:lighthouse` (Chrome ou
Chromium requis, `CHROME_PATH` pour en désigner un).

Ces budgets sont une mesure de laboratoire, reproductible : les services
tiers (Gravatar, Giscus, GoatCounter) y sont bloqués. Le workflow
**Live check** (`.github/workflows/live-check.yml`, `lighthouserc.live.json`)
mesure en plus le site déployé, services compris, chaque lundi et à la
demande (Actions > Live check > Run workflow, avec l'adresse à mesurer). Il
n'émet que des avertissements et ne bloque ni merge ni déploiement : il sert
à confirmer les gains annoncés une fois en ligne. Le chargement différé de
Giscus se vérifie en plus à la main après chaque déploiement qui le touche :
ouvrir un article, constater qu'aucune requête vers giscus.app ne part avant
l'ouverture des commentaires, puis que le fil s'affiche.

Décalages de mise en page (CLS) corrigés ensuite (issue #13), budgets
ramenés à 0,05 :

- Recherche : 0,22 → 0 sur la page mesurée (« australie », 21 résultats).
  Les résultats s'inséraient au-dessus du message d'état et du pied de page,
  qui descendaient. Le message d'état (compteur, « Recherche… », aucun
  résultat, erreur) est maintenant au-dessus de la grille, avec la place de
  deux lignes. Pendant la recherche seulement, la grille garde un écran de
  place (classe `is-searching`, posée avant le premier affichage), rendue dès
  que les résultats sont affichés. Limite connue, mesurée en local avec
  ralentissement : quand il y a 0 à 3 résultats, le pied de page remonte en
  rendant cette place (CLS 0,08 sur ordinateur, 0,14 à 0,20 sur mobile). Le
  garder hors de l'écran demanderait un grand espace vide permanent.
- Article « Bleu » : 0,12 → 0. La cause n'était pas les images (elles ont
  leurs dimensions) mais la police du texte, Overlock, qui remplaçait la
  police de secours après le premier affichage et déplaçait les paragraphes.
  Les articles préchargent désormais Overlock normal (11 Ko).

### Polices

Overlock, Quicksand et Playfair Display sont sous licence SIL Open Font
License 1.1 (fichiers `LICENSE` des paquets `@fontsource/*`), qui autorise à
les redistribuer avec le site. Elles sont servies par le site, via l'API
Fonts d'Astro et le fournisseur `local`, depuis les paquets npm figés par
`package-lock.json` : aucune requête vers Google, ni à la visite ni au build.

- L'API Fonts a été préférée à un `@font-face` écrit à la main : elle donne
  des noms de fichiers versionnés et des polices de repli ajustées aux
  mesures de chaque police, qui limitent le décalage au chargement.
  Exception : depuis Astro 7.4.14, une face italique n'a plus de repli
  ajusté, et Playfair Display n'a que sa 400 italique. Son repli (Times New
  Roman aux mesures d'Astro 7.4) est écrit à la main dans
  `src/styles/spun.css`, dans `--font-title`. Les
  fournisseurs `fontsource` et `npm` d'Astro ont été écartés : le premier
  télécharge au build depuis un CDN, le second échoue sur les fichiers locaux
  (Astro 7.4).
- Seules les faces réellement affichées sont gardées, relevées dans Chromium
  sur 74 pages de tous les types : Overlock 400 droit et italique,
  Quicksand 300, Playfair Display 400 italique. Google servait aussi
  Playfair 400 droit, 700 et 700 italique, qu'aucun style n'utilise.
- Seul le sous-ensemble « latin » est servi : aucun caractère des articles
  ni des commentaires n'en sort (les émojis et les flèches viennent des
  polices du système, comme avant).
- Préchargées : Playfair Display (titre du site) et Quicksand (texte), sur
  toutes les pages au premier écran. Overlock (menu, boutons) ne l'est pas.
- Captures avant / après (22 vues, ordinateur et mobile) identiques au pixel
  près, sauf l'article de Melbourne où seules diffèrent des photos de galerie
  encore en cours de chargement (chargement différé).

### Images

- Les images des articles restent dans `public/wp-content/uploads/`, aux
  adresses de WordPress : des liens extérieurs et les moteurs d'images y
  pointent. Les passer par `astro:assets` changerait ces adresses ; la norme
  le prévoit pour les images de composants, pas pour un corpus hérité.
- Les vignettes rondes (`scripts/make-thumbs.mjs`) : sharp, 360 × 360, JPEG
  qualité 80, depuis l'original plutôt que la copie redimensionnée de
  WordPress. Reproductibles octet pour octet avec la même version de sharp.
  Le cache local (`.cache/thumbs-sources.txt`) refait une vignette quand
  l'image source change de chemin, de taille ou de date de modification (une
  photo retouchée sous le même nom), et refait toutes les vignettes quand le
  script ou la version de sharp ou de libvips change. Limite : une image
  remplacée par une autre de même taille et de même date de modification
  passerait inaperçue (un hash du contenu le verrait, au prix de relire
  toutes les images à chaque build) ; `rm -rf public/thumbs .cache` refait
  tout. La CI part de zéro à chaque build (environ 5 s).
- Les vignettes ont leurs dimensions (`width`/`height`), les images des
  articles celles écrites par WordPress. Aucun texte alternatif n'est ajouté
  aux photos : seuls les liens qui n'ont qu'une image reçoivent un nom
  (« Agrandir la photo », ou le titre du lien).
- Lecteurs intégrés (3 articles, YouTube et Deezer) : chargés en HTTPS au
  rendu (un navigateur bloque un cadre `http://` dans une page `https://`),
  en différé, et nommés d'après leur service (« Vidéo YouTube »,
  « Lecteur Deezer »). La vidéo YouTube passe par `youtube-nocookie.com`.
  Le fichier Markdown garde le HTML d'origine. Le
  fonctionnement de l'ancien lecteur Deezer (`/plugins/player`) n'a pas pu
  être vérifié d'ici : à contrôler sur la préproduction.

### Styles

`src/styles/spun.css` (16 Ko, 4 Ko compressé) reste une feuille globale. Le
gros des règles habille le HTML WordPress injecté avec `set:html`, que les
styles à portée de composant d'Astro n'atteignent pas. Les seules parties
propres à un composant (visionneuse, partage, défilement infini) sont
reprises par les règles responsives et « sans JavaScript » de la même
feuille, et la visionneuse crée ses éléments en JavaScript, sans l'attribut
de portée. Les déplacer changerait la spécificité sans gain mesurable : non
fait.

## Services tiers et vie privée

- **Giscus** (commentaires) : désactivé dès qu'un de ses quatre réglages est
  vide dans `src/data/site.json`. Le petit script de giscus.app est chargé
  sur chaque article ; le cadre des commentaires, qui interroge GitHub, ne
  l'est qu'à l'ouverture des commentaires (`data-loading="lazy"`). En
  contrepartie, le compteur rond n'additionne les commentaires Giscus qu'une
  fois les commentaires ouverts. Aucun secret : les identifiants de la
  configuration sont publics par nature.
- **GoatCounter** (statistiques sans cookie) : désactivé tant que son code
  est vide, et jamais chargé hors `SITE_ENV=production`. Aucun code n'est
  réglé aujourd'hui.
- **Gravatar** : les avatars des anciens commentaires sont chargés depuis
  secure.gravatar.com (en différé), ce qui transmet à Gravatar l'adresse IP
  du lecteur et la page lue. **YouTube et Deezer** : leurs lecteurs ne se
  chargent qu'en arrivant à l'écran. La vidéo YouTube passe par
  `youtube-nocookie.com`, le mode de confidentialité renforcée de YouTube :
  il réduit le suivi avant la lecture, mais le lecteur reste chargé depuis
  les serveurs de Google, qui reçoivent donc des requêtes (adresse IP, page)
  dès son affichage. Le lecteur Deezer dépose ses propres traceurs dès son
  chargement.
- Si GoatCounter est activé, ou si une page « vie privée » est publiée, elle
  doit citer ces quatre services.

## Bascule DNS vers `blog.sue-chi.fr`

À faire seulement après validation explicite de Julien, dans cet ordre :

1. Vérifier sur la préproduction que tout est prêt (pages, commentaires,
   recherche) et que le « Quality gate » de `main` est vert.
2. Dans une PR : `public/CNAME` = `blog.sue-chi.fr`.
3. Créer la variable de dépôt `SITE_ENV` = `production` (Settings > Secrets
   and variables > Actions > Variables), puis merger la PR : le site publié
   devient indexable, son `robots.txt` annonce le sitemap.
4. Settings > Pages > Custom domain : `blog.sue-chi.fr`, puis cocher
   « Enforce HTTPS » dès que le certificat est émis.
5. Chez l'hébergeur DNS : `blog.sue-chi.fr` en CNAME vers `juherr.github.io`.
   GitHub Pages ne sert qu'un domaine personnalisé par site : une fois le
   domaine changé, `nouveau.sue-chi.fr` ne sert plus le blog. Supprimer son
   enregistrement DNS (ou, s'il passe par Cloudflare, le rediriger en 301 vers
   `https://blog.sue-chi.fr`, chemin conservé). Ne jamais le faire servir par
   une autre copie du site.
6. Contrôler en ligne, sur le domaine final (pas sur `dist/`) :
   `https://blog.sue-chi.fr/robots.txt` contient la ligne `Sitemap:` ; une
   page d'article n'a pas de `<meta name="robots">`, son canonical et son
   `og:url` sont sur `https://blog.sue-chi.fr` ; `/search/` a
   `noindex, follow` ; `/rss.xml` répond 200 et ses liens sont sur
   `blog.sue-chi.fr`.
7. Contrôler que la préproduction a disparu :
   `curl -sI https://nouveau.sue-chi.fr/` doit répondre une erreur (nom
   inconnu, ou 404 de GitHub Pages) ou une 301 vers `https://blog.sue-chi.fr/`,
   jamais 200 avec une page du blog. Refaire ce contrôle une semaine après
   (caches DNS).

Les adresses des articles, pages, catégories et étiquettes sont celles de
WordPress : aucune redirection n'est nécessaire. Les anciennes adresses
`/?p=123`, `/?page_id=45` et `/?s=mot` sont redirigées par l'accueil, en
JavaScript, donc invisibles pour un robot : elles ne servaient qu'aux liens
courts.

## Après la migration : Search Console

1. **Propriété** : dans Google Search Console, ajouter une propriété de type
   « Domaine » pour `sue-chi.fr` (ou « Préfixe d'URL » pour
   `https://blog.sue-chi.fr/`). Google donne un enregistrement TXT à créer
   chez l'hébergeur DNS ; aucun fichier ni balise de vérification n'est à
   ajouter au site. Si la propriété existait déjà pour l'ancien blog, la
   garder : son historique sert de point de comparaison.
2. **Sitemap** : Indexation > Sitemaps, soumettre
   `https://blog.sue-chi.fr/sitemap-index.xml`, puis vérifier « Réussite » et
   le nombre d'URL découvertes (1 171 aujourd'hui).
3. **Inspection d'URL** : inspecter l'accueil, un article, une étiquette et
   une archive par date. Attendu : les quatre « indexables », canonical
   choisi par Google = canonical déclaré. Demander l'indexation de l'accueil et de quelques articles
   importants.
4. **Pages (indexation)**, chaque semaine le premier mois : surveiller « Page
   en double sans URL canonique sélectionnée par l'utilisateur », « Introuvable
   (404) » (une ancienne adresse WordPress oubliée : la comparer à la liste de
   la migration) et « Explorée, actuellement non indexée ». Les exclusions par
   `noindex` ne sont attendues que pour la recherche.
5. **Signaux Web essentiels** : le rapport se remplit avec les visites réelles
   (Chrome) au bout de quelques semaines ; un blog peu visité peut rester sans
   données. Les budgets Lighthouse de la CI restent la référence en attendant.
6. **Baisse de positionnement** : dans « Performances », comparer les 28 jours
   après la bascule aux 28 jours avant (clics, impressions, position moyenne),
   par page. Une baisse temporaire est normale pendant que Google réexplore ;
   au-delà de 4 à 6 semaines, regarder les pages qui ont perdu le plus
   (adresse changée, page devenue `noindex`, contenu manquant).
7. **Bing Webmaster Tools** (facultatif) : importer la propriété depuis la
   Search Console et y soumettre le même sitemap.
