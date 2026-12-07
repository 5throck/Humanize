---
title: "The provider key lives in page memory; the durable browser record is scrubbed on load"
author: Mark
date: 2026-12-07
branch: security/api-key-storage
id: l-7c2e4a19
scope: repo
status: active
src: agent
touches:
  - app.js
  - engine/llm-config.js
  - index.html
  - README.md
  - test.mjs
---

## Decided
The API key is never written to localStorage. It stays in page memory for the session, and saving the settings dialog mirrors it into the local server's `.env` (the existing `/env-save` endpoint, loopback + same-origin only), which is the durability path: `serve.ts` injects that key when a request arrives without an `Authorization` header. localStorage keeps only the Base URL and model name. A record written by an older build is scrubbed on first load — the `apiKey` field is deleted and the record rewritten — not merely ignored.

## Tried and ruled out
- Accepted-risk dismissal of the CodeQL `js/clear-text-storage-of-sensitive-data` alert: rejected. "User-supplied", "their own browser", "no server-side storage" and "the README warns" do not change what the rule reports — a billable, long-lived credential readable by any script on the origin, with no expiry the app controls.
- sessionStorage instead of localStorage: still a durable-enough browser copy of a credential and not the app's real store. The app already has a local credential store (`.env`), so the browser copy adds exposure without adding durability.
- Browser-side encryption of the stored key: a new crypto scheme to keep a credential on the client, when a server-side store already exists.
- Ignoring the stale value instead of rewriting the record: leaves the exposure in place.

## Watch out
- `engine/llm-config.js` is the only place that reads/writes the record. The browser IIFE cannot be imported by tests, so the storage policy lives in an engine module loaded before `app.js`; keep new persistence logic there.
- The scrub must run at boot (`loadLlmConfig()`); if it is moved behind a user action, an upgrade leaves the key readable until the user opens settings.
- Plain static servers (no `/env-save`) have no durability for a session key: it is lost on reload. That is the documented trade-off, not a bug.

In the code:
- engine/llm-config.js (load/save/toRecord/authHeaders); app.js `loadLlmConfig`/`saveLlmConfig` delegate to it; test.mjs section "llm config storage" plus an e2e that runs a throwaway serve.ts against a throwaway `.env` and a local stub provider to prove injection when the browser sends no key.
