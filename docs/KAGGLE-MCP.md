# Kaggle MCP — OMEGA GPU
Client local Node.js 20+ (sans dépendance npm additionnelle), endpoint officiel https://www.kaggle.com/mcp. Aucune clé dans le navigateur, aucun TinyFish, aucune donnée médicale.
 
- `node scripts/kaggle-mcp.mjs list` : découverte des outils.
- Pour les appels authentifiés : générer un jeton KGAT dans https://www.kaggle.com/settings et le définir **localement** en variable d'environnement KAGGLE_API_TOKEN, jamais dans Git ou le chat.
- Vérifier dans Kaggle que le quota GPU gratuit est disponible, puis `node scripts/kaggle-mcp.mjs preflight OWNER --confirm-free-quota`. Crée un nouveau script privé avec suffixe aléatoire et GPU demandé. Pas d'Internet, pas de dataset, uniquement un calcul Torch synthétique. Ne pas relancer à l'aveugle si un timeout survient : vérifier le compte.
- `node scripts/kaggle-mcp.mjs status OWNER SLUG` : état de session. Une réponse de soumission ne prouve pas l'exécution ni la présence du GPU.
- `node --test tests/kaggle-mcp.test.mjs` : tests simulés.
 
Les schémas sont découverts à l'exécution. En cas de divergence, le client refuse la requête. Le champ enable_gpu est documenté mais déprécié par Kaggle : le choix du modèle de GPU et la gratuité effective ne sont pas garantis par le MCP. Ne pas lancer si un quota gratuit n'est pas confirmé. Le client ne lance pas encore les poids médicaux. Les résultats restent à valider sur le service réel.
 
Pour OAuth sans jeton manuel dans Gemini CLI : `gemini mcp add --transport http kaggle https://www.kaggle.com/mcp`, puis `/mcp auth kaggle` dans Gemini. Documentation https://www.kaggle.com/docs/mcp.

## Lancement depuis GitHub Actions

Créer un jeton KGAT depuis https://www.kaggle.com/settings, puis l'enregistrer comme secret Actions `KAGGLE_API_TOKEN` dans les paramètres de ce dépôt. Ne jamais le publier dans un commit ou une conversation. Après fusion sur main, ouvrir Actions > Kaggle MCP - GPU preflight > Run workflow, entrer son identifiant Kaggle et confirmer un quota GPU gratuit disponible. Le workflow s'exécute uniquement sur main, ne publie pas les réponses du notebook et ne traite aucune donnée médicale. La soumission ne constitue pas une preuve d'exécution: vérifier le résultat dans Kaggle. Utiliser uniquement le runner standard dans les limites gratuites applicables.
