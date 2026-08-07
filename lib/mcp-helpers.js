/**
 * Pure MCP external-tool cancel / timeout helpers (no Electron / no MCP SDK).
 * Used by main-process Stop → abort in-flight external MCP callTool / listTools races.
 */

const MCP_TOOL_TIMEOUT_MS = 60000;
const MCP_TOOL_TIMEOUT_MAX_MS = 180000;
const MCP_CONNECT_TIMEOUT_MS = 8000;
const MCP_LIST_TIMEOUT_MS = 8000;

/**
 * @param {*} ms
 * @param {number} [fallback]
 * @param {number} [max]
 * @returns {number}
 */
function clampMcpTimeoutMs(ms, fallback, max) {
  const base = Number(fallback) || MCP_TOOL_TIMEOUT_MS;
  const cap = Number(max) || MCP_TOOL_TIMEOUT_MAX_MS;
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return Math.min(base, cap);
  return Math.min(Math.max(500, Math.floor(n)), cap);
}

/**
 * @param {string} [message]
 * @returns {Error & {code:string}}
 */
function makeMcpTimeoutError(message) {
  const err = new Error(message || "timeout");
  err.code = "TIMEOUT";
  return err;
}

/**
 * @param {string} [message]
 * @returns {Error & {code:string}}
 */
function makeMcpCanceledError(message) {
  const err = new Error(message || "CANCELED: mcp tool aborted");
  err.code = "CANCELED";
  return err;
}

/**
 * @param {*} err
 * @returns {boolean}
 */
function isMcpTimeoutError(err) {
  if (err && err.code === "TIMEOUT") return true;
  const msg = String((err && err.message) || err || "");
  return /^timeout$/i.test(msg) || /\btimed?\s*out\b/i.test(msg) || /MCP .*timeout/i.test(msg);
}

/**
 * @param {*} err
 * @returns {boolean}
 */
function isMcpCanceledError(err) {
  if (err && err.code === "CANCELED") return true;
  if (err && err.name === "AbortError") return true;
  const msg = String((err && err.message) || err || "");
  return (
    /^(Cancelado|CANCELED)\b/i.test(msg) ||
    /mcp (tool|listTools|list|connect) aborted|The user aborted|aborted/i.test(msg)
  );
}

/**
 * @param {*} err
 * @returns {{error:string,code:string,canceled:boolean,timedOut:boolean}}
 */
function classifyMcpCallFailure(err) {
  if (isMcpTimeoutError(err)) {
    return {
      error: String((err && err.message) || err || "timeout"),
      code: "TIMEOUT",
      canceled: false,
      timedOut: true
    };
  }
  if (isMcpCanceledError(err)) {
    return {
      error: String((err && err.message) || err || "CANCELED: mcp tool aborted"),
      code: "CANCELED",
      canceled: true,
      timedOut: false
    };
  }
  return {
    error: String((err && err.message) || err || "MCP_CALL_FAILED"),
    code: (err && err.code) ? String(err.code) : "MCP_CALL_FAILED",
    canceled: false,
    timedOut: false
  };
}

/**
 * Shape IPC / agent-facing MCP call failures.
 * @param {*} err
 * @param {{tool?:string,server?:string}} [meta]
 */
function summarizeMcpCallFailure(err, meta) {
  const m = meta || {};
  const classified = classifyMcpCallFailure(err);
  return {
    ok: false,
    tool: m.tool ? String(m.tool) : "",
    server: m.server ? String(m.server) : "",
    error: classified.error,
    code: classified.code,
    canceled: classified.canceled,
    timedOut: classified.timedOut
  };
}

/**
 * Shape IPC / agent-facing MCP listTools failures (Stop / timeout).
 * Always includes `tools: []` so UI can keep `(result && result.tools) || []`.
 * @param {*} err
 * @param {{server?:string}} [meta]
 */
function summarizeMcpListToolsFailure(err, meta) {
  const m = meta || {};
  const classified = classifyMcpCallFailure(err);
  const error =
    classified.canceled
      ? (classified.error && /listTools/i.test(classified.error)
        ? classified.error
        : "CANCELED: mcp listTools aborted")
      : classified.error;
  return {
    ok: false,
    tools: [],
    server: m.server ? String(m.server) : "",
    error: error,
    code: classified.code,
    canceled: classified.canceled,
    timedOut: classified.timedOut
  };
}

/**
 * Race an async MCP call against Stop (registry abort) + timeout.
 * Underlying MCP SDK callTool/listTools may keep running; callers may disconnect on cancel/timeout.
 * @param {{
 *   registry: { track: Function, release: Function },
 *   setTimeoutFn?: Function,
 *   clearTimeoutFn?: Function,
 *   isAbortError?: Function,
 *   defaultTimeoutMs?: number,
 *   maxTimeoutMs?: number,
 *   cancelMessage?: string
 * }} deps
 */
function createCancellableTimedMcpCall(deps) {
  const registry = deps.registry;
  const setTimeoutFn = deps.setTimeoutFn || setTimeout;
  const clearTimeoutFn = deps.clearTimeoutFn || clearTimeout;
  const cancelMessage = String(deps.cancelMessage || "CANCELED: mcp tool aborted");
  const isAbort =
    typeof deps.isAbortError === "function"
      ? deps.isAbortError
      : function (err) {
          return (err && err.name === "AbortError") || /abort(ed)?/i.test(String((err && err.message) || err || ""));
        };
  const defaultTimeoutMs = Number(deps.defaultTimeoutMs) || MCP_TOOL_TIMEOUT_MS;
  const maxTimeoutMs = Number(deps.maxTimeoutMs) || MCP_TOOL_TIMEOUT_MAX_MS;

  return async function runCancellableTimedMcpCall(callFn, ms) {
    if (typeof callFn !== "function") {
      throw new Error("MCP_CALL_FN_REQUIRED");
    }
    const ctrl = registry.track();
    const timeoutMs = clampMcpTimeoutMs(ms, defaultTimeoutMs, maxTimeoutMs);
    let timedOut = false;
    const timer = setTimeoutFn(() => {
      timedOut = true;
      try {
        ctrl.abort();
      } catch (_) {}
    }, timeoutMs);

    const abortPromise = new Promise(function (_, reject) {
      const onAbort = function () {
        if (timedOut) reject(makeMcpTimeoutError("timeout"));
        else reject(makeMcpCanceledError(cancelMessage));
      };
      if (ctrl.signal && ctrl.signal.aborted) {
        onAbort();
        return;
      }
      if (ctrl.signal && typeof ctrl.signal.addEventListener === "function") {
        ctrl.signal.addEventListener("abort", onAbort, { once: true });
      }
    });

    try {
      const result = await Promise.race([
        Promise.resolve().then(function () {
          return callFn({ signal: ctrl.signal });
        }),
        abortPromise
      ]);
      return result;
    } catch (e) {
      if (timedOut || isMcpTimeoutError(e)) throw makeMcpTimeoutError("timeout");
      if ((ctrl.signal && ctrl.signal.aborted) || isAbort(e) || isMcpCanceledError(e)) {
        throw makeMcpCanceledError(cancelMessage);
      }
      throw e;
    } finally {
      clearTimeoutFn(timer);
      registry.release(ctrl);
    }
  };
}

/**
 * Lightweight promise timeout (connect / listTools). Does not cancel the underlying work.
 * @param {Promise<*>} promise
 * @param {number} ms
 * @param {string} [label]
 * @param {{ setTimeoutFn?: Function, clearTimeoutFn?: Function }} [opts]
 */
function withMcpTimeout(promise, ms, label, opts) {
  const setTimeoutFn = (opts && opts.setTimeoutFn) || setTimeout;
  const clearTimeoutFn = (opts && opts.clearTimeoutFn) || clearTimeout;
  const timeoutMs = clampMcpTimeoutMs(ms, MCP_CONNECT_TIMEOUT_MS, MCP_TOOL_TIMEOUT_MAX_MS);
  return new Promise(function (resolve, reject) {
    let done = false;
    const timer = setTimeoutFn(function () {
      if (done) return;
      done = true;
      reject(makeMcpTimeoutError(label || "timeout"));
    }, timeoutMs);
    Promise.resolve(promise).then(
      function (v) {
        if (done) return;
        done = true;
        clearTimeoutFn(timer);
        resolve(v);
      },
      function (e) {
        if (done) return;
        done = true;
        clearTimeoutFn(timer);
        reject(e);
      }
    );
  });
}

module.exports = {
  MCP_TOOL_TIMEOUT_MS,
  MCP_TOOL_TIMEOUT_MAX_MS,
  MCP_CONNECT_TIMEOUT_MS,
  MCP_LIST_TIMEOUT_MS,
  clampMcpTimeoutMs,
  makeMcpTimeoutError,
  makeMcpCanceledError,
  isMcpTimeoutError,
  isMcpCanceledError,
  classifyMcpCallFailure,
  summarizeMcpCallFailure,
  summarizeMcpListToolsFailure,
  createCancellableTimedMcpCall,
  withMcpTimeout
};
