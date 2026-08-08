/**
 * Pure MCP external-tool cancel / timeout helpers (no Electron / no MCP SDK).
 * Used by main-process Stop → abort in-flight external MCP callTool / listTools races.
 */

const MCP_TOOL_TIMEOUT_MS = 60000;
const MCP_TOOL_TIMEOUT_MAX_MS = 180000;
const MCP_CONNECT_TIMEOUT_MS = 8000;
const MCP_LIST_TIMEOUT_MS = 8000;
/** Grace after SIGTERM before SIGKILL when force-closing a stdio MCP child. */
const MCP_STDIO_KILL_GRACE_MS = 500;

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

/**
 * Resolve the Node child_process handle from an MCP SDK StdioClientTransport (or mock).
 * @param {*} transport
 * @returns {import("node:child_process").ChildProcess|null}
 */
function getMcpTransportChild(transport) {
  if (!transport || typeof transport !== "object") return null;
  if (transport._process && typeof transport._process.kill === "function") {
    return transport._process;
  }
  if (transport.process && typeof transport.process.kill === "function") {
    return transport.process;
  }
  return null;
}

/**
 * @param {*} child
 * @returns {boolean}
 */
function mcpChildStillRunning(child) {
  if (!child) return false;
  if (child.killed === true) return false;
  if (child.exitCode != null || child.signalCode != null) return false;
  return true;
}

/**
 * Unix/macOS can kill a whole process group via negative PID when the MCP stdio
 * child was spawned with `detached: true` (so pid === pgid).
 * @param {string} [platform]
 * @returns {boolean}
 */
function supportsMcpProcessGroupKill(platform) {
  const p = String(platform || (typeof process !== "undefined" ? process.platform : "") || "");
  return p === "linux" || p === "darwin" || p === "freebsd" || p === "openbsd";
}

/**
 * Windows kills an MCP stdio process tree via `taskkill /T` (and `/F` on escalate).
 * @param {string} [platform]
 * @returns {boolean}
 */
function supportsMcpTreeKill(platform) {
  const p = String(platform || (typeof process !== "undefined" ? process.platform : "") || "");
  return p === "win32";
}

/**
 * @param {number|string|null|undefined} pid
 * @returns {number|null} negative PID for process.kill, or null
 */
function mcpProcessGroupKillTarget(pid) {
  const n = Number(pid);
  if (!Number.isFinite(n) || n <= 0) return null;
  return -Math.floor(n);
}

/**
 * Build `taskkill` argv for a Windows process-tree kill.
 * Soft: `/PID <pid> /T` · Force (SIGKILL escalate): adds `/F`.
 * @param {number|string|null|undefined} pid
 * @param {{ force?: boolean }} [opts]
 * @returns {string[]|null}
 */
function buildMcpTreeKillArgs(pid, opts) {
  const n = Number(pid);
  if (!Number.isFinite(n) || n <= 0) return null;
  const args = ["/PID", String(Math.floor(n)), "/T"];
  if (opts && opts.force) args.push("/F");
  return args;
}

/**
 * Run Windows `taskkill /T` (+ optional `/F`). Injectable for unit tests.
 * Treats "process not found" as success (already gone).
 * @param {number|string|null|undefined} pid
 * @param {{
 *   force?: boolean,
 *   execFileSyncFn?: Function,
 *   taskkillCmd?: string,
 *   timeoutMs?: number
 * }} [opts]
 * @returns {{ok:boolean,treeKill:boolean,target:number|null,force:boolean,alreadyGone?:boolean,error?:string}}
 */
function runMcpTreeKill(pid, opts) {
  opts = opts || {};
  const force = opts.force === true;
  const args = buildMcpTreeKillArgs(pid, { force: force });
  if (!args) {
    return { ok: false, treeKill: true, target: null, force: force };
  }
  const target = Math.floor(Number(pid));
  try {
    const execFileSync =
      typeof opts.execFileSyncFn === "function"
        ? opts.execFileSyncFn
        : require("child_process").execFileSync;
    execFileSync(opts.taskkillCmd || "taskkill", args, {
      windowsHide: true,
      timeout: Math.max(500, Math.min(15000, Number(opts.timeoutMs) || 5000)),
      stdio: "ignore"
    });
    return { ok: true, treeKill: true, target: target, force: force };
  } catch (e) {
    const msg = String((e && e.message) || e || "");
    const status = e && e.status != null ? Number(e.status) : null;
    // taskkill: 128 = not found; also match EN/ES locale text.
    if (
      status === 128 ||
      /not found|no se encontr|there is no running instance|no tasks|no se puede encontrar/i.test(msg)
    ) {
      return { ok: true, treeKill: true, target: target, force: force, alreadyGone: true };
    }
    return { ok: false, treeKill: true, target: target, force: force, error: msg };
  }
}

/**
 * Merge spawn options so Unix MCP stdio children become process-group leaders.
 * Does not enable detached on win32 (tree kill uses taskkill /T instead).
 * @param {object} [opts]
 * @param {string} [platform]
 * @returns {object}
 */
function stdioSpawnOptionsForProcessGroup(opts, platform) {
  const o = Object.assign({}, opts || {});
  if (supportsMcpProcessGroupKill(platform)) {
    o.detached = true;
  }
  return o;
}

/**
 * Mark a child as an ORACLE process-group leader (enables negative-PID kill).
 * @param {*} child
 * @param {string} [platform]
 * @returns {*}
 */
function markMcpChildProcessGroup(child, platform) {
  if (child && supportsMcpProcessGroupKill(platform)) {
    child.__oracleProcessGroup = true;
  }
  return child;
}

/**
 * Mark a child for Windows process-tree kill via taskkill /T.
 * @param {*} child
 * @param {string} [platform]
 * @returns {*}
 */
function markMcpChildTreeKill(child, platform) {
  if (child && supportsMcpTreeKill(platform)) {
    child.__oracleTreeKill = true;
  }
  return child;
}

/**
 * @param {*} child
 * @param {{ processGroup?: boolean, platform?: string }} [opts]
 * @returns {boolean}
 */
function mcpChildUsesProcessGroup(child, opts) {
  opts = opts || {};
  if (opts.processGroup === false) return false;
  if (opts.processGroup === true) return supportsMcpProcessGroupKill(opts.platform);
  if (child && child.__oracleProcessGroup === true) {
    return supportsMcpProcessGroupKill(opts.platform);
  }
  return false;
}

/**
 * @param {*} child
 * @param {{ treeKill?: boolean, platform?: string }} [opts]
 * @returns {boolean}
 */
function mcpChildUsesTreeKill(child, opts) {
  opts = opts || {};
  if (opts.treeKill === false) return false;
  if (opts.treeKill === true) return supportsMcpTreeKill(opts.platform);
  if (child && child.__oracleTreeKill === true) {
    return supportsMcpTreeKill(opts.platform);
  }
  return false;
}

/**
 * Kill an MCP stdio child.
 * - Unix process-group leaders → `process.kill(-pid)`
 * - Windows tree-kill leaders → `taskkill /T` (soft) or `/T /F` (SIGKILL)
 * Falls back to `child.kill` when group/tree kill is unavailable or fails.
 *
 * @param {*} child
 * @param {string} [signal]
 * @param {{
 *   platform?: string,
 *   processGroup?: boolean,
 *   treeKill?: boolean,
 *   killFn?: Function,
 *   processKillFn?: Function,
 *   treeKillFn?: Function,
 *   execFileSyncFn?: Function
 * }} [opts]
 * @returns {{ok:boolean,processGroup:boolean,treeKill:boolean,target:number|null,signal:string}}
 */
function killMcpChild(child, signal, opts) {
  opts = opts || {};
  const signalName = signal ? String(signal) : "SIGTERM";
  if (!child) {
    return { ok: false, processGroup: false, treeKill: false, target: null, signal: signalName };
  }
  const platform = opts.platform || (typeof process !== "undefined" ? process.platform : "");
  const pid = child.pid != null ? Number(child.pid) : null;
  const useGroup = mcpChildUsesProcessGroup(child, { processGroup: opts.processGroup, platform: platform });
  const useTree = mcpChildUsesTreeKill(child, { treeKill: opts.treeKill, platform: platform });
  const processKill =
    typeof opts.processKillFn === "function"
      ? opts.processKillFn
      : typeof opts.killFn === "function"
        ? opts.killFn
        : typeof process !== "undefined" && typeof process.kill === "function"
          ? process.kill.bind(process)
          : null;

  if (useGroup && pid && processKill) {
    const target = mcpProcessGroupKillTarget(pid);
    if (target != null) {
      try {
        processKill(target, signalName);
        return {
          ok: true,
          processGroup: true,
          treeKill: false,
          target: target,
          signal: signalName
        };
      } catch (_) {
        // fall through to tree kill / child.kill
      }
    }
  }

  if (useTree && pid && Number.isFinite(pid) && pid > 0) {
    const force = signalName === "SIGKILL";
    try {
      const treeKill =
        typeof opts.treeKillFn === "function"
          ? opts.treeKillFn
          : function (treePid, treeOpts) {
              return runMcpTreeKill(treePid, {
                force: !!(treeOpts && treeOpts.force),
                execFileSyncFn: opts.execFileSyncFn
              });
            };
      const tk = treeKill(pid, { force: force, signal: signalName });
      if (tk && tk.ok) {
        return {
          ok: true,
          processGroup: false,
          treeKill: true,
          target: pid,
          signal: signalName
        };
      }
    } catch (_) {
      // fall through to child.kill
    }
  }

  try {
    if (typeof child.kill === "function") {
      child.kill(signalName);
      return {
        ok: true,
        processGroup: false,
        treeKill: false,
        target: pid != null && Number.isFinite(pid) ? pid : null,
        signal: signalName
      };
    }
  } catch (_) {}

  return {
    ok: false,
    processGroup: false,
    treeKill: false,
    target: pid != null && Number.isFinite(pid) ? pid : null,
    signal: signalName
  };
}

/**
 * @param {{closed?:boolean,killed?:boolean,pid?:number|null,method?:string,signal?:string|null,processGroup?:boolean,treeKill?:boolean}} info
 */
function summarizeMcpTransportForceClose(info) {
  const i = info || {};
  return {
    closed: i.closed === true,
    killed: i.killed === true,
    pid: i.pid == null ? null : Number(i.pid),
    method: i.method ? String(i.method) : "none",
    signal: i.signal == null ? null : String(i.signal),
    processGroup: i.processGroup === true,
    treeKill: i.treeKill === true
  };
}

/**
 * Wait for child exit after SIGTERM; escalate to SIGKILL after graceMs.
 * Pure/testable — inject timers / kill via opts.
 * Uses process-group kill (Unix) or taskkill /T /F (Windows) when marked.
 * @param {*} child
 * @param {number} graceMs
 * @param {{
 *   setTimeoutFn?: Function,
 *   clearTimeoutFn?: Function,
 *   platform?: string,
 *   processGroup?: boolean,
 *   treeKill?: boolean,
 *   processKillFn?: Function,
 *   treeKillFn?: Function,
 *   execFileSyncFn?: Function,
 *   killFn?: Function
 * }} [opts]
 * @returns {Promise<{exited:boolean,killed:boolean,signal:string|null,processGroup:boolean,treeKill:boolean}>}
 */
function waitForMcpChildExit(child, graceMs, opts) {
  opts = opts || {};
  const setTimeoutFn = opts.setTimeoutFn || setTimeout;
  const clearTimeoutFn = opts.clearTimeoutFn || clearTimeout;
  const grace = Math.max(0, Math.min(5000, Number(graceMs) || MCP_STDIO_KILL_GRACE_MS));
  const killOpts = {
    platform: opts.platform,
    processGroup: opts.processGroup,
    treeKill: opts.treeKill,
    processKillFn: opts.processKillFn,
    treeKillFn: opts.treeKillFn,
    execFileSyncFn: opts.execFileSyncFn,
    killFn: opts.killFn
  };

  return new Promise(function (resolve) {
    if (!child) {
      resolve({ exited: true, killed: false, signal: null, processGroup: false, treeKill: false });
      return;
    }
    if (!mcpChildStillRunning(child)) {
      resolve({
        exited: true,
        killed: false,
        signal: child.signalCode ? String(child.signalCode) : null,
        processGroup: false,
        treeKill: false
      });
      return;
    }

    let done = false;
    let timer = null;
    const finish = function (info) {
      if (done) return;
      done = true;
      try {
        if (timer != null) clearTimeoutFn(timer);
      } catch (_) {}
      resolve(info);
    };

    const onExit = function () {
      finish({
        exited: true,
        killed: false,
        signal: child.signalCode ? String(child.signalCode) : "SIGTERM",
        processGroup: false,
        treeKill: false
      });
    };
    if (typeof child.once === "function") {
      child.once("exit", onExit);
      child.once("close", onExit);
    }

    // Do not unref this timer: callers await the Promise, and unref would let
    // short-lived Node scripts (check:mcp) exit before SIGKILL grace fires.
    timer = setTimeoutFn(function () {
      let killed = false;
      let usedGroup = false;
      let usedTree = false;
      try {
        if (mcpChildStillRunning(child)) {
          const k = killMcpChild(child, "SIGKILL", killOpts);
          killed = k.ok === true;
          usedGroup = k.processGroup === true;
          usedTree = k.treeKill === true;
        }
      } catch (_) {}
      finish({
        exited: !mcpChildStillRunning(child) || killed,
        killed: killed,
        signal: killed ? "SIGKILL" : child.signalCode ? String(child.signalCode) : null,
        processGroup: usedGroup,
        treeKill: usedTree
      });
    }, grace);
  });
}

/**
 * Suffix force-close method for process-group (-pg) or Windows tree-kill (-tk).
 * @param {string} base
 * @param {{ processGroup?: boolean, treeKill?: boolean }} flags
 * @returns {string}
 */
function mcpForceCloseMethod(base, flags) {
  const f = flags || {};
  if (f.processGroup) return String(base) + "-pg";
  if (f.treeKill) return String(base) + "-tk";
  return String(base);
}

/**
 * Aggressively tear down an MCP transport.
 * Unlike awaiting SDK `transport.close()` alone (stdin end → 2s → SIGTERM → 2s → SIGKILL),
 * this SIGTERMs the stdio child immediately, then SIGKILLs after a short grace.
 * On Unix, process-group leaders (spawned detached) are killed via negative PID so
 * grandchildren in the same group die too.
 * On Windows, tree-kill leaders use `taskkill /T` then `/T /F` so grandchildren die too.
 * Safe for SSE transports (no child): best-effort `close()` with a grace cap.
 *
 * @param {*} transport
 * @param {{
 *   graceMs?: number,
 *   setTimeoutFn?: Function,
 *   clearTimeoutFn?: Function,
 *   platform?: string,
 *   processGroup?: boolean,
 *   treeKill?: boolean,
 *   processKillFn?: Function,
 *   treeKillFn?: Function,
 *   execFileSyncFn?: Function,
 *   killFn?: Function
 * }} [opts]
 * @returns {Promise<{closed:boolean,killed:boolean,pid:number|null,method:string,signal:string|null,processGroup:boolean,treeKill:boolean}>}
 */
async function forceCloseMcpTransport(transport, opts) {
  opts = opts || {};
  if (!transport) {
    return summarizeMcpTransportForceClose({
      closed: false,
      killed: false,
      pid: null,
      method: "none",
      processGroup: false,
      treeKill: false
    });
  }

  const setTimeoutFn = opts.setTimeoutFn || setTimeout;
  const clearTimeoutFn = opts.clearTimeoutFn || clearTimeout;
  const graceMs = opts.graceMs != null ? opts.graceMs : MCP_STDIO_KILL_GRACE_MS;
  const grace = Math.max(0, Math.min(5000, Number(graceMs) || MCP_STDIO_KILL_GRACE_MS));
  const platform = opts.platform || (typeof process !== "undefined" ? process.platform : "");
  const killOpts = {
    platform: platform,
    processGroup: opts.processGroup,
    treeKill: opts.treeKill,
    processKillFn: opts.processKillFn,
    treeKillFn: opts.treeKillFn,
    execFileSyncFn: opts.execFileSyncFn,
    killFn: opts.killFn
  };

  const child = getMcpTransportChild(transport);
  let pid = null;
  if (child && child.pid != null) pid = Number(child.pid);
  else if (typeof transport.pid === "number") pid = transport.pid;
  else if (typeof transport.pid === "function") {
    try {
      const p = transport.pid();
      if (p != null) pid = Number(p);
    } catch (_) {}
  }

  let closePromise = null;
  if (typeof transport.close === "function") {
    closePromise = Promise.resolve()
      .then(function () {
        return transport.close();
      })
      .catch(function () {});
  }

  if (child && typeof child.kill === "function") {
    let method = closePromise ? "close+sigterm" : "sigterm";
    let killed = false;
    let signal = null;
    let usedGroup = false;
    let usedTree = false;
    try {
      if (mcpChildStillRunning(child)) {
        const k = killMcpChild(child, "SIGTERM", killOpts);
        killed = k.ok === true;
        signal = "SIGTERM";
        usedGroup = k.processGroup === true;
        usedTree = k.treeKill === true;
        method = mcpForceCloseMethod(closePromise ? "close+sigterm" : "sigterm", {
          processGroup: usedGroup,
          treeKill: usedTree
        });
      }
    } catch (_) {}

    const wait = await waitForMcpChildExit(child, grace, {
      setTimeoutFn: setTimeoutFn,
      clearTimeoutFn: clearTimeoutFn,
      platform: platform,
      processGroup: opts.processGroup,
      treeKill: opts.treeKill,
      processKillFn: opts.processKillFn,
      treeKillFn: opts.treeKillFn,
      execFileSyncFn: opts.execFileSyncFn,
      killFn: opts.killFn
    });
    if (wait.killed) {
      usedGroup = wait.processGroup === true || usedGroup;
      usedTree = wait.treeKill === true || usedTree;
      method = mcpForceCloseMethod(closePromise ? "close+sigkill" : "sigkill", {
        processGroup: usedGroup,
        treeKill: usedTree && !usedGroup
      });
      killed = true;
      signal = "SIGKILL";
    } else if (wait.signal) {
      signal = wait.signal;
    }

    // Don't leave SDK close hanging forever; race remaining close with a tiny settle.
    if (closePromise) {
      await Promise.race([
        closePromise,
        new Promise(function (resolve) {
          const t = setTimeoutFn(resolve, Math.min(grace, 200));
          if (t && typeof t.unref === "function") {
            try {
              t.unref();
            } catch (_) {}
          }
        })
      ]);
    }

    return summarizeMcpTransportForceClose({
      closed: true,
      killed: killed,
      pid: pid,
      method: method,
      signal: signal,
      processGroup: usedGroup,
      treeKill: usedTree
    });
  }

  if (closePromise) {
    await Promise.race([
      closePromise,
      new Promise(function (resolve) {
        const t = setTimeoutFn(resolve, Math.max(grace, 200));
        if (t && typeof t.unref === "function") {
          try {
            t.unref();
          } catch (_) {}
        }
      })
    ]);
    return summarizeMcpTransportForceClose({
      closed: true,
      killed: false,
      pid: pid,
      method: "close",
      signal: null,
      processGroup: false,
      treeKill: false
    });
  }

  return summarizeMcpTransportForceClose({
    closed: false,
    killed: false,
    pid: pid,
    method: "none",
    signal: null,
    processGroup: false,
    treeKill: false
  });
}

module.exports = {
  MCP_TOOL_TIMEOUT_MS,
  MCP_TOOL_TIMEOUT_MAX_MS,
  MCP_CONNECT_TIMEOUT_MS,
  MCP_LIST_TIMEOUT_MS,
  MCP_STDIO_KILL_GRACE_MS,
  clampMcpTimeoutMs,
  makeMcpTimeoutError,
  makeMcpCanceledError,
  isMcpTimeoutError,
  isMcpCanceledError,
  classifyMcpCallFailure,
  summarizeMcpCallFailure,
  summarizeMcpListToolsFailure,
  createCancellableTimedMcpCall,
  withMcpTimeout,
  getMcpTransportChild,
  mcpChildStillRunning,
  supportsMcpProcessGroupKill,
  supportsMcpTreeKill,
  mcpProcessGroupKillTarget,
  buildMcpTreeKillArgs,
  runMcpTreeKill,
  stdioSpawnOptionsForProcessGroup,
  markMcpChildProcessGroup,
  markMcpChildTreeKill,
  mcpChildUsesProcessGroup,
  mcpChildUsesTreeKill,
  killMcpChild,
  summarizeMcpTransportForceClose,
  mcpForceCloseMethod,
  waitForMcpChildExit,
  forceCloseMcpTransport
};
