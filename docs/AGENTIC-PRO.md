# NIKO Agentic Pro — phase locale
12 rôles séquentiels, 12 appels maximum, arrêt au premier veto, aucune écriture du code généré ni publication. Les rôles partagent un modèle local. Les avis ne constituent pas des tests et les tests unitaires utilisent des réponses simulées.
Installer Node.js 20+ et Ollama, désactiver le cloud Ollama (voir sa documentation), maintenir le service sur 127.0.0.1:11434 et télécharger un modèle local adapté. Exemple : ollama pull qwen2.5-coder:1.5b. La RAM disponible peut être insuffisante, notamment avec un contexte de 8192 tokens. Aucun quota cloud ni abonnement requis pour le transport local.
Créer task.json : {"prompt":"Améliore la lisibilité","files":[{"name":"app.js","content":"const a=1;"}]}
Linux/macOS : NIKO_OLLAMA_MODEL=qwen2.5-coder:1.5b node scripts/agentic-pro.mjs --run task.json
PowerShell : $env:NIKO_OLLAMA_MODEL="qwen2.5-coder:1.5b"; node scripts/agentic-pro.mjs --run task.json
Tests : node --test tests/agentic-pro.test.mjs
Ne transmettre que des fichiers autorisés et non sensibles. Le filtre de secrets est heuristique. Examiner la proposition et exécuter les tests du dépôt avant toute PR de code généré. Aucun lien direct entre ChatGPT et le modèle local. OpenHands, OpenCode, Goose, Playwright et autres moteurs externes restent des intégrations candidates, non installées ici. Aucun changement de la production Vercel.

## Real local inference proof
The branch-only CI job installs pinned Ollama v0.40.18 from its official GitHub release, verifies SHA-256, binds to loopback, disables cloud functionality, downloads Qwen2.5-Coder 1.5B and calls the existing local transport. Only a single architect role is exercised with synthetic input; the twelve-role chain is not validated by this proof. No secrets, no deployment, no always-on server. The runner is temporary; the job may consume GitHub Actions quota. On a PC with 4 GB RAM prefer qwen2.5-coder:0.5b, and close heavy applications. Model quality and usable context are limited by RAM.

## Android ARM64
Install Termux from F-Droid, then run `bash scripts/install-android.sh` from the checked-out branch. Default model 1.5B; pass `qwen2.5-coder:0.5b` for lower memory. No boot persistence or public server. The script does not forcibly kill existing processes; keep any existing Ollama instance loopback-only and cloud disabled. Android installation itself requires device interaction. `node scripts/opensource-scout.mjs threejs car` executes a separate bounded public GitHub search with license and freshness screening. Query only public non-sensitive keywords. Results are suggestions, not compatibility/security/cost certifications. No automatic installation or pipeline invocation. GitHub API anonymous limits apply.
