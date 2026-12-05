// Proxy target allowlist for serve.ts (SSRF hardening).
//
// serve.ts forwards the browser's chat requests to a provider the browser names
// (X-Target-URL header or /proxy/<host>/<path>) and injects the matching API key from
// .env. Without a restriction that is a server-side request forgery primitive AND a way
// to send the user's API key to any host. This module answers one question: "may this
// target be called, and with which origin?"
//
// The returned URL is rebuilt from the allowlist's OWN origin string plus the caller's
// path and query, so the host the request actually goes to never comes from the caller.
//
// Allowed targets:
//   1. the provider hosts the browser UI ships as presets (BUILTIN_PROVIDER_ORIGINS)
//   2. the base URLs the operator configured (.env LLM_BASE_URL, preset default bases)
//   3. hosts listed in LLM_ALLOWED_HOSTS (comma separated: host, host:port or full URL)
//   4. loopback hosts (localhost, 127.0.0.1, ::1) — only while the server itself is bound
//      to loopback, so a --host 0.0.0.0 server is not a relay into the local machine
// Cloud-metadata endpoints are refused unconditionally, even if listed in (2) or (3).

const METADATA_HOSTS = new Set([
  "169.254.169.254",
  "169.254.170.2",
  "metadata.google.internal",
  "metadata.azure.com",
  "fd00:ec2::254",
]);

// Mirrors app.js PROVIDER_HINTS (test.mjs fails if a UI preset is missing here).
export const BUILTIN_PROVIDER_ORIGINS = [
  "https://api.openai.com",
  "https://openrouter.ai",
  "https://api.z.ai",
  "https://open.bigmodel.cn",
  "https://dashscope.aliyuncs.com",
  "https://api.deepseek.com",
  "https://api.moonshot.cn",
  "https://api.moonshot.ai",
  "https://api.groq.com",
  "https://api.together.xyz",
  "https://api.together.ai",
  "https://api.mistral.ai",
  "https://api.x.ai",
  "https://generativelanguage.googleapis.com",
  "https://api.anthropic.com",
];

// hostname -> the literal host text used when the origin is rebuilt (IPv6 needs brackets)
const LOOPBACK = { localhost: "localhost", "127.0.0.1": "127.0.0.1", "::1": "[::1]" };

export function normalizeHostname(hostname) {
  return String(hostname ?? "")
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "");
}

export function isLoopbackHostname(hostname) {
  return Object.hasOwn(LOOPBACK, normalizeHostname(hostname));
}

/** Split "a.com, b.com:8443 ,," into trimmed non-empty entries. */
export function parseHostList(raw) {
  return String(raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Build the hostname -> origin table. `baseUrls` are full URLs (only their origin is kept);
 * `extraHosts` are LLM_ALLOWED_HOSTS entries. Metadata hosts are never added.
 * @param {{baseUrls?: string[], extraHosts?: string[]}} [options]
 */
export function buildAllowedOrigins({ baseUrls = [], extraHosts = [] } = {}) {
  const table = new Map();
  const add = (url) => {
    const host = normalizeHostname(url.hostname);
    if (!host || METADATA_HOSTS.has(host)) return;
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    if (url.username || url.password) return;
    if (!table.has(host)) table.set(host, url.origin);
  };
  for (const origin of BUILTIN_PROVIDER_ORIGINS) add(new URL(origin));
  for (const base of baseUrls) {
    if (!base) continue;
    try {
      add(new URL(base));
    } catch {
      // not a URL — ignore
    }
  }
  for (const entry of extraHosts) {
    try {
      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(entry)) add(new URL(entry));
      else {
        const probe = new URL(`https://${entry}`);
        // a bare loopback entry means a local server, which is plain http
        add(isLoopbackHostname(probe.hostname) ? new URL(`http://${entry}`) : probe);
      }
    } catch {
      // malformed entry — ignore
    }
  }
  return table;
}

/** Bound to the loopback interface only? (serve.ts --host / HOST) */
export function isLoopbackBind(bindHost) {
  return isLoopbackHostname(bindHost);
}

/**
 * @param {URL} url        the caller-supplied target
 * @param {{ allowedOrigins: Map<string,string>, bindHost: string }} ctx
 * @returns {{ ok: true, url: URL } | { ok: false, reason: string }}
 */
export function resolveProxyTarget(url, { allowedOrigins, bindHost }) {
  const refuse = (reason) => ({ ok: false, reason });
  if (!(url instanceof URL)) return refuse("대상 URL이 올바르지 않습니다.");
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return refuse("대상 URL은 http/https여야 합니다.");
  }
  if (url.username || url.password) {
    return refuse("대상 URL에 인증 정보(user:pass@)를 포함할 수 없습니다.");
  }
  const host = normalizeHostname(url.hostname);
  if (METADATA_HOSTS.has(host)) {
    return refuse("클라우드 메타데이터 엔드포인트는 LLM 공급자 대상으로 허용되지 않습니다.");
  }

  const origin = allowedOrigins.get(host);
  if (origin !== undefined) {
    return { ok: true, url: new URL(origin + url.pathname + url.search) };
  }

  if (isLoopbackBind(bindHost) && Object.hasOwn(LOOPBACK, host)) {
    const port = url.port === "" ? "" : `:${Number.parseInt(url.port, 10)}`;
    const scheme = url.protocol === "https:" ? "https://" : "http://";
    return { ok: true, url: new URL(scheme + LOOPBACK[host] + port + url.pathname + url.search) };
  }

  const shown = host.length > 80 ? `${host.slice(0, 80)}…` : host;
  return refuse(
    `허용되지 않은 프록시 대상: ${shown} — 공식 공급자 주소, .env의 LLM_BASE_URL, ` +
      `또는 LLM_ALLOWED_HOSTS(쉼표로 구분)에 등록된 호스트만 전달합니다.`,
  );
}
