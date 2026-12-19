# Décisions d'architecture

Format [Structured MADR](https://github.com/modeled-information-format/structured-madr),
validé par `npm run check:adr`.

| ADR                                                   | Décision                                              |
| ----------------------------------------------------- | ----------------------------------------------------- |
| [0001](0001-keep-the-catch-all-route.md)              | Une seule route attrape-tout, collisions bloquantes   |
| [0002](0002-keep-the-imported-html-corpus.md)         | Corpus HTML inchangé, cliquet sur les erreurs connues |
| [0003](0003-node-lts-through-mise.md)                 | Node 26 LTS et outils via mise, TypeScript 6          |
| [0004](0004-client-side-fallbacks-for-legacy-urls.md) | Redirections de repli côté navigateur, jamais des 301 |
| [0005](0005-noindex-preproduction.md)                 | Préproduction hors des moteurs via `SITE_ENV`         |
| [0006](0006-self-host-fonts.md)                       | Polices servies par le site                           |
| [0007](0007-read-only-comment-history-and-giscus.md)  | Historique des commentaires en lecture seule, Giscus  |
