---
title: "SSRF guard blocks only cloud-metadata hosts, not all private/loopback targets"
author: Mark
date: 2026-12-04
branch: security/block-metadata-ssrf-target
id: l-fb4fcd1f
scope: repo
status: active
src: agent
touches:
  - serve.ts
---

## Decided
Fixed the critical CodeQL js/request-forgery alert on forwardChat (serve.ts) by blocking only a fixed set of cloud-metadata hosts (169.254.169.254, 169.254.170.2, metadata.google.internal, metadata.azure.com, fd00:ec2::254), not all private/loopback/link-local addresses.

## Tried and ruled out
- Blocking all private IP ranges / loopback: ruled out because this proxy's own documented feature is forwarding to self-hosted LLMs on localhost — a blanket private-IP block would break that intended use case.
- Allowlisting only known provider hosts: ruled out because X-Target-URL is explicitly designed to accept arbitrary provider base URLs (custom/openai-compatible/self-hosted), so an allowlist would defeat the feature.

## Watch out
The denylist approach only covers the highest-value cloud-credential-theft targets, not general internal-network SSRF (e.g. an internal admin panel) — that broader surface stays open whenever the server runs with the existing --host 0.0.0.0 opt-in. A configurable allowlist, not a hardcoded denylist, is the correct next step if that gap needs closing.

In the code: serve.ts forwardChat() is the single choke point for both /proxy/<host>/<path> and /llm/chat/completions (X-Target-URL); isMetadataTarget()/METADATA_HOSTS added just above providerForTarget().
