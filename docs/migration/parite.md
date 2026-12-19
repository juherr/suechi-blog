# Parité entre le blog WordPress et le site Astro

État au 2026-12-19. L'ancien blog (`https://blog.sue-chi.fr`, WordPress) a
été lu en lecture seule depuis un navigateur : plans du site, API REST
publique (`/wp-json/`) et pages d'archives. Le site Astro est celui de `dist/`
(branche de cette PR) et, pour l'hébergement, `https://nouveau.sue-chi.fr`.

Les contrôles automatiques sont dans `scripts/check-site.mjs`
(`npm run test:site`, lancé par `npm run verify` et par la CI) et s'appuient
sur l'inventaire `tests/legacy-urls.json`.

## Comptes

| Élément                                 | WordPress                                                            | Astro                                                     | Écart                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Articles                                | 405 (API et `/sitemap-1.xml`)                                        | 354                                                       | les 51 articles protégés par mot de passe, retirés volontairement                     |
| Pages                                   | 3                                                                    | 3                                                         | aucun                                                                                 |
| Commentaires                            | 811 au total, dont 677 publics et approuvés sur des articles publiés | 677, sur 175 articles                                     | pingbacks et commentaires des articles protégés ou non publiés, exclus volontairement |
| Catégories                              | 5                                                                    | 4                                                         | « Non classé », vide (0 article)                                                      |
| Étiquettes                              | 476, dont 366 utilisées                                              | 349                                                       | 17 utilisées seulement par des articles protégés, 110 vides                           |
| Archives par date (années, mois, jours) | 430                                                                  | 383                                                       | 47 ne contenaient que des articles protégés                                           |
| Pages de pièces jointes                 | 213 (plans d'images)                                                 | 0                                                         | médias sans article parent, voir plus bas                                             |
| Images locales                          | 1 099 médias dans l'API                                              | 1 826 fichiers dans `public/wp-content/uploads/` (233 Mo) | les tailles intermédiaires sont des fichiers à part                                   |
| Galeries                                | 66 (`[gallery]`)                                                     | 66 galeries, 380 images                                   | aucun                                                                                 |

Les 677 commentaires de `src/data/comments/` ont été comparés un par un à
l'API de WordPress (`/wp-json/wp/v2/comments`) : identifiant, parent (réponse
à), article, date UTC et date locale sont identiques pour les 677. La
comparaison a été faite par empreintes SHA-256 des listes triées, sans copier
de nom ni de contenu.

## Ce que vérifie `npm run test:site`

Résultat sur la branche de cette PR :

```
OK: 1174 pages, 149416 internal links and assets.
Legacy: 1166 WordPress URLs (2331 with and without the slash), 190 sent on by the 404 page, 439 absent (51 protectedPosts, 17 protectedOnlyTags, 47 protectedOnlyDateArchives, 213 attachmentPages, 111 emptyArchives), 14 not reproduced.
Known defects already on WordPress: 4 missing target(s), see docs/migration/parite.md.
Content: 357 entries in wp-ids.json, 677 comments on 175 posts, 66 galleries with 380 images.
```

- **Liens internes** : chaque `href`, `src`, entrée de `srcset` et `og:image`
  du site mène à un fichier de `dist/`, et chaque `#ancre` existe sur la page
  visée.
- **Anciennes adresses** (`urls`, 1 166) : accueil, 3 pages, 354 articles,
  4 catégories, 349 étiquettes, `/author/sue/`, 383 archives par date,
  70 pages d'archives (`/page/2/`…) et `/feed/`. Chacune répond avec et sans
  la barre finale, comme GitHub Pages (`/x` redirige en 301 vers `/x/`).
- **Replis de la page 404** (`fallback`, 190) : les 175 liens
  `/article/comment-page-1/` que WordPress donnait aux commentaires, et
  15 pages d'archives au-delà de la dernière page (par exemple `/page/19/` à
  `/page/21/`). La page 404 les renvoie vers l'article ou l'archive
  (`src/lib/legacy.ts`). Le contrôle exécute la vraie fonction de la page 404
  sur chacune des 190 adresses et compare la cible obtenue à celle attendue,
  paramètres et ancre `#comment-N` compris. La page 404 ne renvoie que vers
  une page qui existe (elle le demande à l'hébergeur par une requête `HEAD`) :
  une adresse inconnue comme `/n-existe-pas/page/2/` ou `/n-existe-pas/amp/`
  reste une 404, ce que le contrôle vérifie aussi. Vitest et Playwright
  testent les mêmes cas.
- **Adresses absentes** (`absent`, 439) : articles protégés, étiquettes et
  archives qui ne contenaient qu'eux, pages de pièces jointes, étiquettes et
  catégorie vides. Elles sont stockées sous forme d'empreintes SHA-256, parce
  que l'adresse d'un article est faite de son titre. Le contrôle échoue si
  l'une d'elles est construite, ou si un fichier de `dist/` pointe vers un
  article protégé : liens des pages, plans du site, flux, `/wp-ids.json` et
  index de recherche Pagefind (fragments décompressés) sont lus et chaque
  chemin du site qu'ils contiennent est comparé aux empreintes.
- **Texte des articles protégés** : voir plus bas. Exécuté pour la première
  fois en CI le 2026-12-19 (commit `5c739d3`) : 51 articles, 17 étiquettes,
  47 archives et 2 619 empreintes, 0 trouvée.
- **Commentaires** : pour chacun des 677, l'ancre `#comment-N` existe sur la
  page de l'article et montre l'auteur et la date attendus ; chaque réponse
  est imbriquée sous le commentaire auquel elle répond (96 réponses).
- **Galeries** : chaque galerie a autant d'images que dans la source.
- **Identifiants WordPress** : `/wp-ids.json` donne la bonne adresse pour
  les 357 `wordpressId` (articles et pages), ce qui fait marcher `/?p=` et
  `/?page_id=`.
- **Plans du site** : `/sitemap.xml` et `/wp-sitemap.xml`, adresses des index
  WordPress (Jetpack), sont des copies de `/sitemap-index.xml`, faites à la fin
  du build par `src/integrations/sitemap-aliases.ts` : elles suivent l'index
  réel, même si `@astrojs/sitemap` écrit un jour plusieurs fichiers.

### Ce que le contrôle garantit pour les articles protégés

`test:site` lit `tests/protected-fingerprints.json`, fait sur le Mac de
Julien depuis le projet privé :

- `paths` : les adresses des 51 articles protégés, des étiquettes qu'ils
  étaient seuls à utiliser et des archives par date qu'ils étaient seuls à
  remplir. Aucune ne doit être construite, et rien dans `dist/` (liens, plans
  du site, flux, `/wp-ids.json`, index de recherche) ne doit pointer vers un
  article protégé ;
- `shingles` : des empreintes de suites de 8 mots de leur texte (une suite
  sur quatre, donc tout passage copié de 11 mots ou plus est trouvé). Les
  suites qui existent aussi dans les articles ou commentaires publics sont
  écartées.

Tout est haché en **HMAC-SHA256 avec une clé secrète**,
`PROTECTED_FINGERPRINT_KEY`, gardée sur le Mac de Julien et dans les secrets
du dépôt. Sans la clé, le fichier public ne permet pas de tester une phrase ou
un titre deviné (décision de Julien, 2026-12-19). En contrepartie :

- sans la clé, le contrôle est **sauté, jamais réussi** : `test:site` écrit
  « Protected posts: SKIPPED » et, sur GitHub, un avertissement. Une PR verte
  sans la clé (Dependabot, fork) ne prouve donc rien sur les articles
  protégés ;
- seule une pull request peut sauter le contrôle. Toute autre exécution en CI
  (push vers `main`, lancement manuel) échoue sans la clé ;
- le déploiement ne se fie pas à cette règle : le job `deploy` refuse de
  publier si le job `quality` n'a pas confirmé que le contrôle a tourné avec
  la clé (sortie `protected=checked`) ;
- `npm run test:canary` vérifie le contrôle lui-même, en CI avec la vraie
  clé : il ajoute dans `dist/` une fausse page « protégée », un lien vers elle
  et son texte, ajoute leurs empreintes à une copie du fichier, et exige que
  `test:site` signale les trois fuites. La page est retirée ensuite ;
- le fichier garde `keyCheck`, le HMAC d'un texte fixe : si la clé en service
  n'est pas celle qui a fait le fichier (rotation, retour en arrière), les
  comparaisons ne trouveraient rien et le site paraîtrait propre. `test:site`
  échoue alors au lieu d'annoncer un contrôle réussi ;
- changer de clé oblige à refaire le fichier, et le secret en même temps.

`src/data/terms.json` est public lui aussi : `test:site` vérifie qu'il ne
nomme que des catégories et étiquettes d'articles publics.

Le fichier ne couvre que ce qu'il liste : il ne suit pas tout seul le projet
privé. `test:site` exige donc les nombres attendus (51 articles, 17
étiquettes, 47 archives, 2 619 empreintes, constante `EXPECTED` de
`scripts/check-site.mjs`). Un fichier refait avec d'autres nombres fait
échouer la CI tant que ces nombres n'ont pas été relus et mis à jour.

À refaire à chaque changement du projet privé (article ajouté, retiré ou
modifié, étiquette renommée) ou de la clé, sur le Mac de Julien, depuis un
clone du dépôt, avec la clé dans l'environnement :

```sh
export PROTECTED_FINGERPRINT_KEY="$(cat ~/.config/suechi/fingerprint-key)"
node scripts/fingerprint-protected.mjs ~/Projects/Perso/sue-chi-prive
npm run build && npm run test:site && npm run test:canary
```

1. Le script affiche, pour chaque liste, ce qui change par rapport au fichier
   en place : nombre ajouté et retiré. Chaque écart doit s'expliquer par le
   changement fait dans le projet privé ; sinon, ne pas committer.
2. Les adresses des étiquettes viennent du `terms.json` du projet privé :
   elles doivent être les _nicenames_ de WordPress, comme dans le
   `terms.json` public (le 2026-12-19, 3 étiquettes à apostrophe avaient un
   tiret de trop et ont été prises depuis l'export XML).
3. Mettre à jour `EXPECTED` si les nombres ont changé, puis committer
   `tests/protected-fingerprints.json` seul avec cette mise à jour, en
   expliquant l'écart dans la PR.

## Échantillon comparé à la main

Mêmes 13 adresses sur WordPress et sur `nouveau.sue-chi.fr`, comptées dans le
navigateur (titre, images et liens du contenu, images de galerie,
commentaires, étiquettes). Les boutons de partage de Jetpack ont été retirés
du décompte WordPress, comme ceux du site Astro.

| Adresse                                                                        | Résultat                                                                        |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `/`                                                                            | 20 articles des deux côtés                                                      |
| `/les-voyages/`, `/projet-photo-52/`                                           | identiques (titre, images, liens, texte)                                        |
| `/2013/04/11/australia-9-avril-2012-blue-mountains/`                           | 22 images, 20 en galerie, 2 commentaires, 4 étiquettes des deux côtés           |
| `/2013/04/14/printemps/`                                                       | 15 commentaires des deux côtés                                                  |
| `/2009/07/03/au-detour-de-nos-jardins/`                                        | identique, dont les 2 images Dotclear manquantes (voir plus bas)                |
| `/2011/12/24/jour-j-reveillonnez/`, `/2014/06/08/ppr-2014-23-regle-des-tiers/` | identiques                                                                      |
| `/2010/01/04/lecon-n%c2%b0-1-…/` (adresse avec caractère encodé)               | identique, 5 commentaires                                                       |
| `/category/les-voyages/` (3 pages)                                             | les mêmes 44 articles, dans le même ordre                                       |
| `/tag/macrophoto/`, `/2012/05/`, `/author/sue/page/2/`                         | mêmes listes ; WordPress montre 19 vignettes sur ces archives, le site Astro 20 |

Seule la comparaison sur ordinateur a été faite ; l'affichage mobile est
couvert par les tests Playwright (`tests/e2e`), pas par une comparaison avec
WordPress.

## Défauts déjà présents sur WordPress (pas des régressions)

Gardés tels quels et listés dans `preExisting` de `tests/legacy-urls.json` :
le contrôle les signale sans échouer.

- 3 images de l'époque Dotclear, en 404 sur WordPress aussi :
  `/wp-content/uploads/2009/dotclear/photos/Fleur03.jpg` et `Fleur07.jpg`
  (article du 2009-07-03), `Kenya2009_TsavoEst_046.jpg` (article du
  2009-11-12).
- Un lien relatif mal saisi dans l'article du 2012-06-17
  (`href="www.vivrelaphoto.com"`), qui mène à une page 404 sur WordPress
  comme ici.
- Les erreurs HTML du contenu WordPress, listées à part dans
  `tests/html-validate-known.json` (contrôle `npm run test:html`).

## Régressions trouvées et corrigées dans cette PR

- **Lien « http:// » sur le nom de commentateurs.** 33 commentaires ont pour
  site web `http://` (la valeur par défaut du formulaire). WordPress n'en
  faisait pas un lien ; le site Astro, si. Corrigé (`authorLink()` dans
  `src/lib/comments.ts`).
- **Liens de commentaires WordPress.** WordPress liait chaque commentaire en
  `/article/comment-page-1/#comment-N` (les 677 commentaires de l'API ont
  cette forme). Ces adresses n'existaient pas : la page 404 renvoie désormais
  vers l'article, avec l'ancre.
- **Pages d'archives au-delà de la fin** (`/page/21/`, `/author/sue/page/22/`,
  `/category/1/page/12/`, `/category/citations-recits/page/6/` à `/8/`…) :
  renvoyées vers l'archive.

## Différences voulues

- **Articles protégés** : absents, ainsi que leurs commentaires, les
  17 étiquettes et les 47 archives par date qui ne contenaient qu'eux. Les
  archives sont donc plus courtes (par exemple 18 pages d'accueil au lieu
  de 21).
- **Pages de pièces jointes** (`/currylotte/`, `/dsc02680/`… 213 adresses des
  plans d'images WordPress) : aucune n'a d'article parent dans l'API
  (`post: 0`), elles ne sont rattachées à rien de publié. Elles répondent 404.
  Les fichiers image eux-mêmes, quand un article les utilise, sont à leur
  adresse d'origine.
- **Flux** : seul `/feed/` (et `/rss.xml`) est reproduit. Le flux des
  commentaires (`/comments/feed/`), les flux par article
  (`/2013/04/14/printemps/feed/`), par catégorie, par étiquette, par auteur et
  Atom (`/feed/atom/`) existaient sur WordPress et ne sont pas reproduits : les
  commentaires sont fermés et figés, et un flux par article ne changerait plus
  jamais. Ils répondent 404.
- **Plans du site** : `/sitemap-1.xml`, `/image-sitemap-index-1.xml`,
  `/image-sitemap-*.xml` et `/news-sitemap.xml` (vide sur WordPress)
  répondent 404 ; le plan du site est `/sitemap-index.xml`, aussi servi à
  `/sitemap.xml` et `/wp-sitemap.xml`.
- **Recherche** : `/?s=mot` mène à la recherche Pagefind (`/search/?q=mot`)
  au lieu de la recherche WordPress.
- **Interfaces dynamiques** : `/wp-json/`, `/xmlrpc.php`, `/wp-admin/`,
  formulaires de commentaire : absents (site statique).

## Hébergement (`npm run check:hosting`)

`scripts/check-hosting.mjs` interroge un site en ligne. Le conteneur de
développement de cette PR ne joint pas les domaines `sue-chi.fr` : les mêmes
requêtes ont été faites depuis un navigateur sur `https://nouveau.sue-chi.fr`
le 2026-12-19 (version publiée avant cette PR) :

- 200 en `text/html` pour l'accueil, un article, une catégorie, `/page/2/`,
  `/search/` ;
- `/2013/04/14/printemps`, `/tag/macro` et `/feed` sans barre finale :
  redirection vers l'adresse avec barre (le navigateur ne montre pas le code ;
  GitHub Pages répond 301) ;
- 404 en `text/html` pour une adresse inconnue et `/page/999/` ;
- `/rss.xml` et `/sitemap-index.xml` en `application/xml`, `/robots.txt` en
  `text/plain`, `/wp-ids.json` en `application/json` ;
- `/feed/` en **`text/html`** (attendu, voir `redirections.md`) ;
- `/sitemap.xml`, `/wp-sitemap.xml` et `/article/comment-page-1/` en 404 : ce
  sont les ajouts de cette PR, pas encore publiés ;
- `/?p=4676` mène bien à l'article des Blue Mountains ;
- toutes les réponses portent `server: cloudflare` : le domaine de test passe
  par Cloudflare.

La redirection `http://` vers `https://` n'a pas pu être vérifiée depuis le
navigateur ; `check:hosting` la vérifie quand il est lancé depuis une machine
qui joint le site.

## Questions ouvertes

- Faut-il reproduire le flux des commentaires (`/comments/feed/`), voire les
  flux par article ? Un seul fichier pour le premier ; 354 pour les seconds.
- Les 213 pages de pièces jointes (surtout des photos de recettes) n'ont pas
  d'article : faut-il les ignorer (choix actuel) ?
- Le domaine final passera-t-il aussi par Cloudflare ? Si oui, quelques règles
  de redirection donneraient de vrais 301 (voir `redirections.md`).
