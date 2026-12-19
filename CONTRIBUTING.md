# Contribuer

Le blog est maintenu par Julien : les contributions extérieures ne sont pas
attendues, mais toute modification suit le même chemin.

## Démarrer

```sh
mise install     # Node, npm et les outils de CI aux versions de mise.toml
npm ci
npm run dev
```

## Travailler

1. Créer une branche depuis `main`.
2. Faire la modification, avec ses tests.
3. Lancer `npm run verify` (et `npm run test:lighthouse` pour un changement
   de mise en page ou de chargement).
4. Ouvrir une pull request. Le job **Quality gate** de la CI doit être vert.
5. Merge par Julien uniquement, jamais par un agent.

## Commits

Format [Conventional Commits](https://www.conventionalcommits.org/), en
anglais : `fix(comments): keep the anchor of replies`. Mettre à jour
`CHANGELOG.md` pour tout changement visible par les lecteurs.

## Décisions d'architecture

Une décision qui engage la structure du site (route, hébergement, service
tiers, format des contenus) s'écrit dans `docs/adr/NNNN-titre.md` au format
[Structured MADR](https://github.com/modeled-information-format/structured-madr) ;
`npm run check:adr` la valide.

## Vérifications manuelles d'accessibilité

axe-core ne détecte qu'une partie des problèmes. Pour tout changement
d'interface, vérifier à la main, sur ordinateur et sur mobile :

- [ ] Tout se fait au clavier (Tab, Maj+Tab, Entrée, Échap), dans un ordre
      logique, sans piège ; le focus est toujours visible et jamais masqué
      (WCAG 2.4.3, 2.4.7, 2.4.11, 2.1.2).
- [ ] Le lien d'évitement mène au contenu (2.4.1).
- [ ] Zoom à 200 % et largeur de 320 px : rien n'est coupé ni superposé, pas
      de défilement horizontal hors photos (1.4.4, 1.4.10).
- [ ] Espacement du texte augmenté (bookmarklet « text spacing ») sans perte
      de contenu (1.4.12).
- [ ] Contrastes du texte et des contrôles, y compris au survol et au focus
      (1.4.3, 1.4.11).
- [ ] Cibles d'au moins 24 × 24 px ou suffisamment espacées (2.5.8).
- [ ] Lecteur d'écran (VoiceOver sur macOS et iOS) : titres, repères (en-tête,
      navigation, contenu, barre latérale), noms des liens et des boutons,
      ouverture et fermeture de la visionneuse et des widgets (1.3.1, 4.1.2).
- [ ] Sans JavaScript : menu, widgets, pagination, commentaires et photos
      restent accessibles.
- [ ] Mouvement réduit (`prefers-reduced-motion`) respecté.

Noter dans la pull request ce qui a été vérifié, avec quel navigateur et quel
lecteur d'écran.

## Réglages du dépôt attendus

Ces réglages se font dans GitHub, pas dans le code :

- Ruleset sur `main` : pull request obligatoire, statut **Quality gate**
  obligatoire, pas de force push ni de suppression.
- Environnement `github-pages` : déploiement depuis `main` seulement.
- Alertes Dependabot, mises à jour de sécurité, code scanning (CodeQL) et
  signalement privé des vulnérabilités activés.
- Secret Actions `PROTECTED_FINGERPRINT_KEY` : la clé des empreintes des
  articles protégés (`docs/migration/parite.md`), la même que sur le Mac de
  Julien. Sans lui, un push vers `main` échoue.
- Variable de dépôt `SITE_ENV` : absente (préproduction) jusqu'à la bascule
  DNS, puis `production` (voir `docs/migration/bascule-dns.md`).
