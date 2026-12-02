# Innovation Engine V1 — hypothèses de R&D

Ce registre fournit une piste distincte et un critère réfutable pour chacun des 57 dépôts publics. Les idées reposent sur le catalogue des capacités et des limites, pas sur une étude de marché ni une recherche de nouveauté mondiale. Elles doivent être confrontées au code exact avant toute implémentation. Les projets privés utilisent toujours les profils locaux autorisés ; aucun nom privé réel dans ce registre.

`innovationMission(repo, files)` fabrique une mission compatible avec la queue locale ; les fichiers sont explicitement fournis. `innovationTriage(summary)` recommande la réparation avant innovation en cas de CI défaillante, la constitution d'une baseline si les preuves manquent, et une revue d'hypothèse si les CI observées réussissent. Aucune autorisation de modification n'est inférée de ce statut. Le moteur ne collecte pas de données, n'exécute pas de modèle, n'écrit pas dans les projets cibles et ne valide pas les idées.

```sh
node scripts/innovation-engine.mjs Niko-Earth-Street
node --test tests/innovation-engine.test.mjs
```

Les tests doivent passer avant publication. Aucun abonnement ni dépendance nouvelle.
