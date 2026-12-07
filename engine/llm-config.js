/*
 * HumanizeLlmConfig — persistence policy for the browser-side LLM settings.
 *
 * The API key is a credential: it must not be written to a durable browser
 * record. Policy (design 2026-12-05-code-scanning-remediation-design §5.5
 * Amendment 1): the key lives in page memory for the session only; durability
 * comes from the local server's .env store (serve.ts `/env-save`, injected
 * server-side when the browser sends no Authorization header). localStorage
 * carries the Base URL and model name only.
 *
 * load() also scrubs records written by older builds: a stored `apiKey` field
 * is deleted and the record is rewritten without it — ignoring the value
 * would leave the exposure this policy exists to close.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'humanize-llm-config';

  // Heal records saved with a literal "undefined"/"null" string (older bug).
  function cleanStr(v, fallback) {
    return (typeof v === 'string' && v && v !== 'undefined' && v !== 'null') ? v : fallback;
  }

  function has(obj, prop) {
    return Object.prototype.hasOwnProperty.call(obj, prop);
  }

  function readRecord(storage) {
    try {
      var raw = storage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      return null; // corrupt record or blocked storage — fall back to defaults
    }
  }

  function writeRecord(storage, record) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(record));
      return true;
    } catch (e) {
      return false; // private mode etc. — settings just won't persist
    }
  }

  /** The durable record: non-secret fields only. Never includes the key. */
  function toRecord(llm) {
    return {
      baseUrl: cleanStr(llm && llm.baseUrl, ''),
      model: cleanStr(llm && llm.model, '')
    };
  }

  /**
   * Read the durable record, scrubbing any credential an earlier build wrote.
   * Returns { config, scrubbed } where config.apiKey is always '' — the key is
   * memory-only and is never read back from storage.
   */
  function load(storage, defaults) {
    var stored = readRecord(storage) || {};
    var scrubbed = has(stored, 'apiKey');
    var config = {
      baseUrl: cleanStr(stored.baseUrl, (defaults && defaults.baseUrl) || ''),
      apiKey: '', // memory only
      model: cleanStr(stored.model, (defaults && defaults.model) || '')
    };
    if (scrubbed) {
      writeRecord(storage, toRecord(config));
    }
    return { config: config, scrubbed: scrubbed };
  }

  /** Persist the non-secret fields; the key stays in page memory. */
  function save(storage, llm) {
    var record = toRecord(llm);
    writeRecord(storage, record);
    return record;
  }

  /**
   * Request auth for /llm/chat/completions. With no browser key this returns
   * no header at all, so serve.ts injects the .env key for the target host.
   */
  function authHeaders(apiKey) {
    if (!apiKey) return {};
    return { Authorization: 'Bearer ' + apiKey };
  }

  window.HumanizeLlmConfig = {
    STORAGE_KEY: STORAGE_KEY,
    cleanStr: cleanStr,
    toRecord: toRecord,
    load: load,
    save: save,
    authHeaders: authHeaders
  };
})();
