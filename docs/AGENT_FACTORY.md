# Code Mode Pro — Agent Factory
Extension CLI indépendante de la PWA. Aucun changement de production. Les quatre adaptateurs lancent de vrais exécutables s'ils sont installés et configurés : OpenCode, OpenHands CLI, Goose, mini-SWE-agent. Ils sont des alternatives de génération, pas quatre agents simultanés. Leurs versions et configurations doivent être validées sur le runner.
 
## Exécution
Dans une VM Linux jetable dédiée, sans jeton GitHub, sans données personnelles, sans accès à d'autres projets ou au réseau interne, installer les CLI depuis leurs distributions officielles. Choisir explicitement les fournisseurs autorisés et vérifier leurs tarifs. Le code cible et les demandes sont transmis aux fournisseurs. Les clés de modèles transmises sont accessibles au processus agent : n'utiliser que des clés dédiées à quota limité; ne jamais utiliser de secrets de production. Le programme n'est pas une sandbox de sécurité. Le clone et HOME temporaires réduisent les contaminations accidentelles, pas les attaques.
 
```sh
export NIKO_DISPOSABLE_RUNNER=1
export NIKO_OPENCODE_MODEL=opencode/tidepool-alpha-free
node scripts/agent-factory.mjs /clone/public /tmp/niko-result "Corriger le défaut décrit et proposer un patch" opencode
```
Le modèle gratuit indiqué est une option temporaire documentée au 30 novembre 2026; disponibilité et quota non garantis. Vérifier avec opencode models opencode. Aucune obligation Ollama.
Pour utiliser plusieurs moteurs, ajouter leurs noms à la fin de la commande après installation et configuration. Le basculement peut entraîner plusieurs appels facturés si des modèles payants sont configurés. Ne pas fournir ces clés si ce coût n'est pas accepté.
 
Chaque tentative part du même commit, avec clone sans remote. Le premier patch non vide admissible devient un candidat. Rapport avec SHA du commit, SHA256 du patch, états des tentatives. Une sortie zéro d'un moteur n'est pas une preuve de correction. Aucun commit ni push du candidat. Le statut review_required ne signifie pas que les tests applicatifs passent. Reprendre le patch dans le processus de validation V27 (scénario avant/après, Docker isolé), puis revue humaine et PR brouillon. Ne pas appliquer un patch avant inspection.
 
## Extensions non activées
- Open SWE : service séparé et fournisseur.
- GitHub Agentic Workflows : workflow compilé et moteur authentifié.
- GitHub MCP : installation à permissions limitées.
- PR-Agent : fournisseur et contexte PR.
- Semgrep et Playwright : validation indépendante sur runner de test sans clés IA.
Les services ci-dessus ne sont pas installés par cette extension. Pas de modification automatique des dépôts sensibles, ni de publication.
 
## Vérification
`node --test tests/agent-factory.test.mjs` teste la logique de basculement (dont 50 répétitions déterministes). Ces tests ne sollicitent aucun modèle. Le workflow GitHub Actions exécute aussi npm test. Les appels réels, la compatibilité des CLI installées et le test avant/après du candidat sont des validations distinctes.
