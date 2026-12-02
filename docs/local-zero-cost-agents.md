# Mode agentique local sans API payante (expérimental)

Le module local-agent-transport.mjs ajoute une connexion opt-in au moteur agentique existant via une API compatible OpenAI hébergée sur 127.0.0.1. Magnitude (Apache-2.0, https://github.com/magnitudedev/magnitude) est un moteur candidat; le port et le modèle doivent être configurés selon son installation. Aucune dépendance npm supplémentaire. Aucun appel cloud ni clé API, aucun déploiement automatique. Le modèle doit être choisi après vérification de sa licence et de sa compatibilité matérielle.

Exemple Node.js (exécuter depuis le dépôt, avec un serveur local déjà démarré):

```js
import {runLocalAgentTeam} from './local-agent-transport.mjs';
const result = await runLocalAgentTeam({
  connection: {origin: 'http://127.0.0.1:8080', model: 'IDENTIFIANT_DU_MODELE'},
  prompt: 'Analyser et corriger cette constante',
  files: [{name:'main.js',content:'const x = 1;'}]
});
console.log(result.status);
```

Le port 8080 est un exemple, pas le port par défaut garanti de Magnitude. Le serveur doit exécuter un modèle local et non un proxy cloud. Le budget de requêtes et de tokens est borné, les rôles existants sont conservés et les propositions restent à valider. Paperclip (https://github.com/paperclipai/paperclip) est une piste d'orchestration externe, pas une dépendance intégrée. Pas d'installation de Magnitude ni de modèle sur l'ordinateur de l'utilisateur. Aucun changement de l'interface ni du service Vercel. Tests simulés: node --test tests/local-agent-transport.test.mjs. Un vrai modèle et le matériel cible restent à tester.
