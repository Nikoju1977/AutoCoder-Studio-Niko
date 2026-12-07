# Studio Niko — Local Automation / Zero Cost

## Statut
10 outils référencés, 5 commandes de lancement Docker préparées (Activepieces, Flowise, Kestra, Inngest, Temporal). Sim, Windmill, Trigger.dev, Airflow et AutoGPT nécessitent encore un déploiement local spécifique. Aucun abonnement ni déploiement cloud n'est créé par ce lanceur.

## Préparation
Python 3.9+, Git et Docker local (Docker Engine ou Desktop sous licence compatible). Sur 4 Go de RAM, ne lancer qu'un outil à la fois; certains services peuvent manquer de mémoire. Les images doivent être préparées manuellement, depuis une source de confiance; aucune image n'est automatiquement téléchargée au démarrage. Les tags latest sont provisoires et non reproductibles. Ne pas configurer de clé payante.

Depuis la racine du dépôt :
```sh
cd tools/local-automation
python local_automation.py list
python -m unittest -v test_zero_cost
python local_automation.py guide flowise
```

Après import manuel de l'image correspondante :
```sh
python local_automation.py start flowise
python local_automation.py test flowise
python local_automation.py status
python local_automation.py stop flowise
```
Le test HTTP vérifie la disponibilité locale, pas le fonctionnement complet d'un workflow. Les tests unitaires simulent Docker et ne consomment aucun quota Cloud.

## Politique zéro dépense
Réseau Docker interne, accès local, pas de pull automatique, aucun proxy transmis, aucun redémarrage de conteneur ancien. Les services qui exigent un accès Internet peuvent ne pas fonctionner : ne pas désactiver la protection pour les faire démarrer. Aucune automatisation GitHub Actions n'est ajoutée.

Limites : le réseau interne n'est pas une garantie universelle contre les appels effectués par le navigateur, les services de l'hôte ou des configurations Docker modifiées. Couper la connexion Internet de l'hôte après préparation des images pour une session strictement hors ligne. Les téléchargements explicites (fetch) nécessitent Internet. Ce projet ne modifie pas les abonnements existants, les limites de facturation des comptes tiers ni les autres applications. Électricité et matériel restent à la charge de l'utilisateur.

Les tests réels Docker, y compris le contrôle de l'absence de sortie réseau et le fonctionnement sur le PC cible, restent à effectuer.
