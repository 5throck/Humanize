---
title: "Proxy target safety comes from an allowlist that rebuilds the destination, not from a denylist"
author: Mark
date: 2026-12-05
branch: chore/trail-ssrf-allowlist-learning
id: l-acea8b3a
scope: repo
status: active
replaces: l-fb4fcd1f
src: agent
touches:
  - app.js
  - lib/target-allowlist.mjs
  - serve.ts
  - test.mjs
---

## Decided
The LLM proxy only calls hosts on an allowlist: the UI's provider presets, the operator's configured base URLs, hosts in LLM_ALLOWED_HOSTS, and loopback hosts only while the server is bound to loopback. The outgoing URL is rebuilt from the allowlist's own origin plus the caller's path and query, so the destination host never comes from caller text. This also stops the .env API key being sent to an arbitrary host, which a denylist never addressed.

## Tried and ruled out
- Denylist of cloud-metadata hosts only: it blocked one target but left the request-forgery primitive and the key-forwarding path open, and CodeQL kept the critical js/request-forgery alert open. An allowlist that rebuilds the origin is the shape CodeQL accepts: the alert closed on the merge analysis.
- Blocking all private/loopback ranges: breaks the documented use of a local Ollama or LM Studio server.
- Allowlisting only the built-in providers with no operator override: breaks self-hosted and company gateways; LLM_BASE_URL and LLM_ALLOWED_HOSTS cover them.

## Watch out
- A new provider preset added to the browser UI must also be allowed, or it returns 403. A test parses app.js PROVIDER_HINTS to catch this.
- On a server started with --host 0.0.0.0, loopback targets are refused unless listed explicitly in LLM_ALLOWED_HOSTS (for example localhost:11434).

In the code:
- lib/target-allowlist.mjs (resolveProxyTarget, buildAllowedOrigins); serve.ts forwardChat is the single choke point for /proxy/<host>/... and X-Target-URL.
- test.mjs section "proxy target allowlist" (unit matrix plus an offline end-to-end check).
