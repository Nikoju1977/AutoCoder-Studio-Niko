# Code Mode Pro — IA gratuite stricte

Le mode est **opt-in** tant que les clés gratuites ne sont pas configurées. Le déploiement historique n'est pas modifié par cette branche.

## Configuration Vercel côté serveur
- AUTOCODER_ZERO_COST=1 (obligatoire pour exclure les fournisseurs historiques).
- OPENROUTER_API_KEY : https://openrouter.ai/keys (compte gratuit, aucun crédit/recharge).
- AUTOCODER_ACCESS_TOKEN : conserver le secret existant, minimum 32 caractères.
- Facultatif : GROQ_API_KEY + AUTOCODER_GROQ_FREE_CONFIRMED=1, uniquement pour un compte Free sans facturation.
- Facultatif : GEMINI_API_KEY + AUTOCODER_GEMINI_FREE_CONFIRMED=1, uniquement pour un projet Free sans facturation activée.

Le serveur ne peut pas vérifier les offres de facturation des comptes Groq/Gemini à partir des clés. L'opérateur doit désactiver ces fournisseurs avant tout changement d'offre. Les confirmations ne constituent pas une garantie monétaire. Pour la politique la plus stricte, n'activer qu'OpenRouter Free, sans crédits ni recharge. Supprimer les anciennes clés payantes si elles ne sont plus nécessaires. Ne jamais placer ces clés dans le frontend ou le dépôt.

## Comportement
En mode strict, les rôles utilisent OpenRouter Free puis, si autorisés, Groq et Gemini, sans possibilité de choisir OpenAI, Mistral ou Agnes. Les modèles sont fixes. Le routeur OpenRouter impose un plafond de prix prompt/completion à zéro. Pas de plugin payant. Une sélection automatique peut basculer sur 429/502/503/504 dans la même limite de durée. Une sélection explicite ne bascule pas. Autopilot utilise la sélection automatique en session authentifiée. Les fournisseurs de secours reçoivent le même contexte de code : ne les activer qu'après accord sur ce transfert, sans secrets ni données privées non autorisées. Les fournisseurs et leurs conditions peuvent changer. Le statut indique une configuration, pas la validité des clés.

## Validation
npm test ; vérifier aussi les tests navigateur existants. Vérifier GET /api/status : zeroCost=true et liste exclusivement gratuite. Tester une petite génération avec chaque clé réelle avant promotion. Aucun appel réel ni vérification du compte de facturation n'est effectué par les tests simulés. Les quotas et coûts de l'hébergement Vercel restent distincts. La publication des modifications de code reste soumise à revue et tests.
