# Bascule de blog.sue-chi.fr vers le nouveau site

Procédure pour faire pointer `blog.sue-chi.fr` vers le site Astro publié par
GitHub Pages, aujourd'hui en test sur `nouveau.sue-chi.fr`. Rien de ceci n'est
automatique : chaque étape est faite à la main, et seulement après l'accord
explicite de Julien.

Les écrans et les valeurs exactes dépendent de l'hébergeur DNS de `sue-chi.fr`,
qui n'est pas documenté ici : se référer à son interface. Les seules valeurs
données sont celles de GitHub Pages.

## Prérequis

- [ ] Le site de test `nouveau.sue-chi.fr` a été relu (articles, galeries,
      commentaires, recherche, mobile) et `docs/migration/parite.md` ne
      signale aucune régression ouverte.
- [ ] `main` est vert : le contrôle « Quality gate » passe, dont
      `npm run test:site`.
- [ ] `npm run check:hosting -- https://nouveau.sue-chi.fr` ne signale aucun
      échec (l'avertissement sur le type de `/feed/` est connu).
- [ ] Une **sauvegarde complète du WordPress** existe et a été vérifiée
      (fichiers `wp-content/`, base de données, export XML). Elle n'est pas
      dans ce dépôt : l'export contient les adresses e-mail des commentateurs
      et les articles protégés.
- [ ] La durée de vie (TTL) de l'enregistrement DNS actuel de
      `blog.sue-chi.fr` est notée, et abaissée (par exemple à 300 secondes)
      au moins une durée de TTL avant la bascule, pour pouvoir revenir vite.
- [ ] La valeur actuelle de l'enregistrement DNS de `blog.sue-chi.fr` (type et
      cible) est notée quelque part : c'est elle qui sert au retour arrière.
- [ ] Prévoir le sort de `nouveau.sue-chi.fr` : GitHub Pages ne sert qu'un
      domaine personnalisé, donc après la bascule ce nom ne sert plus le blog.
      Supprimer son enregistrement DNS, ou le rediriger en 301 vers
      `blog.sue-chi.fr` s'il passe par Cloudflare. Il ne doit pas rester une
      copie indexable du site (voir `docs/seo.md`).

## Étapes

1. **Adresse du site dans le dépôt.** Dans une PR :
   - `public/CNAME` : remplacer `nouveau.sue-chi.fr` par `blog.sue-chi.fr` ;
   - passer le site en indexation de production avec le réglage
     d'environnement prévu pour cela (balises `robots`, `robots.txt`, adresse
     canonique ; voir `docs/seo.md`). Tant que ce réglage reste sur
     « test », le site demande aux moteurs de ne pas l'indexer.

   Ne pas fusionner avant l'étape 2 si le domaine de production n'est pas
   encore prêt : la publication suivante utiliserait le nouveau domaine.

2. **DNS.** Chez l'hébergeur DNS de `sue-chi.fr`, remplacer l'enregistrement de
   `blog.sue-chi.fr` par un enregistrement **CNAME vers `juherr.github.io`**
   (comme pour `nouveau.sue-chi.fr` aujourd'hui). Ne pas utiliser
   d'enregistrement générique (`*.sue-chi.fr`).
3. **Domaine personnalisé dans GitHub Pages.** Settings > Pages > Custom
   domain : saisir `blog.sue-chi.fr` et enregistrer. GitHub vérifie le DNS ;
   cela peut prendre de quelques minutes à quelques heures. Il est conseillé de
   vérifier aussi le domaine `sue-chi.fr` dans les réglages du compte GitHub
   (Settings > Pages > Verified domains), pour qu'aucun autre compte ne
   puisse le réclamer.
4. **HTTPS.** Une fois le certificat émis par GitHub, cocher « Enforce
   HTTPS ». Si un CDN est placé devant (voir
   `docs/migration/redirections.md`), son mode TLS doit vérifier le certificat
   de GitHub.
5. **Fusionner la PR de l'étape 1** et attendre la fin de la publication
   (workflow CI, job de déploiement).
6. **Moteurs de recherche.** Dans Google Search Console (et Bing Webmaster
   Tools si utilisé), sur la propriété `blog.sue-chi.fr` : soumettre
   `https://blog.sue-chi.fr/sitemap-index.xml`, et retirer les anciens plans
   WordPress (`/sitemap-1.xml`, `/image-sitemap-index-1.xml`,
   `/news-sitemap.xml`), qui répondent désormais 404. `/sitemap.xml` et
   `/wp-sitemap.xml` restent valides : ce sont des copies du nouvel index.

## Vérifications après la bascule

```sh
dig +short blog.sue-chi.fr        # juherr.github.io, ou les adresses du CDN s'il est devant
npm run check:hosting -- https://blog.sue-chi.fr
```

Ce contrôle est le seul qui mesure les vrais statuts HTTP du domaine final :
`dist/` et les tests ne le peuvent pas. Il vérifie les pages (200), la
redirection `/x` vers `/x/` (301), la page 404 (404), `http://` vers
`https://` (301), les flux et plans du site et leurs types, l'adresse
canonique (toujours `https://blog.sue-chi.fr/…`) et l'absence de `noindex`
sur l'accueil et les articles. Il vérifie aussi que les anciennes adresses
rattrapées par la page 404 répondent bien 404 : `location.replace()` envoie
le visiteur plus loin dans le navigateur, mais **ce n'est pas une
redirection 301** (voir `redirections.md`).

Puis, dans un navigateur :

- [ ] l'accueil, un article avec galerie, un article avec commentaires ;
- [ ] `https://blog.sue-chi.fr/?p=4676` mène à l'article des Blue Mountains ;
- [ ] `https://blog.sue-chi.fr/2013/04/14/printemps/comment-page-1/#comment-12400`
      mène au commentaire ;
- [ ] `http://blog.sue-chi.fr/` redirige vers `https://` ;
- [ ] une adresse inconnue affiche la page 404 du site ;
- [ ] le flux `/feed/` s'ouvre dans un lecteur de flux ;
- [ ] le code source d'une page ne contient plus de consigne `noindex` et son
      adresse canonique est en `https://blog.sue-chi.fr/` ;
- [ ] `curl -sI https://nouveau.sue-chi.fr/` ne répond plus 200 (erreur de
      nom, 404 de GitHub, ou 301 vers `blog.sue-chi.fr`).

Les jours suivants : surveiller la couverture et les erreurs 404 dans la
Search Console.

## Retour arrière vers WordPress

Tant que le WordPress tourne encore (voir plus bas), le retour est un simple
changement DNS :

1. Remettre l'enregistrement DNS de `blog.sue-chi.fr` à la valeur notée dans
   les prérequis.
2. Dans GitHub Pages, retirer `blog.sue-chi.fr` du domaine personnalisé (ou
   remettre `nouveau.sue-chi.fr`), et revenir sur `public/CNAME` et le réglage
   d'environnement par une PR.
3. Attendre l'expiration du TTL, puis vérifier que WordPress répond.

Si le WordPress a déjà été arrêté, le retour arrière demande de le restaurer
depuis la sauvegarde : prévoir d'attendre quelques semaines avant de l'arrêter.

## Ce qui doit rester en vie sur l'ancien hébergement

- **Le WordPress lui-même**, en lecture seule, pendant une période
  d'observation (quelques semaines), pour le retour arrière. Il peut être
  servi sous une autre adresse non publique, ou simplement ne plus recevoir de
  trafic après le changement DNS.
- **Les sauvegardes** (base de données, `wp-content/`, export XML), sans
  limite de durée, hors de ce dépôt.
- **Les autres usages du domaine `sue-chi.fr`** chez le même hébergeur
  (site principal, adresses e-mail, autres sous-domaines) : seul
  l'enregistrement de `blog` change. Ne toucher à aucun autre enregistrement
  DNS (en particulier MX, SPF, DKIM).
- **Rien n'est appelé par le nouveau site** sur l'ancien hébergement : images,
  styles et scripts sont dans `dist/`. `scripts/fetch-missing-images.mjs` est
  le seul outil qui lit l'ancien site ; il n'est plus utile après la bascule.
- Les **commentaires**, les **articles protégés** et les **brouillons** ne
  vivent plus que dans la sauvegarde WordPress.
