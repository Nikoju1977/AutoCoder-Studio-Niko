# Evidence Gate — Studio Niko

Le module `project-evidence.mjs` examine des métadonnées GitHub Actions fournies explicitement au niveau du commit main. Il exclut les anciens SHA et les runs de pull request, déduplique les workflows et conserve l'échec, l'annulation, l'attente, les contrôles absents et les résultats non conclusifs. Un run réussi ne démontre ni l'absence de vulnérabilité ni les fonctions réellement utilisables. Il ne prouve pas davantage l'utilité commerciale. Le module ne contacte pas GitHub et n'authentifie pas les données d'entrée : leur provenance doit être vérifiée par l'opérateur. Aucun score numérique de produit n'est calculé.

Entrée JSON : tableau de {repo, commit, observedAt, runs, expectedWorkflows?}. Les runs sont les objets de l'API GitHub Actions (head_sha, head_branch, event, repository.full_name, id, workflow_id, run_attempt, name, created_at, status, conclusion, html_url). Une liste de workflows attendus est facultative et ne constitue pas une preuve d'exhaustivité. Le statut observed_success concerne exclusivement les runs fournis et éligibles.

```sh
node scripts/project-evidence.mjs observations.json
node --test tests/project-evidence.test.mjs
```

Le rapport garde les 57 projets publics, même sans observation. Les cinq dépôts privés restent hors du registre public. Aucun réseau, écriture automatique ou dépendance supplémentaire. Les mesures d'usage, la qualité artistique, les mesures physiques et les validations indépendantes restent nécessaires.
