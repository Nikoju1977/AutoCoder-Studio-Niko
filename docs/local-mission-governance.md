# Gouvernance agentique locale — Studio Niko

Implémentation originale inspirée des principes d'organisation, de budgets et de missions de Paperclip (https://github.com/paperclipai/paperclip/blob/master/docs/start/core-concepts.md). Aucun code Paperclip copié, aucune installation Paperclip/PostgreSQL.

Ce module exécute à la demande jusqu'à six missions indépendantes, une à la fois, par priorité (0 = haute, 3 = basse). Une mission réservée ne dépasse pas le budget global de requêtes. Les agents architecte, développeur, critique et innovateur utilisent le transport local existant. Les tokens de sortie demandés sont plafonnés, pas mesurés; les tokens d'entrée et l'énergie ne sont pas estimés. Les agents ne restent pas actifs entre les missions. Une proposition n'est pas une validation fonctionnelle ni une publication.

Exemple de manifest.json (fichier local, ne pas publier de code confidentiel) :

```json
{"maxCalls":6,"maxTokens":1024,"missions":[{"id":"test","repo":"Nikoju1977/Test","priority":0,"prompt":"Corriger la constante","files":[{"name":"main.js","content":"const x = 1;"}],"innovation":false,"maxAttempts":1}]}
```

Démarrer un serveur local compatible OpenAI (modèle et licence à vérifier), puis :

```sh
node scripts/local-missions.mjs manifest.json http://127.0.0.1:8080 MODEL
```

Le rapport JSON est envoyé à stdout et peut contenir le code des propositions; ne pas le rendre public sans revue. Code de sortie 1 si une mission est bloquée, annulée ou reportée. Le serveur local n'est pas installé automatiquement et ne doit pas servir de proxy cloud. Aucun jeton API, dépendance npm, daemon, base de données, écriture GitHub ou appel réseau externe obligatoire. Les métadonnées repo sont déclaratives; aucune récupération GitHub ni vérification de commit. Les tests simulent le modèle. Pas d'interface web, de persistance ni de reprise automatique dans cette version.
