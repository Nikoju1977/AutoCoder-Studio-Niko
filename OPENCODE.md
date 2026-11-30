# OpenCode V2 — moteur optionnel Code Mode Pro

Exécution Node locale sous Linux/macOS/WSL, pas dans Vercel. Installer et vérifier la CLI officielle : https://opencode.ai/docs/ . Choisir explicitement un modèle disponible via `opencode models`. Vérifier sa tarification ; aucun modèle gratuit ni Ollama fonctionnel n'est garanti.

Le script développeur existant accepte désormais le fournisseur `opencode/PROVIDER/MODEL` (remplacer PROVIDER/MODEL par un identifiant réel). Exemple de préparation sans appel IA :

    node scripts/developer.mjs Nikoju1977/DEPOT main opencode/PROVIDER/MODEL proposal.json "Réparer la syntaxe" src/example.js

Le dépôt doit être public et appartenir à Nikoju1977, avec 1 à 3 fichiers JS/Python et au moins une erreur syntaxique détectée. Le manifeste inclut le modèle choisi. Relancer exactement la même commande avec `--approve DIGEST` seulement après avoir vérifié le transfert et le coût. La chaîne architecte, développeur, critique reste en place. Le résultat est une proposition à revoir ; aucune publication ni preuve de tests fonctionnels automatique.

Chaque appel utilise un dossier temporaire, la CLI standalone et une politique de refus des outils. Le processus conserve la configuration utilisateur du fournisseur ; utiliser un compte OS dédié sans plugins/MCP ni secrets non nécessaires. Ce n'est pas une sandbox OS et la CLI peut conserver ses sessions archivées. Aucun repli implicite sur un fournisseur payant n'est programmé. L'intégration CLI réelle reste à vérifier avec un modèle configuré ; les tests unitaires simulent la CLI.
