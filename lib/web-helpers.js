/**
 * Pure web / media / search helpers (no Electron, no network).
 * Used by main-process IPC for fetch, media save, DDG/Bing parse,
 * GitHub + npm result shaping.
 */

const WEB_FETCH_TEXT_LIMIT = 9000;
const WEB_FETCH_PLAIN_LIMIT = 12000;
const WEB_SEARCH_RESULT_LIMIT = 8;
const MEDIA_MIN_IMAGE_BYTES = 512;
const MEDIA_MIN_SAVE_BYTES = 32;
const WEB_SEARCH_ENGINE_TIMEOUT_MS = 8000;
const WEB_FETCH_TIMEOUT_MS = 15000;
const WEB_API_TIMEOUT_MS = 12000;
const WEB_MEDIA_TIMEOUT_MS = 45000;
const WEB_HTTP_TIMEOUT_MS = 30000;
const WEB_FETCH_TIMEOUT_MAX_MS = 30000;
const WEB_MEDIA_TIMEOUT_MAX_MS = 120000;
const WEB_HTTP_TIMEOUT_MAX_MS = 120000;
const WEB_HTTP_TEXT_LIMIT = 50000;

const ORACLE_UA = "Mozilla/5.0 (ORACLE)";
const SEARCH_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ORACLE";
const BING_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";

/**
 * @param {*} html
 * @returns {string}
 */
function stripHtml(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @param {*} url
 * @returns {boolean}
 */
function isHttpUrl(url) {
  return /^https?:\/\//i.test(String(url || ""));
}

/**
 * @param {*} url
 * @returns {string}
 */
function requireHttpUrl(url) {
  const target = String(url || "");
  if (!isHttpUrl(target)) {
    const err = new Error("BAD_URL");
    err.code = "BAD_URL";
    throw err;
  }
  return target;
}

/**
 * @param {*} repo
 * @returns {boolean}
 */
function isValidGithubRepo(repo) {
  const r = String(repo || "").trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(r)) return false;
  // Reject path-ish segments (e.g. ../etc) even though "." is legal in GitHub names.
  if (/(^|\/)\.\.(\/|$)/.test(r) || /(^|\/)\.(\/|$)/.test(r)) return false;
  return true;
}

/**
 * @param {*} repo
 * @returns {string}
 */
function requireGithubRepo(repo) {
  const r = String(repo || "").trim();
  if (!isValidGithubRepo(r)) {
    const err = new Error("BAD_REPO");
    err.code = "BAD_REPO";
    throw err;
  }
  return r;
}

/**
 * Normalize GitHub search kind.
 * @param {*} kind
 * @returns {"code"|"repositories"}
 */
function normalizeGithubSearchKind(kind) {
  return String(kind || "repositories").toLowerCase() === "code" ? "code" : "repositories";
}

/**
 * Decode DuckDuckGo redirect links (`uddg=`).
 * @param {*} link
 * @returns {string}
 */
function unwrapDuckDuckGoUrl(link) {
  let out = String(link || "");
  const um = out.match(/[?&]uddg=([^&]+)/);
  if (um) {
    try {
      out = decodeURIComponent(um[1]);
    } catch (_) {}
  }
  return out;
}

/**
 * Parse DuckDuckGo HTML SERP markup.
 * @param {string} html
 * @param {{limit?:number, strip?:Function}} [opts]
 * @returns {{title:string,url:string,snippet:string}[]}
 */
function parseDdgHtmlResults(html, opts = {}) {
  const limit = Math.max(1, Number(opts.limit) || WEB_SEARCH_RESULT_LIMIT);
  const strip = typeof opts.strip === "function" ? opts.strip : stripHtml;
  const results = [];
  const re = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(String(html || ""))) && results.length < limit) {
    const link = unwrapDuckDuckGoUrl(m[1]);
    const title = strip(m[2]);
    if (title) results.push({ title, url: link, snippet: "" });
  }
  return results;
}

/**
 * Parse DuckDuckGo Lite SERP markup.
 * @param {string} html
 * @param {{limit?:number, strip?:Function}} [opts]
 * @returns {{title:string,url:string,snippet:string}[]}
 */
function parseDdgLiteResults(html, opts = {}) {
  const limit = Math.max(1, Number(opts.limit) || WEB_SEARCH_RESULT_LIMIT);
  const strip = typeof opts.strip === "function" ? opts.strip : stripHtml;
  const results = [];
  const re = /<a[^>]*href="([^"]+)"[^>]*class="result-link"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(String(html || ""))) && results.length < limit) {
    const link = unwrapDuckDuckGoUrl(m[1]);
    const title = strip(m[2]);
    if (title && isHttpUrl(link)) results.push({ title, url: link, snippet: "" });
  }
  return results;
}

/**
 * Parse Bing HTML SERP markup.
 * @param {string} html
 * @param {{limit?:number, strip?:Function, snippetLimit?:number}} [opts]
 * @returns {{title:string,url:string,snippet:string}[]}
 */
function parseBingResults(html, opts = {}) {
  const limit = Math.max(1, Number(opts.limit) || WEB_SEARCH_RESULT_LIMIT);
  const snippetLimit = Math.max(40, Number(opts.snippetLimit) || 220);
  const strip = typeof opts.strip === "function" ? opts.strip : stripHtml;
  const results = [];
  const re =
    /<li class="b_algo"[\s\S]*?<h2>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h2>([\s\S]*?)<\/li>/gi;
  let m;
  while ((m = re.exec(String(html || ""))) && results.length < limit) {
    const link = m[1];
    const title = strip(m[2]);
    const sn = strip(m[3]).slice(0, snippetLimit);
    if (title && isHttpUrl(link)) results.push({ title, url: link, snippet: sn });
  }
  return results;
}

/**
 * Shape a successful stripped web:fetch payload.
 * @param {{url:string,status:number,html:string,limit?:number}} opts
 */
function resolveTextLimit(value, fallback) {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

/**
 * Shape a successful stripped web:fetch payload.
 * @param {{url:string,status:number,html:string,limit?:number}} opts
 */
function summarizeWebFetchSuccess(opts = {}) {
  const limit = resolveTextLimit(opts.limit, WEB_FETCH_TEXT_LIMIT);
  return {
    url: String(opts.url || ""),
    status: Number(opts.status) || 0,
    text: stripHtml(opts.html).slice(0, limit)
  };
}

/**
 * Shape web:fetchPlain response (ok or HTTP error).
 * @param {{status:number,text:string,limit?:number}} opts
 */
function summarizeWebFetchPlain(opts = {}) {
  const limit = resolveTextLimit(opts.limit, WEB_FETCH_PLAIN_LIMIT);
  const status = Number(opts.status) || 0;
  const text = String(opts.text || "").slice(0, limit);
  if (status < 200 || status >= 300) {
    return { ok: false, status, text, error: "HTTP_" + status };
  }
  return { ok: true, status, text };
}

/**
 * Clamp a web fetch / search timeout.
 * @param {*} ms
 * @param {number} [fallback]
 * @param {number} [hardCap]
 * @returns {number}
 */
function clampWebTimeoutMs(ms, fallback, hardCap) {
  const cap = Math.max(1000, Number(hardCap) || WEB_FETCH_TIMEOUT_MAX_MS);
  const base = Math.max(500, Number(fallback) || WEB_FETCH_TIMEOUT_MS);
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return Math.min(base, cap);
  return Math.min(Math.max(500, Math.floor(n)), cap);
}

/**
 * @param {string} [message]
 * @returns {Error & {code:string}}
 */
function makeWebTimeoutError(message) {
  const err = new Error(message || "timeout");
  err.code = "TIMEOUT";
  return err;
}

/**
 * @param {string} [message]
 * @returns {Error & {code:string}}
 */
function makeWebCanceledError(message) {
  const err = new Error(message || "CANCELED: web fetch aborted");
  err.code = "CANCELED";
  return err;
}

/**
 * @param {*} err
 * @returns {boolean}
 */
function isWebTimeoutError(err) {
  if (err && err.code === "TIMEOUT") return true;
  const msg = String((err && err.message) || err || "");
  return /^timeout$/i.test(msg) || /\btimed?\s*out\b/i.test(msg);
}

/**
 * @param {*} err
 * @returns {boolean}
 */
function isWebCanceledError(err) {
  if (err && err.code === "CANCELED") return true;
  if (err && err.name === "AbortError") return true;
  const msg = String((err && err.message) || err || "");
  return /^(Cancelado|CANCELED)\b/i.test(msg) || /web fetch aborted|The user aborted|aborted/i.test(msg);
}

/**
 * Classify abort / timeout / other web fetch failures for IPC payloads.
 * @param {*} err
 * @returns {{error:string,code:string,canceled:boolean,timedOut:boolean}}
 */
function classifyWebFetchFailure(err) {
  if (isWebTimeoutError(err)) {
    return {
      error: String((err && err.message) || err || "timeout"),
      code: "TIMEOUT",
      canceled: false,
      timedOut: true
    };
  }
  if (isWebCanceledError(err)) {
    return {
      error: String((err && err.message) || err || "CANCELED: web fetch aborted"),
      code: "CANCELED",
      canceled: true,
      timedOut: false
    };
  }
  return {
    error: String((err && err.message) || err || "WEB_FETCH_FAILED"),
    code: (err && err.code) ? String(err.code) : "WEB_FETCH_FAILED",
    canceled: false,
    timedOut: false
  };
}

/**
 * @param {*} err
 * @param {*} url
 */
function summarizeWebFetchError(err, url) {
  const classified = classifyWebFetchFailure(err);
  return {
    url: String(url || ""),
    error: classified.error,
    code: classified.code,
    canceled: classified.canceled,
    timedOut: classified.timedOut
  };
}

/**
 * Fetch text with optional timeout + abort-registry cancel (Stop button).
 * Reuses a provider-style AbortController registry.
 * @param {{
 *   registry: { track: Function, release: Function },
 *   fetchImpl?: Function,
 *   AbortControllerImpl?: typeof AbortController,
 *   setTimeoutFn?: Function,
 *   clearTimeoutFn?: Function,
 *   isAbortError?: Function,
 *   defaultTimeoutMs?: number,
 *   maxTimeoutMs?: number
 * }} deps
 */
function createCancellableTimedFetchText(deps) {
  const registry = deps.registry;
  const fetchImpl = deps.fetchImpl || fetch;
  const AbortControllerImpl = deps.AbortControllerImpl || AbortController;
  const setTimeoutFn = deps.setTimeoutFn || setTimeout;
  const clearTimeoutFn = deps.clearTimeoutFn || clearTimeout;
  const isAbort =
    typeof deps.isAbortError === "function"
      ? deps.isAbortError
      : function (err) {
          return (err && err.name === "AbortError") || /abort(ed)?/i.test(String((err && err.message) || err || ""));
        };
  const defaultTimeoutMs = Number(deps.defaultTimeoutMs) || WEB_FETCH_TIMEOUT_MS;
  const maxTimeoutMs = Number(deps.maxTimeoutMs) || WEB_FETCH_TIMEOUT_MAX_MS;

  return async function fetchTextCancellableTimed(url, opts, ms) {
    const ctrl = registry.track();
    const timeoutMs = clampWebTimeoutMs(ms, defaultTimeoutMs, maxTimeoutMs);
    let timedOut = false;
    const timer = setTimeoutFn(() => {
      timedOut = true;
      try {
        ctrl.abort();
      } catch (_) {}
    }, timeoutMs);
    try {
      const res = await fetchImpl(
        url,
        Object.assign({}, opts || {}, { signal: ctrl.signal })
      );
      const text = await res.text();
      return { ok: true, status: res.status, text: text, headers: res.headers };
    } catch (e) {
      if (timedOut) throw makeWebTimeoutError("timeout");
      if ((ctrl.signal && ctrl.signal.aborted) || isAbort(e)) {
        throw makeWebCanceledError("CANCELED: web fetch aborted");
      }
      throw e;
    } finally {
      clearTimeoutFn(timer);
      registry.release(ctrl);
    }
  };
}

/**
 * Fetch JSON with optional timeout + abort-registry cancel (Stop button).
 * Used by GitHub / npm API helpers (same registry as web text fetch).
 * @param {{
 *   registry: { track: Function, release: Function },
 *   fetchImpl?: Function,
 *   AbortControllerImpl?: typeof AbortController,
 *   setTimeoutFn?: Function,
 *   clearTimeoutFn?: Function,
 *   isAbortError?: Function,
 *   defaultTimeoutMs?: number,
 *   maxTimeoutMs?: number
 * }} deps
 */
function createCancellableTimedFetchJson(deps) {
  const registry = deps.registry;
  const fetchImpl = deps.fetchImpl || fetch;
  const setTimeoutFn = deps.setTimeoutFn || setTimeout;
  const clearTimeoutFn = deps.clearTimeoutFn || clearTimeout;
  const isAbort =
    typeof deps.isAbortError === "function"
      ? deps.isAbortError
      : function (err) {
          return (err && err.name === "AbortError") || /abort(ed)?/i.test(String((err && err.message) || err || ""));
        };
  const defaultTimeoutMs = Number(deps.defaultTimeoutMs) || WEB_API_TIMEOUT_MS;
  const maxTimeoutMs = Number(deps.maxTimeoutMs) || WEB_FETCH_TIMEOUT_MAX_MS;

  return async function fetchJsonCancellableTimed(url, opts, ms) {
    const ctrl = registry.track();
    const timeoutMs = clampWebTimeoutMs(ms, defaultTimeoutMs, maxTimeoutMs);
    let timedOut = false;
    const timer = setTimeoutFn(() => {
      timedOut = true;
      try {
        ctrl.abort();
      } catch (_) {}
    }, timeoutMs);
    try {
      const res = await fetchImpl(
        url,
        Object.assign({}, opts || {}, { signal: ctrl.signal })
      );
      let data = null;
      try {
        data = await res.json();
      } catch (_) {
        data = null;
      }
      return { ok: !!res.ok, status: res.status, data: data, headers: res.headers };
    } catch (e) {
      if (timedOut) throw makeWebTimeoutError("timeout");
      if ((ctrl.signal && ctrl.signal.aborted) || isAbort(e)) {
        throw makeWebCanceledError("CANCELED: web fetch aborted");
      }
      throw e;
    } finally {
      clearTimeoutFn(timer);
      registry.release(ctrl);
    }
  };
}

/**
 * Fetch binary body with optional timeout + abort-registry cancel (Stop button).
 * Used by media:fetchBinary, media:saveToDownloads (http), workspace/MCP download_file.
 * @param {{
 *   registry: { track: Function, release: Function },
 *   fetchImpl?: Function,
 *   BufferImpl?: { from: Function },
 *   setTimeoutFn?: Function,
 *   clearTimeoutFn?: Function,
 *   isAbortError?: Function,
 *   defaultTimeoutMs?: number,
 *   maxTimeoutMs?: number
 * }} deps
 */
function createCancellableTimedFetchBinary(deps) {
  const registry = deps.registry;
  const fetchImpl = deps.fetchImpl || fetch;
  const setTimeoutFn = deps.setTimeoutFn || setTimeout;
  const clearTimeoutFn = deps.clearTimeoutFn || clearTimeout;
  const BufferImpl = deps.BufferImpl || Buffer;
  const isAbort =
    typeof deps.isAbortError === "function"
      ? deps.isAbortError
      : function (err) {
          return (err && err.name === "AbortError") || /abort(ed)?/i.test(String((err && err.message) || err || ""));
        };
  const defaultTimeoutMs = Number(deps.defaultTimeoutMs) || WEB_MEDIA_TIMEOUT_MS;
  const maxTimeoutMs = Number(deps.maxTimeoutMs) || WEB_MEDIA_TIMEOUT_MAX_MS;

  return async function fetchBinaryCancellableTimed(url, opts, ms) {
    const ctrl = registry.track();
    const timeoutMs = clampWebTimeoutMs(ms, defaultTimeoutMs, maxTimeoutMs);
    let timedOut = false;
    const timer = setTimeoutFn(() => {
      timedOut = true;
      try {
        ctrl.abort();
      } catch (_) {}
    }, timeoutMs);
    try {
      const res = await fetchImpl(
        url,
        Object.assign({}, opts || {}, { signal: ctrl.signal })
      );
      const ab = await res.arrayBuffer();
      const buffer = BufferImpl.from(ab);
      const headers = res.headers;
      const contentType =
        headers && typeof headers.get === "function"
          ? String(headers.get("content-type") || "application/octet-stream")
          : "application/octet-stream";
      return {
        ok: !!res.ok,
        status: res.status,
        buffer: buffer,
        headers: headers,
        contentType: contentType
      };
    } catch (e) {
      if (timedOut) throw makeWebTimeoutError("timeout");
      if ((ctrl.signal && ctrl.signal.aborted) || isAbort(e)) {
        throw makeWebCanceledError("CANCELED: web fetch aborted");
      }
      throw e;
    } finally {
      clearTimeoutFn(timer);
      registry.release(ctrl);
    }
  };
}

/**
 * Shape GitHub / npm search IPC failures with cancel + timeout flags.
 * @param {*} err
 * @param {{query?:string,kind?:string}} [base]
 * @returns {{query:string,kind?:string,results:Array,error:string,code:string,canceled:boolean,timedOut:boolean}}
 */
function summarizeApiSearchFailure(err, base) {
  const classified = classifyWebFetchFailure(err);
  const out = {
    query: String((base && base.query) || ""),
    results: [],
    error: classified.error,
    code: classified.code,
    canceled: classified.canceled,
    timedOut: classified.timedOut
  };
  if (base && base.kind != null) out.kind = normalizeGithubSearchKind(base.kind);
  return out;
}

/**
 * Shape media / download IPC failures with cancel + timeout flags.
 * @param {*} err
 * @param {Object} [base]
 * @returns {{ok:false,error:string,code:string,canceled:boolean,timedOut:boolean}}
 */
function summarizeMediaFetchFailure(err, base) {
  const classified = classifyWebFetchFailure(err);
  return Object.assign(
    {
      ok: false,
      error: classified.error,
      code: classified.code,
      canceled: classified.canceled,
      timedOut: classified.timedOut
    },
    base || {}
  );
}

/**
 * Normalize HTTP verb for generic httpRequest / MCP http_request.
 * @param {*} method
 * @returns {string}
 */
function normalizeHttpMethod(method) {
  const m = String(method == null ? "GET" : method)
    .toUpperCase()
    .trim();
  return m || "GET";
}

/**
 * Build fetch init (method/headers/body/redirect) for generic HTTP tool.
 * @param {{method?:*,headers?:*,body?:*}} [opts]
 * @param {{userAgent?:string}} [defaults]
 * @returns {{method:string,headers:Object,body?:string,redirect:string}}
 */
function buildHttpRequestInit(opts, defaults) {
  const o = opts || {};
  const method = normalizeHttpMethod(o.method);
  const headers = Object.assign(
    { "user-agent": (defaults && defaults.userAgent) || ORACLE_UA },
    o.headers && typeof o.headers === "object" && !Array.isArray(o.headers) ? o.headers : {}
  );
  const init = { method: method, headers: headers, redirect: "follow" };
  if (method !== "GET" && method !== "HEAD" && o.body != null) {
    init.body = typeof o.body === "string" ? o.body : JSON.stringify(o.body);
    if (!headers["content-type"] && !headers["Content-Type"]) {
      headers["content-type"] = "application/json";
    }
  }
  return init;
}

/**
 * Convert Fetch Headers (or plain object) to a plain JSON-safe object.
 * @param {*} headers
 * @returns {Object}
 */
function headersToPlainObject(headers) {
  if (!headers) return {};
  if (typeof headers.entries === "function") {
    try {
      return Object.fromEntries(headers.entries());
    } catch (_) {}
  }
  if (typeof headers === "object" && typeof headers.get !== "function") {
    return Object.assign({}, headers);
  }
  return {};
}

/**
 * Shape successful generic httpRequest payloads (truncate body).
 * @param {{ok?:boolean,status?:number,headers?:*,text?:*}} res
 * @param {{textLimit?:number}} [opts]
 * @returns {{ok:boolean,status:number,headers:Object,text:string}}
 */
function summarizeHttpRequestSuccess(res, opts) {
  const limit = Math.max(
    256,
    Number((opts && opts.textLimit) || WEB_HTTP_TEXT_LIMIT) || WEB_HTTP_TEXT_LIMIT
  );
  return {
    ok: !!(res && res.ok),
    status: Number((res && res.status) || 0) || 0,
    headers: headersToPlainObject(res && res.headers),
    text: String((res && res.text) || "").slice(0, limit)
  };
}

/**
 * Shape generic httpRequest IPC failures with cancel + timeout flags.
 * @param {*} err
 * @param {Object} [base]
 * @returns {{ok:false,error:string,code:string,canceled:boolean,timedOut:boolean}}
 */
function summarizeHttpRequestFailure(err, base) {
  const classified = classifyWebFetchFailure(err);
  return Object.assign(
    {
      ok: false,
      error: classified.error,
      code: classified.code,
      canceled: classified.canceled,
      timedOut: classified.timedOut
    },
    base || {}
  );
}

/**
 * Generic HTTP GET/POST (etc.) with timeout + abort-registry cancel (Stop button).
 * Used by workspace:httpRequest + MCP http_request.
 * @param {{
 *   registry: { track: Function, release: Function },
 *   fetchImpl?: Function,
 *   setTimeoutFn?: Function,
 *   clearTimeoutFn?: Function,
 *   isAbortError?: Function,
 *   defaultTimeoutMs?: number,
 *   maxTimeoutMs?: number
 * }} deps
 */
function createCancellableTimedFetchHttp(deps) {
  const registry = deps.registry;
  const fetchImpl = deps.fetchImpl || fetch;
  const setTimeoutFn = deps.setTimeoutFn || setTimeout;
  const clearTimeoutFn = deps.clearTimeoutFn || clearTimeout;
  const isAbort =
    typeof deps.isAbortError === "function"
      ? deps.isAbortError
      : function (err) {
          return (err && err.name === "AbortError") || /abort(ed)?/i.test(String((err && err.message) || err || ""));
        };
  const defaultTimeoutMs = Number(deps.defaultTimeoutMs) || WEB_HTTP_TIMEOUT_MS;
  const maxTimeoutMs = Number(deps.maxTimeoutMs) || WEB_HTTP_TIMEOUT_MAX_MS;

  return async function fetchHttpCancellableTimed(url, opts, ms) {
    const ctrl = registry.track();
    const timeoutMs = clampWebTimeoutMs(ms, defaultTimeoutMs, maxTimeoutMs);
    let timedOut = false;
    const timer = setTimeoutFn(() => {
      timedOut = true;
      try {
        ctrl.abort();
      } catch (_) {}
    }, timeoutMs);
    try {
      const res = await fetchImpl(
        url,
        Object.assign({}, opts || {}, { signal: ctrl.signal })
      );
      const text = await res.text();
      return {
        ok: !!res.ok,
        status: res.status,
        text: text,
        headers: res.headers
      };
    } catch (e) {
      if (timedOut) throw makeWebTimeoutError("timeout");
      if ((ctrl.signal && ctrl.signal.aborted) || isAbort(e)) {
        throw makeWebCanceledError("CANCELED: web fetch aborted");
      }
      throw e;
    } finally {
      clearTimeoutFn(timer);
      registry.release(ctrl);
    }
  };
}

/**
 * Cascade DuckDuckGo HTML → Lite → Bing (or custom engines).
 * Stops immediately on user cancel; continues after timeout / empty / other errors.
 * @param {Array<{name:string, run: Function}>} engines
 * @param {*} query
 * @returns {Promise<{query:string,engine?:string,results:Array,error?:string,code?:string,canceled?:boolean,timedOut?:boolean}>}
 */
async function runWebSearchCascade(engines, query) {
  const q = String(query || "").trim();
  if (!q) return { query: q, results: [] };
  const list = Array.isArray(engines) ? engines : [];
  let lastErr = "";
  let lastCode = "";
  let sawTimeout = false;
  for (let i = 0; i < list.length; i++) {
    const eng = list[i];
    if (!eng || typeof eng.run !== "function") continue;
    try {
      const r = await eng.run(q);
      if (r && r.length) {
        return { query: q, engine: eng.name || ("engine" + i), results: r };
      }
    } catch (e) {
      const classified = classifyWebFetchFailure(e);
      lastErr = classified.error;
      lastCode = classified.code;
      if (classified.canceled) {
        return {
          query: q,
          results: [],
          error: classified.error,
          code: "CANCELED",
          canceled: true,
          timedOut: false
        };
      }
      if (classified.timedOut) sawTimeout = true;
    }
  }
  return {
    query: q,
    results: [],
    error: lastErr || "sin resultados en ningun motor",
    code: lastCode || (sawTimeout ? "TIMEOUT" : undefined),
    canceled: false,
    timedOut: !!(sawTimeout && (!lastCode || lastCode === "TIMEOUT"))
  };
}

/**
 * Classify media fetch content-type / body before treating as image.
 * @param {string} contentType
 * @param {string} [bodyText]
 * @returns {{ok:true,mime:string}|{ok:false,error:string}}
 */
function classifyMediaContentType(contentType, bodyText) {
  const ct = String(contentType || "application/octet-stream");
  if (!/image\//i.test(ct) && !ct.includes("octet-stream")) {
    const text = String(bodyText || "");
    if (/low balance|upgrade|not enough funding/i.test(text)) {
      return { ok: false, error: "LOW_BALANCE" };
    }
    return { ok: false, error: "NOT_IMAGE:" + ct.slice(0, 60) };
  }
  const mime = ct.split(";")[0].trim() || "image/jpeg";
  return { ok: true, mime };
}

/**
 * @param {number} byteLength
 * @param {number} [min]
 * @returns {boolean}
 */
function mediaBytesTooSmall(byteLength, min) {
  const floor = Math.max(1, Number(min) || MEDIA_MIN_IMAGE_BYTES);
  return !(Number(byteLength) >= floor);
}

/**
 * Build a data-URL payload for media:fetchBinary success.
 * @param {{mime:string,base64:string,bytes:number}} opts
 */
function summarizeMediaBinarySuccess(opts = {}) {
  const mime = String(opts.mime || "image/jpeg").split(";")[0].trim() || "image/jpeg";
  const b64 = String(opts.base64 || "");
  const bytes = Number(opts.bytes) || 0;
  return { ok: true, dataUrl: "data:" + mime + ";base64," + b64, bytes };
}

/**
 * Parse a data: URL into mime + base64 payload.
 * @param {string} dataUrl
 * @returns {{mime:string,base64:string}|null}
 */
function parseDataUrl(dataUrl) {
  const raw = String(dataUrl || "");
  if (!raw.startsWith("data:")) return null;
  const comma = raw.indexOf(",");
  if (comma < 0) return null;
  const header = raw.slice(5, comma);
  const mime = (header.split(";")[0] || "image/png").trim() || "image/png";
  return { mime, base64: raw.slice(comma + 1) };
}

/**
 * Map MIME type to a common download extension.
 * @param {string} mime
 * @returns {string}
 */
function extensionForMime(mime) {
  const m = String(mime || "");
  if (/jpeg|jpg/i.test(m)) return "jpg";
  if (/webp/i.test(m)) return "webp";
  if (/gif/i.test(m)) return "gif";
  if (/mp4/i.test(m)) return "mp4";
  if (/webm/i.test(m)) return "webm";
  if (/^video\//i.test(m)) return "mp4";
  if (/png/i.test(m)) return "png";
  return "png";
}

/**
 * Sanitize a user/agent-supplied download filename.
 * @param {*} name
 * @param {string} [ext]
 * @returns {string}
 */
function sanitizeDownloadFilename(name, ext) {
  const fallbackExt = String(ext || "png").replace(/^\./, "") || "png";
  let base = String(name || ("oracle-" + Date.now() + "." + fallbackExt)).replace(/[<>:"/\\|?*]/g, "_");
  if (!base.includes(".")) base = base + "." + fallbackExt;
  return base;
}

/**
 * Resolve media save input: data URL vs remote http(s) URL.
 * @param {{dataUrl?:string,url?:string,filename?:string}} opts
 * @returns {{kind:"data",mime:string,base64:string,filename?:string}|{kind:"http",url:string,filename?:string}|{kind:"empty"}|{kind:"bad_data"}}
 */
function resolveMediaSaveSource(opts = {}) {
  const dataUrl = String(opts.dataUrl || opts.url || "");
  if (!dataUrl) return { kind: "empty" };
  if (dataUrl.startsWith("data:")) {
    const parsed = parseDataUrl(dataUrl);
    if (!parsed) return { kind: "bad_data" };
    return {
      kind: "data",
      mime: parsed.mime,
      base64: parsed.base64,
      filename: opts.filename ? String(opts.filename) : undefined
    };
  }
  if (isHttpUrl(dataUrl)) {
    return {
      kind: "http",
      url: dataUrl,
      filename: opts.filename ? String(opts.filename) : undefined
    };
  }
  // Treat bare base64 / unknown as data payload with default mime (legacy path).
  return {
    kind: "data",
    mime: "image/png",
    base64: dataUrl,
    filename: opts.filename ? String(opts.filename) : undefined
  };
}

/**
 * Map GitHub search API JSON → agent-friendly results.
 * @param {*} data
 * @param {"code"|"repositories"} kind
 * @param {string} query
 */
function mapGithubSearchResults(data, kind, query) {
  const q = String(query || "");
  const k = normalizeGithubSearchKind(kind);
  if (k === "code") {
    return {
      query: q,
      kind: k,
      results: (data && data.items ? data.items : []).map(function (item) {
        return {
          name: item.name,
          path: item.path,
          repo: item.repository && item.repository.full_name,
          url: item.html_url,
          snippet: ((item.text_matches || [])
            .map(function (t) {
              return t.fragment;
            })
            .join(" ") || "").slice(0, 260)
        };
      })
    };
  }
  return {
    query: q,
    kind: k,
    results: (data && data.items ? data.items : []).map(function (item) {
      return {
        name: item.full_name,
        url: item.html_url,
        stars: item.stargazers_count,
        description: item.description || "",
        language: item.language || "",
        updated: item.updated_at,
        license: (item.license && item.license.spdx_id) || ""
      };
    })
  };
}

/**
 * Map npm registry search JSON → agent-friendly results.
 * @param {*} data
 * @param {string} query
 */
function mapNpmSearchResults(data, query) {
  const q = String(query || "");
  return {
    query: q,
    results: (data && data.objects ? data.objects : []).map(function (obj) {
      const pkg = obj.package || {};
      return {
        name: pkg.name || "",
        version: pkg.version || "",
        description: (pkg.description || "").slice(0, 220),
        url:
          (pkg.links && pkg.links.npm) ||
          "https://www.npmjs.com/package/" + encodeURIComponent(pkg.name || ""),
        score: obj.score && obj.score.final
      };
    })
  };
}

/**
 * Cap GitHub list page size.
 * @param {*} max
 * @param {number} [fallback]
 * @param {number} [hardCap]
 */
function clampGithubListMax(max, fallback, hardCap) {
  const fb = Number(fallback) || 10;
  const cap = Number(hardCap) || 30;
  const n = Number(max);
  if (!Number.isFinite(n) || n <= 0) return Math.min(fb, cap);
  return Math.min(n, cap);
}

/**
 * Map GitHub issues list (filter PRs).
 * @param {*} data
 */
function mapGithubIssues(data) {
  return {
    issues: (Array.isArray(data) ? data : [])
      .filter(function (i) {
        return !i.pull_request;
      })
      .map(function (i) {
        return {
          number: i.number,
          title: i.title,
          state: i.state,
          url: i.html_url,
          user: i.user && i.user.login,
          labels: (i.labels || [])
            .map(function (l) {
              return l.name;
            })
            .join(", "),
          body: String(i.body || "").slice(0, 600)
        };
      })
  };
}

/**
 * Map GitHub pull requests list.
 * @param {*} data
 */
function mapGithubPulls(data) {
  return {
    pulls: (Array.isArray(data) ? data : []).map(function (p) {
      return {
        number: p.number,
        title: p.title,
        state: p.state,
        url: p.html_url,
        user: p.user && p.user.login,
        head: p.head && p.head.ref,
        base: p.base && p.base.ref,
        body: String(p.body || "").slice(0, 600)
      };
    })
  };
}

module.exports = {
  WEB_FETCH_TEXT_LIMIT,
  WEB_FETCH_PLAIN_LIMIT,
  WEB_SEARCH_RESULT_LIMIT,
  MEDIA_MIN_IMAGE_BYTES,
  MEDIA_MIN_SAVE_BYTES,
  WEB_SEARCH_ENGINE_TIMEOUT_MS,
  WEB_FETCH_TIMEOUT_MS,
  WEB_API_TIMEOUT_MS,
  WEB_MEDIA_TIMEOUT_MS,
  WEB_HTTP_TIMEOUT_MS,
  WEB_FETCH_TIMEOUT_MAX_MS,
  WEB_MEDIA_TIMEOUT_MAX_MS,
  WEB_HTTP_TIMEOUT_MAX_MS,
  WEB_HTTP_TEXT_LIMIT,
  ORACLE_UA,
  SEARCH_UA,
  BING_UA,
  stripHtml,
  isHttpUrl,
  requireHttpUrl,
  isValidGithubRepo,
  requireGithubRepo,
  normalizeGithubSearchKind,
  unwrapDuckDuckGoUrl,
  parseDdgHtmlResults,
  parseDdgLiteResults,
  parseBingResults,
  clampWebTimeoutMs,
  makeWebTimeoutError,
  makeWebCanceledError,
  isWebTimeoutError,
  isWebCanceledError,
  classifyWebFetchFailure,
  createCancellableTimedFetchText,
  createCancellableTimedFetchJson,
  createCancellableTimedFetchBinary,
  createCancellableTimedFetchHttp,
  summarizeApiSearchFailure,
  summarizeMediaFetchFailure,
  normalizeHttpMethod,
  buildHttpRequestInit,
  headersToPlainObject,
  summarizeHttpRequestSuccess,
  summarizeHttpRequestFailure,
  runWebSearchCascade,
  summarizeWebFetchSuccess,
  summarizeWebFetchPlain,
  summarizeWebFetchError,
  classifyMediaContentType,
  mediaBytesTooSmall,
  summarizeMediaBinarySuccess,
  parseDataUrl,
  extensionForMime,
  sanitizeDownloadFilename,
  resolveMediaSaveSource,
  mapGithubSearchResults,
  mapNpmSearchResults,
  clampGithubListMax,
  mapGithubIssues,
  mapGithubPulls
};
