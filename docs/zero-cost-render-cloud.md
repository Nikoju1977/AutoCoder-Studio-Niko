# NIKO Cloud Compute — pilot zero budget
Create a request file (no secrets): `{"provider":"kaggle-manual","kind":"reconstruct","dataset":"pilot","minutes":30}`.
Run `node scripts/render-cloud.mjs --self-test` then `node scripts/render-cloud.mjs request.json job.json`.
Transfer job.json and a rights-cleared dataset to an explicitly authorized free compute session. Use the worker from Niko-Earth-Street (branch feature/zero-cost-render-cloud).
No automatic provider account creation, paid API, credit consumption or remote submission. Oracle can host the CLI only after a free VM has been provisioned; Kaggle execution is manual subject to terms, current quota, GPU availability and installed dependencies. Do not treat budgetEUR as proof of provider billing controls.
The initial integration is CLI-only, not a browser UI or deployed API. No provider credentials belong in the repository. Do not upload sensitive photos or unlicensed imagery.
