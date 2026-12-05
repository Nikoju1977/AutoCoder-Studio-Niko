# NIKO KNOWLEDGE ENGINE v1 — bibliographic discovery
Optional field `knowledgeQuery` in authenticated POST /api/generate. Existing callers unchanged.
Send only public search terms (3–180 characters); never paste private code, personal data or credentials. Queries go to Crossref, Europe PMC and DataCite, and normalized metadata goes to the selected existing AI provider.
No new API key or npm dependency. Existing AutoCoder authentication and provider requirements remain. Three fixed HTTPS endpoints; parallel requests, 3.5 s timeout per source, 256 kB response limit per source, maximum twelve references, deduplicated by DOI with merged provenance and license links; lexical title ranking (not evidence quality). Missing DOI records are omitted. Source outages are reported as partial results. The returned knowledge field contains bibliographic references, not verified evidence. License links are informational, not permission to reuse content. No full-text download, model training, or persistent memory in v1.
Native gateway: explicitly grant knowledge.public.read and call knowledge.search with {query}. The existing MCP adapter exposes this tool as knowledge_search only if its operator grants that permission. Defaults remain offline. No browser CORS compatibility promise.
DataCite: https://support.datacite.org/docs/api-queries
Docs: https://www.crossref.org/documentation/retrieve-metadata/rest-api/ and https://europepmc.org/RestfulWebService
Example authenticated request body: {"prompt":"Propose a plan for spectral audio analysis","files":[],"role":"architect","knowledgeQuery":"short time Fourier transform audio spectral analysis"}
Validation: npm test (mocked network); live provider requests and deployment need separate verification. No automatic publication.
