# Security Policy

**Humanize** is a local-first web app: a single Bun/TypeScript server that serves
the UI, the `/api/*` endpoints, the LLM proxy, and an MCP server. By default it
listens on `127.0.0.1` only and keeps LLM provider credentials on the server.

## Supported Versions

The project is continuously developed on `main` and has no versioned releases.

| Version | Supported |
|---------|-----------|
| `main` | :white_check_mark: |
| Older commits and forks | :x: |

## Reporting a Vulnerability

**Do not open a public issue for a security problem.** Report it privately:

- **GitHub Security Advisory (preferred)**:
  [Report a vulnerability](https://github.com/5throck/Humanize/security/advisories/new)
- **Fallback**: contact [@5throck](https://github.com/5throck) privately on GitHub.

Never include a live API key, `.env` contents, or personal text you polished with
the app in a report. Redact secrets and replace real input with a minimal sample.

### What to include

- A description of the issue and its potential impact
- The affected file, endpoint, or commit
- Reproduction steps or a minimal proof of concept
- Any suggested fix or mitigation

### Response timeline

| Stage | Target |
|-------|--------|
| Acknowledgement | within 48 hours |
| Initial assessment | within 7 days |
| Fix or mitigation | within 30 days for critical issues |

## Scope

In scope:

- Path traversal or unintended file access in the static server or `/api/*`
- XSS, HTML injection, or unsafe rendering in the web UI
- SSRF bypasses in the LLM proxy, including allowlist escapes and access to loopback or cloud metadata addresses
- Weaknesses in the `/env-save` write endpoint, such as missing loopback or same-origin enforcement
- Exposure of `LLM_API_KEY` or other `.env` values to the browser, logs, or error output
- Unsafe behavior in the MCP server or its tool surface
- Supply-chain risk in `serve.ts`, `lib/`, `engine/`, `scripts/`, `bun.lock`, or the GitHub Actions workflows
- Exposed secrets or credentials in the repository or its history

Out of scope:

- Output quality or rule accuracy, including text that still reads as AI-written — open a normal issue
- Prompt-injection results that only produce wrong or low-quality output
- Vulnerabilities in third-party LLM providers or in the upstream projects credited in `REFERENCES.md` — report them upstream
- Findings that require an already-compromised host, a malicious local user, or a modified `.env`
- Exposure that requires running the server with `--host 0.0.0.0` and a widened `LLM_ALLOWED_HOSTS`, unless the documented safeguard itself fails
- Denial of service against your own machine

## Disclosure Policy

- Please allow a reasonable window to fix the issue before public disclosure.
- We follow coordinated disclosure and will publish a GitHub Security Advisory once a fix is available.
- We credit reporters in the advisory unless anonymity is requested.

## Safe Harbor

Good-faith security research is welcome. We will not pursue legal action for
research that stays within this policy, avoids privacy violations, data
destruction, and service disruption, and uses only the minimum access needed to
demonstrate an issue.

## Repository Security Practices

- Secret scanning, push protection, Dependabot security updates, and CodeQL code scanning are enabled.
- The default bind address is loopback, the LLM proxy is allowlist-based, and cloud metadata addresses are always rejected.
- GitHub Actions are pinned and run with least-privilege `permissions`.
