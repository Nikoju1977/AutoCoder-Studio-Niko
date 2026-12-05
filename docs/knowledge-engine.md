# NIKO KNOWLEDGE ENGINE v1 — bibliographic discovery
Optional field `knowledgeQuery` in authenticated POST /api/generate. Existing callers unchanged.
Send only public search terms (3–180 characters); never paste private code, personal data or credentials. Queries go to Crossref and Europe PMC, and normalized metadata goes to the selected existing AI provider.
No new API key or npm dependency. Existing AutoCoder authentication and provider requirements remain. Two fixed HTTPS endpoints; parallel requests, 3.5 s timeout per source, 256 kB response limit per source, maximum ten references, deduplicated by DOI. Missing DOI records are omitted. Source outages are reported as partial results. The returned knowledge field contains bibliographic references, not verified evidence. License links are informational, not permission to reuse content. No full-text download, model training, persistent memory, or MCP exposure in v1.
Docs: https://www.crossref.org/documentation/retrieve-metadata/rest-api/ and https://europepmc.org/RestfulWebService
Example authenticated request body: {"prompt":"Propose a plan for spectral audio analysis","files":[],"role":"architect","knowledgeQuery":"short time Fourier transform audio spectral analysis"}
Validation: npm test (mocked network); live provider requests and deployment need separate verification. No automatic publication.
