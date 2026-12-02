# Studio Niko Clean Engine — audit de nettoyage

Premier module en lecture seule, sans dépendance npm supplémentaire, sans IA payante et sans récupération du contenu des fichiers. Les métadonnées des arbres Git publics sont suffisantes pour détecter les blobs identiques, les noms de fichiers temporaires, les gros fichiers et inventorier les workflows. La comparaison porte sur les octets Git, pas sur l'équivalence fonctionnelle.

```sh
node scripts/clean-engine.mjs nikogroove EBM-BRETONNE.
node scripts/clean-engine.mjs AutoCoder-Studio-Niko
node --test tests/clean-engine.test.mjs
```

Le jeton GITHUB_TOKEN est facultatif, reste local et n'est envoyé qu'à l'API GitHub. Les dépôts privés sont refusés. Les résultats restent des candidats à examiner ; aucune suppression, archive, modification de branche, exécution de code tiers, mesure d'économie de stockage ou validation fonctionnelle n'est effectuée. Un fichier identique peut être nécessaire à plusieurs chemins. Les arbres tronqués sont explicitement signalés. Les dépendances inutilisées, liens morts, références dynamiques et branches fusionnées exigent des contrôles distincts avant toute action.

## Comparaisons publiques réelles — 2 décembre 2026

| Secondaire | Référence | Fichiers secondaires / référence | Blobs identiques | Code secondaire sans blob identique dans la référence |
| --- | --- | --- | --- | --- |
| nikogroove | EBM-BRETONNE. | 6 / 8 | 2 | index.html |
| Medivision-ai-pro | medicalvisionproai | 52 / 54 | 0 | 11 fichiers source (starter PWABuilder) |
| compagnon-diabete | OPENVITA-DT1 | 11 / 15 | 3 | index.html et tests/browser-journal.cjs |
| le-jardin-de-niko | oracle-du-jardinier | 8 / 17 | 0 | index.html |
| rf-metrolgy-pro | RF-Metrology-Pro | 1 / 32 | 0 | aucun ; README de redirection existant |

Arbres complets consultés via GitHub. Les quatre variantes contenant du code distinct doivent rester disponibles jusqu'à revue des fonctions, licences et données. Les projets médicaux ne doivent pas être fusionnés sans tests adaptés ; aucun résultat clinique n'est revendiqué. Le dépôt documentaire rf-metrolgy-pro est candidat à l'archivage, non supprimé. L'accès disponible ne propose pas l'action d'archivage GitHub.
