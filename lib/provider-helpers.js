/**
 * Pure provider cancel / fetch / readiness helpers (no Electron).
 * Used by main-process chat abort + settings probe timing UX.
 */

/**
 * @param {*} err
 * @returns {boolean}
 */
function isAbortError(err) {
  const msg = String((err && err.message) || err || "");
  return (err && err.name === "AbortError") || /abort(ed)?|CANCELED:/i.test(msg);
}

/**
 * Broader cancel check for renderer + main (AbortError, CANCELED code, user stop copy).
 * @param {*} err
 * @returns {boolean}
 */
function isCancelError(err) {
  if (err && err.name === "AbortError") return true;
  if (err && err.code === "CANCELED") return true;
  const msg = String((err && err.message) || err || "");
  return /^(Cancelado|CANCELED)\b/i.test(msg) || /aborted|The user aborted|provider chat aborted/i.test(msg);
}

/**
 * @param {string} [message]
 * @returns {Error & {code:string}}
 */
function makeCanceledError(message) {
  const err = new Error(message || "CANCELED: provider chat aborted");
  err.code = "CANCELED";
  return err;
}

/**
 * In-memory AbortController registry for in-flight provider chats.
 * @param {{ AbortControllerImpl?: typeof AbortController }} [opts]
 */
function createChatAbortRegistry(opts = {}) {
  const AbortControllerImpl = opts.AbortControllerImpl || AbortController;
  const active = new Set();

  function track() {
    const ctrl = new AbortControllerImpl();
    active.add(ctrl);
    return ctrl;
  }

  function release(ctrl) {
    if (ctrl) active.delete(ctrl);
  }

  function cancelAll() {
    let aborted = 0;
    for (const ctrl of Array.from(active)) {
      try {
        ctrl.abort();
        aborted += 1;
      } catch (_) {}
    }
    active.clear();
    return { ok: true, aborted };
  }

  function size() {
    return active.size;
  }

  return { track, release, cancelAll, size };
}

/**
 * Wrap a JSON fetch so Stop can abort via the chat registry.
 * @param {{ registry: ReturnType<typeof createChatAbortRegistry>, fetchJson: Function }} deps
 */
function createCancellableFetchJson(deps) {
  const registry = deps.registry;
  const fetchJson = deps.fetchJson;
  return async function fetchJsonCancellable(url, opts) {
    const ctrl = registry.track();
    try {
      return await fetchJson(url, Object.assign({}, opts || {}, { signal: ctrl.signal }));
    } catch (e) {
      if ((ctrl.signal && ctrl.signal.aborted) || isAbortError(e)) {
        throw makeCanceledError("CANCELED: provider chat aborted");
      }
      throw e;
    } finally {
      registry.release(ctrl);
    }
  };
}

/**
 * Timed JSON fetch for local provider status probes.
 * @param {{ fetchJson: Function, AbortControllerImpl?: typeof AbortController, setTimeoutFn?: Function, clearTimeoutFn?: Function }} deps
 */
function createTimedFetchJson(deps) {
  const fetchJson = deps.fetchJson;
  const AbortControllerImpl = deps.AbortControllerImpl || AbortController;
  const setTimeoutFn = deps.setTimeoutFn || setTimeout;
  const clearTimeoutFn = deps.clearTimeoutFn || clearTimeout;
  return async function fetchJsonTimed(url, opts, ms) {
    const ctrl = new AbortControllerImpl();
    const timer = setTimeoutFn(() => {
      try { ctrl.abort(); } catch (_) {}
    }, Math.min(Number(ms) || 4000, 15000));
    try {
      return await fetchJson(url, Object.assign({}, opts || {}, { signal: ctrl.signal }));
    } catch (e) {
      if (ctrl.signal && ctrl.signal.aborted) throw new Error("timeout");
      throw e;
    } finally {
      clearTimeoutFn(timer);
    }
  };
}

/**
 * Human hint for Ollama / LM Studio connection failures.
 * @param {string|Error} err
 * @param {"ollama"|"lmstudio"|string} kind
 * @returns {string}
 */
function localProviderHint(err, kind) {
  const msg = String(err || "").toLowerCase();
  if (/abort|timed?\s*out|timeout/.test(msg)) {
    return kind === "lmstudio"
      ? "LM Studio no respondio a tiempo. Abre la app y activa el servidor local (puerto 1234)."
      : "Ollama no respondio a tiempo. Ejecuta `ollama serve` o abre la app Ollama.";
  }
  if (/econnrefused|fetch failed|network|enotfound|ehostunreach|econnreset/.test(msg)) {
    return kind === "lmstudio"
      ? "No hay servidor en esa URL. En LM Studio: Developer → Start Server."
      : "No hay servidor en esa URL. Instala Ollama y deja el servicio corriendo.";
  }
  if (/404|not found/.test(msg)) {
    return kind === "lmstudio"
      ? "URL tipica: http://127.0.0.1:1234/v1 (incluye /v1)."
      : "URL tipica: http://127.0.0.1:11434 (sin /v1).";
  }
  return "";
}

/**
 * Compact relative age for settings probe / error timestamps.
 * @param {number} ts
 * @param {number} [now]
 * @param {{justNow?:string, secondsAgo?:string, minutesAgo?:string, hoursAgo?:string}} [labels]
 * @returns {string}
 */
function formatRelativeAge(ts, now, labels) {
  const t = Number(ts) || 0;
  if (!t) return "";
  const n = Number(now);
  const at = Number.isFinite(n) ? n : Date.now();
  const L = labels || {};
  const diff = Math.max(0, at - t);
  const sec = Math.floor(diff / 1000);
  if (sec < 5) return L.justNow || "just now";
  if (sec < 60) return String(L.secondsAgo || "{n}s ago").replace(/\{n\}/g, String(sec));
  const min = Math.floor(sec / 60);
  if (min < 60) return String(L.minutesAgo || "{n}m ago").replace(/\{n\}/g, String(min));
  const hr = Math.floor(min / 60);
  return String(L.hoursAgo || "{n}h ago").replace(/\{n\}/g, String(hr));
}

/**
 * Seconds remaining until a debounced probe fires.
 * @param {number} scheduledAt - Date.now() when the debounce timer was armed
 * @param {number} [now]
 * @param {number} [debounceMs]
 * @returns {number}
 */
function formatRetryCountdown(scheduledAt, now, debounceMs) {
  const start = Number(scheduledAt) || 0;
  if (!start) return 0;
  const n = Number(now);
  const at = Number.isFinite(n) ? n : Date.now();
  const wait = Math.max(0, Number(debounceMs) || 450);
  const remainingMs = Math.max(0, start + wait - at);
  return Math.ceil(remainingMs / 1000);
}

/**
 * Settings copy for last probe / last error / retry countdown.
 * @param {{
 *   lastProbeAt?:number, lastErrorAt?:number, probeScheduledAt?:number,
 *   now?:number, debounceMs?:number,
 *   labels?:{
 *     justNow?:string, secondsAgo?:string, minutesAgo?:string, hoursAgo?:string,
 *     lastProbe?:string, lastError?:string, retryIn?:string
 *   }
 * }} opts
 * @returns {{lastProbeText:string, lastErrorText:string, retryText:string, retrySeconds:number}}
 */
function describeProviderProbeTiming(opts = {}) {
  const now = Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
  const labels = opts.labels || {};
  const ageLabels = {
    justNow: labels.justNow,
    secondsAgo: labels.secondsAgo,
    minutesAgo: labels.minutesAgo,
    hoursAgo: labels.hoursAgo
  };
  const probeAge = formatRelativeAge(opts.lastProbeAt, now, ageLabels);
  const errorAge = formatRelativeAge(opts.lastErrorAt, now, ageLabels);
  const retrySeconds = formatRetryCountdown(opts.probeScheduledAt, now, opts.debounceMs);
  return {
    lastProbeText: probeAge
      ? String(labels.lastProbe || "Last check: {age}").replace(/\{age\}/g, probeAge)
      : "",
    lastErrorText: errorAge
      ? String(labels.lastError || "Last error: {age}").replace(/\{age\}/g, errorAge)
      : "",
    retryText: retrySeconds > 0
      ? String(labels.retryIn || "Retry in {n}s").replace(/\{n\}/g, String(retrySeconds))
      : "",
    retrySeconds
  };
}

/** Interval for live probe-age / retry countdown while Models settings is open. */
const LOCAL_PROBE_AGE_TICK_MS = 1000;

/** Soft re-probe interval while Models settings is open (health chips stay fresh). */
const LOCAL_PROBE_SOFT_REFRESH_MS = 30000;

/**
 * Join last-check + retry countdown into one settings note line.
 * @param {{lastProbeText?:string, retryText?:string}|null|undefined} timing
 * @returns {string}
 */
function formatProviderProbeTimingNote(timing) {
  const t = timing || {};
  const parts = [];
  if (t.lastProbeText) parts.push(String(t.lastProbeText));
  if (t.retryText) parts.push(String(t.retryText));
  return parts.join(" · ");
}

/**
 * Status copy + class for a local provider card (Ollama / LM Studio).
 * @param {{
 *   ready?:boolean, probing?:boolean, modelCount?:number,
 *   labels?:{probing?:string, ready?:string, offline?:string}
 * }} [opts]
 * @returns {{cls:string, statusText:string, iconName:string}}
 */
function describeLocalProviderCardStatus(opts = {}) {
  const labels = opts.labels || {};
  const probing = !!opts.probing;
  const ready = !!opts.ready;
  const count = Math.max(0, Number(opts.modelCount) || 0);
  if (probing) {
    return {
      cls: "busy",
      statusText: String(labels.probing || "Checking…"),
      iconName: "refresh"
    };
  }
  if (ready) {
    const base = String(labels.ready || "Ready");
    return {
      cls: "ok",
      statusText: count > 0 ? (base + " · " + count + " models") : base,
      iconName: "check"
    };
  }
  return {
    cls: "miss",
    statusText: String(labels.offline || "Offline"),
    iconName: "x"
  };
}

/**
 * Compact Models-tab health-strip chip for a local provider.
 * @param {{ready?:boolean, probing?:boolean, label?:string}} [opts]
 * @returns {{cls:string, label:string, iconName:string}}
 */
function describeLocalHealthChip(opts = {}) {
  const label = String(opts.label || "Local");
  if (opts.probing) {
    return { cls: "busy", label, iconName: "refresh" };
  }
  if (opts.ready) {
    return { cls: "ok", label, iconName: "check" };
  }
  return { cls: "miss", label, iconName: "x" };
}

/**
 * Whether a soft background re-probe should fire (Models open, not busy, stale).
 * @param {{
 *   panel?:string, settingsTab?:string, probing?:boolean,
 *   lastProbeAt?:number, now?:number, softRefreshMs?:number,
 *   softProbeInFlight?:boolean
 * }} [opts]
 * @returns {boolean}
 */
function shouldSoftProbeLocalProviders(opts = {}) {
  if (opts.panel !== "settings") return false;
  if ((opts.settingsTab || "general") !== "models") return false;
  if (opts.probing || opts.softProbeInFlight) return false;
  const now = Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
  const interval = Math.max(5000, Number(opts.softRefreshMs) || LOCAL_PROBE_SOFT_REFRESH_MS);
  const last = Number(opts.lastProbeAt) || 0;
  if (!last) return true;
  return now - last >= interval;
}

/**
 * Snapshot of probe fields that require a full settings re-render when they change
 * (model selects / preferred notes), vs chips that can soft-refresh.
 * @param {{
 *   ollamaReady?:boolean, lmReady?:boolean,
 *   ollamaModels?:string[], lmModels?:string[],
 *   ollamaModel?:string, lmModel?:string,
 *   ollamaPreferredMissing?:boolean, lmPreferredMissing?:boolean,
 *   ollamaPreferredMissStreak?:number, lmPreferredMissStreak?:number
 * }|null|undefined} local
 * @returns {string}
 */
function localProbeUiFingerprint(local) {
  const L = local || {};
  const oModels = Array.isArray(L.ollamaModels) ? L.ollamaModels.join("\0") : "";
  const lModels = Array.isArray(L.lmModels) ? L.lmModels.join("\0") : "";
  return [
    L.ollamaReady ? 1 : 0,
    L.lmReady ? 1 : 0,
    oModels,
    lModels,
    String(L.ollamaModel || ""),
    String(L.lmModel || ""),
    L.ollamaPreferredMissing ? 1 : 0,
    L.lmPreferredMissing ? 1 : 0,
    Number(L.ollamaPreferredMissStreak) || 0,
    Number(L.lmPreferredMissStreak) || 0
  ].join("|");
}

/**
 * Whether the Models settings tab should keep a live age/countdown ticker.
 * Soft-refresh keeps the ticker alive on Models even before the first probe
 * so health chips can re-probe in the background.
 * @param {{
 *   panel?:string, settingsTab?:string,
 *   lastProbeAt?:number, probeScheduledAt?:number,
 *   ollamaErrorAt?:number, lmErrorAt?:number,
 *   softRefresh?:boolean
 * }} opts
 * @returns {boolean}
 */
function shouldRunProviderProbeAgeTick(opts = {}) {
  if (opts.panel !== "settings") return false;
  if ((opts.settingsTab || "general") !== "models") return false;
  if (opts.softRefresh) return true;
  return !!(
    Number(opts.lastProbeAt) ||
    Number(opts.probeScheduledAt) ||
    Number(opts.ollamaErrorAt) ||
    Number(opts.lmErrorAt)
  );
}

/**
 * Start/stop an interval that refreshes probe timing copy without a full re-render.
 * @param {{
 *   setIntervalFn?:typeof setInterval,
 *   clearIntervalFn?:typeof clearInterval,
 *   intervalMs?:number
 * }} [deps]
 */
function createProviderProbeAgeTicker(deps = {}) {
  const setIntervalFn = deps.setIntervalFn || setInterval;
  const clearIntervalFn = deps.clearIntervalFn || clearInterval;
  const intervalMs = Math.max(250, Number(deps.intervalMs) || LOCAL_PROBE_AGE_TICK_MS);
  let timer = null;

  function sync(shouldRun, onTick) {
    if (shouldRun) {
      if (!timer) {
        timer = setIntervalFn(() => {
          try {
            if (typeof onTick === "function") onTick();
          } catch (_) {}
        }, intervalMs);
      }
      return true;
    }
    if (timer) {
      clearIntervalFn(timer);
      timer = null;
    }
    return false;
  }

  function stop() {
    if (timer) {
      clearIntervalFn(timer);
      timer = null;
    }
  }

  function active() {
    return !!timer;
  }

  return { sync, stop, active };
}

module.exports = {
  isAbortError,
  isCancelError,
  makeCanceledError,
  createChatAbortRegistry,
  createCancellableFetchJson,
  createTimedFetchJson,
  localProviderHint,
  formatRelativeAge,
  formatRetryCountdown,
  describeProviderProbeTiming,
  LOCAL_PROBE_AGE_TICK_MS,
  LOCAL_PROBE_SOFT_REFRESH_MS,
  formatProviderProbeTimingNote,
  describeLocalProviderCardStatus,
  describeLocalHealthChip,
  shouldSoftProbeLocalProviders,
  localProbeUiFingerprint,
  shouldRunProviderProbeAgeTick,
  createProviderProbeAgeTicker
};
