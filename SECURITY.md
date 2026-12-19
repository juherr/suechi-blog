# Sécurité

## Signaler une vulnérabilité

Merci de ne pas ouvrir d'issue publique. Utilisez le
[signalement privé de GitHub](https://github.com/juherr/suechi-blog/security/advisories/new)
(onglet **Security** du dépôt, « Report a vulnerability »). Une réponse est
donnée sous 7 jours.

## Périmètre

Le site est statique (GitHub Pages) : pas de serveur, pas de compte, pas de
formulaire qui stocke des données. Sont dans le périmètre :

- le code du dépôt et les workflows GitHub Actions ;
- les dépendances npm et les actions utilisées par la CI ;
- toute donnée personnelle qui apparaîtrait dans le dépôt ou le site publié
  (en particulier des données issues de l'export WordPress).

Les services tiers (GitHub, Giscus) ont leurs propres politiques.

## Mesures en place

- Actions épinglées par SHA, permissions minimales par job, `actionlint` et
  `zizmor` sur les workflows.
- `gitleaks` sur tout l'historique, `npm audit` (hautes et critiques),
  OSV-Scanner sur le lockfile, CodeQL, Dependabot.
- L'export XML de WordPress n'est jamais committé ; les commentaires importés
  ne gardent ni e-mail ni adresse IP.
