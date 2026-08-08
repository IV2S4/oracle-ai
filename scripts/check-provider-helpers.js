#!/usr/bin/env node
/**
 * Unit smoke tests for lib/provider-helpers.js (no Electron).
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const {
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
} = require("../lib/provider-helpers.js");

let failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log("ok -", name);
  } catch (e) {
    failed += 1;
    console.error("FAIL -", name + ":", e && e.message ? e.message : e);
  }
}

async function checkAsync(name, fn) {
  try {
    await fn();
    console.log("ok -", name);
  } catch (e) {
    failed += 1;
    console.error("FAIL -", name + ":", e && e.message ? e.message : e);
  }
}

check("isAbortError detects AbortError name", () => {
  const e = new Error("aborted");
  e.name = "AbortError";
  assert.strictEqual(isAbortError(e), true);
});

check("isAbortError detects CANCELED message", () => {
  assert.strictEqual(isAbortError(new Error("CANCELED: provider chat aborted")), true);
});

check("isCancelError detects code + Cancelado", () => {
  const e = makeCanceledError();
  assert.strictEqual(e.code, "CANCELED");
  assert.strictEqual(isCancelError(e), true);
  assert.strictEqual(isCancelError(new Error("Cancelado por el usuario")), true);
  assert.strictEqual(isCancelError(new Error("network down")), false);
});

check("chat abort registry cancelAll aborts tracked controllers", () => {
  const reg = createChatAbortRegistry();
  const a = reg.track();
  const b = reg.track();
  assert.strictEqual(reg.size(), 2);
  const r = reg.cancelAll();
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.aborted, 2);
  assert.strictEqual(a.signal.aborted, true);
  assert.strictEqual(b.signal.aborted, true);
  assert.strictEqual(reg.size(), 0);
});

check("localProviderHint timeout / refused / 404", () => {
  assert.ok(/ollama serve/i.test(localProviderHint("timeout", "ollama")));
  assert.ok(/LM Studio/i.test(localProviderHint("ECONNREFUSED", "lmstudio")));
  assert.ok(/11434/.test(localProviderHint("404 not found", "ollama")));
  assert.ok(/1234\/v1/.test(localProviderHint("not found", "lmstudio")));
  assert.strictEqual(localProviderHint("weird", "ollama"), "");
});

check("formatRelativeAge buckets", () => {
  const now = 1_000_000;
  assert.strictEqual(formatRelativeAge(0, now), "");
  assert.strictEqual(formatRelativeAge(now - 2000, now), "just now");
  assert.strictEqual(formatRelativeAge(now - 12_000, now), "12s ago");
  assert.strictEqual(formatRelativeAge(now - 125_000, now), "2m ago");
  assert.strictEqual(formatRelativeAge(now - 7_200_000, now), "2h ago");
  assert.strictEqual(
    formatRelativeAge(now - 12_000, now, { secondsAgo: "hace {n}s" }),
    "hace 12s"
  );
});

check("formatRetryCountdown seconds", () => {
  const now = 10_000;
  assert.strictEqual(formatRetryCountdown(0, now, 450), 0);
  assert.strictEqual(formatRetryCountdown(now - 100, now, 450), 1);
  assert.strictEqual(formatRetryCountdown(now - 450, now, 450), 0);
});

check("describeProviderProbeTiming combines probe/error/retry", () => {
  const now = 50_000;
  const d = describeProviderProbeTiming({
    lastProbeAt: now - 15_000,
    lastErrorAt: now - 90_000,
    probeScheduledAt: now - 50,
    now,
    debounceMs: 2000,
    labels: {
      lastProbe: "Check {age}",
      lastError: "Err {age}",
      retryIn: "Retry {n}s",
      secondsAgo: "{n}s",
      minutesAgo: "{n}m",
      justNow: "now",
      hoursAgo: "{n}h"
    }
  });
  assert.strictEqual(d.lastProbeText, "Check 15s");
  assert.strictEqual(d.lastErrorText, "Err 1m");
  assert.strictEqual(d.retrySeconds, 2);
  assert.strictEqual(d.retryText, "Retry 2s");
});

check("formatProviderProbeTimingNote joins parts", () => {
  assert.strictEqual(formatProviderProbeTimingNote({}), "");
  assert.strictEqual(formatProviderProbeTimingNote({ lastProbeText: "Last check: 5s ago" }), "Last check: 5s ago");
  assert.strictEqual(
    formatProviderProbeTimingNote({ lastProbeText: "Last check: just now", retryText: "Retry in 1s" }),
    "Last check: just now · Retry in 1s"
  );
  assert.strictEqual(formatProviderProbeTimingNote({ retryText: "Retry in 1s" }), "Retry in 1s");
});

check("shouldRunProviderProbeAgeTick only on Models settings with timestamps", () => {
  assert.strictEqual(shouldRunProviderProbeAgeTick({ panel: "settings", settingsTab: "models" }), false);
  assert.strictEqual(
    shouldRunProviderProbeAgeTick({ panel: "workspace", settingsTab: "models", lastProbeAt: 1 }),
    false
  );
  assert.strictEqual(
    shouldRunProviderProbeAgeTick({ panel: "settings", settingsTab: "general", lastProbeAt: 1 }),
    false
  );
  assert.strictEqual(
    shouldRunProviderProbeAgeTick({ panel: "settings", settingsTab: "models", lastProbeAt: 1 }),
    true
  );
  assert.strictEqual(
    shouldRunProviderProbeAgeTick({ panel: "settings", settingsTab: "models", probeScheduledAt: 9 }),
    true
  );
  assert.strictEqual(
    shouldRunProviderProbeAgeTick({ panel: "settings", settingsTab: "models", ollamaErrorAt: 3 }),
    true
  );
  assert.strictEqual(
    shouldRunProviderProbeAgeTick({ panel: "settings", settingsTab: "models", softRefresh: true }),
    true
  );
});

check("LOCAL_PROBE_AGE_TICK_MS default is 1s", () => {
  assert.strictEqual(LOCAL_PROBE_AGE_TICK_MS, 1000);
});

check("LOCAL_PROBE_SOFT_REFRESH_MS default is 30s", () => {
  assert.strictEqual(LOCAL_PROBE_SOFT_REFRESH_MS, 30000);
});

check("describeLocalProviderCardStatus probing/ready/offline", () => {
  assert.deepStrictEqual(
    describeLocalProviderCardStatus({ probing: true, labels: { probing: "Checking local providers…" } }),
    { cls: "busy", statusText: "Checking local providers…", iconName: "refresh" }
  );
  assert.deepStrictEqual(
    describeLocalProviderCardStatus({ ready: true, modelCount: 3, labels: { ready: "Ready" } }),
    { cls: "ok", statusText: "Ready · 3 models", iconName: "check" }
  );
  assert.deepStrictEqual(
    describeLocalProviderCardStatus({ ready: false, labels: { offline: "Offline" } }),
    { cls: "miss", statusText: "Offline", iconName: "x" }
  );
});

check("describeLocalHealthChip states", () => {
  assert.deepStrictEqual(describeLocalHealthChip({ ready: true, label: "Ollama" }), {
    cls: "ok",
    label: "Ollama",
    iconName: "check"
  });
  assert.deepStrictEqual(describeLocalHealthChip({ probing: true, label: "LM Studio" }), {
    cls: "busy",
    label: "LM Studio",
    iconName: "refresh"
  });
  assert.deepStrictEqual(describeLocalHealthChip({ ready: false, label: "Ollama" }), {
    cls: "miss",
    label: "Ollama",
    iconName: "x"
  });
});

check("shouldSoftProbeLocalProviders interval + guards", () => {
  const now = 100_000;
  assert.strictEqual(
    shouldSoftProbeLocalProviders({ panel: "settings", settingsTab: "models", lastProbeAt: 0, now }),
    true
  );
  assert.strictEqual(
    shouldSoftProbeLocalProviders({
      panel: "settings",
      settingsTab: "models",
      lastProbeAt: now - 31_000,
      now,
      softRefreshMs: 30000
    }),
    true
  );
  assert.strictEqual(
    shouldSoftProbeLocalProviders({
      panel: "settings",
      settingsTab: "models",
      lastProbeAt: now - 5_000,
      now,
      softRefreshMs: 30000
    }),
    false
  );
  assert.strictEqual(
    shouldSoftProbeLocalProviders({
      panel: "settings",
      settingsTab: "models",
      lastProbeAt: 0,
      now,
      probing: true
    }),
    false
  );
  assert.strictEqual(
    shouldSoftProbeLocalProviders({
      panel: "workspace",
      settingsTab: "models",
      lastProbeAt: 0,
      now
    }),
    false
  );
  assert.strictEqual(
    shouldSoftProbeLocalProviders({
      panel: "settings",
      settingsTab: "models",
      lastProbeAt: 0,
      now,
      softProbeInFlight: true
    }),
    false
  );
});

check("localProbeUiFingerprint detects model/ready changes", () => {
  const a = localProbeUiFingerprint({
    ollamaReady: true,
    lmReady: false,
    ollamaModels: ["a", "b"],
    lmModels: [],
    ollamaModel: "a",
    lmModel: "",
    ollamaPreferredMissing: false,
    lmPreferredMissing: false,
    ollamaPreferredMissStreak: 0,
    lmPreferredMissStreak: 0
  });
  const b = localProbeUiFingerprint({
    ollamaReady: true,
    lmReady: false,
    ollamaModels: ["a", "b", "c"],
    lmModels: [],
    ollamaModel: "a",
    lmModel: "",
    ollamaPreferredMissing: false,
    lmPreferredMissing: false,
    ollamaPreferredMissStreak: 0,
    lmPreferredMissStreak: 0
  });
  const c = localProbeUiFingerprint({
    ollamaReady: false,
    lmReady: false,
    ollamaModels: ["a", "b"],
    lmModels: [],
    ollamaModel: "a",
    lmModel: "",
    ollamaPreferredMissing: false,
    lmPreferredMissing: false,
    ollamaPreferredMissStreak: 0,
    lmPreferredMissStreak: 0
  });
  assert.notStrictEqual(a, b);
  assert.notStrictEqual(a, c);
  assert.strictEqual(a, localProbeUiFingerprint({
    ollamaReady: true,
    lmReady: false,
    ollamaModels: ["a", "b"],
    lmModels: [],
    ollamaModel: "a",
    lmModel: "",
    ollamaPreferredMissing: false,
    lmPreferredMissing: false,
    ollamaPreferredMissStreak: 0,
    lmPreferredMissStreak: 0
  }));
});

check("createProviderProbeAgeTicker sync start/stop", () => {
  const handles = [];
  let ticks = 0;
  const ticker = createProviderProbeAgeTicker({
    intervalMs: 1000,
    setIntervalFn: (fn) => {
      handles.push(fn);
      return 42;
    },
    clearIntervalFn: (id) => {
      assert.strictEqual(id, 42);
      handles.length = 0;
    }
  });
  assert.strictEqual(ticker.active(), false);
  assert.strictEqual(ticker.sync(true, () => { ticks += 1; }), true);
  assert.strictEqual(ticker.active(), true);
  assert.strictEqual(handles.length, 1);
  // Second sync while running must not double-schedule
  assert.strictEqual(ticker.sync(true, () => { ticks += 1; }), true);
  assert.strictEqual(handles.length, 1);
  handles[0]();
  assert.strictEqual(ticks, 1);
  assert.strictEqual(ticker.sync(false), false);
  assert.strictEqual(ticker.active(), false);
  assert.strictEqual(handles.length, 0);
});

const root = path.join(__dirname, "..");
const main = fs.readFileSync(path.join(root, "main.js"), "utf8");
check("main.js wires lib/provider-helpers", () => {
  assert.ok(/lib\/provider-helpers\.js/.test(main));
  assert.ok(/createChatAbortRegistry/.test(main));
  assert.ok(/createCancellableFetchJson/.test(main));
  assert.ok(/createTimedFetchJson/.test(main));
  assert.ok(/localProviderHint/.test(main));
});

const html = fs.readFileSync(path.join(root, "ORACLE.html"), "utf8");
check("ORACLE.html mirrors probe timing helpers", () => {
  assert.ok(/function\s+formatRelativeAge\s*\(/.test(html));
  assert.ok(/function\s+describeProviderProbeTiming\s*\(/.test(html));
  assert.ok(/function\s+shouldRunProviderProbeAgeTick\s*\(/.test(html));
  assert.ok(/function\s+createProviderProbeAgeTicker\s*\(/.test(html));
  assert.ok(/function\s+syncProviderProbeAgeTick\s*\(/.test(html));
  assert.ok(/function\s+refreshProviderProbeAgeDom\s*\(/.test(html));
  assert.ok(/function\s+refreshLocalProviderHealthDom\s*\(/.test(html));
  assert.ok(/function\s+maybeSoftProbeLocalProviders\s*\(/.test(html));
  assert.ok(/function\s+describeLocalProviderCardStatus\s*\(/.test(html));
  assert.ok(/function\s+describeLocalHealthChip\s*\(/.test(html));
  assert.ok(/function\s+shouldSoftProbeLocalProviders\s*\(/.test(html));
  assert.ok(/function\s+localProbeUiFingerprint\s*\(/.test(html));
  assert.ok(/id="local-probe-timing"/.test(html));
  assert.ok(/data-local-error-age/.test(html));
  assert.ok(/data-local-health="ollama"/.test(html));
  assert.ok(/data-local-provider=/.test(html));
  assert.ok(/data-model-local/.test(html));
  assert.ok(/LOCAL_PROBE_AGE_TICK_MS/.test(html));
  assert.ok(/LOCAL_PROBE_SOFT_REFRESH_MS/.test(html));
  assert.ok(/ollamaErrorAt/.test(html));
  assert.ok(/probeScheduledAt/.test(html));
  assert.ok(/localLastErrorAge/.test(html));
  assert.ok(/localRetryIn/.test(html));
});

(async () => {
  await checkAsync("createCancellableFetchJson maps abort to CANCELED", async () => {
    const reg = createChatAbortRegistry();
    let resolveWait;
    const wait = new Promise((r) => { resolveWait = r; });
    const fetchJsonCancellable = createCancellableFetchJson({
      registry: reg,
      fetchJson: async (_url, opts) => {
        resolveWait();
        await new Promise((r) => setTimeout(r, 20));
        if (opts && opts.signal && opts.signal.aborted) {
          const err = new Error("aborted");
          err.name = "AbortError";
          throw err;
        }
        return {};
      }
    });
    const p = fetchJsonCancellable("http://example.test", {});
    await wait;
    reg.cancelAll();
    let caught = null;
    try { await p; } catch (e) { caught = e; }
    assert.ok(caught);
    assert.strictEqual(caught.code, "CANCELED");
  });

  await checkAsync("createTimedFetchJson turns abort into timeout", async () => {
    const fetchJsonTimed = createTimedFetchJson({
      fetchJson: async (_url, opts) => {
        await new Promise((resolve) => setTimeout(resolve, 40));
        if (opts && opts.signal && opts.signal.aborted) {
          const err = new Error("aborted");
          err.name = "AbortError";
          throw err;
        }
        return { ok: true };
      }
    });
    let caught = null;
    try { await fetchJsonTimed("http://example.test", {}, 5); } catch (e) { caught = e; }
    assert.ok(caught);
    assert.strictEqual(String(caught.message), "timeout");
  });

  if (failed) {
    console.error("\n" + failed + " provider-helper check(s) failed");
    process.exit(1);
  }
  console.log("\nAll provider-helper checks passed");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
