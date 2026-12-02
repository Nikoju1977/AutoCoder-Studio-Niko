# Studio Niko Shared Local AI

Optional native-client loopback gateway, reusing the existing local inference transport. One inference at a time, separate per-app credentials and role permissions, total and per-app request ceilings for the lifetime of the process. Default launcher: 40 total calls, eight per app, 1024 requested output tokens per call. Counters are not billing or energy measurements.

Set NIKO_LOCAL_ORIGIN to an existing local OpenAI-compatible inference server (e.g. http://127.0.0.1:8080) and NIKO_LOCAL_MODEL to its installed model name. Then run:

```sh
node scripts/shared-local-ai.mjs
```

The terminal displays the ephemeral local port and fresh app tokens. Keep them private. Native clients on the same host may POST /v1/agent with Content-Type: application/json, Authorization: Bearer <app token>, x-studio-app: <app id>, and a JSON object {role,prompt,files}. The roles produce plan.md, review.json, ideas.json or code artifacts according to the existing transport. No general chat/TTS endpoint yet. The applications themselves are not wired to the gateway yet. Public PWAs intentionally cannot call this gateway from a browser. Do not expose it through tunnels or reverse proxies.

This does not install a model, prove actual inference quality, guarantee isolation from other trusted local processes, or enforce that the upstream server does not proxy to the cloud. Choose a genuinely local engine and commercially reusable weights; no paid API is required by this code. No new npm dependencies. No GitHub writes, autonomous deployment or model-generated code execution.

Tests: node --test tests/shared-local-ai.test.mjs (real loopback HTTP, simulated inference).
