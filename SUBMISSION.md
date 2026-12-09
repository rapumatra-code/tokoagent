# Open Agentic Web Challenge — Devpost submission copy (paste-ready)

**Contest:** https://cognizant-agenticweb.devpost.com — $10,000 cash
($5,000/$3,000/$2,000) + Mozilla Otari credits.
**Deadline:** 11 Jan 2027, 16:00 UTC (23:00 WIB). Judging 11–18 Jan 2027;
keep the site live and free through judging.
**Required:** public site URL with conforming `.json` agent-network
description + browser `runtime` + interaction interface; text description;
screenshots; **video < 2 min on YouTube where the entrant personally
explains the project (AI-generated narration is NOT allowed)**.

## Project name
TokoAgent — an open agentic website for micro-sellers

## Tagline
A portable agent network, published as data and run in your browser, that
helps Indonesian micro-sellers price, stock, and sell.

## Description (paste)
TokoAgent is an open agentic website for Indonesia's millions of
micro-sellers (UMKM), who run their shops from a phone and have no staff for
pricing math, stock planning, or marketing copy.

Following the Worldwide Agentic Web MVP profile, the site publishes its
agent network as data only: `agent-manifest.json` indexes the network, and
`networks/tokoagent.json` is the resolved network definition — a
`shopkeeper` front agent delegating to three specialists (`pricing_agent`,
`stock_agent`, `copy_agent`), each with public instructions and
JSON-Schema-style invocation parameters. `runtime.js` is a small browser
runtime that validates the network (fail-closed on duplicate agents, bad
references, or a missing front agent), routes each message by intent, and
shows a live delegation trace so users can see exactly which agent did what.

Two design choices matter for trust. First, it works free with no API key:
specialists run grounded deterministic tools, so prices and stock figures
are computed, never hallucinated. Second, visitors may bring their own
OpenAI-compatible model (BYOK) — the key stays in the browser tab. The
runtime can also load a peer site's published manifest, but only after
explicit consent, over HTTPS, with validation before use and
deny-by-default private-context sharing.

Everything is open source (MIT), static-hostable, and built with AI
assistance, disclosed here honestly.

## Built with (paste)
JavaScript, HTML/CSS, JSON (agent manifest + network definition),
OpenAI-compatible BYOK inference, GitHub Pages hosting.

## Links to fill at submit time
- Site URL: <GitHub Pages URL after deploy>
- Repo: <public GitHub repo URL>
- Video: <YouTube URL, entrant explaining personally, < 2 min>
- Screenshots: take from the live site at submit time (chat pricing answer
  + delegation trace; agent panel). `assets/architecture.svg` is a diagram
  asset, not a screenshot. Video script: `VIDEO_SCRIPT.md` (Rama's own voice).
