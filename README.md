# TokoAgent — an open agentic website

Built for the **Open Agentic Web Challenge** (Cognizant / MIT NANDA /
Mozilla Otari / AWS, on Devpost): $10,000 cash pool
($5,000 / $3,000 / $2,000 + Otari credits). Submissions close
**11 Jan 2027, 16:00 UTC** (23:00 WIB). Free entry; Indonesia is not on the
excluded list (only Brazil, Quebec, Russia, Crimea, Cuba, Iran, North Korea
and comprehensively sanctioned countries).

TokoAgent helps Indonesian micro-sellers (UMKM) with three everyday jobs —
pricing, stock planning, and sales copy — as a **portable agent network
published as data** and executed entirely in the visitor's browser, per the
Worldwide Agentic Web MVP profile:

- `agent-manifest.json` — site manifest: networks, front agent, peer policy.
- `networks/tokoagent.json` — resolved, data-only network definition
  (Neuro SAN-style `tools[]` graph: `shopkeeper` front agent delegating to
  `pricing_agent`, `stock_agent`, `copy_agent`, each with instructions and
  JSON-Schema-style invocation parameters).
- `runtime.js` — browser runtime: validates networks/manifests (fail-closed),
  routes intent, runs grounded local tools (no key, no cost, no invented
  numbers), shows a delegation trace, supports **BYOK** OpenAI-compatible
  models (key stays in the tab), and loads **peer agent sites** only after
  explicit user consent with manifest validation.
- `index.html` — chat UI + agent graph + BYOK config + peer loader.
- `tests/runtime.test.js` — 11 tests: `node tests/runtime.test.js`

## Run

Serve the folder over HTTP(S) (fetch of the JSON needs it), e.g.
`python3 -m http.server` then open `index.html`. For the Devpost submission
it must be hosted at a public URL (GitHub Pages is free) with CORS-readable
JSON so other agent sites can load the manifest.

License: MIT. Built with AI assistance, disclosed in the submission.
