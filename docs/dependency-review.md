# Clean Engine — revue prudente des dépendances npm

```sh
node scripts/dependency-review.mjs .
node scripts/dependency-review.mjs /chemin/vers/earth-street/frontend
node --test tests/dependency-review.test.mjs
```

Analyse locale en lecture seule : références littérales dans les sources, CSS, configurations, scripts et documentation. Exclut les dépendances installées, sorties générées et lockfiles. Ne publie que les noms des paquets et chemins contenant une occurrence, jamais le contenu. Aucun npm install, appel IA ou retrait automatique. Les références dynamiques, plugins, binaires CLI portant un autre nom et configurations situées hors du répertoire exigent une revue manuelle. Une référence trouvée peut être un commentaire ou une documentation ; l'absence de référence littérale ne signifie pas inutilité. Les limites de lecture sont signalées.

## Contrôle des projets signature — 2 décembre 2026

- AutoCoder : package.json ne déclare qu'une dépendance de développement, Playwright. La commande test:e2e la justifie ; ne pas retirer. Les exigences Qiskit sont isolées dans requirements-quantum.txt et ne sont pas nécessaires à npm test.
- Earth Street : dépendances frontend explicites dans vite.config.ts, src/index.css, main.tsx et les modules UI. Conserver notamment shadcn, les trois polices, tw-animate-css et les alias d'icônes : références constatées. Pas de suppression sur la base de cette lecture partielle.
- META-STUDIO PRO : les deux manifestes Open Cinema n'ont aucune dépendance npm déclarée. Les éventuels services et bibliothèques externes restent distincts.
- RON : manifeste ron-tests avec jsdom, Playwright et fake-indexeddb ; dépendances de test, pas de production déclarée dans ce manifeste.
- SYMBIOSIS et ACID GROOVE : pas de manifeste npm au commit inspecté. La présence éventuelle de ressources externes doit être contrôlée séparément.

Ce relevé porte sur les manifestes inspectés, pas sur l'ensemble des dépendances Python, Android, CDN ou transitives.
