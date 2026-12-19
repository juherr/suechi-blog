# Redirections des anciennes adresses WordPress

Ce document explique ce que le site fait des anciennes adresses du blog
WordPress, et ce qu'il ne peut pas faire tant qu'il est servi par GitHub Pages
seul.

## Ce que GitHub Pages sait faire, et ce qu'il ne sait pas faire

GitHub Pages sert des fichiers statiques. Il n'a ni fichier `.htaccess`, ni
règles de réécriture, ni redirections configurables. Concrètement :

| Situation                           | Réponse de GitHub Pages                                 |
| ----------------------------------- | ------------------------------------------------------- |
| `/x/` et `dist/x/index.html` existe | 200, la page                                            |
| `/x` et `dist/x/index.html` existe  | **301** vers `/x/` (seule redirection serveur possible) |
| `/x.xml`, `/x.json`…                | 200, type MIME déduit de l'extension                    |
| Adresse inconnue                    | **404**, avec le contenu de `dist/404.html`             |

Il n'existe donc **aucun moyen d'envoyer une vraie redirection HTTP 301**
d'une adresse WordPress vers une autre adresse du nouveau site.

## Les solutions de repli utilisées

Les anciennes adresses qui n'ont pas de page équivalente sont rattrapées par du
JavaScript dans le navigateur (`location.replace()`), dans
`src/lib/legacy.ts` :

- **Page d'accueil** (`src/pages/index.astro`) : `/?p=123` et `/?page_id=45`
  vers l'article ou la page (table `/wp-ids.json`), `/?s=mot` vers
  `/search/?q=mot`, `/?cat=6`, `/?tag=macro`, `/?m=201205` et `/?feed=rss2`.
- **Page 404** (`src/pages/404.astro`) : `/article/comment-page-1/#comment-12`
  vers l'article, en gardant l'ancre du commentaire ; `/page/21/` et les autres
  pages d'archives au-delà de la dernière (les archives sont plus courtes depuis
  le retrait des 51 articles protégés) vers la première page de l'archive ;
  `/trackback/`, `/amp/` et `/embed/` vers l'article. La page 404 vérifie
  d'abord que la cible existe (requête `HEAD` à l'hébergeur) : une adresse
  inconnue avec un de ces suffixes, comme `/n-existe-pas/page/2/`, reste une
  404 au lieu de masquer un lien cassé.

Ces replis **ne sont pas des 301** :

- le navigateur reçoit d'abord un 200 (accueil) ou un 404 (page 404), puis
  change d'adresse ;
- les robots qui n'exécutent pas JavaScript, les lecteurs de flux et les outils
  en ligne de commande s'arrêtent à ce premier statut ;
- les moteurs de recherche ne transfèrent pas le référencement d'une adresse
  404 vers la cible.

Une balise `<meta http-equiv="refresh">` aurait les mêmes limites, et ne peut
pas conserver l'ancre `#comment-N`. Elle n'est pas utilisée.

Les adresses copiées à l'identique ne sont pas des redirections : les articles,
pages, catégories, étiquettes, archives par date, `/author/sue/`, `/feed/`,
`/sitemap.xml` et `/wp-sitemap.xml` répondent directement (200).
`scripts/check-site.mjs` le vérifie pour toutes les adresses de
`tests/legacy-urls.json`.

## Le flux `/feed/`

WordPress servait le flux RSS à `/feed/` avec le type
`application/rss+xml`. Ici, le même flux est écrit dans `dist/feed/index.html`
(GitHub Pages ne peut pas servir `/feed/` autrement) et part donc avec le type
`text/html`. Le flux est aussi publié à `/rss.xml`, avec le bon type.

Options, de la moins risquée à la plus propre :

1. **Ne rien changer** (choix actuel). La plupart des lecteurs de flux lisent le
   contenu XML quel que soit le type annoncé. À vérifier avec le lecteur
   qu'utilise Sue, s'il y en a un.
2. **Annoncer `/rss.xml`** comme adresse du flux : c'est déjà le cas
   (`<link rel="alternate">` des pages), donc les nouveaux abonnements prennent
   la bonne adresse. Les anciens abonnés continuent sur `/feed/`.
3. **Avec un reverse proxy ou un CDN devant GitHub Pages** (voir plus bas) :
   une redirection 301 de `/feed/` vers `/rss.xml`, que les lecteurs suivent et
   mémorisent, ou une règle qui réécrit l'en-tête `Content-Type` de `/feed/`.

`scripts/check-hosting.mjs` affiche un avertissement tant que `/feed/` n'est pas
servi comme du XML.

## Si de vraies redirections 301 deviennent nécessaires

Rien n'est imposé ici : ce sont des pistes à décider avec Julien. Elles
demandent toutes de mettre un service devant GitHub Pages, ou d'en changer.

- **CDN ou reverse proxy devant GitHub Pages.** Les réponses du domaine de test
  `nouveau.sue-chi.fr` portent l'en-tête `server: cloudflare` (relevé le
  2026-12-19) : il passe déjà par Cloudflare. Si le domaine final y passe aussi,
  des règles de redirection (par exemple `/feed/` vers `/rss.xml`, ou
  `/*/comment-page-1/` vers `/*/`) donneraient de vrais 301 sans toucher au
  site. À configurer dans le compte qui gère la zone DNS, pas dans ce dépôt.
- **Serveur web à soi** (nginx, Caddy, Apache) en reverse proxy : règles
  `return 301` ou `RewriteRule`, au prix d'une machine à maintenir.
- **Autre hébergeur statique** qui lit un fichier de redirections (`_redirects`
  ou équivalent) : le site resterait statique, mais la publication changerait
  (`.github/workflows/ci.yml`).

Dans tous les cas, garder les replis JavaScript : ils ne coûtent rien et
couvrent le cas où la règle serveur manque.

## Adresses WordPress volontairement absentes

Elles répondent par la page 404 ; la liste est dans
`tests/legacy-urls.json` (`absent`, `notReproduced`) et le détail dans
`docs/migration/parite.md` :

- les 51 articles protégés par mot de passe, et les archives (étiquettes, jours)
  qui ne contenaient qu'eux ;
- les 213 pages de pièces jointes (`/currylotte/`, `/dsc02680/`…) : des médias
  sans article parent ;
- les étiquettes et la catégorie vides ;
- les flux autres que `/feed/` (commentaires, par article, par catégorie, Atom),
  `/xmlrpc.php`, `/wp-json/` et les anciens fichiers de plan du site
  (`/sitemap-1.xml`, `/image-sitemap-*.xml`, `/news-sitemap.xml`).
