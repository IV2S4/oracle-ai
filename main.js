const { app, BrowserWindow, ipcMain, dialog, shell, clipboard, desktopCapturer, screen } = require("electron");
const http = require("http");
const crypto = require("crypto");
const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");
const os = require("os");
const { exec, execFile } = require("child_process");
let McpClientManager = null;
try { McpClientManager = require("./mcp/client-manager.js").McpClientManager; } catch (e) { console.error("MCP SDK load failed:", e); }
const {
  sanitizeGitRef,
  summarizeGitSyncResult,
  parseBranchStatusLine,
  assessAmendSafety,
  summarizeGitStatus,
  emptyAmendPublishedResult,
  parsePorcelainLine,
  summarizePorcelainFiles,
  resolveGitCommitPlan,
  emptyStagedCommitResult,
  emptyAmendNoopResult,
  summarizeGitCommitResult,
  resolveGitStashPlan,
  parseStashList,
  emptyStashNothingResult,
  emptyStashPlanErrorResult,
  truncateStashDiff,
  summarizeGitStashResult,
  buildGitStashArgs,
  stashRefAfterStore
} = require("./lib/git-helpers.js");
const {
  summarizeExecError,
  UNZIP_TIMEOUT_MS,
  clampUnzipTimeoutMs,
  buildUnzipCommand,
  summarizeUnzipResult,
  detectDisplayServer,
  macosScreenRecordingSettingsUrl,
  macosAccessibilitySettingsUrl,
  isSafeDesktopExternalUrl,
  describeScreenshotPermissionGuidance,
  describeAccessibilityPermissionGuidance,
  describeDesktopUiUnsupported,
  buildMacosOsascriptCommand,
  buildMacosMouseJxaScript,
  buildMacosMouseScrollJxaScript,
  buildMacosMouseDragJxaScript,
  buildWindowsMousePowerShell,
  buildWindowsMouseScrollPowerShell,
  buildWindowsMouseDragPowerShell,
  resolveDesktopMouseClickOptions,
  resolveDesktopMouseScrollOptions,
  resolveDesktopMouseDragOptions,
  isDesktopMouseScrollAction,
  isDesktopMouseDragAction,
  summarizeDesktopScreenBounds,
  resolveDesktopMouseActionCoords,
  pickDesktopMouseCoordMeta,
  normalizeDesktopMouseCoord,
  DESKTOP_MOUSE_CLAMP_REGION_DEFAULT,
  normalizeDesktopMouseClampRegionPreference,
  applyDesktopMouseClampRegionDefault,
  summarizeDesktopMouseClampRegionPreference,
  DESKTOP_MOUSE_SCREEN_CLAMP_DEFAULT,
  normalizeDesktopMouseScreenClampPreference,
  applyDesktopMouseScreenClampDefault,
  summarizeDesktopMouseScreenClampPreference,
  DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT,
  normalizeDesktopMouseDisplayTargetPreference,
  applyDesktopMouseDisplayTargetDefault,
  summarizeDesktopMouseDisplayTargetPreference,
  DESKTOP_MOUSE_BUTTON_DEFAULT,
  normalizeDesktopMouseButtonPreference,
  applyDesktopMouseButtonDefault,
  summarizeDesktopMouseButtonPreference,
  DESKTOP_MOUSE_CLICK_COUNT_DEFAULT,
  normalizeDesktopMouseClickCountPreference,
  applyDesktopMouseClickCountDefault,
  summarizeDesktopMouseClickCountPreference,
  DESKTOP_MOUSE_SCROLL_DEFAULT,
  normalizeDesktopMouseScrollAmountPreference,
  applyDesktopMouseScrollAmountDefault,
  summarizeDesktopMouseScrollAmountPreference,
  DESKTOP_MOUSE_DRAG_STEPS_DEFAULT,
  normalizeDesktopMouseDragStepsPreference,
  applyDesktopMouseDragStepsDefault,
  summarizeDesktopMouseDragStepsPreference,
  DESKTOP_TYPE_TEXT_DELAY_DEFAULT,
  normalizeDesktopTypeTextDelayPreference,
  applyDesktopTypeTextDelayDefault,
  summarizeDesktopTypeTextDelayPreference,
  resolveDesktopTypeTextDelay,
  DESKTOP_HOTKEY_HOLD_MS_DEFAULT,
  normalizeDesktopHotkeyHoldPreference,
  applyDesktopHotkeyHoldDefault,
  summarizeDesktopHotkeyHoldPreference,
  resolveDesktopHotkeyHoldMs,
  DESKTOP_HOTKEY_TIMES_DEFAULT,
  normalizeDesktopHotkeyTimesPreference,
  applyDesktopHotkeyTimesDefault,
  summarizeDesktopHotkeyTimesPreference,
  resolveDesktopHotkeyTimes,
  DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT,
  normalizeDesktopHotkeyTimesGapPreference,
  applyDesktopHotkeyTimesGapDefault,
  summarizeDesktopHotkeyTimesGapPreference,
  resolveDesktopHotkeyTimesGapMs,
  DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT,
  normalizeDesktopHotkeySequenceStepGapPreference,
  applyDesktopHotkeySequenceStepGapDefault,
  summarizeDesktopHotkeySequenceStepGapPreference,
  hasDesktopHotkeySequence,
  buildLinuxDesktopHotkeySequenceCommand,
  buildWindowsHotkeySequencePowerShell,
  buildMacosHotkeySequenceCommand,
  buildWindowsTypeTextPowerShell,
  buildWindowsHotkeyPowerShell,
  buildMacosTypeTextScript,
  buildMacosHotkeyScript,
  resolveMacosAxQuery,
  buildMacosAxScript,
  summarizeMacosAxResult,
  resolveWindowsUiaQuery,
  buildWindowsUiaScript,
  buildWindowsUiaPowerShellCommand,
  summarizeWindowsUiaResult,
  summarizeMacosDesktopUiResult,
  resolveLinuxDesktopUiSupport,
  isLinuxDesktopMouseAction,
  buildLinuxDesktopMouseCommand,
  buildLinuxDesktopKeyboardCommand,
  summarizeLinuxDesktopUiResult,
  pickLinuxScreenshotCli,
  buildLinuxScreenshotArgs,
  buildMacosScreenshotArgs,
  resolveScreenshotDisplayTarget,
  screenshotDisplayThumbnailSize,
  pickDesktopCapturerSourceForDisplay,
  pickScreenshotDisplayMeta,
  formatScreenshotDisplayNote,
  buildWindowsScreenshotPowerShell,
  pngFileLooksCaptureWorthy,
  enrichScreenshotError: enrichScreenshotErrorBase,
  summarizeScreenshotFailure,
  summarizeWaylandCaptureStack,
  WAYLAND_PORTAL_BACKENDS,
  listYdotoolSocketCandidates,
  YDOTOOLD_SYSTEMD_UNIT_CANDIDATES,
  parseSystemctlShowOutput,
  summarizeYdotooldSystemdUnit,
  summarizeYdotoolStack,
  formatYdotoolStackNote,
  waitForYdotoolSocketReady,
  YDOTOOL_SOCKET_WAIT_DEFAULT_MS,
  YDOTOOL_SOCKET_WAIT_MAX_MS,
  YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS,
  YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS,
  YDOTOOL_SOCKET_WAIT_INTERVAL_MAX_MS,
  YDOTOOL_SOCKET_WAIT_MAX_ATTEMPTS,
  YDOTOOL_SOCKET_WAIT_ATTEMPTS_MIN,
  YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT,
  normalizeYdotoolSocketWaitBudgetMs,
  pickYdotoolSocketWaitTimeoutMs,
  normalizeYdotoolSocketWaitIntervalMs,
  pickYdotoolSocketWaitIntervalMs,
  normalizeYdotoolSocketWaitMaxAttempts,
  pickYdotoolSocketWaitMaxAttempts,
  normalizeYdotoolSocketWaitPreference,
  formatYdotoolSocketWaitPreferenceLabel,
  applyYdotoolSocketWaitDefaults,
  summarizeYdotoolSocketWaitPreference,
  resolveYdotoolSocketWaitOptsFromBudget,
  canRestartYdotooldSystemdUnit,
  canEnableNowYdotooldSystemdUnit,
  resolveYdotooldSystemdRestartUnit,
  buildYdotooldSystemdRestartCommand,
  summarizeYdotooldSystemdRestartResult,
  buildYdotooldSystemdEnableNowCommand,
  summarizeYdotooldSystemdEnableNowResult,
  thumbnailLooksBlank
} = require("./lib/desktop-helpers.js");
const {
  isAbortError,
  makeCanceledError,
  createChatAbortRegistry,
  createCancellableFetchJson,
  createTimedFetchJson,
  localProviderHint
} = require("./lib/provider-helpers.js");
const {
  stripHtml,
  requireHttpUrl,
  requireGithubRepo,
  normalizeGithubSearchKind,
  parseDdgHtmlResults,
  parseDdgLiteResults,
  parseBingResults,
  summarizeWebFetchSuccess,
  summarizeWebFetchPlain,
  summarizeWebFetchError,
  classifyMediaContentType,
  mediaBytesTooSmall,
  summarizeMediaBinarySuccess,
  extensionForMime,
  sanitizeDownloadFilename,
  resolveMediaSaveSource,
  mapGithubSearchResults,
  mapNpmSearchResults,
  clampGithubListMax,
  mapGithubIssues,
  mapGithubPulls,
  createCancellableTimedFetchText,
  createCancellableTimedFetchJson,
  createCancellableTimedFetchBinary,
  createCancellableTimedFetchHttp,
  summarizeApiSearchFailure,
  summarizeMediaFetchFailure,
  buildHttpRequestInit,
  summarizeHttpRequestSuccess,
  summarizeHttpRequestFailure,
  runWebSearchCascade,
  MEDIA_MIN_IMAGE_BYTES,
  MEDIA_MIN_SAVE_BYTES,
  WEB_SEARCH_ENGINE_TIMEOUT_MS,
  WEB_FETCH_TIMEOUT_MS,
  WEB_API_TIMEOUT_MS,
  WEB_MEDIA_TIMEOUT_MS,
  WEB_HTTP_TIMEOUT_MS,
  ORACLE_UA,
  SEARCH_UA,
  BING_UA
} = require("./lib/web-helpers.js");
const {
  MCP_TOOL_TIMEOUT_MS,
  MCP_LIST_TIMEOUT_MS,
  createCancellableTimedMcpCall,
  summarizeMcpCallFailure,
  summarizeMcpListToolsFailure,
  isMcpCanceledError,
  isMcpTimeoutError
} = require("./lib/mcp-helpers.js");

let workspaceRoot = "";
let fullAccess = false;
let staticServer = null;
let staticServerUrl = "";
let projectPreviewServer = null;
let projectPreviewUrl = "";
let projectPreviewRoot = "";
let mcpBridgeServer = null;
let mcpBridgeToken = "";
let mcpClientManager = null;
let mcpLanAccess = false;
let dispatchJobs = [];
let automationTimer = null;
let storedAutomations = [];
const ORACLE_PORT = 17830;
const MCP_BRIDGE_PORT = 17831;
const activeChildProcs = new Set();
/** Soft cancel flag for post-restart/enable ydotoold socket wait loops (Stop / cancelExec). */
let ydotoolSocketWaitCanceled = false;
/**
 * Live Settings → Active displays clampRegion preference (bounds|workArea).
 * Synced from the renderer so MCP desktop_action / IPC desktop:action share the agent default.
 */
let desktopMouseClampRegionPreference = DESKTOP_MOUSE_CLAMP_REGION_DEFAULT;
/**
 * Live Settings → Active displays screenClamp preference (clamp|reject|off).
 * Synced from the renderer so MCP desktop_action / IPC desktop:action share the agent default.
 */
let desktopMouseScreenClampPreference = DESKTOP_MOUSE_SCREEN_CLAMP_DEFAULT;
/**
 * Live Settings → Active displays mouse display-target preference (none|primary|index:N|id/name).
 * Synced from the renderer so MCP desktop_action / IPC desktop:action share the agent default
 * when displayId / displayIndex / displayName aliases are omitted.
 */
let desktopMouseDisplayTargetPreference = DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT;
/**
 * Live Settings → Active displays mouse button preference (left|right|middle|back|forward).
 * Synced from the renderer so MCP desktop_action / IPC desktop:action share the agent default
 * when button / mouseButton / btn are omitted (and the action name does not imply a button).
 */
let desktopMouseButtonPreference = DESKTOP_MOUSE_BUTTON_DEFAULT;
/**
 * Live Settings → Active displays mouse click-count preference (1|2|3).
 * Synced from the renderer so MCP desktop_action / IPC desktop:action share the agent default
 * when clicks / count / repeat / clickCount are omitted (and the action name does not imply a count).
 */
let desktopMouseClickCountPreference = DESKTOP_MOUSE_CLICK_COUNT_DEFAULT;
/**
 * Live Settings → Active displays mouse scroll-amount preference (1..50 notches; factory 3).
 * Synced from the renderer so MCP desktop_action / IPC desktop:action share the agent default
 * when scroll amount / notches / ticks / count and dy/dx/delta* are omitted (direction-only still applies).
 */
let desktopMouseScrollAmountPreference = DESKTOP_MOUSE_SCROLL_DEFAULT;
/**
 * Live Settings → Active displays mouse drag-steps preference (1..40 steps; factory 10).
 * Synced from the renderer so MCP desktop_action / IPC desktop:action share the agent default
 * when drag steps / stepCount / segments are omitted.
 */
let desktopMouseDragStepsPreference = DESKTOP_MOUSE_DRAG_STEPS_DEFAULT;
/**
 * Live Settings → Active displays typeText per-key delay preference (0..500 ms; factory 12).
 * Synced from the renderer so MCP desktop_action / IPC desktop:action share the agent default
 * when delay / keyDelay / delayMs / typeDelay / perKeyDelay are omitted.
 */
let desktopTypeTextDelayPreference = DESKTOP_TYPE_TEXT_DELAY_DEFAULT;
/**
 * Live Settings → Active displays hotkey hold preference (0..5000 ms; factory 0 = tap).
 * Synced from the renderer so MCP desktop_action / IPC desktop:action share the agent default
 * when hold / holdMs / holdDelay / pressMs / duration / durationMs are omitted.
 */
let desktopHotkeyHoldPreference = DESKTOP_HOTKEY_HOLD_MS_DEFAULT;
/**
 * Live Settings → Active displays hotkey press-count preference (1..10; factory 1 = single).
 * Synced from the renderer so MCP desktop_action / IPC desktop:action share the agent default
 * when times / repeat / presses / hotkeyTimes / taps are omitted.
 */
let desktopHotkeyTimesPreference = DESKTOP_HOTKEY_TIMES_DEFAULT;
let desktopHotkeyTimesGapPreference = DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT;
/**
 * Live Settings → Active displays hotkey sequence step-gap preference (0..2000 ms; factory 50).
 * Synced from the renderer so MCP desktop_action / IPC desktop:action share the agent default
 * when stepGap / sequenceGap / between / betweenMs / stepGapMs are omitted on chord sequences.
 */
let desktopHotkeySequenceStepGapPreference = DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT;
/**
 * Live Settings → Accessibility ydotool socket-wait prefs (budget / interval / maxAttempts).
 * Synced from the renderer so MCP desktop_action restartYdotoold / enableYdotoold share
 * the same defaults when timeoutMs / intervalMs / maxAttempts aliases are omitted.
 */
let ydotoolSocketWaitPreference = normalizeYdotoolSocketWaitPreference({
  ydotoolSocketWaitMs: YDOTOOL_SOCKET_WAIT_DEFAULT_MS,
  ydotoolSocketWaitIntervalMs: YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS,
  ydotoolSocketWaitMaxAttempts: YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT
});
const chatAbortRegistry = createChatAbortRegistry();
const webAbortRegistry = createChatAbortRegistry();
const mcpAbortRegistry = createChatAbortRegistry();

function trackChatAbort() {
  return chatAbortRegistry.track();
}

function releaseChatAbort(ctrl) {
  chatAbortRegistry.release(ctrl);
}

function cancelAllWebFetches() {
  return webAbortRegistry.cancelAll();
}

function cancelAllMcpCalls() {
  return mcpAbortRegistry.cancelAll();
}

function cancelAllProviderChats() {
  const chats = chatAbortRegistry.cancelAll();
  const web = cancelAllWebFetches();
  const mcp = cancelAllMcpCalls();
  return {
    ok: true,
    aborted: chats.aborted || 0,
    abortedWeb: web.aborted || 0,
    abortedMcp: mcp.aborted || 0
  };
}

const runMcpCallCancellableTimed = createCancellableTimedMcpCall({
  registry: mcpAbortRegistry,
  isAbortError,
  defaultTimeoutMs: MCP_TOOL_TIMEOUT_MS
});
const runMcpListCancellableTimed = createCancellableTimedMcpCall({
  registry: mcpAbortRegistry,
  isAbortError,
  defaultTimeoutMs: MCP_LIST_TIMEOUT_MS,
  cancelMessage: "CANCELED: mcp listTools aborted"
});

let fetchJsonCancellable = async function fetchJsonCancellableUnavailable() {
  throw new Error("fetchJsonCancellable not initialized");
};
let fetchJsonTimed = async function fetchJsonTimedUnavailable() {
  throw new Error("fetchJsonTimed not initialized");
};
const fetchTextCancellableTimed = createCancellableTimedFetchText({
  registry: webAbortRegistry,
  fetchImpl: (...args) => fetch(...args),
  isAbortError,
  defaultTimeoutMs: WEB_FETCH_TIMEOUT_MS
});
const fetchJsonCancellableTimed = createCancellableTimedFetchJson({
  registry: webAbortRegistry,
  fetchImpl: (...args) => fetch(...args),
  isAbortError,
  defaultTimeoutMs: WEB_API_TIMEOUT_MS
});
const fetchBinaryCancellableTimed = createCancellableTimedFetchBinary({
  registry: webAbortRegistry,
  fetchImpl: (...args) => fetch(...args),
  isAbortError,
  defaultTimeoutMs: WEB_MEDIA_TIMEOUT_MS
});
const fetchHttpCancellableTimed = createCancellableTimedFetchHttp({
  registry: webAbortRegistry,
  fetchImpl: (...args) => fetch(...args),
  isAbortError,
  defaultTimeoutMs: WEB_HTTP_TIMEOUT_MS
});

function killChildTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === "win32") {
      exec("taskkill /pid " + child.pid + " /T /F", { windowsHide: true }, () => {});
    } else {
      try { child.kill("SIGTERM"); } catch (_) {}
      setTimeout(() => {
        try { child.kill("SIGKILL"); } catch (_) {}
      }, 1500);
    }
  } catch (_) {}
}

function trackedExec(command, options = {}) {
  const opts = Object.assign({ windowsHide: true, maxBuffer: 1024 * 1024 }, options);
  const outLim = opts.__stdoutLimit || 20000;
  const errLim = opts.__stderrLimit || 20000;
  delete opts.__stdoutLimit;
  delete opts.__stderrLimit;
  return new Promise((resolve) => {
    const child = exec(command, opts, (error, stdout, stderr) => {
      activeChildProcs.delete(child);
      const result = summarizeExecError(error, stdout, stderr, { stdout: outLim, stderr: errLim });
      if (child.__oracleCanceled) {
        result.canceled = true;
        result.timedOut = false;
        if (!result.code) result.code = 130;
        if (!/CANCELED:/i.test(result.stderr)) {
          result.stderr = ("CANCELED: comando abortado por el usuario\n" + result.stderr).slice(0, errLim);
        }
      }
      resolve(result);
    });
    activeChildProcs.add(child);
    child.__oracleCancel = () => {
      child.__oracleCanceled = true;
      killChildTree(child);
    };
  });
}

function cancelAllTrackedExecs() {
  ydotoolSocketWaitCanceled = true;
  let killed = 0;
  for (const child of Array.from(activeChildProcs)) {
    try {
      if (typeof child.__oracleCancel === "function") child.__oracleCancel();
      else killChildTree(child);
      killed += 1;
    } catch (_) {}
  }
  const chats = cancelAllProviderChats();
  return {
    ok: true,
    killed,
    abortedChats: chats.aborted || 0,
    abortedWeb: chats.abortedWeb || 0,
    abortedMcp: chats.abortedMcp || 0
  };
}

/**
 * After systemctl restart/enable --now, poll ydotoolStack until the ydotoold
 * socket appears (or the wait budget expires). Stop/cancelExec aborts the wait.
 * Accepts Settings/agent budget via timeoutMs / socketWaitMs / waitMs /
 * ydotoolSocketWaitMs (0 = skip wait / probe once), poll interval via
 * intervalMs / pollIntervalMs / socketWaitIntervalMs / ydotoolSocketWaitIntervalMs,
 * and attempt cap via maxAttempts / socketWaitMaxAttempts /
 * ydotoolSocketWaitMaxAttempts (0 = auto from budget ÷ interval).
 */
async function probeYdotoolStackAfterDaemonChange(opts = {}) {
  ydotoolSocketWaitCanceled = false;
  opts = applyYdotoolSocketWaitDefaults(opts, ydotoolSocketWaitPreference);
  const picked = pickYdotoolSocketWaitTimeoutMs(opts);
  const pickedInterval = pickYdotoolSocketWaitIntervalMs(opts);
  const pickedAttempts = pickYdotoolSocketWaitMaxAttempts(opts);
  const budgetOpts = resolveYdotoolSocketWaitOptsFromBudget(
    picked != null ? picked : YDOTOOL_SOCKET_WAIT_DEFAULT_MS,
    {
      intervalMs: pickedInterval != null ? pickedInterval : opts.intervalMs,
      pollIntervalMs: opts.pollIntervalMs,
      socketWaitIntervalMs: opts.socketWaitIntervalMs,
      ydotoolSocketWaitIntervalMs: opts.ydotoolSocketWaitIntervalMs,
      maxAttempts: pickedAttempts != null ? pickedAttempts : opts.maxAttempts,
      socketWaitMaxAttempts: opts.socketWaitMaxAttempts,
      ydotoolSocketWaitMaxAttempts: opts.ydotoolSocketWaitMaxAttempts,
      wait: opts.wait
    }
  );
  const out = await waitForYdotoolSocketReady(
    () => probeYdotoolStack(true),
    Object.assign({}, opts, budgetOpts, {
      isCanceled: () => ydotoolSocketWaitCanceled
    })
  );
  return out;
}

function getOracleWindows() {
  return BrowserWindow.getAllWindows().filter((w) => w && !w.isDestroyed());
}
function broadcastToRenderer(channel, payload) {
  getOracleWindows().forEach((w) => {
    try { w.webContents.send(channel, payload); } catch (_) {}
  });
}
function getLanIpv4List() {
  const nets = os.networkInterfaces() || {};
  const out = [];
  Object.keys(nets).forEach((name) => {
    (nets[name] || []).forEach((n) => {
      if (n && n.family === "IPv4" && !n.internal) out.push(n.address);
    });
  });
  return out;
}
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (c) => { raw += c; if (raw.length > 2e6) reject(new Error("BODY_TOO_LARGE")); });
    req.on("end", () => {
      try { resolve(JSON.parse(raw || "{}")); } catch (e) { reject(e); }
    });
    req.on("error", reject);
  });
}
function makeDispatchJob(kind, body) {
  const id = "job_" + Date.now() + "_" + Math.floor(Math.random() * 1e6);
  const job = {
    id,
    kind: kind || "chat",
    status: "queued",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    request: body || {},
    result: null,
    error: null
  };
  dispatchJobs.unshift(job);
  if (dispatchJobs.length > 80) dispatchJobs = dispatchJobs.slice(0, 80);
  return job;
}

function mimeType(file) {
  const ext = path.extname(file).toLowerCase();
  return {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".svg": "image/svg+xml; charset=utf-8",
    ".json": "application/json; charset=utf-8"
  }[ext] || "application/octet-stream";
}

async function startStaticServer() {
  if (staticServerUrl) return staticServerUrl;
  staticServer = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url || "/", "http://127.0.0.1");
      const clean = decodeURIComponent(u.pathname === "/" ? "/ORACLE.html" : u.pathname);
      const target = path.resolve(__dirname, "." + clean);
      if (!target.startsWith(path.resolve(__dirname))) throw new Error("OUTSIDE_APP");
      const data = await fsp.readFile(target);
      res.writeHead(200, { "content-type": mimeType(target), "cache-control": "no-store" });
      res.end(data);
    } catch (e) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found");
    }
  });
  await new Promise((resolve) => staticServer.listen(ORACLE_PORT, "127.0.0.1", resolve));
  staticServerUrl = "http://127.0.0.1:" + staticServer.address().port + "/ORACLE.html";
  return staticServerUrl;
}

async function openProjectPreview(opts = {}) {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  let rel = String(opts.path || opts.cwd || opts.dir || ".").trim() || ".";
  let root = normalizeInside(workspaceRoot, rel);
  const st = await fsp.stat(root).catch(() => null);
  if (st && st.isFile()) root = path.dirname(root);
  if (!fs.existsSync(path.join(root, "index.html"))) {
    const distIdx = path.join(root, "dist", "index.html");
    if (fs.existsSync(distIdx)) root = path.join(root, "dist");
  }
  if (projectPreviewServer) {
    try { projectPreviewServer.close(); } catch (_) {}
    projectPreviewServer = null;
    projectPreviewUrl = "";
  }
  projectPreviewRoot = root;
  projectPreviewServer = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url || "/", "http://127.0.0.1");
      let clean = decodeURIComponent(u.pathname || "/");
      if (clean === "/") clean = "/index.html";
      const target = path.resolve(projectPreviewRoot, "." + clean);
      if (!target.startsWith(path.resolve(projectPreviewRoot))) throw new Error("OUTSIDE");
      let file = target;
      const exists = await fsp.stat(file).catch(() => null);
      if (!exists || exists.isDirectory()) file = path.join(file, "index.html");
      const data = await fsp.readFile(file);
      res.writeHead(200, { "content-type": mimeType(file), "cache-control": "no-store" });
      res.end(data);
    } catch (e) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found");
    }
  });
  await new Promise((resolve, reject) => {
    projectPreviewServer.once("error", reject);
    projectPreviewServer.listen(0, "127.0.0.1", resolve);
  });
  const port = projectPreviewServer.address().port;
  projectPreviewUrl = "http://127.0.0.1:" + port + "/";
  try { await shell.openExternal(projectPreviewUrl); } catch (_) {}
  return {
    ok: true,
    url: projectPreviewUrl,
    root: relPath(workspaceRoot, root),
    message: "Preview estatico (sin npm run dev)"
  };
}

function automationsStorePath() {
  return path.join(app.getPath("userData"), "oracle-automations.json");
}

async function loadStoredAutomations() {
  try {
    const raw = await fsp.readFile(automationsStorePath(), "utf8");
    const data = JSON.parse(raw);
    storedAutomations = Array.isArray(data.automations) ? data.automations : [];
  } catch (_) {
    storedAutomations = [];
  }
  return storedAutomations;
}

async function saveStoredAutomations(list) {
  storedAutomations = Array.isArray(list) ? list : [];
  await fsp.mkdir(path.dirname(automationsStorePath()), { recursive: true });
  await fsp.writeFile(automationsStorePath(), JSON.stringify({ automations: storedAutomations, updatedAt: Date.now() }, null, 2), "utf8");
  return { ok: true, count: storedAutomations.length };
}

function extractJsonObjects(text, needle) {
  const out = [];
  let pos = 0;
  while ((pos = text.indexOf(needle, pos)) >= 0) {
    const start = text.indexOf("{", pos);
    if (start < 0) break;
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (esc) { esc = false; continue; }
      if (ch === "\\") { esc = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === "{") depth++;
      if (ch === "}") {
        depth--;
        if (depth === 0) {
          out.push(text.slice(start, i + 1));
          pos = i + 1;
          break;
        }
      }
    }
    pos++;
  }
  return out;
}

function stateScore(state) {
  const keys = (state && state.keys) || {};
  let score = JSON.stringify(state || {}).length;
  if (keys.anthropic) score += 100000;
  if (keys.openai) score += 100000;
  if (keys.google) score += 100000;
  if (keys.googleClientId) score += 50000;
  if (state && state.convs && state.convs.length) score += 1000;
  return score;
}

async function readLegacyLocalStorage() {
  const dir = path.join(app.getPath("userData"), "Local Storage", "leveldb");
  const files = await fsp.readdir(dir).catch(() => []);
  const states = {};
  let accounts = null;
  let session = "";
  for (const file of files) {
    if (!/\.(ldb|log)$/i.test(file)) continue;
    const buf = await fsp.readFile(path.join(dir, file)).catch(() => null);
    if (!buf) continue;
    const views = [buf.toString("utf8"), buf.toString("utf16le")].map((s) => s.replace(/\0/g, ""));
    for (const text of views) {
      for (const raw of extractJsonObjects(text, '"convs"')) {
        try {
          const st = JSON.parse(raw);
          if (!st || !st.keys) continue;
          const m = text.slice(Math.max(0, text.indexOf(raw) - 80), text.indexOf(raw)).match(/oracle:state:([^"\x00\x01#_]+)/);
          const user = (m && m[1] && m[1].trim()) || st.user || "LMVR";
          if (!states[user] || stateScore(st) > stateScore(states[user])) states[user] = st;
        } catch (_) {}
      }
      for (const raw of extractJsonObjects(text, '"provider"')) {
        try {
          const acc = JSON.parse(raw);
          if (acc && typeof acc === "object") accounts = Object.assign(accounts || {}, acc);
        } catch (_) {}
      }
      const sm = text.match(/oracle:session[^A-Za-z0-9_@.-]+([A-Za-z0-9_@ .()-]{2,80})/);
      if (sm && sm[1] && !/^META/.test(sm[1])) session = sm[1].trim();
    }
  }
  return { accounts, session, states };
}

function normalizeInside(root, target) {
  if (fullAccess && path.isAbsolute(String(target || ""))) return path.resolve(String(target));
  if (!root) throw new Error("NO_WORKSPACE");
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(resolvedRoot, target || ".");
  const rel = path.relative(resolvedRoot, resolved);
  if (rel.startsWith("..") || path.isAbsolute(rel)) throw new Error("OUTSIDE_WORKSPACE");
  return resolved;
}

function isDangerousWorkspaceRootFile(filePath, root) {
  const base = path.basename(String(filePath || ""));
  if (!/^(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|vite\.config\.[cm]?[jt]s|webpack\.config\.[jt]s|app\.js|main\.js|index\.html|tsconfig\.json)$/i.test(base)) return false;
  try {
    return path.resolve(path.dirname(filePath)) === path.resolve(root);
  } catch (_) {
    return false;
  }
}

function relPath(root, file) {
  if (fullAccess) return path.resolve(file);
  return path.relative(root, file).replace(/\\/g, "/");
}

async function walk(root, limit = 500) {
  const skip = new Set(["node_modules", ".git", "dist", "build", ".next", "Cache", "Code Cache", "GPUCache"]);
  const out = [];
  async function visit(dir) {
    if (out.length >= limit) return;
    const entries = await fsp.readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (out.length >= limit || skip.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      const stat = await fsp.stat(full).catch(() => null);
      if (!stat) continue;
      if (entry.isDirectory()) await visit(full);
      else if (stat.size <= 1024 * 1024 * 2) out.push({ path: relPath(root, full), size: stat.size });
    }
  }
  await visit(root);
  return out;
}

async function collectImport(targets) {
  const allowed = /\.(txt|md|json|csv|ts|js|jsx|tsx|py|html|css|xml|yaml|yml|log|ini|toml|ps1|bat|cmd|sql)$/i;
  const out = [];
  async function describeShortcut(full) {
    const safe = String(full).replace(/'/g, "''");
    const ps = "$s=New-Object -ComObject WScript.Shell;$x=$s.CreateShortcut('" + safe + "');[pscustomobject]@{TargetPath=$x.TargetPath;Arguments=$x.Arguments;WorkingDirectory=$x.WorkingDirectory;IconLocation=$x.IconLocation;Description=$x.Description}|ConvertTo-Json -Compress";
    return await new Promise((resolve) => {
      exec(`powershell -NoProfile -ExecutionPolicy Bypass -Command ${JSON.stringify(ps)}`, { windowsHide: true, timeout: 15000 }, (error, stdout) => {
        try { resolve(JSON.parse(stdout || "{}")); } catch (_) { resolve({}); }
      });
    });
  }
  async function describeUrlFile(full) {
    const text = await fsp.readFile(full, "utf8").catch(() => "");
    const url = (text.match(/^URL=(.+)$/mi) || [])[1] || "";
    return { url, raw: text.slice(0, 4000) };
  }
  function describeStat(full, stat, kind) {
    return [
      `[${kind}]`,
      `Path: ${full}`,
      `Name: ${path.basename(full)}`,
      `Size: ${stat.size} bytes`,
      `Modified: ${stat.mtime.toISOString()}`
    ].join("\n");
  }
  async function addFile(full) {
    if (out.length >= 40) return;
    const stat = await fsp.stat(full).catch(() => null);
    if (!stat) return;
    if (/\.lnk$/i.test(full)) {
      const meta = await describeShortcut(full);
      out.push({ name: path.basename(full), path: full, text: [
        "[Windows shortcut / app reference]",
        `Path: ${full}`,
        `Target: ${meta.TargetPath || ""}`,
        `Arguments: ${meta.Arguments || ""}`,
        `Working directory: ${meta.WorkingDirectory || ""}`,
        `Icon: ${meta.IconLocation || ""}`,
        `Description: ${meta.Description || ""}`,
        "",
        "Use this as a reference app. Analyze what it does, infer core features, and propose an original free/open implementation without copying branding or protected assets."
      ].join("\n") });
      return;
    }
    if (/\.url$/i.test(full)) {
      const meta = await describeUrlFile(full);
      out.push({ name: path.basename(full), path: full, text: [
        "[Internet shortcut / website reference]",
        `Path: ${full}`,
        `URL: ${meta.url}`,
        "",
        meta.raw,
        "",
        "Use this as a reference website/app. Analyze features and propose an original free/open implementation."
      ].join("\n") });
      return;
    }
    if (!allowed.test(full)) {
      out.push({ name: path.basename(full), path: full, text: describeStat(full, stat, "Binary or media file") });
      return;
    }
    if (stat.size > 1024 * 1024) {
      out.push({ name: path.basename(full), path: full, text: describeStat(full, stat, "Large text/code file") + "\nNote: file is over 1MB, content not loaded automatically." });
      return;
    }
    const text = await fsp.readFile(full, "utf8").catch(() => "");
    out.push({ name: path.basename(full), path: full, text: text ? text.slice(0, 50000) : describeStat(full, stat, "Empty or unreadable text file") });
  }
  async function visit(full) {
    const stat = await fsp.stat(full).catch(() => null);
    if (!stat) return;
    if (stat.isDirectory()) {
      const files = await walk(full, 80);
      const tree = files.slice(0, 80).map((f) => `${f.path} (${f.size} bytes)`).join("\n");
      out.push({ name: path.basename(full) || full, path: full, text: `[Folder]\nPath: ${full}\nFiles scanned: ${files.length}\n\n${tree}` });
      for (const f of files) await addFile(path.join(full, f.path));
    } else {
      await addFile(full);
    }
  }
  for (const raw of targets || []) {
    if (typeof raw === "string" && raw.trim()) await visit(path.resolve(raw));
  }
  return out;
}

async function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 380,
    minHeight: 560,
    backgroundColor: "#05070f",
    autoHideMenuBar: true,
    title: "ORACLE",
    icon: path.join(__dirname, "icon.png"),
    webPreferences: { contextIsolation: true, preload: path.join(__dirname, "preload.js") }
  });
  win.loadURL(await startStaticServer());
  setImmediate(function () {
    ensureMcpBridge().catch(function () {});
  });
}

ipcMain.handle("workspace:choose", async () => {
  const res = await dialog.showOpenDialog({ properties: ["openDirectory"], title: "Choose ORACLE workspace root" });
  if (res.canceled || !res.filePaths[0]) return { canceled: true };
  workspaceRoot = path.resolve(res.filePaths[0]);
  return { canceled: false, root: workspaceRoot };
});

ipcMain.handle("workspace:get", async () => ({ root: workspaceRoot }));

ipcMain.handle("legacy:migrate", async () => {
  return await readLegacyLocalStorage();
});

ipcMain.handle("workspace:fullAccess", async (_evt, enabled) => {
  fullAccess = !!enabled;
  if (fullAccess && !workspaceRoot) workspaceRoot = os.homedir();
  return { fullAccess, root: workspaceRoot };
});

ipcMain.handle("workspace:home", async () => {
  workspaceRoot = os.homedir();
  return { root: workspaceRoot, fullAccess };
});

ipcMain.handle("workspace:list", async (_evt, opts = {}) => {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  const files = await walk(workspaceRoot, Math.min(Number(opts.limit) || 500, 2000));
  return { root: workspaceRoot, files };
});

ipcMain.handle("workspace:search", async (_evt, opts = {}) => {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  const q = String(opts.query || "").toLowerCase();
  if (!q) return [];
  const files = await walk(workspaceRoot, 2000);
  const hits = [];
  for (const f of files) {
    if (hits.length >= 80) break;
    if (f.path.toLowerCase().includes(q)) { hits.push({ path: f.path, match: "filename" }); continue; }
    const full = normalizeInside(workspaceRoot, f.path);
    const text = await fsp.readFile(full, "utf8").catch(() => "");
    const idx = text.toLowerCase().indexOf(q);
    if (idx >= 0) hits.push({ path: f.path, match: text.slice(Math.max(0, idx - 80), idx + q.length + 120) });
  }
  return hits;
});

ipcMain.handle("workspace:read", async (_evt, rel) => {
  const full = normalizeInside(workspaceRoot, rel);
  const stat = await fsp.stat(full);
  if (stat.size > 1024 * 1024 * 2) throw new Error("FILE_TOO_LARGE");
  return { path: relPath(workspaceRoot, full), text: await fsp.readFile(full, "utf8") };
});

ipcMain.handle("workspace:write", async (_evt, opts = {}) => {
  const full = normalizeInside(workspaceRoot, opts.path);
  if (workspaceRoot && isDangerousWorkspaceRootFile(full, workspaceRoot)) {
    throw new Error("REFUSE_ROOT_PROJECT_FILE: no escribas " + path.basename(full) + " en la carpeta personal/raiz. Usa una subcarpeta de proyecto (ej. mi-app/package.json).");
  }
  await fsp.mkdir(path.dirname(full), { recursive: true });
  if (fs.existsSync(full)) await fsp.copyFile(full, full + ".oracle.bak");
  await fsp.writeFile(full, String(opts.text || ""), "utf8");
  return { path: relPath(workspaceRoot, full), backup: fs.existsSync(full + ".oracle.bak") };
});

ipcMain.handle("workspace:mkdir", async (_evt, rel) => {
  const full = normalizeInside(workspaceRoot, rel);
  await fsp.mkdir(full, { recursive: true });
  return { path: relPath(workspaceRoot, full) };
});

ipcMain.handle("workspace:delete", async (_evt, rel) => {
  const full = normalizeInside(workspaceRoot, rel);
  const trash = full + ".oracle.deleted-" + Date.now();
  await fsp.rename(full, trash);
  return { path: relPath(workspaceRoot, full), movedTo: trash };
});

function isLongLivedCmd(cmd) {
  const c = String(cmd || "");
  return /\b(vite|webpack-dev-server|next\s+dev|nuxt\s+dev|react-scripts\s+start|http-server|live-server)\b/i.test(c)
    || /\bnpm\s+run\s+(dev|start|serve)\b/i.test(c)
    || /\b(pnpm|yarn)\s+(dev|start|serve)\b/i.test(c)
    || /\b(npx\s+)?vite(\s|$)/i.test(c);
}

ipcMain.handle("workspace:exec", async (_evt, opts = {}) => {
  let cwd = normalizeInside(workspaceRoot, opts.cwd || ".");
  const command = String(opts.command || "");
  if (!command.trim()) throw new Error("NO_COMMAND");
  if (/npm\s+(i|install|run|ci)|pnpm\s+|yarn\s+/i.test(command) && path.resolve(cwd) === path.resolve(os.homedir())) {
    throw new Error("REFUSE_HOME_NPM: no ejecutes npm en la carpeta personal. Usa cwd de un subproyecto.");
  }
  if (isLongLivedCmd(command)) {
    return {
      code: 0,
      stdout: "",
      stderr: "SKIP_LONG_LIVED: no se ejecutan servidores (dev/start/vite) en el agente — cuelgan la UI. Usa runBuild kind=build o abre vista previa del index.html.",
      command,
      skipped: true,
      timedOut: false,
      canceled: false
    };
  }
  const timeout = Math.min(Math.max(Number(opts.timeout) || 90000, 1000), 300000);
  const result = await trackedExec(command, { cwd, timeout, __stdoutLimit: 20000, __stderrLimit: 20000 });
  return Object.assign({ command }, result);
});

ipcMain.handle("workspace:cancelExec", async () => cancelAllTrackedExecs());
ipcMain.handle("provider:cancelChat", async () => cancelAllProviderChats());

async function profileAtDir(dir) {
  const out = { type: "unknown", install: null, build: null, test: null, start: null, lint: null, pm: "npm" };
  if (!dir || !fs.existsSync(dir)) return out;
  const pkgPath = path.join(dir, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(await fsp.readFile(pkgPath, "utf8"));
      const scripts = pkg.scripts || {};
      out.type = "node";
      if (fs.existsSync(path.join(dir, "pnpm-lock.yaml"))) out.pm = "pnpm";
      else if (fs.existsSync(path.join(dir, "yarn.lock"))) out.pm = "yarn";
      const run = (s) => (out.pm === "pnpm" ? "pnpm " + s : out.pm === "yarn" ? "yarn " + s.replace(/^run /, "") : "npm run " + s.replace(/^run /, ""));
      out.install = out.pm === "pnpm" ? "pnpm install" : out.pm === "yarn" ? "yarn" : "npm install";
      if (scripts.build) out.build = run("run build");
      else if (fs.existsSync(path.join(dir, "build.js"))) out.build = "node build.js";
      if (scripts.test && scripts.test !== "echo \"Error: no test specified\" && exit 1") out.test = run("run test");
      else if (fs.existsSync(path.join(dir, "test.js"))) out.test = "node test.js";
      if (scripts.dev) out.start = run("run dev");
      else if (scripts.start) out.start = run("run start");
      if (scripts.lint) out.lint = run("run lint");
      else if (fs.existsSync(path.join(dir, "lint.js"))) out.lint = "node lint.js";
      /* Never alias build -> start/dev: vite/dev servers never exit and hang the agent. */
      return out;
    } catch (_) {}
  }
  if (fs.existsSync(path.join(dir, "pyproject.toml")) || fs.existsSync(path.join(dir, "requirements.txt"))) {
    out.type = "python";
    out.install = fs.existsSync(path.join(dir, "pyproject.toml")) ? "pip install -e ." : "pip install -r requirements.txt";
    out.test = "python -m pytest";
    out.lint = "python -m ruff check .";
    return out;
  }
  if (fs.existsSync(path.join(dir, "Cargo.toml"))) {
    out.type = "rust";
    out.build = "cargo build";
    out.test = "cargo test";
    return out;
  }
  if (fs.existsSync(path.join(dir, "go.mod"))) {
    out.type = "go";
    out.build = "go build ./...";
    out.test = "go test ./...";
    return out;
  }
  if (fs.existsSync(path.join(dir, "Makefile"))) {
    out.type = "make";
    out.build = "make";
    out.test = "make test";
  }
  if (out.type === "unknown" && fs.existsSync(path.join(dir, "index.html"))) {
    out.type = "static";
    out.build = null;
  }
  return out;
}

async function detectProjectProfile(root, hints = {}) {
  const base = { type: "unknown", root: root || "", projectDir: ".", install: null, build: null, test: null, start: null, lint: null, pm: "npm" };
  if (!root) return base;
  const hintDir = String(hints.cwd || hints.projectDir || "").replace(/\\/g, "/").replace(/^\/+/, "").replace(/\/+$/, "");
  if (hintDir && hintDir !== ".") {
    const hinted = path.isAbsolute(hintDir) ? hintDir : path.join(root, hintDir);
    const hp = await profileAtDir(hinted);
    if (hp.type !== "unknown") {
      const rel = path.relative(root, hinted).replace(/\\/g, "/") || ".";
      return Object.assign({}, base, hp, { root, projectDir: rel });
    }
  }
  /* Never treat the user home folder itself as the app project — scan subfolders first. */
  const rootIsHome = path.resolve(root) === path.resolve(os.homedir());
  const entries = await fsp.readdir(root, { withFileTypes: true }).catch(() => []);
  let bestSub = null;
  for (const ent of entries) {
    if (!ent.isDirectory() || ent.name.startsWith(".") || ent.name === "node_modules" || ent.name === "AppData" || ent.name === "OneDrive") continue;
    const sub = path.join(root, ent.name);
    const subP = await profileAtDir(sub);
    if (subP.type !== "unknown") {
      bestSub = Object.assign({}, base, subP, { root, projectDir: ent.name });
      if (subP.build || subP.install) break;
    }
  }
  if (bestSub && (rootIsHome || bestSub.build || bestSub.install || bestSub.type === "static")) return bestSub;
  const atRoot = await profileAtDir(root);
  if (!rootIsHome && atRoot.type !== "unknown" && (atRoot.build || atRoot.install || atRoot.test)) {
    return Object.assign({}, base, atRoot, { root, projectDir: "." });
  }
  if (bestSub) return bestSub;
  return Object.assign({}, base, rootIsHome ? {} : atRoot, { root, projectDir: bestSub ? bestSub.projectDir : "." });
}

ipcMain.handle("workspace:grep", async (_evt, opts = {}) => {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  const pattern = String(opts.pattern || opts.query || opts.q || "");
  if (!pattern) throw new Error("NO_PATTERN");
  let re;
  try { re = new RegExp(pattern, opts.ignoreCase ? "i" : ""); } catch (e) { throw new Error("BAD_REGEX"); }
  const files = await walk(workspaceRoot, Math.min(Number(opts.limit) || 800, 2000));
  const hits = [];
  for (const f of files) {
    if (hits.length >= 60) break;
    if (!/\.(ts|tsx|js|jsx|py|go|rs|java|cs|html|css|json|md|yaml|yml|toml|vue|svelte)$/i.test(f.path)) continue;
    const full = normalizeInside(workspaceRoot, f.path);
    const text = await fsp.readFile(full, "utf8").catch(() => "");
    const lines = text.split(/\r?\n/);
    for (let li = 0; li < lines.length; li++) {
      if (hits.length >= 60) break;
      if (re.test(lines[li])) {
        hits.push({ path: f.path, line: li + 1, text: lines[li].trim().slice(0, 200) });
      }
    }
  }
  return { pattern, hits, count: hits.length };
});

ipcMain.handle("workspace:patch", async (_evt, opts = {}) => {
  const full = normalizeInside(workspaceRoot, opts.path);
  let text = await fsp.readFile(full, "utf8");
  const search = opts.oldText != null ? String(opts.oldText) : opts.search != null ? String(opts.search) : opts.find != null ? String(opts.find) : "";
  const replace = opts.newText != null ? String(opts.newText) : opts.replace != null ? String(opts.replace) : opts.with != null ? String(opts.with) : "";
  if (!search) throw new Error("NO_SEARCH");
  if (fs.existsSync(full)) await fsp.copyFile(full, full + ".oracle.bak");
  let count = 0;
  if (opts.all || opts.replaceAll) {
    const parts = text.split(search);
    count = parts.length - 1;
    if (count <= 0) throw new Error("SEARCH_NOT_FOUND");
    text = parts.join(replace);
  } else {
    const idx = text.indexOf(search);
    if (idx < 0) throw new Error("SEARCH_NOT_FOUND");
    text = text.slice(0, idx) + replace + text.slice(idx + search.length);
    count = 1;
  }
  await fsp.writeFile(full, text, "utf8");
  return { path: relPath(workspaceRoot, full), replaced: count, backup: true };
});

ipcMain.handle("workspace:detectProject", async (_evt, opts = {}) => {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  return await detectProjectProfile(workspaceRoot, opts || {});
});

ipcMain.handle("workspace:build", async (_evt, opts = {}) => {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  const profile = await detectProjectProfile(workspaceRoot, opts);
  let cwdHint = opts.cwd || profile.projectDir || ".";
  let cwd = normalizeInside(workspaceRoot, cwdHint);
  /* Never npm install/build directly in the user home directory. */
  if (path.resolve(cwd) === path.resolve(os.homedir()) || (path.resolve(cwd) === path.resolve(workspaceRoot) && path.resolve(workspaceRoot) === path.resolve(os.homedir()))) {
    if (profile.projectDir && profile.projectDir !== ".") {
      cwd = normalizeInside(workspaceRoot, profile.projectDir);
    } else {
      return {
        code: 1,
        stdout: "",
        stderr: "REFUSE_HOME_BUILD: no se ejecuta npm en la carpeta personal. Indica cwd de un proyecto (subcarpeta).",
        command: "",
        profile,
        cwd: relPath(workspaceRoot, cwd)
      };
    }
  }
  const local = await detectProjectProfile(workspaceRoot, { cwd: path.relative(workspaceRoot, cwd) || profile.projectDir || "." });
  const kind = String(opts.kind || opts.type || "build");
  let cmd = opts.command || opts.cmd;
  if (!cmd) {
    if (kind === "install") cmd = local.install;
    else if (kind === "test") cmd = local.test;
    else if (kind === "start" || kind === "dev") cmd = local.start;
    else if (kind === "lint") cmd = local.lint;
    else cmd = local.build;
  }
  if (!cmd && kind === "build" && local.install) cmd = local.install;
  if (!cmd) {
    return {
      code: 1,
      stdout: "",
      stderr: "NO_BUILD_CMD: sin comando " + kind + " en " + relPath(workspaceRoot, cwd) + ". Añade scripts en package.json o usa runCommand.",
      command: "",
      profile: local,
      cwd: relPath(workspaceRoot, cwd)
    };
  }
  if (kind === "start" || kind === "dev" || isLongLivedCmd(cmd)) {
    return {
      code: 0,
      stdout: "",
      stderr: "SKIP_LONG_LIVED: no se arranca " + (cmd || kind) + " en el agente (cuelga). Para verificar usa kind=build o abre la vista previa.",
      command: cmd,
      profile: local,
      cwd: relPath(workspaceRoot, cwd),
      skipped: true
    };
  }
  const result = await trackedExec(cmd, { cwd, timeout: 120000, __stdoutLimit: 25000, __stderrLimit: 25000 });
  return Object.assign({
    command: cmd,
    profile: local,
    cwd: relPath(workspaceRoot, cwd)
  }, result);
});

function gitExec(cwd, args, timeout = 60000) {
  return trackedExec("git " + args, {
    cwd,
    timeout,
    __stdoutLimit: 30000,
    __stderrLimit: 15000
  });
}

async function runGitStatus() {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  const r = await gitExec(workspaceRoot, "status --porcelain -b");
  if (r.code !== 0 && /not a git repository/i.test(r.stderr)) {
    return summarizeGitStatus({ ok: false, isRepo: false, error: "NOT_GIT_REPO" });
  }
  if (r.timedOut) return summarizeGitStatus({ ok: false, isRepo: true, error: "TIMEOUT", stderr: r.stderr });
  if (r.canceled) return summarizeGitStatus({ ok: false, isRepo: true, error: "CANCELED", stderr: r.stderr });
  const branchLine = (r.stdout.split("\n").find((l) => l.startsWith("##")) || "").replace(/^##\s*/, "");
  const tracking = parseBranchStatusLine(branchLine);
  const files = r.stdout.split("\n").map(parsePorcelainLine).filter(Boolean);
  const counts = summarizePorcelainFiles(files);
  return summarizeGitStatus({
    ok: true,
    isRepo: true,
    branch: branchLine,
    branchRaw: branchLine,
    branchName: tracking.branch || null,
    tracking,
    ahead: tracking.ahead,
    behind: tracking.behind,
    upstream: tracking.upstream,
    files,
    counts,
    stagedCount: counts.staged,
    unstagedCount: counts.unstaged,
    untrackedCount: counts.untracked,
    raw: r.stdout
  });
}

ipcMain.handle("git:status", async () => runGitStatus());

ipcMain.handle("git:diff", async (_evt, opts = {}) => {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  const staged = opts.staged ? " --staged" : "";
  const file = opts.path ? " -- " + JSON.stringify(String(opts.path)) : "";
  const r = await gitExec(workspaceRoot, "diff" + staged + file);
  return {
    code: r.code,
    diff: (r.stdout || r.stderr || "").slice(0, 40000),
    timedOut: !!r.timedOut,
    canceled: !!r.canceled,
    stderr: r.stderr || ""
  };
});

async function runGitCommit(opts = {}) {
  if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  const plan = resolveGitCommitPlan(opts);
  if (!plan.message && !plan.noEdit) throw new Error("NO_MESSAGE");
  if (plan.amend) {
    const st = await gitExec(workspaceRoot, "status --porcelain -b");
    if (st.timedOut || st.canceled) return summarizeGitCommitResult(st, plan);
    if (st.code !== 0 && /not a git repository/i.test(st.stderr || "")) {
      return summarizeGitCommitResult(st, plan);
    }
    const branchLine = (String(st.stdout || "").split("\n").find((l) => l.startsWith("##")) || "");
    const tracking = parseBranchStatusLine(branchLine);
    const safety = assessAmendSafety(tracking, { forceAmend: plan.forceAmend });
    if (!safety.safe) return emptyAmendPublishedResult(safety);
  }
  if (plan.mode === "all") {
    const add = await gitExec(workspaceRoot, "add -A");
    if (add.timedOut || add.canceled || add.code !== 0) {
      return summarizeGitCommitResult(add, plan);
    }
  } else if (plan.mode === "paths") {
    for (const p of plan.paths) {
      const add = await gitExec(workspaceRoot, "add -- " + JSON.stringify(p));
      if (add.timedOut || add.canceled || add.code !== 0) {
        return summarizeGitCommitResult(add, plan);
      }
    }
  } else {
    // stagedOnly: require a non-empty index unless amend can reword HEAD
    const staged = await gitExec(workspaceRoot, "diff --cached --quiet");
    if (staged.timedOut || staged.canceled) return summarizeGitCommitResult(staged, plan);
    if (staged.code === 0) {
      if (plan.amend && plan.noEdit) return emptyAmendNoopResult();
      if (!plan.amend) return emptyStagedCommitResult();
      // amend + new message with empty index → message-only reword
    }
  }
  if (plan.amend && plan.noEdit && plan.mode !== "staged") {
    const staged = await gitExec(workspaceRoot, "diff --cached --quiet");
    if (staged.timedOut || staged.canceled) return summarizeGitCommitResult(staged, plan);
    if (staged.code === 0) return emptyAmendNoopResult();
  }
  const commitArgs = plan.amend
    ? (plan.noEdit ? "commit --amend --no-edit" : "commit --amend -m " + JSON.stringify(plan.message))
    : "commit -m " + JSON.stringify(plan.message);
  const r = await gitExec(workspaceRoot, commitArgs);
  return summarizeGitCommitResult(r, plan);
}

ipcMain.handle("git:commit", async (_evt, opts = {}) => runGitCommit(opts || {}));

ipcMain.handle("git:log", async (_evt, opts = {}) => {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  const n = Math.min(Math.max(Number(opts.limit) || 20, 1), 100);
  const pathArg = opts.path ? " -- " + JSON.stringify(String(opts.path)) : "";
  const r = await gitExec(workspaceRoot, "log -n " + n + " --pretty=format:%H%x09%h%x09%an%x09%ae%x09%cI%x09%s" + pathArg);
  if (r.code !== 0 && /not a git repository/i.test(r.stderr)) {
    return { ok: false, isRepo: false, error: "NOT_GIT_REPO", commits: [] };
  }
  if (r.timedOut) return { ok: false, isRepo: true, error: "TIMEOUT", commits: [], stderr: r.stderr };
  if (r.canceled) return { ok: false, isRepo: true, error: "CANCELED", commits: [], stderr: r.stderr };
  if (r.code !== 0) return { ok: false, isRepo: true, error: r.stderr || "GIT_LOG_FAILED", commits: [], code: r.code };
  const commits = String(r.stdout || "").split("\n").filter(Boolean).map((line) => {
    const p = line.split("\t");
    return {
      hash: p[0] || "",
      short: p[1] || "",
      author: p[2] || "",
      email: p[3] || "",
      date: p[4] || "",
      subject: p.slice(5).join("\t") || ""
    };
  });
  return { ok: true, isRepo: true, commits, count: commits.length };
});

ipcMain.handle("git:branch", async () => {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  const cur = await gitExec(workspaceRoot, "branch --show-current");
  if (cur.code !== 0 && /not a git repository/i.test(cur.stderr)) {
    return { ok: false, isRepo: false, error: "NOT_GIT_REPO", branches: [] };
  }
  if (cur.timedOut || cur.canceled) {
    return { ok: false, isRepo: true, error: cur.timedOut ? "TIMEOUT" : "CANCELED", branches: [], stderr: cur.stderr };
  }
  const list = await gitExec(workspaceRoot, "branch -a --no-color");
  const branches = String(list.stdout || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const current = l.startsWith("*");
    const raw = l.replace(/^\*\s+/, "");
    return {
      name: raw.replace(/^remotes\//, ""),
      current,
      remote: /remotes\//.test(raw)
    };
  });
  return {
    ok: true,
    isRepo: true,
    current: String(cur.stdout || "").trim(),
    branches
  };
});

ipcMain.handle("git:pull", async (_evt, opts = {}) => {
  if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  let args = "pull --ff-only --no-edit";
  if (opts.remote || opts.branch) {
    const remote = sanitizeGitRef(opts.remote || "origin");
    args = "pull --ff-only --no-edit " + remote;
    if (opts.branch) args += " " + sanitizeGitRef(opts.branch);
  }
  const r = await gitExec(workspaceRoot, args, 120000);
  return summarizeGitSyncResult(r, "pull");
});

ipcMain.handle("git:fetch", async (_evt, opts = {}) => {
  if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  let args = "fetch --prune";
  if (opts.all) {
    args = "fetch --all --prune";
  } else if (opts.remote || opts.branch) {
    const remote = sanitizeGitRef(opts.remote || "origin");
    args = "fetch --prune " + remote;
    if (opts.branch) args += " " + sanitizeGitRef(opts.branch);
  }
  const r = await gitExec(workspaceRoot, args, 120000);
  return summarizeGitSyncResult(r, "fetch");
});

async function runGitStash(opts = {}) {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  let plan;
  try {
    plan = resolveGitStashPlan(opts);
  } catch (e) {
    return emptyStashPlanErrorResult(opts, e && e.code ? e : "BAD_STASH_ACTION");
  }
  if (plan.mutates && !fullAccess) throw new Error("FULL_ACCESS_REQUIRED");

  if (plan.action === "list") {
    const r = await gitExec(workspaceRoot, buildGitStashArgs(plan));
    if (r.code !== 0 && /not a git repository/i.test(r.stderr)) {
      return summarizeGitStashResult(r, plan, []);
    }
    const entries = parseStashList(r.stdout);
    return summarizeGitStashResult(r, plan, entries);
  }

  if (plan.action === "show") {
    const r = await gitExec(workspaceRoot, buildGitStashArgs(plan));
    const out = summarizeGitStashResult(r, plan, []);
    if (out.ok) {
      const clipped = truncateStashDiff(r.stdout, 40000);
      out.diff = clipped.text;
      out.truncated = clipped.truncated;
      out.diffBytes = clipped.length;
    }
    return out;
  }

  if (plan.action === "rename") {
    const rp = await gitExec(workspaceRoot, "rev-parse " + plan.ref);
    if (Number(rp.code) !== 0 || rp.timedOut || rp.canceled) {
      return summarizeGitStashResult(rp, plan, []);
    }
    const sha = String(rp.stdout || "").trim().split(/\s+/)[0];
    if (!/^[0-9a-f]{7,40}$/i.test(sha)) {
      return summarizeGitStashResult({
        code: 1,
        stdout: rp.stdout || "",
        stderr: "BAD_STASH_REF",
        timedOut: false,
        canceled: false
      }, plan, []);
    }
    const store = await gitExec(workspaceRoot, "stash store -m " + JSON.stringify(plan.message) + " " + sha);
    if (Number(store.code) !== 0 || store.timedOut || store.canceled) {
      return summarizeGitStashResult(store, plan, []);
    }
    const dropRef = stashRefAfterStore(plan.ref);
    const drop = await gitExec(workspaceRoot, "stash drop " + dropRef);
    const out = summarizeGitStashResult(drop, plan, []);
    out.storeStdout = String(store.stdout || "");
    out.droppedRef = dropRef;
    if (out.ok) {
      const listed = await gitExec(workspaceRoot, buildGitStashArgs({ action: "list" }));
      if (Number(listed.code) === 0) {
        out.entries = parseStashList(listed.stdout);
        out.count = out.entries.length;
      }
    }
    return out;
  }

  if (plan.action === "push" || plan.action === "pop" || plan.action === "apply" || plan.action === "drop" || plan.action === "branch") {
    const args = buildGitStashArgs(plan);
    const r = await gitExec(workspaceRoot, args);
    if (plan.action === "push" && !r.timedOut && !r.canceled && Number(r.code) !== 0 && /no local changes to save|nothing to stash|no changes added/i.test(String(r.stderr || "") + String(r.stdout || ""))) {
      return emptyStashNothingResult(plan);
    }
    return summarizeGitStashResult(r, plan, []);
  }

  return summarizeGitStashResult({ code: 1, stdout: "", stderr: "BAD_STASH_ACTION" }, plan, []);
}

ipcMain.handle("git:stash", async (_evt, opts = {}) => runGitStash(opts || {}));

ipcMain.handle("workspace:parseErrors", async (_evt, opts = {}) => {
  const text = String(opts.text || opts.stderr || opts.stdout || "");
  const hits = [];
  const patterns = [
    /([A-Za-z]:\\[^\s(]+|\.{0,2}\/[^\s:(]+)\((\d+),(\d+)\)/g,
    /([^\s:]+\.(?:ts|tsx|js|jsx|py|rs|go|java|cs)):(\d+):(\d+)/g,
    /File \"([^\"]+)\", line (\d+)/g,
    /error\[E\d+\]:[^\n]*\n\s*-->\s*([^\s:]+):(\d+):(\d+)/g
  ];
  for (const re of patterns) {
    let m;
    const rx = new RegExp(re.source, re.flags);
    while ((m = rx.exec(text)) && hits.length < 30) {
      hits.push({ file: m[1], line: Number(m[2]), col: Number(m[3] || 0), raw: m[0].slice(0, 160) });
    }
  }
  return { errors: hits, count: hits.length };
});

function psQuote(s) {
  return "'" + String(s || "").replace(/'/g, "''") + "'";
}

function runPowerShell(script, timeout = 20000) {
  if (process.platform !== "win32") {
    return Promise.resolve({
      code: 1,
      stdout: "",
      stderr: "POWERSHELL_UNAVAILABLE: desktop UI automation via PowerShell requires Windows"
    });
  }
  return new Promise((resolve) => {
    exec(`powershell -NoProfile -ExecutionPolicy Bypass -Command ${JSON.stringify(script)}`, { windowsHide: true, timeout, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
      resolve({ code: error && typeof error.code === "number" ? error.code : 0, stdout: String(stdout || "").slice(0, 12000), stderr: String(stderr || "").slice(0, 12000) });
    });
  });
}

/**
 * Resolve screenshot display targeting (explicit opts + Settings display-target default).
 * @param {Record<string, unknown>|null|undefined} opts
 */
function resolveScreenshotCaptureTarget(opts) {
  const applied = applyDesktopMouseDisplayTargetDefault(
    opts || {},
    desktopMouseDisplayTargetPreference
  );
  const bounds = probeDesktopScreenBounds();
  const target = resolveScreenshotDisplayTarget(applied, bounds);
  if (!target.ok) {
    const err = enrichScreenshotError(target.code || "UNKNOWN_DISPLAY", target.error || "UNKNOWN_DISPLAY");
    throw err;
  }
  return { opts: applied, bounds, target, meta: pickScreenshotDisplayMeta(target) };
}

async function captureScreenshotElectron(opts = {}) {
  const { target, meta } = resolveScreenshotCaptureTarget(opts);
  const primary = screen.getPrimaryDisplay();
  const thumb = screenshotDisplayThumbnailSize(
    target.display
      ? {
          width: target.display.width,
          height: target.display.height,
          scaleFactor: target.display.scaleFactor
        }
      : {
          width: primary && primary.size ? primary.size.width : 1280,
          height: primary && primary.size ? primary.size.height : 720,
          scaleFactor: primary && primary.scaleFactor
        }
  );
  let sources = [];
  try {
    sources = await desktopCapturer.getSources({
      types: ["screen"],
      thumbnailSize: { width: thumb.width, height: thumb.height },
      fetchWindowIcons: false
    });
  } catch (e) {
    throw enrichScreenshotError("DESKTOP_CAPTURER_FAILED", e && e.message ? e.message : e);
  }
  if (!sources || !sources.length) {
    throw enrichScreenshotError("NO_SCREEN_SOURCE", "desktopCapturer returned no screen sources");
  }
  const picked = pickDesktopCapturerSourceForDisplay(sources, target);
  if (!picked.ok || !picked.source || !picked.source.thumbnail) {
    throw enrichScreenshotError(
      picked.code || "EMPTY_SCREEN_THUMBNAIL",
      picked.error || "selected source has no thumbnail"
    );
  }
  const source = picked.source;
  if (thumbnailLooksBlank(source.thumbnail)) {
    throw enrichScreenshotError(
      "BLANK_SCREEN_THUMBNAIL",
      "capture looked empty/black (common when screen-share / Screen Recording permission was denied)"
    );
  }
  const png = source.thumbnail.toPNG ? source.thumbnail.toPNG() : null;
  if (!png || !png.length) {
    throw enrichScreenshotError("EMPTY_SCREEN_THUMBNAIL", "toPNG produced no bytes");
  }
  const display = detectDisplayServer();
  return Object.assign(
    {
      ok: true,
      base64: png.toString("base64"),
      mime: "image/png",
      via: "electron",
      displayServer: display.sessionType,
      wayland: !!display.wayland,
      matchedBy: picked.matchedBy || ""
    },
    meta
  );
}

async function captureScreenshotWindows(opts = {}) {
  const { target, meta } = resolveScreenshotCaptureTarget(opts);
  const tmp = path.join(os.tmpdir(), "oracle-shot-" + Date.now() + ".png");
  const ps = buildWindowsScreenshotPowerShell(tmp, target.display);
  const r = await runPowerShell(ps, 30000);
  if (r.code !== 0) throw new Error(r.stderr || "SCREENSHOT_FAILED");
  const data = await fsp.readFile(tmp);
  const b64 = data.toString("base64");
  await fsp.unlink(tmp).catch(() => {});
  return Object.assign(
    { ok: true, base64: b64, mime: "image/png", via: "powershell", displayServer: "windows", wayland: false },
    meta
  );
}

function whichBinary(bin) {
  return new Promise((resolve) => {
    execFile("which", [String(bin)], { timeout: 4000, windowsHide: true }, (err, stdout) => {
      resolve(!err && String(stdout || "").trim() ? String(stdout).trim() : "");
    });
  });
}

/** Cached Wayland portal / PipeWire probe (warmed by envInfo + screenshot path). */
let cachedWaylandCaptureStack = null;
let cachedWaylandCaptureStackAt = 0;
const WAYLAND_STACK_CACHE_MS = 60000;

function enrichScreenshotError(code, detail) {
  return enrichScreenshotErrorBase(code, detail, process.env, process.platform, {
    waylandStack: cachedWaylandCaptureStack
  });
}

/**
 * Detect xdg-desktop-portal backends + PipeWire for Wayland screen-share UX.
 * Pure status shaping lives in summarizeWaylandCaptureStack.
 */
async function probeWaylandCaptureStack(force = false) {
  const display = detectDisplayServer();
  if (!display.wayland) {
    cachedWaylandCaptureStack = summarizeWaylandCaptureStack({
      wayland: false,
      sessionType: display.sessionType
    });
    cachedWaylandCaptureStackAt = Date.now();
    return cachedWaylandCaptureStack;
  }
  if (
    !force &&
    cachedWaylandCaptureStack &&
    cachedWaylandCaptureStack.applicable &&
    Date.now() - cachedWaylandCaptureStackAt < WAYLAND_STACK_CACHE_MS
  ) {
    return cachedWaylandCaptureStack;
  }

  const runtimeDir = String(process.env.XDG_RUNTIME_DIR || "").trim()
    || (typeof process.getuid === "function" ? ("/run/user/" + process.getuid()) : "");
  let pipewireSocket = false;
  if (runtimeDir) {
    try {
      pipewireSocket = fs.existsSync(path.join(runtimeDir, "pipewire-0"))
        || fs.existsSync(path.join(runtimeDir, "pipewire-0-manager"));
    } catch (_) {
      pipewireSocket = false;
    }
  }

  const backendBins = WAYLAND_PORTAL_BACKENDS.map((b) => b.binary);
  const found = await Promise.all([
    whichBinary("xdg-desktop-portal"),
    whichBinary("pipewire"),
    whichBinary("pw-cli"),
    ...backendBins.map((bin) => whichBinary(bin))
  ]);
  const portal = !!found[0];
  const pipewireCli = !!(found[1] || found[2]);
  const backends = {};
  for (let i = 0; i < WAYLAND_PORTAL_BACKENDS.length; i++) {
    if (found[3 + i]) backends[WAYLAND_PORTAL_BACKENDS[i].id] = true;
  }

  cachedWaylandCaptureStack = summarizeWaylandCaptureStack({
    wayland: true,
    sessionType: display.sessionType,
    portal,
    backends,
    pipewireSocket,
    pipewireCli,
    pipewire: pipewireSocket || pipewireCli
  });
  cachedWaylandCaptureStackAt = Date.now();
  return cachedWaylandCaptureStack;
}

/** Cached ydotool / ydotoold / systemd --user / uinput / input-group probe (warmed by envInfo + Linux UI path). */
let cachedYdotoolStack = null;
let cachedYdotoolStackAt = 0;
const YDOTOOL_STACK_CACHE_MS = 60000;

/**
 * Resolve whether the current process is in the Linux `input` group (for /dev/uinput).
 * Pure-ish: reads /etc/group + process.getgroups when available.
 */
function probeLinuxInputGroupMembership() {
  if (typeof process.getgroups !== "function") return false;
  let groups;
  try {
    groups = process.getgroups();
  } catch (_) {
    return false;
  }
  if (!Array.isArray(groups) || !groups.length) return false;
  let inputGid = null;
  try {
    const raw = fs.readFileSync("/etc/group", "utf8");
    const line = raw.split(/\r?\n/).find((l) => /^input:/.test(l));
    if (line) {
      const parts = line.split(":");
      const gid = Number(parts[2]);
      if (Number.isFinite(gid)) inputGid = gid;
    }
  } catch (_) {
    return false;
  }
  if (inputGid == null) return false;
  return groups.map(Number).includes(inputGid);
}

/**
 * Fetch recent journalctl --user lines for a ydotoold unit (failed-unit diagnostics).
 * Returns raw text; sanitize/shape in summarizeYdotooldSystemdUnit.
 */
async function probeYdotooldSystemdJournal(unit) {
  const unitName = String(unit || "").trim();
  if (!unitName) return "";
  const journalctlPath = await whichBinary("journalctl");
  if (!journalctlPath) return "";
  return new Promise((resolve) => {
    execFile(
      journalctlPath,
      [
        "--user",
        "-u", unitName,
        "-n", "12",
        "--no-pager",
        "-o", "cat",
        "--no-hostname"
      ],
      { timeout: 4000, windowsHide: true, env: process.env },
      (err, stdout) => {
        if (err && !stdout) {
          resolve("");
          return;
        }
        resolve(String(stdout || ""));
      }
    );
  });
}

/**
 * Probe systemd --user unit status for ydotoold (ydotoold.service / ydotool.service).
 * When the unit is failed (or Result≠success), also pulls last-exit fields + journal snippet.
 * Pure status shaping lives in summarizeYdotooldSystemdUnit.
 */
async function probeYdotooldSystemdUnit() {
  const systemctlPath = await whichBinary("systemctl");
  if (!systemctlPath) {
    return summarizeYdotooldSystemdUnit({ systemctl: false });
  }

  const runShow = (unit) => new Promise((resolve) => {
    execFile(
      systemctlPath,
      [
        "--user",
        "show",
        unit,
        "-p", "Id",
        "-p", "LoadState",
        "-p", "ActiveState",
        "-p", "SubState",
        "-p", "UnitFileState",
        "-p", "Result",
        "-p", "ExecMainCode",
        "-p", "ExecMainStatus",
        "-p", "NRestarts",
        "-p", "ExecMainExitTimestamp",
        "-p", "ExecMainStartTimestamp"
      ],
      { timeout: 4000, windowsHide: true, env: process.env },
      (err, stdout, stderr) => {
        resolve({
          err,
          stdout: String(stdout || ""),
          stderr: String(stderr || "")
        });
      }
    );
  });

  let lastBusError = "";
  let sawNotFound = false;
  for (const unit of YDOTOOLD_SYSTEMD_UNIT_CANDIDATES) {
    const r = await runShow(unit);
    const combined = (
      r.stderr + "\n" + r.stdout + "\n" + ((r.err && r.err.message) || "")
    ).toLowerCase();
    const looksLikeBusFailure =
      /failed to connect to bus|no medium found|cannot connect.*bus|no such file or directory.*bus|dbus.*failed/.test(combined)
      && !/loadstate=/i.test(r.stdout);
    if (looksLikeBusFailure) {
      lastBusError = "no-bus";
      break;
    }
    const parsed = parseSystemctlShowOutput(r.stdout);
    if (!parsed.LoadState) {
      if (r.err) lastBusError = lastBusError || "show-failed";
      continue;
    }
    const load = String(parsed.LoadState || "").toLowerCase();
    if (load === "not-found" || load === "notfound") {
      sawNotFound = true;
      continue;
    }
    const active = String(parsed.ActiveState || "").toLowerCase();
    const result = String(parsed.Result || "").toLowerCase();
    const wantsJournal =
      active === "failed"
      || (result && result !== "success" && result !== "null" && result !== "-" && result !== "n/a");
    const journal = wantsJournal
      ? await probeYdotooldSystemdJournal(parsed.Id || unit)
      : "";
    return summarizeYdotooldSystemdUnit({
      systemctl: true,
      busOk: true,
      unit: parsed.Id || unit,
      loadState: parsed.LoadState,
      activeState: parsed.ActiveState,
      subState: parsed.SubState,
      unitFileState: parsed.UnitFileState,
      result: parsed.Result,
      execMainCode: parsed.ExecMainCode,
      execMainStatus: parsed.ExecMainStatus,
      nRestarts: parsed.NRestarts,
      execMainExitTimestamp: parsed.ExecMainExitTimestamp,
      journal
    });
  }

  if (lastBusError) {
    return summarizeYdotooldSystemdUnit({
      systemctl: true,
      busOk: false,
      error: lastBusError
    });
  }

  if (sawNotFound) {
    return summarizeYdotooldSystemdUnit({
      systemctl: true,
      busOk: true,
      unit: YDOTOOLD_SYSTEMD_UNIT_CANDIDATES[0],
      loadState: "not-found",
      activeState: "inactive",
      subState: "dead",
      unitFileState: ""
    });
  }

  return summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: false,
    error: "show-failed"
  });
}

/**
 * Detect ydotool client, ydotoold socket, systemd --user unit, and uinput/input-group permissions.
 * Pure status shaping lives in summarizeYdotoolStack.
 */
async function probeYdotoolStack(force = false) {
  const display = detectDisplayServer();
  if (display.platform !== "linux" && display.platform !== "android") {
    cachedYdotoolStack = summarizeYdotoolStack({ linux: false });
    cachedYdotoolStackAt = Date.now();
    return cachedYdotoolStack;
  }
  if (
    !force &&
    cachedYdotoolStack &&
    cachedYdotoolStack.applicable &&
    Date.now() - cachedYdotoolStackAt < YDOTOOL_STACK_CACHE_MS
  ) {
    return cachedYdotoolStack;
  }

  const uid = typeof process.getuid === "function" ? process.getuid() : null;
  const [ydotoolPath, ydotooldPath, systemd] = await Promise.all([
    whichBinary("ydotool"),
    whichBinary("ydotoold"),
    probeYdotooldSystemdUnit()
  ]);

  const candidates = listYdotoolSocketCandidates(process.env, uid);
  let socketPath = "";
  let socketOk = false;
  for (const cand of candidates) {
    try {
      if (cand && fs.existsSync(cand)) {
        socketPath = cand;
        socketOk = true;
        break;
      }
    } catch (_) {}
  }

  let uinputDevice = false;
  let uinputAccessible = false;
  try {
    uinputDevice = fs.existsSync("/dev/uinput");
    if (uinputDevice) {
      fs.accessSync("/dev/uinput", fs.constants.R_OK | fs.constants.W_OK);
      uinputAccessible = true;
    }
  } catch (_) {
    uinputAccessible = false;
  }

  cachedYdotoolStack = summarizeYdotoolStack({
    linux: true,
    ydotool: !!ydotoolPath,
    ydotoold: !!ydotooldPath,
    socket: socketOk,
    socketPath,
    uinputDevice,
    uinputAccessible,
    inInputGroup: probeLinuxInputGroupMembership(),
    systemd
  });
  cachedYdotoolStackAt = Date.now();
  return cachedYdotoolStack;
}

/**
 * Restart ydotoold via `systemctl --user restart <unit>` (Linux only).
 * Requires Full Access (caller) + explicit confirm:true. After systemctl succeeds,
 * waits/retries briefly for the ydotoold socket before returning ydotoolStack.
 */
async function restartYdotooldSystemdUnit(opts = {}) {
  opts = applyYdotoolSocketWaitDefaults(opts, ydotoolSocketWaitPreference);
  const display = detectDisplayServer();
  const linux = display.platform === "linux" || display.platform === "android";
  const confirmed = opts.confirm === true || opts.confirmed === true || opts.ok === true;
  if (!linux) {
    return summarizeYdotooldSystemdRestartResult({}, {
      platform: display.platform,
      linux: false,
      confirm: confirmed,
      unit: opts.unit
    });
  }
  if (!confirmed) {
    return summarizeYdotooldSystemdRestartResult({}, {
      linux: true,
      confirm: false,
      unit: opts.unit || (cachedYdotoolStack && cachedYdotoolStack.systemd && cachedYdotoolStack.systemd.unit) || ""
    });
  }

  const systemctlPath = await whichBinary("systemctl");
  if (!systemctlPath) {
    return summarizeYdotooldSystemdRestartResult({}, {
      linux: true,
      confirm: true,
      systemctl: false,
      unit: opts.unit
    });
  }

  let unit = resolveYdotooldSystemdRestartUnit(opts.unit);
  let systemdProbe = null;
  if (!String(opts.unit || "").trim() || !unit) {
    systemdProbe = await probeYdotooldSystemdUnit();
    if (!canRestartYdotooldSystemdUnit(systemdProbe)) {
      const stack = await probeYdotoolStack(true);
      if (systemdProbe && systemdProbe.notFound) {
        return Object.assign(
          summarizeYdotooldSystemdRestartResult({}, {
            linux: true,
            confirm: true,
            systemctl: true,
            unit: ""
          }),
          {
            error: "YDOTOOLD_UNIT_NOT_FOUND",
            hint: (systemdProbe && systemdProbe.hint) ||
              ("No ydotoold systemd --user unit installed (tried "
                + YDOTOOLD_SYSTEMD_UNIT_CANDIDATES.join(" / ") + ")."),
            ydotoolStack: stack
          }
        );
      }
      if (systemdProbe && systemdProbe.busOk === false) {
        return Object.assign(
          summarizeYdotooldSystemdRestartResult({}, {
            linux: true,
            confirm: true,
            systemctl: true,
            unit: systemdProbe.unit || ""
          }),
          {
            error: "SYSTEMD_BUS_UNAVAILABLE",
            hint: (systemdProbe && systemdProbe.hint) || "systemd --user bus unavailable.",
            ydotoolStack: stack
          }
        );
      }
      return Object.assign(
        summarizeYdotooldSystemdRestartResult({}, {
          linux: true,
          confirm: true,
          systemctl: true,
          unit: (systemdProbe && systemdProbe.unit) || ""
        }),
        { ydotoolStack: stack }
      );
    }
    unit = resolveYdotooldSystemdRestartUnit(systemdProbe.unit);
  }

  const built = buildYdotooldSystemdRestartCommand(unit);
  if (!built.ok) {
    return summarizeYdotooldSystemdRestartResult({}, {
      linux: true,
      confirm: true,
      systemctl: true,
      unit: opts.unit
    });
  }

  const quote = (s) => {
    const v = String(s || "");
    if (/^[A-Za-z0-9_./:@{}=-]+$/.test(v)) return v;
    return "'" + v.replace(/'/g, "'\\''") + "'";
  };
  const cmd = [systemctlPath].concat(built.args).map(quote).join(" ");
  const result = await trackedExec(cmd, {
    timeout: 15000,
    __stdoutLimit: 4000,
    __stderrLimit: 4000
  });
  // systemctl may return before ydotoold rebinds its socket — wait/retry briefly.
  const probed = (result.canceled || result.timedOut || (result.code && result.code !== 0))
    ? { stack: await probeYdotoolStack(true), socketWait: null }
    : await probeYdotoolStackAfterDaemonChange(opts || {});
  return summarizeYdotooldSystemdRestartResult(result, {
    linux: true,
    confirm: true,
    systemctl: true,
    unit: built.unit,
    ydotoolStack: probed.stack,
    socketWait: probed.socketWait
  });
}

/**
 * Enable + start ydotoold via `systemctl --user enable --now <unit>` (Linux only).
 * Requires Full Access (caller) + explicit confirm:true. Re-probes ydotoolStack after
 * a short socket wait/retry so Settings does not declare ready before ydotoold binds.
 * Offered when the unit is inactive and/or not enabled for login.
 */
async function enableYdotooldSystemdUnit(opts = {}) {
  opts = applyYdotoolSocketWaitDefaults(opts, ydotoolSocketWaitPreference);
  const display = detectDisplayServer();
  const linux = display.platform === "linux" || display.platform === "android";
  const confirmed = opts.confirm === true || opts.confirmed === true || opts.ok === true;
  if (!linux) {
    return summarizeYdotooldSystemdEnableNowResult({}, {
      platform: display.platform,
      linux: false,
      confirm: confirmed,
      unit: opts.unit
    });
  }
  if (!confirmed) {
    return summarizeYdotooldSystemdEnableNowResult({}, {
      linux: true,
      confirm: false,
      unit: opts.unit || (cachedYdotoolStack && cachedYdotoolStack.systemd && cachedYdotoolStack.systemd.unit) || ""
    });
  }

  const systemctlPath = await whichBinary("systemctl");
  if (!systemctlPath) {
    return summarizeYdotooldSystemdEnableNowResult({}, {
      linux: true,
      confirm: true,
      systemctl: false,
      unit: opts.unit
    });
  }

  let unit = resolveYdotooldSystemdRestartUnit(opts.unit);
  let systemdProbe = null;
  if (!String(opts.unit || "").trim() || !unit) {
    systemdProbe = await probeYdotooldSystemdUnit();
    if (!canRestartYdotooldSystemdUnit(systemdProbe)) {
      const stack = await probeYdotoolStack(true);
      if (systemdProbe && systemdProbe.notFound) {
        return Object.assign(
          summarizeYdotooldSystemdEnableNowResult({}, {
            linux: true,
            confirm: true,
            systemctl: true,
            unit: ""
          }),
          {
            error: "YDOTOOLD_UNIT_NOT_FOUND",
            hint: (systemdProbe && systemdProbe.hint) ||
              ("No ydotoold systemd --user unit installed (tried "
                + YDOTOOLD_SYSTEMD_UNIT_CANDIDATES.join(" / ") + ")."),
            ydotoolStack: stack
          }
        );
      }
      if (systemdProbe && systemdProbe.busOk === false) {
        return Object.assign(
          summarizeYdotooldSystemdEnableNowResult({}, {
            linux: true,
            confirm: true,
            systemctl: true,
            unit: systemdProbe.unit || ""
          }),
          {
            error: "SYSTEMD_BUS_UNAVAILABLE",
            hint: (systemdProbe && systemdProbe.hint) || "systemd --user bus unavailable.",
            ydotoolStack: stack
          }
        );
      }
      return Object.assign(
        summarizeYdotooldSystemdEnableNowResult({}, {
          linux: true,
          confirm: true,
          systemctl: true,
          unit: (systemdProbe && systemdProbe.unit) || ""
        }),
        { ydotoolStack: stack }
      );
    }
    unit = resolveYdotooldSystemdRestartUnit(systemdProbe.unit);
  }

  const built = buildYdotooldSystemdEnableNowCommand(unit);
  if (!built.ok) {
    return summarizeYdotooldSystemdEnableNowResult({}, {
      linux: true,
      confirm: true,
      systemctl: true,
      unit: opts.unit
    });
  }

  const quote = (s) => {
    const v = String(s || "");
    if (/^[A-Za-z0-9_./:@{}=-]+$/.test(v)) return v;
    return "'" + v.replace(/'/g, "'\\''") + "'";
  };
  const cmd = [systemctlPath].concat(built.args).map(quote).join(" ");
  const result = await trackedExec(cmd, {
    timeout: 20000,
    __stdoutLimit: 4000,
    __stderrLimit: 4000
  });
  // enable --now often races the first socket bind — wait/retry before reporting stack.
  const probed = (result.canceled || result.timedOut || (result.code && result.code !== 0))
    ? { stack: await probeYdotoolStack(true), socketWait: null }
    : await probeYdotoolStackAfterDaemonChange(opts || {});
  return summarizeYdotooldSystemdEnableNowResult(result, {
    linux: true,
    confirm: true,
    systemctl: true,
    unit: built.unit,
    ydotoolStack: probed.stack,
    socketWait: probed.socketWait
  });
}

async function resolveLinuxScreenshotTool() {
  const display = detectDisplayServer();
  const [grim, gnome, spectacle, flameshot, magickImport, scrot, maim] = await Promise.all([
    whichBinary("grim"),
    whichBinary("gnome-screenshot"),
    whichBinary("spectacle"),
    whichBinary("flameshot"),
    whichBinary("import"),
    whichBinary("scrot"),
    whichBinary("maim")
  ]);
  return pickLinuxScreenshotCli({
    grim: !!grim,
    "gnome-screenshot": !!gnome,
    spectacle: !!spectacle,
    flameshot: !!flameshot,
    import: !!magickImport,
    scrot: !!scrot,
    maim: !!maim
  }, display);
}

async function captureScreenshotLinuxCli(opts = {}) {
  if (process.platform === "win32" || process.platform === "darwin") {
    throw enrichScreenshotError("LINUX_CLI_SCREENSHOT_UNSUPPORTED", "CLI screenshot fallback is Linux-only");
  }
  const { target, meta } = resolveScreenshotCaptureTarget(opts);
  const display = detectDisplayServer();
  const tool = await resolveLinuxScreenshotTool();
  if (!tool) {
    throw enrichScreenshotError(
      "LINUX_CLI_SCREENSHOT_UNAVAILABLE",
      "install grim (Wayland), gnome-screenshot, KDE spectacle, flameshot, ImageMagick import, scrot, or maim for CLI capture fallback"
    );
  }
  const tmp = path.join(os.tmpdir(), "oracle-shot-" + Date.now() + ".png");
  // Pass monitor rect/name only when the caller targeted a display (or Settings default did).
  // Untargeted primary keeps full-capture CLI args for max compatibility.
  const built = buildLinuxScreenshotArgs(tool, tmp, {
    display: target.targeted && target.display ? target.display : null
  });
  if (!built) {
    throw enrichScreenshotError("LINUX_CLI_SCREENSHOT_UNSUPPORTED", "unknown tool " + tool);
  }
  await new Promise((resolve, reject) => {
    execFile(built.bin, built.args, {
      timeout: 25000,
      windowsHide: true,
      env: process.env,
      maxBuffer: 1024 * 1024
    }, (error, _stdout, stderr) => {
      if (error) {
        reject(enrichScreenshotError(
          "LINUX_CLI_SCREENSHOT_FAILED",
          built.tool + ": " + String(stderr || error.message || error)
        ));
        return;
      }
      resolve();
    });
  });
  let st = null;
  try {
    st = await fsp.stat(tmp);
  } catch (e) {
    throw enrichScreenshotError(
      "LINUX_CLI_SCREENSHOT_FAILED",
      built.tool + " produced no output file: " + String(e && e.message ? e.message : e)
    );
  }
  if (!pngFileLooksCaptureWorthy(st.size)) {
    await fsp.unlink(tmp).catch(() => {});
    throw enrichScreenshotError(
      "BLANK_SCREEN_THUMBNAIL",
      built.tool + " wrote tiny/empty PNG (" + st.size + " bytes)"
    );
  }
  const data = await fsp.readFile(tmp);
  await fsp.unlink(tmp).catch(() => {});
  return Object.assign(
    {
      ok: true,
      base64: data.toString("base64"),
      mime: "image/png",
      via: built.tool,
      displayServer: display.sessionType,
      wayland: !!display.wayland
    },
    meta
  );
}

async function resolveMacosScreenshotBin() {
  const found = await whichBinary("screencapture");
  if (found) return found;
  const fallback = "/usr/sbin/screencapture";
  try {
    await fsp.access(fallback);
    return fallback;
  } catch (_) {
    return "";
  }
}

async function captureScreenshotMacosCli(opts = {}) {
  if (process.platform !== "darwin") {
    throw enrichScreenshotError("MACOS_CLI_SCREENSHOT_UNSUPPORTED", "screencapture CLI fallback is macOS-only");
  }
  const { target, meta } = resolveScreenshotCaptureTarget(opts);
  const display = detectDisplayServer();
  const bin = await resolveMacosScreenshotBin();
  if (!bin) {
    throw enrichScreenshotError(
      "MACOS_CLI_SCREENSHOT_UNAVAILABLE",
      "screencapture binary not found (expected /usr/sbin/screencapture)"
    );
  }
  const tmp = path.join(os.tmpdir(), "oracle-shot-" + Date.now() + ".png");
  const built = buildMacosScreenshotArgs(tmp, bin, {
    displayIndex: target.displayIndex
  });
  if (!built) {
    throw enrichScreenshotError("MACOS_CLI_SCREENSHOT_UNSUPPORTED", "invalid screencapture args");
  }
  await new Promise((resolve, reject) => {
    execFile(built.bin, built.args, {
      timeout: 25000,
      windowsHide: true,
      env: process.env,
      maxBuffer: 1024 * 1024
    }, (error, _stdout, stderr) => {
      if (error) {
        reject(enrichScreenshotError(
          "MACOS_CLI_SCREENSHOT_FAILED",
          built.tool + ": " + String(stderr || error.message || error)
        ));
        return;
      }
      resolve();
    });
  });
  let st = null;
  try {
    st = await fsp.stat(tmp);
  } catch (e) {
    throw enrichScreenshotError(
      "MACOS_CLI_SCREENSHOT_FAILED",
      built.tool + " produced no output file: " + String(e && e.message ? e.message : e)
    );
  }
  if (!pngFileLooksCaptureWorthy(st.size)) {
    await fsp.unlink(tmp).catch(() => {});
    throw enrichScreenshotError(
      "BLANK_SCREEN_THUMBNAIL",
      built.tool + " wrote tiny/empty PNG (" + st.size + " bytes)"
    );
  }
  const data = await fsp.readFile(tmp);
  await fsp.unlink(tmp).catch(() => {});
  return Object.assign(
    {
      ok: true,
      base64: data.toString("base64"),
      mime: "image/png",
      via: built.tool,
      displayServer: display.sessionType,
      wayland: false
    },
    meta
  );
}

function shouldTryLinuxScreenshotFallback(err) {
  const code = String((err && err.code) || "");
  const msg = String((err && err.message) || err || "");
  return /WAYLAND_SCREEN_CAPTURE|BLANK_|NO_SCREEN_|DESKTOP_CAPTURER_|EMPTY_SCREEN_|SCREENSHOT_FAILED|LINUX_CLI_/i.test(code + " " + msg);
}

function shouldTryMacosScreenshotFallback(err) {
  const code = String((err && err.code) || "");
  const msg = String((err && err.message) || err || "");
  return /MACOS_SCREEN_CAPTURE|BLANK_|NO_SCREEN_|DESKTOP_CAPTURER_|EMPTY_SCREEN_|SCREENSHOT_FAILED|MACOS_CLI_/i.test(code + " " + msg);
}

async function captureScreenshotWithFallback(opts = {}) {
  const shotOpts = opts && typeof opts === "object" ? opts : {};
  if (process.platform === "linux") {
    try { await probeWaylandCaptureStack(false); } catch (_) {}
  }
  try {
    return await captureScreenshotElectron(shotOpts);
  } catch (electronErr) {
    // Display targeting errors should not fall through to CLI retries.
    const earlyCode = String((electronErr && electronErr.code) || "");
    if (earlyCode === "UNKNOWN_DISPLAY") throw electronErr;
    if (process.platform === "win32") {
      try {
        return await captureScreenshotWindows(shotOpts);
      } catch (winErr) {
        throw enrichScreenshotError(
          "SCREENSHOT_FAILED",
          String(winErr.message || winErr) + " | electron: " + String(electronErr.message || electronErr)
        );
      }
    }
    if (process.platform === "linux" && shouldTryLinuxScreenshotFallback(electronErr)) {
      try {
        return await captureScreenshotLinuxCli(shotOpts);
      } catch (cliErr) {
        const cliMsg = String(cliErr && cliErr.message ? cliErr.message : cliErr);
        const electronMsg = String(electronErr && electronErr.message ? electronErr.message : electronErr);
        throw enrichScreenshotError("SCREENSHOT_FAILED", cliMsg + " | electron: " + electronMsg);
      }
    }
    if (process.platform === "darwin" && shouldTryMacosScreenshotFallback(electronErr)) {
      try {
        return await captureScreenshotMacosCli(shotOpts);
      } catch (cliErr) {
        const cliMsg = String(cliErr && cliErr.message ? cliErr.message : cliErr);
        const electronMsg = String(electronErr && electronErr.message ? electronErr.message : electronErr);
        throw enrichScreenshotError("SCREENSHOT_FAILED", cliMsg + " | electron: " + electronMsg);
      }
    }
    if (electronErr && electronErr.code && /WAYLAND_SCREEN_CAPTURE|MACOS_SCREEN_CAPTURE|BLANK_|NO_SCREEN_|DESKTOP_CAPTURER_|EMPTY_SCREEN_/i.test(String(electronErr.message || ""))) {
      throw electronErr;
    }
    throw enrichScreenshotError("SCREENSHOT_FAILED", electronErr && electronErr.message ? electronErr.message : electronErr);
  }
}

ipcMain.handle("desktop:setMouseClampRegion", async (_evt, region) => {
  const summary = summarizeDesktopMouseClampRegionPreference(region);
  desktopMouseClampRegionPreference = summary.desktopMouseClampRegion;
  return summary;
});

ipcMain.handle("desktop:getMouseClampRegion", async () =>
  summarizeDesktopMouseClampRegionPreference(desktopMouseClampRegionPreference)
);

ipcMain.handle("desktop:setMouseScreenClamp", async (_evt, mode) => {
  const summary = summarizeDesktopMouseScreenClampPreference(mode);
  desktopMouseScreenClampPreference = summary.desktopMouseScreenClamp;
  return summary;
});

ipcMain.handle("desktop:getMouseScreenClamp", async () =>
  summarizeDesktopMouseScreenClampPreference(desktopMouseScreenClampPreference)
);

ipcMain.handle("desktop:setMouseDisplayTarget", async (_evt, target) => {
  const summary = summarizeDesktopMouseDisplayTargetPreference(target);
  desktopMouseDisplayTargetPreference = summary.desktopMouseDisplayTarget;
  return summary;
});

ipcMain.handle("desktop:getMouseDisplayTarget", async () =>
  summarizeDesktopMouseDisplayTargetPreference(desktopMouseDisplayTargetPreference)
);

ipcMain.handle("desktop:setMouseButton", async (_evt, button) => {
  const summary = summarizeDesktopMouseButtonPreference(button);
  desktopMouseButtonPreference = summary.desktopMouseButton;
  return summary;
});

ipcMain.handle("desktop:getMouseButton", async () =>
  summarizeDesktopMouseButtonPreference(desktopMouseButtonPreference)
);

ipcMain.handle("desktop:setMouseClickCount", async (_evt, clicks) => {
  const summary = summarizeDesktopMouseClickCountPreference(clicks);
  desktopMouseClickCountPreference = summary.desktopMouseClickCount;
  return summary;
});

ipcMain.handle("desktop:getMouseClickCount", async () =>
  summarizeDesktopMouseClickCountPreference(desktopMouseClickCountPreference)
);

ipcMain.handle("desktop:setMouseScrollAmount", async (_evt, amount) => {
  const summary = summarizeDesktopMouseScrollAmountPreference(amount);
  desktopMouseScrollAmountPreference = summary.desktopMouseScrollAmount;
  return summary;
});

ipcMain.handle("desktop:getMouseScrollAmount", async () =>
  summarizeDesktopMouseScrollAmountPreference(desktopMouseScrollAmountPreference)
);

ipcMain.handle("desktop:setMouseDragSteps", async (_evt, steps) => {
  const summary = summarizeDesktopMouseDragStepsPreference(steps);
  desktopMouseDragStepsPreference = summary.desktopMouseDragSteps;
  return summary;
});

ipcMain.handle("desktop:getMouseDragSteps", async () =>
  summarizeDesktopMouseDragStepsPreference(desktopMouseDragStepsPreference)
);

ipcMain.handle("desktop:setTypeTextDelay", async (_evt, delay) => {
  const summary = summarizeDesktopTypeTextDelayPreference(delay);
  desktopTypeTextDelayPreference = summary.desktopTypeTextDelay;
  return summary;
});

ipcMain.handle("desktop:getTypeTextDelay", async () =>
  summarizeDesktopTypeTextDelayPreference(desktopTypeTextDelayPreference)
);

ipcMain.handle("desktop:setHotkeyHold", async (_evt, hold) => {
  const summary = summarizeDesktopHotkeyHoldPreference(hold);
  desktopHotkeyHoldPreference = summary.desktopHotkeyHoldMs;
  return summary;
});

ipcMain.handle("desktop:getHotkeyHold", async () =>
  summarizeDesktopHotkeyHoldPreference(desktopHotkeyHoldPreference)
);

ipcMain.handle("desktop:setHotkeyTimes", async (_evt, times) => {
  const summary = summarizeDesktopHotkeyTimesPreference(times);
  desktopHotkeyTimesPreference = summary.desktopHotkeyTimes;
  return summary;
});

ipcMain.handle("desktop:getHotkeyTimes", async () =>
  summarizeDesktopHotkeyTimesPreference(desktopHotkeyTimesPreference)
);

ipcMain.handle("desktop:setHotkeyTimesGap", async (_evt, gap) => {
  const summary = summarizeDesktopHotkeyTimesGapPreference(gap);
  desktopHotkeyTimesGapPreference = summary.desktopHotkeyTimesGapMs;
  return summary;
});

ipcMain.handle("desktop:getHotkeyTimesGap", async () =>
  summarizeDesktopHotkeyTimesGapPreference(desktopHotkeyTimesGapPreference)
);

ipcMain.handle("desktop:setHotkeySequenceStepGap", async (_evt, gap) => {
  const summary = summarizeDesktopHotkeySequenceStepGapPreference(gap);
  desktopHotkeySequenceStepGapPreference = summary.desktopHotkeySequenceStepGapMs;
  return summary;
});

ipcMain.handle("desktop:getHotkeySequenceStepGap", async () =>
  summarizeDesktopHotkeySequenceStepGapPreference(desktopHotkeySequenceStepGapPreference)
);

ipcMain.handle("desktop:setYdotoolSocketWait", async (_evt, prefs) => {
  const summary = summarizeYdotoolSocketWaitPreference(prefs);
  ydotoolSocketWaitPreference = normalizeYdotoolSocketWaitPreference(summary);
  return summary;
});

ipcMain.handle("desktop:getYdotoolSocketWait", async () =>
  summarizeYdotoolSocketWaitPreference(ydotoolSocketWaitPreference)
);

ipcMain.handle("desktop:action", async (_evt, opts = {}) => {
  if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
  const type = String(opts.action || opts.desktopAction || opts.type || "");
  if (type === "openPath") {
    const target = normalizeInside(workspaceRoot, opts.path || opts.target || ".");
    const err = await shell.openPath(target);
    return { ok: !err, path: target, error: err || "" };
  }
  if (type === "openUrl" || type === "openScreenshotSettings" || type === "openAccessibilitySettings") {
    let url = String(opts.url || "");
    if (type === "openScreenshotSettings" || opts.screenshotSettings || opts.privacyScreenRecording) {
      const guide = describeScreenshotPermissionGuidance();
      if (!guide.canOpenSettings || !guide.settingsUrl) {
        return {
          ok: false,
          type: "openScreenshotSettings",
          error: "SCREENSHOT_SETTINGS_UNSUPPORTED",
          hint: guide.hint || "No OS deep-link for screenshot permissions on this platform.",
          kind: guide.kind
        };
      }
      url = guide.settingsUrl;
    } else if (type === "openAccessibilitySettings" || opts.accessibilitySettings || opts.privacyAccessibility) {
      const guide = describeAccessibilityPermissionGuidance();
      if (!guide.canOpenSettings || !guide.settingsUrl) {
        return {
          ok: false,
          type: "openAccessibilitySettings",
          error: "ACCESSIBILITY_SETTINGS_UNSUPPORTED",
          hint: guide.hint || "No OS deep-link for Accessibility permissions on this platform.",
          kind: guide.kind
        };
      }
      url = guide.settingsUrl;
    }
    if (!isSafeDesktopExternalUrl(url)) throw new Error("BAD_URL");
    await shell.openExternal(url);
    const openedType =
      type === "openScreenshotSettings"
        ? "openScreenshotSettings"
        : type === "openAccessibilitySettings"
          ? "openAccessibilitySettings"
          : "openUrl";
    return { ok: true, type: openedType, url };
  }
  if (type === "wait") {
    const ms = Math.min(Math.max(Number(opts.ms) || 500, 0), 30000);
    await new Promise((r) => setTimeout(r, ms));
    return { ok: true, type, ms };
  }
  if (type === "restartYdotoold" || type === "restartYdotooldSystemd" || type === "ydotooldRestart") {
    return await restartYdotooldSystemdUnit(opts || {});
  }
  if (
    type === "enableYdotoold"
    || type === "enableYdotooldSystemd"
    || type === "enableNowYdotoold"
    || type === "ydotooldEnable"
    || type === "ydotooldEnableNow"
  ) {
    return await enableYdotooldSystemdUnit(opts || {});
  }
  const uiActions =
    type === "moveMouse" ||
    type === "mousemove" ||
    type === "click" ||
    type === "doubleClick" ||
    type === "dblClick" ||
    type === "rightClick" ||
    type === "middleClick" ||
    type === "backClick" ||
    type === "x1Click" ||
    type === "forwardClick" ||
    type === "x2Click" ||
    type === "touchClick" ||
    type === "penClick" ||
    type === "stylusClick" ||
    type === "fingerClick" ||
    type === "browserBack" ||
    type === "browserForward" ||
    type === "sideClick" ||
    type === "extraClick" ||
    type === "fwdClick" ||
    isDesktopMouseScrollAction(type) ||
    isDesktopMouseDragAction(type) ||
    type === "typeText" ||
    type === "hotkey" ||
    type === "clickAx" ||
    type === "listAx" ||
    type === "focusAx" ||
    type === "setValueAx" ||
    type === "toggleAx" ||
    type === "selectAx" ||
    type === "menuAx";
  if (uiActions) {
    return await runDesktopMouseKeyboardAction(type, opts);
  }
  throw new Error("UNKNOWN_DESKTOP_ACTION");
});

/**
 * Virtual desktop bounds from Electron screen (multi-monitor; may include negative origins).
 * Pure summarize lives in lib/desktop-helpers.js for unit tests.
 */
function probeDesktopScreenBounds() {
  try {
    const displays = typeof screen.getAllDisplays === "function" ? screen.getAllDisplays() : [];
    const primary = typeof screen.getPrimaryDisplay === "function" ? screen.getPrimaryDisplay() : null;
    return summarizeDesktopScreenBounds(displays, { primaryId: primary && primary.id });
  } catch (_e) {
    return summarizeDesktopScreenBounds([], {});
  }
}

/** Apply display-target origin offset (optional) then virtual-desktop / display-scoped clamp. */
function clampDesktopMouseActionCoords(coords, opts = {}) {
  const bounds = probeDesktopScreenBounds();
  return resolveDesktopMouseActionCoords(coords, bounds && bounds.ok ? bounds : null, opts || {});
}

/** Shared mouse/keyboard for IPC + MCP (Windows PowerShell / macOS osascript / Linux xdotool|wtype|ydotool). */
async function runDesktopMouseKeyboardAction(type, opts = {}) {
  // Apply live Settings clampRegion / screenClamp when the caller (esp. MCP) omits them.
  // Explicit action opts always win; agent path may already have applied the same preferences.
  opts = applyDesktopMouseClampRegionDefault(opts, desktopMouseClampRegionPreference);
  opts = applyDesktopMouseScreenClampDefault(opts, desktopMouseScreenClampPreference);
  opts = applyDesktopMouseDisplayTargetDefault(opts, desktopMouseDisplayTargetPreference);
  opts = applyDesktopMouseButtonDefault(opts, desktopMouseButtonPreference, type);
  opts = applyDesktopMouseClickCountDefault(opts, desktopMouseClickCountPreference, type);
  opts = applyDesktopMouseScrollAmountDefault(opts, desktopMouseScrollAmountPreference, type);
  opts = applyDesktopMouseDragStepsDefault(opts, desktopMouseDragStepsPreference, type);
  opts = applyDesktopTypeTextDelayDefault(opts, desktopTypeTextDelayPreference, type);
  opts = applyDesktopHotkeyHoldDefault(opts, desktopHotkeyHoldPreference, type);
  opts = applyDesktopHotkeyTimesDefault(opts, desktopHotkeyTimesPreference, type);
  opts = applyDesktopHotkeyTimesGapDefault(opts, desktopHotkeyTimesGapPreference, type);
  opts = applyDesktopHotkeySequenceStepGapDefault(opts, desktopHotkeySequenceStepGapPreference, type);
  if (
    type === "clickAx" ||
    type === "listAx" ||
    type === "focusAx" ||
    type === "setValueAx" ||
    type === "toggleAx" ||
    type === "selectAx" ||
    type === "menuAx"
  ) {
    if (process.platform === "darwin") return runMacosDesktopUiAction(type, opts);
    if (process.platform === "win32") return runWindowsDesktopUiAction(type, opts);
    return {
      ok: false,
      type,
      code: "AX_UNSUPPORTED",
      error:
        "AX_UNSUPPORTED: clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx (Windows UIA + macOS AX) need Windows or macOS. On Linux use moveMouse/click/scroll/drag via xdotool (X11/XWayland) or ydotool (Wayland/uinput), or typeText/hotkey via xdotool/wtype/ydotool, or openPath/openUrl/wait/screenshot."
    };
  }
  if (process.platform === "darwin") return runMacosDesktopUiAction(type, opts);
  if (process.platform === "win32") return runWindowsDesktopUiAction(type, opts);
  if (process.platform === "linux" || process.platform === "android") {
    return runLinuxDesktopUiAction(type, opts);
  }
  return Object.assign({ type }, describeDesktopUiUnsupported(process.platform));
}

/** Linux mouse/keyboard via xdotool (X11/XWayland) or wtype/ydotool (Wayland); Stop cancels via trackedExec. */
async function runLinuxDesktopUiAction(type, opts = {}) {
  const display = detectDisplayServer();
  const [xdotoolPath, wtypePath, ydotoolPath] = await Promise.all([
    whichBinary("xdotool"),
    whichBinary("wtype"),
    whichBinary("ydotool")
  ]);
  const support = resolveLinuxDesktopUiSupport({
    display,
    hasXdotool: !!xdotoolPath,
    hasWtype: !!wtypePath,
    hasYdotool: !!ydotoolPath,
    action: type
  });
  const ydotoolStack =
    !support.ok || String(support.engine || "") === "ydotool" || (!xdotoolPath && !wtypePath)
      ? await probeYdotoolStack(false).catch(() => cachedYdotoolStack)
      : null;
  if (!support.ok) {
    const stackNote = formatYdotoolStackNote(ydotoolStack);
    return Object.assign(
      { type, ok: false, ydotoolStack: ydotoolStack || null },
      support,
      stackNote
        ? {
            error: String(support.error || support.code || "LINUX_UI_FAILED") + " | stack: " + stackNote.slice(0, 240)
          }
        : {}
    );
  }
  const engine = String(support.engine || "xdotool");
  const bin =
    engine === "wtype"
      ? wtypePath || "wtype"
      : engine === "ydotool"
        ? ydotoolPath || "ydotool"
        : xdotoolPath || "xdotool";
  const timeout = Math.min(Math.max(Number(opts.timeout) || 20000, 1000), 60000);
  const metaBase = {
    engine,
    display: support.display,
    waylandDisplay: support.waylandDisplay,
    x11: support.x11,
    wayland: support.wayland,
    keyboardOnly: !!support.keyboardOnly,
    ydotoolStack: engine === "ydotool" ? (ydotoolStack || null) : null
  };
  if (isLinuxDesktopMouseAction(type) || type === "moveMouse" || type === "click") {
    if (engine !== "xdotool" && engine !== "ydotool") {
      return Object.assign(
        {
          type,
          ok: false,
          code: "LINUX_UI_NO_DISPLAY",
          error:
            "LINUX_UI_NO_DISPLAY: moveMouse/click/scroll/drag need xdotool + DISPLAY (X11/XWayland) or ydotool (+ ydotoold). typeText/hotkey can use " +
            engine +
            " on Wayland."
        },
        metaBase
      );
    }
    if (isDesktopMouseScrollAction(type)) {
      const scrollOpts = resolveDesktopMouseScrollOptions(type, opts);
      if (!scrollOpts.ok) {
        return Object.assign({ type, ok: false, code: scrollOpts.code, error: scrollOpts.error }, metaBase);
      }
      let sx = scrollOpts.x;
      let sy = scrollOpts.y;
      let scrollClampMeta = null;
      if (scrollOpts.moveCursor) {
        scrollClampMeta = clampDesktopMouseActionCoords({ x: sx, y: sy }, opts);
        if (!scrollClampMeta.ok) {
          return Object.assign(
            { type: "scroll", ok: false, code: scrollClampMeta.code, error: scrollClampMeta.error },
            metaBase,
            {
              ...pickDesktopMouseCoordMeta(scrollClampMeta)
            }
          );
        }
        sx = scrollClampMeta.x;
        sy = scrollClampMeta.y;
      }
      const built = buildLinuxDesktopMouseCommand("scroll", sx, sy, engine, bin, {
        dx: scrollOpts.dx,
        dy: scrollOpts.dy,
        moveCursor: scrollOpts.moveCursor
      });
      const result = await trackedExec(built.command, { timeout, __stdoutLimit: 4000, __stderrLimit: 4000 });
      return summarizeLinuxDesktopUiResult(
        result,
        Object.assign(
          {
            type: "scroll",
            x: scrollOpts.moveCursor ? sx : undefined,
            y: scrollOpts.moveCursor ? sy : undefined,
            dx: scrollOpts.dx,
            dy: scrollOpts.dy,
            moveCursor: scrollOpts.moveCursor,
            ...(scrollClampMeta ? pickDesktopMouseCoordMeta(scrollClampMeta, { success: true }) : {})
          },
          metaBase
        )
      );
    }
    if (isDesktopMouseDragAction(type)) {
      const dragOpts = resolveDesktopMouseDragOptions(type, opts);
      if (!dragOpts.ok) {
        return Object.assign({ type, ok: false, code: dragOpts.code, error: dragOpts.error }, metaBase);
      }
      const dragClamp = clampDesktopMouseActionCoords(
        { x: dragOpts.x, y: dragOpts.y, toX: dragOpts.toX, toY: dragOpts.toY },
        opts
      );
      if (!dragClamp.ok) {
        return Object.assign(
          { type: "drag", ok: false, code: dragClamp.code, error: dragClamp.error },
          metaBase,
          {
            ...pickDesktopMouseCoordMeta(dragClamp, { includeTo: true })
          }
        );
      }
      const built = buildLinuxDesktopMouseCommand("drag", dragClamp.x, dragClamp.y, engine, bin, {
        toX: dragClamp.toX,
        toY: dragClamp.toY,
        button: dragOpts.button,
        steps: dragOpts.steps
      });
      const result = await trackedExec(built.command, { timeout, __stdoutLimit: 4000, __stderrLimit: 4000 });
      return summarizeLinuxDesktopUiResult(
        result,
        Object.assign(
          {
            type: "drag",
            x: dragClamp.x,
            y: dragClamp.y,
            toX: dragClamp.toX,
            toY: dragClamp.toY,
            button: dragOpts.button,
            steps: dragOpts.steps,
            ...pickDesktopMouseCoordMeta(dragClamp, { success: true, includeTo: true })
          },
          metaBase
        )
      );
    }
    const clickOpts = resolveDesktopMouseClickOptions(type, opts);
    if (!clickOpts.ok) {
      return Object.assign({ type, ok: false, code: clickOpts.code, error: clickOpts.error }, metaBase);
    }
    const clickClamp = clampDesktopMouseActionCoords(
      { x: normalizeDesktopMouseCoord(opts.x, 0), y: normalizeDesktopMouseCoord(opts.y, 0) },
      opts
    );
    if (!clickClamp.ok) {
      return Object.assign(
        { type: clickOpts.type === "moveMouse" ? "moveMouse" : type, ok: false, code: clickClamp.code, error: clickClamp.error },
        metaBase,
        {
          ...pickDesktopMouseCoordMeta(clickClamp)
        }
      );
    }
    const x = clickClamp.x;
    const y = clickClamp.y;
    const built = buildLinuxDesktopMouseCommand(clickOpts.type, x, y, engine, bin, {
      button: clickOpts.button,
      clicks: clickOpts.clicks
    });
    const result = await trackedExec(built.command, { timeout, __stdoutLimit: 4000, __stderrLimit: 4000 });
    return summarizeLinuxDesktopUiResult(
      result,
      Object.assign(
        {
          type: clickOpts.type === "moveMouse" ? "moveMouse" : type,
          x,
          y,
          button: clickOpts.type === "click" ? clickOpts.button : undefined,
          clicks: clickOpts.type === "click" ? clickOpts.clicks : undefined,
          ...pickDesktopMouseCoordMeta(clickClamp, { success: true })
        },
        metaBase
      )
    );
  }
  if (type === "typeText") {
    const text = String(opts.text || "").slice(0, 4000);
    const delay = resolveDesktopTypeTextDelay(opts);
    const built = buildLinuxDesktopKeyboardCommand("typeText", { text, delay }, engine, bin);
    const result = await trackedExec(built.command, { timeout, __stdoutLimit: 4000, __stderrLimit: 4000 });
    return summarizeLinuxDesktopUiResult(
      result,
      Object.assign({ type, chars: text.length, delay }, metaBase)
    );
  }
  if (type === "hotkey") {
    const hold = resolveDesktopHotkeyHoldMs(opts);
    const times = resolveDesktopHotkeyTimes(opts);
    const gap = resolveDesktopHotkeyTimesGapMs(opts);
    if (hasDesktopHotkeySequence(opts)) {
      const seqBuilt = buildLinuxDesktopHotkeySequenceCommand(opts, engine, bin);
      if (seqBuilt.error) {
        return {
          ok: false,
          type,
          keys: seqBuilt.label || "",
          sequence: seqBuilt.label || "",
          steps: seqBuilt.steps,
          stepGap: seqBuilt.stepGap,
          hold: seqBuilt.hold != null ? seqBuilt.hold : hold,
          times: seqBuilt.times != null ? seqBuilt.times : times,
          gap: seqBuilt.gap != null ? seqBuilt.gap : gap,
          code: seqBuilt.code || seqBuilt.error,
          error: seqBuilt.error
        };
      }
      const result = await trackedExec(seqBuilt.command, {
        timeout,
        __stdoutLimit: 4000,
        __stderrLimit: 4000
      });
      return summarizeLinuxDesktopUiResult(
        result,
        Object.assign(
          {
            type,
            keys: seqBuilt.label,
            sequence: seqBuilt.label,
            steps: seqBuilt.steps,
            stepGap: seqBuilt.stepGap,
            hold: seqBuilt.hold != null ? seqBuilt.hold : hold,
            times: seqBuilt.times != null ? seqBuilt.times : times,
            gap: seqBuilt.gap != null ? seqBuilt.gap : gap
          },
          metaBase
        )
      );
    }
    const keys = String(opts.keys || "").slice(0, 80);
    const built = buildLinuxDesktopKeyboardCommand("hotkey", { keys, hold, times, gap }, engine, bin);
    if (built.error) {
      return {
        ok: false,
        type,
        keys,
        hold,
        times,
        gap,
        code: built.error,
        error: built.error === "NO_KEYS" ? "NO_KEYS" : "BAD_KEYS: use ^s / ctrl+s / cmd+s / {ENTER}"
      };
    }
    const result = await trackedExec(built.command, {
      timeout,
      __stdoutLimit: 4000,
      __stderrLimit: 4000
    });
    return summarizeLinuxDesktopUiResult(
      result,
      Object.assign(
        {
          type,
          keys,
          hold,
          times,
          gap,
          modifiers: built.parsed && built.parsed.modifiers
        },
        metaBase
      )
    );
  }
  return Object.assign({ type }, describeDesktopUiUnsupported("linux"));
}

async function runWindowsDesktopUiAction(type, opts = {}) {
  if (
    type === "clickAx" ||
    type === "listAx" ||
    type === "focusAx" ||
    type === "setValueAx" ||
    type === "toggleAx" ||
    type === "selectAx" ||
    type === "menuAx"
  ) {
    const mode =
      type === "listAx"
        ? "list"
        : type === "focusAx"
          ? "focus"
          : type === "setValueAx"
            ? "setvalue"
            : type === "toggleAx"
              ? "toggle"
              : type === "selectAx"
                ? "select"
                : type === "menuAx"
                  ? "menu"
                  : "click";
    const query = resolveWindowsUiaQuery(Object.assign({}, opts, { mode }));
    if (!query.ok) {
      return { ok: false, type, code: query.code, error: query.error };
    }
    const timeout = Math.min(Math.max(Number(opts.timeout) || 30000, 1000), 90000);
    const script = buildWindowsUiaScript(query.mode, query);
    const cmd = buildWindowsUiaPowerShellCommand(script);
    const result = await trackedExec(cmd, { timeout, __stdoutLimit: 8000, __stderrLimit: 4000 });
    const meta = {
      type,
      role: query.axRole || query.role,
      controlType: query.controlType,
      title: query.title,
      process: query.process,
      index: query.index,
      match: query.match,
      named: !!query.named,
      enabled: query.enabled === true || query.enabled === false ? query.enabled : null,
      visible: query.visible === true || query.visible === false ? query.visible : null,
      limit: query.limit
    };
    if (type === "setValueAx") {
      meta.value = query.value;
      meta.chars = String(query.value || "").length;
    }
    if (type === "toggleAx" && query.toggleState != null) {
      meta.desiredState = query.toggleState;
    }
    if (type === "menuAx") {
      meta.menu = query.menu;
      meta.item = query.item;
      meta.submenu = query.submenu;
      meta.submenus = query.submenus || [];
      meta.path = query.path || [];
      meta.pathLabel = query.pathLabel || "";
    }
    return summarizeWindowsUiaResult(result, meta);
  }
  if (
    type === "moveMouse" ||
    type === "mousemove" ||
    type === "click" ||
    type === "doubleClick" ||
    type === "dblClick" ||
    type === "rightClick" ||
    type === "middleClick" ||
    type === "backClick" ||
    type === "x1Click" ||
    type === "forwardClick" ||
    type === "x2Click" ||
    type === "touchClick" ||
    type === "penClick" ||
    type === "stylusClick" ||
    type === "fingerClick" ||
    type === "browserBack" ||
    type === "browserForward" ||
    type === "sideClick" ||
    type === "extraClick" ||
    type === "fwdClick"
  ) {
    const clickOpts = resolveDesktopMouseClickOptions(type, opts);
    if (!clickOpts.ok) {
      return { ok: false, type, code: clickOpts.code, error: clickOpts.error };
    }
    const clickClamp = clampDesktopMouseActionCoords(
      { x: normalizeDesktopMouseCoord(opts.x, 0), y: normalizeDesktopMouseCoord(opts.y, 0) },
      opts
    );
    if (!clickClamp.ok) {
      return {
        ok: false,
        type: clickOpts.type === "moveMouse" ? "moveMouse" : type,
        code: clickClamp.code,
        error: clickClamp.error,
        ...pickDesktopMouseCoordMeta(clickClamp)
      };
    }
    const x = clickClamp.x;
    const y = clickClamp.y;
    const ps = buildWindowsMousePowerShell(clickOpts.type, x, y, {
      button: clickOpts.button,
      clicks: clickOpts.clicks
    });
    return Object.assign(
      {
        ok: true,
        type: clickOpts.type === "moveMouse" ? "moveMouse" : type,
        x,
        y,
        button: clickOpts.type === "click" ? clickOpts.button : undefined,
        clicks: clickOpts.type === "click" ? clickOpts.clicks : undefined,
        ...pickDesktopMouseCoordMeta(clickClamp, { success: true })
      },
      await runPowerShell(ps)
    );
  }
  if (isDesktopMouseScrollAction(type)) {
    const scrollOpts = resolveDesktopMouseScrollOptions(type, opts);
    if (!scrollOpts.ok) {
      return { ok: false, type, code: scrollOpts.code, error: scrollOpts.error };
    }
    let sx = scrollOpts.x;
    let sy = scrollOpts.y;
    let scrollClampMeta = null;
    if (scrollOpts.moveCursor) {
      scrollClampMeta = clampDesktopMouseActionCoords({ x: sx, y: sy }, opts);
      if (!scrollClampMeta.ok) {
        return {
          ok: false,
          type: "scroll",
          code: scrollClampMeta.code,
          error: scrollClampMeta.error,
          ...pickDesktopMouseCoordMeta(scrollClampMeta)
        };
      }
      sx = scrollClampMeta.x;
      sy = scrollClampMeta.y;
    }
    const ps = buildWindowsMouseScrollPowerShell(sx, sy, scrollOpts.dx, scrollOpts.dy, {
      moveCursor: scrollOpts.moveCursor
    });
    return Object.assign(
      {
        ok: true,
        type: "scroll",
        x: scrollOpts.moveCursor ? sx : undefined,
        y: scrollOpts.moveCursor ? sy : undefined,
        dx: scrollOpts.dx,
        dy: scrollOpts.dy,
        moveCursor: scrollOpts.moveCursor,
        ...(scrollClampMeta ? pickDesktopMouseCoordMeta(scrollClampMeta, { success: true }) : {})
      },
      await runPowerShell(ps)
    );
  }
  if (isDesktopMouseDragAction(type)) {
    const dragOpts = resolveDesktopMouseDragOptions(type, opts);
    if (!dragOpts.ok) {
      return { ok: false, type, code: dragOpts.code, error: dragOpts.error };
    }
    const dragClamp = clampDesktopMouseActionCoords(
      { x: dragOpts.x, y: dragOpts.y, toX: dragOpts.toX, toY: dragOpts.toY },
      opts
    );
    if (!dragClamp.ok) {
      return {
        ok: false,
        type: "drag",
        code: dragClamp.code,
        error: dragClamp.error,
        ...pickDesktopMouseCoordMeta(dragClamp, { includeTo: true })
      };
    }
    const ps = buildWindowsMouseDragPowerShell(dragClamp.x, dragClamp.y, dragClamp.toX, dragClamp.toY, {
      button: dragOpts.button,
      steps: dragOpts.steps
    });
    return Object.assign(
      {
        ok: true,
        type: "drag",
        x: dragClamp.x,
        y: dragClamp.y,
        toX: dragClamp.toX,
        toY: dragClamp.toY,
        button: dragOpts.button,
        steps: dragOpts.steps,
        ...pickDesktopMouseCoordMeta(dragClamp, { success: true, includeTo: true })
      },
      await runPowerShell(ps)
    );
  }
  if (type === "typeText") {
    const text = String(opts.text || "").slice(0, 4000);
    const delay = resolveDesktopTypeTextDelay(opts);
    const ps = buildWindowsTypeTextPowerShell(text, delay);
    return Object.assign({ ok: true, type, chars: text.length, delay }, await runPowerShell(ps));
  }
  if (type === "hotkey") {
    const hold = resolveDesktopHotkeyHoldMs(opts);
    const times = resolveDesktopHotkeyTimes(opts);
    const gap = resolveDesktopHotkeyTimesGapMs(opts);
    if (hasDesktopHotkeySequence(opts)) {
      const seqBuilt = buildWindowsHotkeySequencePowerShell(opts);
      if (seqBuilt.error) {
        return {
          ok: false,
          type,
          keys: seqBuilt.label || "",
          sequence: seqBuilt.label || "",
          steps: seqBuilt.steps,
          stepGap: seqBuilt.stepGap,
          hold: seqBuilt.hold != null ? seqBuilt.hold : hold,
          times: seqBuilt.times != null ? seqBuilt.times : times,
          gap: seqBuilt.gap != null ? seqBuilt.gap : gap,
          code: seqBuilt.code || seqBuilt.error,
          error: seqBuilt.error
        };
      }
      return Object.assign(
        {
          ok: true,
          type,
          keys: seqBuilt.label,
          sequence: seqBuilt.label,
          steps: seqBuilt.steps,
          stepGap: seqBuilt.stepGap,
          hold: seqBuilt.hold != null ? seqBuilt.hold : hold,
          times: seqBuilt.times != null ? seqBuilt.times : times,
          gap: seqBuilt.gap != null ? seqBuilt.gap : gap
        },
        await runPowerShell(seqBuilt.command)
      );
    }
    const keys = String(opts.keys || "").slice(0, 80);
    const built = buildWindowsHotkeyPowerShell(keys, hold, times, gap);
    if (built.error) {
      return {
        ok: false,
        type,
        keys,
        hold,
        times,
        gap,
        code: built.error,
        error: built.error === "NO_KEYS" ? "NO_KEYS" : "BAD_KEYS: use ^s / ctrl+s / cmd+s / {ENTER}"
      };
    }
    return Object.assign(
      {
        ok: true,
        type,
        keys,
        hold,
        times,
        gap,
        modifiers: built.parsed && built.parsed.modifiers
      },
      await runPowerShell(built.command)
    );
  }
  return Object.assign({ type }, describeDesktopUiUnsupported("win32"));
}

/** macOS mouse/keyboard via osascript (JXA CGEvent / System Events); Stop cancels via trackedExec. */
async function runMacosDesktopUiAction(type, opts = {}) {
  const timeout = Math.min(Math.max(Number(opts.timeout) || 20000, 1000), 60000);
  if (
    type === "moveMouse" ||
    type === "mousemove" ||
    type === "click" ||
    type === "doubleClick" ||
    type === "dblClick" ||
    type === "rightClick" ||
    type === "middleClick" ||
    type === "backClick" ||
    type === "x1Click" ||
    type === "forwardClick" ||
    type === "x2Click" ||
    type === "touchClick" ||
    type === "penClick" ||
    type === "stylusClick" ||
    type === "fingerClick" ||
    type === "browserBack" ||
    type === "browserForward" ||
    type === "sideClick" ||
    type === "extraClick" ||
    type === "fwdClick"
  ) {
    const clickOpts = resolveDesktopMouseClickOptions(type, opts);
    if (!clickOpts.ok) {
      return { ok: false, type, code: clickOpts.code, error: clickOpts.error };
    }
    const clickClamp = clampDesktopMouseActionCoords(
      { x: normalizeDesktopMouseCoord(opts.x, 0), y: normalizeDesktopMouseCoord(opts.y, 0) },
      opts
    );
    if (!clickClamp.ok) {
      return {
        ok: false,
        type: clickOpts.type === "moveMouse" ? "moveMouse" : type,
        code: clickClamp.code,
        error: clickClamp.error,
        ...pickDesktopMouseCoordMeta(clickClamp)
      };
    }
    const x = clickClamp.x;
    const y = clickClamp.y;
    const script = buildMacosMouseJxaScript(clickOpts.type, x, y, {
      button: clickOpts.button,
      clicks: clickOpts.clicks
    });
    const cmd = buildMacosOsascriptCommand(script, "JavaScript");
    const result = await trackedExec(cmd, { timeout, __stdoutLimit: 4000, __stderrLimit: 4000 });
    return summarizeMacosDesktopUiResult(result, {
      type: clickOpts.type === "moveMouse" ? "moveMouse" : type,
      x,
      y,
      button: clickOpts.type === "click" ? clickOpts.button : undefined,
      clicks: clickOpts.type === "click" ? clickOpts.clicks : undefined,
      ...pickDesktopMouseCoordMeta(clickClamp, { success: true }),
      engine: "jxa-cgevent"
    });
  }
  if (isDesktopMouseScrollAction(type)) {
    const scrollOpts = resolveDesktopMouseScrollOptions(type, opts);
    if (!scrollOpts.ok) {
      return { ok: false, type, code: scrollOpts.code, error: scrollOpts.error };
    }
    let sx = scrollOpts.x;
    let sy = scrollOpts.y;
    let scrollClampMeta = null;
    if (scrollOpts.moveCursor) {
      scrollClampMeta = clampDesktopMouseActionCoords({ x: sx, y: sy }, opts);
      if (!scrollClampMeta.ok) {
        return {
          ok: false,
          type: "scroll",
          code: scrollClampMeta.code,
          error: scrollClampMeta.error,
          ...pickDesktopMouseCoordMeta(scrollClampMeta)
        };
      }
      sx = scrollClampMeta.x;
      sy = scrollClampMeta.y;
    }
    const script = buildMacosMouseScrollJxaScript(sx, sy, scrollOpts.dx, scrollOpts.dy, {
      moveCursor: scrollOpts.moveCursor
    });
    const cmd = buildMacosOsascriptCommand(script, "JavaScript");
    const result = await trackedExec(cmd, { timeout, __stdoutLimit: 4000, __stderrLimit: 4000 });
    return summarizeMacosDesktopUiResult(result, {
      type: "scroll",
      x: scrollOpts.moveCursor ? sx : undefined,
      y: scrollOpts.moveCursor ? sy : undefined,
      dx: scrollOpts.dx,
      dy: scrollOpts.dy,
      moveCursor: scrollOpts.moveCursor,
      ...(scrollClampMeta ? pickDesktopMouseCoordMeta(scrollClampMeta, { success: true }) : {}),
      engine: "jxa-cgevent"
    });
  }
  if (isDesktopMouseDragAction(type)) {
    const dragOpts = resolveDesktopMouseDragOptions(type, opts);
    if (!dragOpts.ok) {
      return { ok: false, type, code: dragOpts.code, error: dragOpts.error };
    }
    const dragClamp = clampDesktopMouseActionCoords(
      { x: dragOpts.x, y: dragOpts.y, toX: dragOpts.toX, toY: dragOpts.toY },
      opts
    );
    if (!dragClamp.ok) {
      return {
        ok: false,
        type: "drag",
        code: dragClamp.code,
        error: dragClamp.error,
        ...pickDesktopMouseCoordMeta(dragClamp, { includeTo: true })
      };
    }
    const script = buildMacosMouseDragJxaScript(dragClamp.x, dragClamp.y, dragClamp.toX, dragClamp.toY, {
      button: dragOpts.button,
      steps: dragOpts.steps
    });
    const cmd = buildMacosOsascriptCommand(script, "JavaScript");
    const result = await trackedExec(cmd, { timeout, __stdoutLimit: 4000, __stderrLimit: 4000 });
    return summarizeMacosDesktopUiResult(result, {
      type: "drag",
      x: dragClamp.x,
      y: dragClamp.y,
      toX: dragClamp.toX,
      toY: dragClamp.toY,
      button: dragOpts.button,
      steps: dragOpts.steps,
      ...pickDesktopMouseCoordMeta(dragClamp, { success: true, includeTo: true }),
      engine: "jxa-cgevent"
    });
  }
  if (type === "typeText") {
    const text = String(opts.text || "").slice(0, 4000);
    const delay = resolveDesktopTypeTextDelay(opts);
    const script = buildMacosTypeTextScript(text, delay);
    const cmd = buildMacosOsascriptCommand(script, "AppleScript");
    const result = await trackedExec(cmd, { timeout, __stdoutLimit: 4000, __stderrLimit: 4000 });
    return summarizeMacosDesktopUiResult(result, {
      type,
      chars: text.length,
      delay,
      engine: "system-events"
    });
  }
  if (type === "hotkey") {
    const hold = resolveDesktopHotkeyHoldMs(opts);
    const times = resolveDesktopHotkeyTimes(opts);
    const gap = resolveDesktopHotkeyTimesGapMs(opts);
    if (hasDesktopHotkeySequence(opts)) {
      const seqBuilt = buildMacosHotkeySequenceCommand(opts);
      if (seqBuilt.error) {
        return {
          ok: false,
          type,
          keys: seqBuilt.label || "",
          sequence: seqBuilt.label || "",
          steps: seqBuilt.steps,
          stepGap: seqBuilt.stepGap,
          hold: seqBuilt.hold != null ? seqBuilt.hold : hold,
          times: seqBuilt.times != null ? seqBuilt.times : times,
          gap: seqBuilt.gap != null ? seqBuilt.gap : gap,
          code: seqBuilt.code || seqBuilt.error,
          error: seqBuilt.error
        };
      }
      const result = await trackedExec(seqBuilt.command, {
        timeout,
        __stdoutLimit: 4000,
        __stderrLimit: 4000
      });
      return summarizeMacosDesktopUiResult(result, {
        type,
        keys: seqBuilt.label,
        sequence: seqBuilt.label,
        steps: seqBuilt.steps,
        stepGap: seqBuilt.stepGap,
        hold: seqBuilt.hold != null ? seqBuilt.hold : hold,
        times: seqBuilt.times != null ? seqBuilt.times : times,
        gap: seqBuilt.gap != null ? seqBuilt.gap : gap,
        engine: "hotkey-sequence"
      });
    }
    const keys = String(opts.keys || "").slice(0, 80);
    const built = buildMacosHotkeyScript(keys, hold, times, gap);
    if (built.error) {
      return {
        ok: false,
        type,
        keys,
        hold,
        times,
        gap,
        code: built.error,
        error: built.error === "NO_KEYS" ? "NO_KEYS" : "BAD_KEYS: use ^s / cmd+s / {ENTER}"
      };
    }
    const lang = built.language === "JavaScript" ? "JavaScript" : "AppleScript";
    const cmd = buildMacosOsascriptCommand(built.script, lang);
    const result = await trackedExec(cmd, { timeout, __stdoutLimit: 4000, __stderrLimit: 4000 });
    return summarizeMacosDesktopUiResult(result, {
      type,
      keys,
      hold,
      times,
      gap,
      modifiers: built.parsed && built.parsed.modifiers,
      engine: lang === "JavaScript" ? "jxa-cgevent" : "system-events"
    });
  }
  if (
    type === "clickAx" ||
    type === "listAx" ||
    type === "focusAx" ||
    type === "setValueAx" ||
    type === "toggleAx" ||
    type === "selectAx" ||
    type === "menuAx"
  ) {
    const mode =
      type === "listAx"
        ? "list"
        : type === "focusAx"
          ? "focus"
          : type === "setValueAx"
            ? "setvalue"
            : type === "toggleAx"
              ? "toggle"
              : type === "selectAx"
                ? "select"
                : type === "menuAx"
                  ? "menu"
                  : "click";
    const query = resolveMacosAxQuery(Object.assign({}, opts, { mode }));
    if (!query.ok) {
      return { ok: false, type, code: query.code, error: query.error };
    }
    const script = buildMacosAxScript(query.mode, query);
    const cmd = buildMacosOsascriptCommand(script, "AppleScript");
    const result = await trackedExec(cmd, { timeout, __stdoutLimit: 8000, __stderrLimit: 4000 });
    const meta = {
      type,
      role: query.role,
      title: query.title,
      process: query.process,
      index: query.index,
      match: query.match,
      named: !!query.named,
      enabled: query.enabled === true || query.enabled === false ? query.enabled : null,
      visible: query.visible === true || query.visible === false ? query.visible : null,
      limit: query.limit
    };
    if (type === "setValueAx") {
      meta.value = query.value;
      meta.chars = String(query.value || "").length;
    }
    if (type === "toggleAx" && query.toggleState != null) {
      meta.desiredState = query.toggleState;
    }
    if (type === "menuAx") {
      meta.menu = query.menu;
      meta.item = query.item;
      meta.submenu = query.submenu;
      meta.submenus = query.submenus || [];
      meta.path = query.path || [];
      meta.pathLabel = query.pathLabel || "";
    }
    return summarizeMacosAxResult(result, meta);
  }
  return Object.assign({ type }, describeDesktopUiUnsupported("darwin"));
}

ipcMain.handle("desktop:screenshot", async (_evt, opts) => {
  if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
  try {
    return await captureScreenshotWithFallback(opts && typeof opts === "object" ? opts : {});
  } catch (e) {
    // Structured failure so the renderer can toast portal/PipeWire stack status
    // without relying only on Error.message serialization.
    return summarizeScreenshotFailure(e, {
      waylandStack: (e && e.waylandStack) || cachedWaylandCaptureStack || null
    });
  }
});

ipcMain.handle("workspace:importPaths", async (_evt, paths = []) => {
  return await collectImport(paths);
});


/* ============================================================
   ORACLE v1.6 — Web tools + Google (Gmail / Calendar)
   Additive IPC handlers. Uses Node global fetch (Electron 31).
   ============================================================ */
ipcMain.handle("web:fetch", async (_evt, url) => {
  try {
    const target = requireHttpUrl(url);
    const res = await fetchTextCancellableTimed(
      target,
      { headers: { "user-agent": ORACLE_UA }, redirect: "follow" },
      WEB_FETCH_TIMEOUT_MS
    );
    return summarizeWebFetchSuccess({ url: target, status: res.status, html: res.text });
  } catch (e) { return summarizeWebFetchError(e, url); }
});

ipcMain.handle("web:fetchPlain", async (_evt, url) => {
  try {
    const target = requireHttpUrl(url);
    const res = await fetchTextCancellableTimed(
      target,
      { headers: { "user-agent": ORACLE_UA, accept: "text/plain,*/*" }, redirect: "follow" },
      WEB_FETCH_TIMEOUT_MS
    );
    return summarizeWebFetchPlain({ status: res.status, text: res.text });
  } catch (e) {
    const classified = summarizeWebFetchError(e, url);
    return Object.assign({ ok: false }, classified);
  }
});

ipcMain.handle("media:fetchBinary", async (_evt, url) => {
  try {
    const target = requireHttpUrl(url);
    const res = await fetchBinaryCancellableTimed(
      target,
      { headers: { "user-agent": ORACLE_UA }, redirect: "follow" },
      WEB_MEDIA_TIMEOUT_MS
    );
    const ct = String(res.contentType || "application/octet-stream");
    const buf = res.buffer;
    if (!/image\//i.test(ct) && !ct.includes("octet-stream")) {
      const bodyText = buf.toString("utf8").slice(0, 800);
      const classified = classifyMediaContentType(ct, bodyText);
      throw new Error(classified.error || "NOT_IMAGE");
    }
    const classified = classifyMediaContentType(ct);
    if (mediaBytesTooSmall(buf.length, MEDIA_MIN_IMAGE_BYTES)) throw new Error("IMAGE_TOO_SMALL");
    return summarizeMediaBinarySuccess({
      mime: classified.mime,
      base64: buf.toString("base64"),
      bytes: buf.length
    });
  } catch (e) {
    return summarizeMediaFetchFailure(e);
  }
});

ipcMain.handle("media:saveToDownloads", async (_evt, opts) => {
  try {
    opts = opts || {};
    const source = resolveMediaSaveSource(opts);
    if (source.kind === "empty") throw new Error("EMPTY_MEDIA");
    if (source.kind === "bad_data") throw new Error("BAD_DATA_URL");

    if (source.kind === "http") {
      const res = await fetchBinaryCancellableTimed(
        source.url,
        { headers: { "user-agent": ORACLE_UA }, redirect: "follow" },
        WEB_MEDIA_TIMEOUT_MS
      );
      if (!res.ok) throw new Error("DOWNLOAD_HTTP_" + res.status);
      const ct = String(res.contentType || "application/octet-stream");
      const buf = res.buffer;
      const mime = ct.split(";")[0].trim() || "image/png";
      const downloads = app.getPath("downloads");
      const dir = path.join(downloads, "ORACLE");
      await fsp.mkdir(dir, { recursive: true });
      const ext = extensionForMime(mime);
      const name = sanitizeDownloadFilename(source.filename || ("oracle-" + Date.now() + "." + ext), ext);
      const full = path.join(dir, name);
      await fsp.writeFile(full, buf);
      return { ok: true, path: full, mime, bytes: buf.length };
    }

    const mime = source.mime || "image/png";
    const buf = Buffer.from(source.base64, "base64");
    if (mediaBytesTooSmall(buf.length, MEDIA_MIN_SAVE_BYTES)) throw new Error("MEDIA_TOO_SMALL");
    const ext = extensionForMime(mime);
    const downloads = app.getPath("downloads");
    const dir = path.join(downloads, "ORACLE");
    await fsp.mkdir(dir, { recursive: true });
    const name = sanitizeDownloadFilename(source.filename || ("oracle-" + Date.now() + "." + ext), ext);
    const full = path.join(dir, name);
    await fsp.writeFile(full, buf);
    return { ok: true, path: full, mime, bytes: buf.length };
  } catch (e) {
    return summarizeMediaFetchFailure(e);
  }
});

async function ddgHtmlSearch(q) {
  const res = await fetchTextCancellableTimed(
    "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(q),
    { headers: { "user-agent": SEARCH_UA } },
    WEB_SEARCH_ENGINE_TIMEOUT_MS
  );
  return parseDdgHtmlResults(res.text);
}
async function ddgLiteSearch(q) {
  const res = await fetchTextCancellableTimed(
    "https://lite.duckduckgo.com/lite/?q=" + encodeURIComponent(q),
    { headers: { "user-agent": SEARCH_UA } },
    WEB_SEARCH_ENGINE_TIMEOUT_MS
  );
  return parseDdgLiteResults(res.text);
}
async function bingSearch(q) {
  const res = await fetchTextCancellableTimed(
    "https://www.bing.com/search?q=" + encodeURIComponent(q) + "&setlang=es",
    { headers: { "user-agent": BING_UA } },
    WEB_SEARCH_ENGINE_TIMEOUT_MS
  );
  return parseBingResults(res.text);
}
function webSearchEngines() {
  return [
    { name: "ddgHtmlSearch", run: ddgHtmlSearch },
    { name: "ddgLiteSearch", run: ddgLiteSearch },
    { name: "bingSearch", run: bingSearch }
  ];
}
ipcMain.handle("web:search", async (_evt, query) => {
  return runWebSearchCascade(webSearchEngines(), query);
});

async function githubApiSearch(q, kind, token) {
  const query = String(q || "").trim();
  if (!query) return { query, kind: normalizeGithubSearchKind(kind), results: [] };
  const isCode = normalizeGithubSearchKind(kind) === "code";
  const url = isCode
    ? "https://api.github.com/search/code?q=" + encodeURIComponent(query) + "&per_page=8"
    : "https://api.github.com/search/repositories?q=" + encodeURIComponent(query) + "&sort=stars&order=desc&per_page=8";
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "ORACLE-Desktop/1.9",
    "X-GitHub-Api-Version": "2022-11-28"
  };
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetchJsonCancellableTimed(url, { headers }, WEB_API_TIMEOUT_MS);
  const data = res.data;
  if (!res.ok) throw new Error((data && data.message) || ("HTTP " + res.status));
  return mapGithubSearchResults(data, kind, query);
}

ipcMain.handle("github:search", async (_evt, opts = {}) => {
  const q = String(opts.query || opts.q || "").trim();
  const kind = normalizeGithubSearchKind(opts.kind);
  const token = String(opts.token || "").trim();
  if (!q) return { query: q, kind, results: [] };
  try {
    return await githubApiSearch(q, kind, token);
  } catch (e) {
    return summarizeApiSearchFailure(e, { query: q, kind: kind });
  }
});

async function githubFetchJson(url, token, opts) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "ORACLE-Desktop/1.9",
    "X-GitHub-Api-Version": "2022-11-28"
  };
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetchJsonCancellableTimed(
    url,
    Object.assign({}, opts || {}, { headers: Object.assign(headers, (opts && opts.headers) || {}) }),
    WEB_API_TIMEOUT_MS
  );
  const data = res.data;
  if (!res.ok) throw new Error((data && data.message) || ("HTTP " + res.status));
  return data;
}

ipcMain.handle("github:listIssues", async (_evt, opts = {}) => {
  const repo = requireGithubRepo(opts.repo);
  const token = String(opts.token || "").trim();
  const state = String(opts.state || "open");
  const max = clampGithubListMax(opts.max, 10, 30);
  const data = await githubFetchJson("https://api.github.com/repos/" + repo + "/issues?state=" + encodeURIComponent(state) + "&per_page=" + max, token);
  return mapGithubIssues(data);
});

ipcMain.handle("github:listPRs", async (_evt, opts = {}) => {
  const repo = requireGithubRepo(opts.repo);
  const token = String(opts.token || "").trim();
  const state = String(opts.state || "open");
  const max = clampGithubListMax(opts.max, 10, 30);
  const data = await githubFetchJson("https://api.github.com/repos/" + repo + "/pulls?state=" + encodeURIComponent(state) + "&per_page=" + max, token);
  return mapGithubPulls(data);
});

ipcMain.handle("github:createIssue", async (_evt, opts = {}) => {
  const repo = String(opts.repo || "").trim();
  const title = String(opts.title || "").trim();
  const token = String(opts.token || "").trim();
  if (!repo || !title) throw new Error("BAD_ISSUE");
  if (!token) throw new Error("GITHUB_TOKEN_REQUIRED");
  requireGithubRepo(repo);
  const data = await githubFetchJson("https://api.github.com/repos/" + repo + "/issues", token, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: title, body: String(opts.body || ""), labels: opts.labels || [] })
  });
  return { number: data.number, title: data.title, url: data.html_url, state: data.state };
});

ipcMain.handle("github:getRepo", async (_evt, opts = {}) => {
  const repo = requireGithubRepo(opts.repo);
  const token = String(opts.token || "").trim();
  const data = await githubFetchJson("https://api.github.com/repos/" + repo, token);
  return {
    name: data.full_name, url: data.html_url, description: data.description || "", stars: data.stargazers_count,
    forks: data.forks_count, language: data.language || "", defaultBranch: data.default_branch || "main",
    openIssues: data.open_issues_count, license: data.license && data.license.spdx_id, updated: data.updated_at
  };
});

ipcMain.handle("github:listRepos", async (_evt, opts = {}) => {
  const token = String(opts.token || "").trim();
  if (!token) throw new Error("GITHUB_TOKEN_REQUIRED");
  const max = clampGithubListMax(opts.max, 15, 50);
  const type = String(opts.type || "owner");
  const data = await githubFetchJson("https://api.github.com/user/repos?per_page=" + max + "&sort=updated&type=" + encodeURIComponent(type), token);
  return {
    repos: (Array.isArray(data) ? data : []).map(function (r) {
      return { name: r.full_name, url: r.html_url, private: !!r.private, language: r.language || "", stars: r.stargazers_count, updated: r.updated_at };
    })
  };
});

ipcMain.handle("npm:search", async (_evt, query) => {
  const q = String(query || "").trim();
  if (!q) return { query: q, results: [] };
  try {
    const res = await fetchJsonCancellableTimed(
      "https://registry.npmjs.org/-/v1/search?text=" + encodeURIComponent(q) + "&size=8",
      { headers: { "user-agent": "ORACLE-Desktop/1.8" } },
      WEB_API_TIMEOUT_MS
    );
    if (!res.ok) throw new Error("HTTP " + res.status);
    return mapNpmSearchResults(res.data, q);
  } catch (e) {
    return summarizeApiSearchFailure(e, { query: q });
  }
});

/* ---- Google OAuth (PKCE loopback, Desktop client) ---- */
let googleTokens = null; // { access_token, refresh_token, expiry, clientId, email }

function b64url(buf) { return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }

async function googleRefresh() {
  if (!googleTokens || !googleTokens.refresh_token) throw new Error("NOT_CONNECTED");
  const body = new URLSearchParams({
    client_id: googleTokens.clientId,
    refresh_token: googleTokens.refresh_token,
    grant_type: "refresh_token"
  });
  const res = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body });
  const data = await res.json();
  if (!res.ok) throw new Error("REFRESH_FAILED " + (data.error || res.status));
  googleTokens.access_token = data.access_token;
  googleTokens.expiry = Date.now() + (data.expires_in || 3500) * 1000;
  return googleTokens.access_token;
}

async function googleToken() {
  if (!googleTokens) throw new Error("NOT_CONNECTED");
  if (!googleTokens.access_token || Date.now() > (googleTokens.expiry || 0) - 60000) await googleRefresh();
  return googleTokens.access_token;
}

async function gapi(url, opts) {
  opts = opts || {};
  let token = await googleToken();
  let res = await fetch(url, Object.assign({}, opts, { headers: Object.assign({ Authorization: "Bearer " + token }, opts.headers || {}) }));
  if (res.status === 401) { token = await googleRefresh(); res = await fetch(url, Object.assign({}, opts, { headers: Object.assign({ Authorization: "Bearer " + token }, opts.headers || {}) })); }
  return res;
}

ipcMain.handle("google:status", async () => ({ connected: !!(googleTokens && googleTokens.refresh_token), email: (googleTokens && googleTokens.email) || "" }));
ipcMain.handle("google:disconnect", async () => { googleTokens = null; return { connected: false }; });

ipcMain.handle("google:auth", async (_evt, opts = {}) => {
  const clientId = String(opts.clientId || "").trim();
  if (!clientId) throw new Error("NO_CLIENT_ID");
  const scopes = "openid email https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/calendar";
  const verifier = b64url(crypto.randomBytes(32));
  const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
  return await new Promise((resolve, reject) => {
    let redirect = "";
    const server = http.createServer(async (req, res) => {
      const u = new URL(req.url, "http://127.0.0.1");
      const code = u.searchParams.get("code");
      const err = u.searchParams.get("error");
      if (!code && !err) { res.statusCode = 200; res.end("ORACLE"); return; }
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.end("<html><body style='font-family:sans-serif;background:#05070f;color:#7fdfff;text-align:center;padding-top:80px'><h2>ORACLE conectado a Google</h2><p>Ya puedes cerrar esta pestana y volver a la app.</p></body></html>");
      try { server.close(); } catch (_) {}
      if (err) { reject(new Error(err)); return; }
      try {
        const tokRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ client_id: clientId, code, code_verifier: verifier, grant_type: "authorization_code", redirect_uri: redirect })
        });
        const tok = await tokRes.json();
        if (!tokRes.ok) { reject(new Error("TOKEN " + (tok.error_description || tok.error || tokRes.status))); return; }
        googleTokens = { access_token: tok.access_token, refresh_token: tok.refresh_token, expiry: Date.now() + (tok.expires_in || 3500) * 1000, clientId, email: "" };
        try {
          const who = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", { headers: { Authorization: "Bearer " + tok.access_token } });
          const info = await who.json(); googleTokens.email = info.email || "";
        } catch (_) {}
        resolve({ connected: true, email: googleTokens.email });
      } catch (e) { reject(e); }
    });
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      redirect = "http://127.0.0.1:" + port;
      const authUrl = "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
        client_id: clientId, redirect_uri: redirect, response_type: "code", scope: scopes,
        code_challenge: challenge, code_challenge_method: "S256", access_type: "offline", prompt: "consent"
      });
      shell.openExternal(authUrl);
    });
    setTimeout(() => { try { server.close(); } catch (_) {} reject(new Error("AUTH_TIMEOUT")); }, 180000);
  });
});

/* ---- Gmail ---- */
ipcMain.handle("gmail:list", async (_evt, opts = {}) => {
  const q = encodeURIComponent(String(opts.query || "in:inbox"));
  const max = Math.min(Number(opts.max) || 8, 20);
  const res = await gapi("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=" + max + "&q=" + q);
  const data = await res.json();
  if (!res.ok) throw new Error("GMAIL " + (data.error && data.error.message || res.status));
  const out = [];
  for (const m of (data.messages || [])) {
    const mr = await gapi("https://gmail.googleapis.com/gmail/v1/users/me/messages/" + m.id + "?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date");
    const md = await mr.json();
    const h = {}; ((md.payload && md.payload.headers) || []).forEach(x => { h[x.name.toLowerCase()] = x.value; });
    out.push({ id: m.id, from: h.from || "", subject: h.subject || "(sin asunto)", date: h.date || "", snippet: md.snippet || "" });
  }
  return { messages: out };
});

ipcMain.handle("gmail:send", async (_evt, opts = {}) => {
  const to = String(opts.to || "").trim();
  const subject = String(opts.subject || "");
  const bodyText = String(opts.body || "");
  if (!to) throw new Error("NO_RECIPIENT");
  const raw = b64url(
    "To: " + to + "\r\n" +
    "Subject: =?UTF-8?B?" + Buffer.from(subject, "utf8").toString("base64") + "?=\r\n" +
    "Content-Type: text/plain; charset=UTF-8\r\n\r\n" + bodyText
  );
  const res = await gapi("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ raw }) });
  const data = await res.json();
  if (!res.ok) throw new Error("GMAIL_SEND " + (data.error && data.error.message || res.status));
  return { id: data.id, to, subject };
});

/* ---- Calendar ---- */
ipcMain.handle("calendar:list", async (_evt, opts = {}) => {
  const max = Math.min(Number(opts.max) || 10, 25);
  const timeMin = opts.timeMin || new Date().toISOString();
  const res = await gapi("https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=" + max + "&timeMin=" + encodeURIComponent(timeMin));
  const data = await res.json();
  if (!res.ok) throw new Error("CAL " + (data.error && data.error.message || res.status));
  const out = (data.items || []).map(e => ({ id: e.id, summary: e.summary || "(sin titulo)", start: (e.start && (e.start.dateTime || e.start.date)) || "", end: (e.end && (e.end.dateTime || e.end.date)) || "", location: e.location || "" }));
  return { events: out };
});

ipcMain.handle("calendar:create", async (_evt, opts = {}) => {
  const summary = String(opts.summary || "Evento");
  if (!opts.start || !opts.end) throw new Error("NO_TIMES");
  const ev = {
    summary,
    description: String(opts.description || ""),
    location: String(opts.location || ""),
    start: /\d{4}-\d\d-\d\dT/.test(opts.start) ? { dateTime: opts.start } : { date: opts.start },
    end: /\d{4}-\d\d-\d\dT/.test(opts.end) ? { dateTime: opts.end } : { date: opts.end }
  };
  const res = await gapi("https://www.googleapis.com/calendar/v3/calendars/primary/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ev) });
  const data = await res.json();
  if (!res.ok) throw new Error("CAL_CREATE " + (data.error && data.error.message || res.status));
  return { id: data.id, summary, htmlLink: data.htmlLink || "" };
});


/* ============================================================
   ORACLE v1.9.1 — Local LLM + MCP bridge
   ============================================================ */
function chatMessagesToPrompt(system, messages) {
  const parts = [];
  if (system) parts.push("[Sistema]\n" + system);
  for (const m of messages || []) {
    const role = m.role === "assistant" ? "ORACLE" : "Usuario";
    const text = typeof m.content === "string" ? m.content : JSON.stringify(m.content || "");
    parts.push(role + ":\n" + text);
  }
  return parts.join("\n\n");
}

async function fetchJson(url, opts) {
  const res = await fetch(url, opts);
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch (_) { data = { raw: text }; }
  if (!res.ok) throw new Error(String(data.error || data.message || data.raw || res.status).slice(0, 240));
  return data;
}

fetchJsonCancellable = createCancellableFetchJson({
  registry: chatAbortRegistry,
  fetchJson
});
fetchJsonTimed = createTimedFetchJson({ fetchJson });

ipcMain.handle("local:ollamaStatus", async (_evt, opts = {}) => {
  const base = String(opts.base || "http://127.0.0.1:11434").replace(/\/+$/, "");
  try {
    const data = await fetchJsonTimed(base + "/api/tags", {}, 4000);
    const models = (data.models || []).map((m) => m.name).slice(0, 40);
    return { ok: true, base, models, count: models.length };
  } catch (e) {
    const error = String(e.message || e);
    return { ok: false, base, error, hint: localProviderHint(error, "ollama") };
  }
});

ipcMain.handle("local:ollamaChat", async (_evt, opts = {}) => {
  const base = String(opts.base || "http://127.0.0.1:11434").replace(/\/+$/, "");
  const model = String(opts.model || "llama3.2");
  const prompt = chatMessagesToPrompt(opts.system, opts.messages);
  const data = await fetchJsonCancellable(base + "/api/generate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model, prompt, stream: false, options: { temperature: opts.temperature ?? 0.7 } })
  });
  return { text: String(data.response || "").trim(), model, provider: "ollama" };
});

ipcMain.handle("local:lmStudioStatus", async (_evt, opts = {}) => {
  const base = String(opts.base || "http://127.0.0.1:1234/v1").replace(/\/+$/, "");
  try {
    const data = await fetchJsonTimed(base + "/models", {}, 4000);
    const models = (data.data || []).map((m) => m.id).slice(0, 40);
    return { ok: true, base, models, count: models.length };
  } catch (e) {
    const error = String(e.message || e);
    return { ok: false, base, error, hint: localProviderHint(error, "lmstudio") };
  }
});

ipcMain.handle("local:lmStudioChat", async (_evt, opts = {}) => {
  const base = String(opts.base || "http://127.0.0.1:1234/v1").replace(/\/+$/, "");
  const model = String(opts.model || "local-model");
  const msgs = [{ role: "system", content: String(opts.system || "") }];
  for (const m of opts.messages || []) {
    msgs.push({ role: m.role === "assistant" ? "assistant" : "user", content: typeof m.content === "string" ? m.content : JSON.stringify(m.content || "") });
  }
  const data = await fetchJsonCancellable(base + "/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model, messages: msgs, temperature: opts.temperature ?? 0.7, max_tokens: opts.max_tokens || 4096 })
  });
  const text = (((data.choices || [])[0] || {}).message || {}).content || "";
  return { text: String(text).trim(), model, provider: "lmstudio" };
});

ipcMain.handle("local:groqChat", async (_evt, opts = {}) => {
  const key = String(opts.key || "").trim();
  if (!key) throw new Error("NO_GROQ_KEY");
  const model = String(opts.model || "llama-3.3-70b-versatile");
  const msgs = [{ role: "system", content: String(opts.system || "") }];
  for (const m of opts.messages || []) {
    msgs.push({ role: m.role === "assistant" ? "assistant" : "user", content: typeof m.content === "string" ? m.content : JSON.stringify(m.content || "") });
  }
  const data = await fetchJsonCancellable("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({ model, messages: msgs, temperature: opts.temperature ?? 0.7, max_tokens: opts.max_tokens || 4096 })
  });
  const text = (((data.choices || [])[0] || {}).message || {}).content || "";
  return { text: String(text).trim(), model, provider: "groq" };
});

ipcMain.handle("local:pollinationsChat", async (_evt, opts = {}) => {
  const model = String(opts.model || "openai");
  const msgs = [];
  const sys = String(opts.system || "").slice(0, 3500);
  if (sys) msgs.push({ role: "system", content: sys });
  for (const m of opts.messages || []) {
    msgs.push({
      role: m.role === "assistant" ? "assistant" : "user",
      content: typeof m.content === "string" ? m.content.slice(0, 6000) : JSON.stringify(m.content || "").slice(0, 6000)
    });
  }
  while (msgs.length > 10) msgs.splice(1, 1);
  const key = String(opts.key || "").trim();
  const headers = { "content-type": "application/json" };
  if (key) headers.Authorization = "Bearer " + key;
  const body = JSON.stringify({
    model,
    messages: msgs,
    temperature: opts.temperature ?? 0.7,
    max_tokens: opts.max_tokens || 4096
  });
  let lastErr = null;
  const ctrl = trackChatAbort();
  try {
    for (const base of ["https://gen.pollinations.ai/v1/chat/completions", "https://text.pollinations.ai/v1/chat/completions"]) {
      try {
        const data = await fetchJson(base, { method: "POST", headers, body, signal: ctrl.signal });
        const text = (((data.choices || [])[0] || {}).message || {}).content || data.text || data.output || "";
        if (String(text).trim()) return { text: String(text).trim(), model, provider: "pollinations" };
      } catch (e) {
        if (ctrl.signal.aborted || isAbortError(e)) {
          throw makeCanceledError("CANCELED: provider chat aborted");
        }
        lastErr = e;
      }
    }
    const lastUser = [...msgs].reverse().find((m) => m.role === "user")?.content || "";
    const prompt = lastUser.slice(-1200);
    if (prompt.length < 900) {
      const url = "https://text.pollinations.ai/" + encodeURIComponent(prompt) + "?model=" + encodeURIComponent(model) + "&temperature=" + encodeURIComponent(String(opts.temperature ?? 0.7));
      try {
        const res = await fetch(url, { headers: { accept: "text/plain", "user-agent": "ORACLE/2.6.6" }, signal: ctrl.signal });
        const text = await res.text();
        if (res.ok && text.trim()) return { text: text.trim(), model, provider: "pollinations" };
        if (!res.ok) throw new Error("Pollinations " + res.status);
      } catch (e) {
        if (ctrl.signal.aborted || isAbortError(e)) {
          throw makeCanceledError("CANCELED: provider chat aborted");
        }
        lastErr = e;
      }
    }
  } finally {
    releaseChatAbort(ctrl);
  }
  throw lastErr || new Error("Pollinations failed");
});

ipcMain.handle("local:openRouterChat", async (_evt, opts = {}) => {
  const key = String(opts.key || "").trim();
  if (!key) throw new Error("NO_OPENROUTER_KEY");
  const model = String(opts.model || "openrouter/auto");
  const msgs = [{ role: "system", content: String(opts.system || "") }];
  for (const m of opts.messages || []) {
    msgs.push({ role: m.role === "assistant" ? "assistant" : "user", content: typeof m.content === "string" ? m.content : JSON.stringify(m.content || "") });
  }
  const data = await fetchJsonCancellable("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      Authorization: "Bearer " + key,
      "HTTP-Referer": "https://oracle.local",
      "X-Title": "ORACLE"
    },
    body: JSON.stringify({ model, messages: msgs, temperature: opts.temperature ?? 0.7, max_tokens: opts.max_tokens || 4096 })
  });
  const text = (((data.choices || [])[0] || {}).message || {}).content || "";
  return { text: String(text).trim(), model, provider: "openrouter" };
});

function readMcpConfigPaths() {
  return [
    path.join(os.homedir(), ".cursor", "mcp.json"),
    path.join(app.getPath("userData"), "mcp.json"),
    path.join(process.env.APPDATA || "", "Claude", "claude_desktop_config.json"),
    path.join(process.env.APPDATA || "", "Code", "User", "mcp.json")
  ];
}

const HIGGSFIELD_MCP_SPEC = { url: "https://mcp.higgsfield.ai/mcp" };

async function ensureSeededMcpServers() {
  const cursorPath = path.join(os.homedir(), ".cursor", "mcp.json");
  const oraclePath = path.join(app.getPath("userData"), "mcp.json");
  let cursorServers = {};
  let oracleCfg = {};
  try {
    const c = JSON.parse(await fsp.readFile(cursorPath, "utf8"));
    cursorServers = c.mcpServers || c.servers || {};
  } catch (_) {}
  try {
    oracleCfg = JSON.parse(await fsp.readFile(oraclePath, "utf8"));
  } catch (_) {
    oracleCfg = {};
  }
  if (!oracleCfg.mcpServers || typeof oracleCfg.mcpServers !== "object") oracleCfg.mcpServers = {};
  if (oracleCfg.mcpServers.higgsfield) return { ok: true, seeded: false };
  const fromCursor = cursorServers.higgsfield;
  oracleCfg.mcpServers.higgsfield = fromCursor && typeof fromCursor === "object"
    ? Object.assign({}, fromCursor)
    : Object.assign({}, HIGGSFIELD_MCP_SPEC);
  await fsp.mkdir(path.dirname(oraclePath), { recursive: true });
  await fsp.writeFile(oraclePath, JSON.stringify(oracleCfg, null, 2), "utf8");
  return { ok: true, seeded: true, server: "higgsfield" };
}

async function loadMcpServers() {
  await ensureSeededMcpServers().catch(() => {});
  const out = {};
  for (const file of readMcpConfigPaths()) {
    try {
      const raw = await fsp.readFile(file, "utf8");
      const cfg = JSON.parse(raw);
      const servers = cfg.mcpServers || cfg.servers || cfg;
      if (servers && typeof servers === "object") {
        for (const [name, spec] of Object.entries(servers)) {
          if (!out[name]) out[name] = Object.assign({ name, source: file }, spec || {});
        }
      }
    } catch (_) {}
  }
  return out;
}

const ORACLE_BUILTIN_MCP_TOOLS = [
  { name: "web_search", description: "Buscar en internet", server: "oracle-builtin" },
  { name: "web_fetch", description: "Leer una URL", server: "oracle-builtin" },
  { name: "github_search", description: "Buscar repos/codigo en GitHub", server: "oracle-builtin" },
  { name: "read_file", description: "Leer archivo del workspace", server: "oracle-builtin" },
  { name: "write_file", description: "Escribir archivo en workspace", server: "oracle-builtin" },
  { name: "run_command", description: "Ejecutar comando local", server: "oracle-builtin" },
  { name: "grep", description: "Buscar regex en codigo del workspace", server: "oracle-builtin" },
  { name: "detect_project", description: "Detectar tipo de proyecto y comandos build/test", server: "oracle-builtin" },
  { name: "build", description: "Ejecutar build/install/test del proyecto", server: "oracle-builtin" },
  { name: "git_status", description: "Estado git del workspace (counts, ahead/behind, amendSafety)", server: "oracle-builtin" },
  { name: "git_diff", description: "Diff git del workspace", server: "oracle-builtin" },
  { name: "git_log", description: "Historial git (log) del workspace", server: "oracle-builtin" },
  { name: "git_branch", description: "Rama actual y lista de ramas", server: "oracle-builtin" },
  { name: "git_pull", description: "git pull --ff-only (Full Access; sin push; errores tipados NON_FF/CONFLICT/DIRTY…)", server: "oracle-builtin" },
  { name: "git_fetch", description: "git fetch --prune (Full Access; sin merge ni push)", server: "oracle-builtin" },
  { name: "git_commit", description: "Commit git (Full Access; stagedOnly omite add -A; amend=true → --amend; noEdit con amend; AMEND_PUBLISHED si HEAD ya esta en upstream (usa forceAmend solo con OK del usuario); errores tipados NO_STAGED/AMEND_NOOP/AMEND_PUBLISHED/NOTHING_TO_COMMIT; sin push)", server: "oracle-builtin" },
  { name: "git_stash", description: "git stash list/show/push/pop/apply/drop/branch/rename (mutaciones: Full Access; apply/pop restoreIndex=--index; branch=stash branch; rename=store+drop; sin push remoto)", server: "oracle-builtin" },
  { name: "cancel_exec", description: "Cancelar comandos locales en curso", server: "oracle-builtin" },
  { name: "desktop_action", description: "Control de escritorio (Full Access; openPath/openUrl/wait + restartYdotoold(confirm:true, optional timeoutMs/socketWaitMs 0-15000 + intervalMs/pollIntervalMs 50-2000 + maxAttempts/socketWaitMaxAttempts 0-40 (0=auto); omit → Settings live defaults envInfo.ydotoolSocketWaitMs/IntervalMs/MaxAttempts synced via desktop:setYdotoolSocketWait; explícito gana) + enableYdotoold(confirm:true, inactive/not-enabled, optional timeoutMs/socketWaitMs + intervalMs + maxAttempts; same Settings defaults) Linux systemd --user + moveMouse/click/doubleClick/rightClick/middleClick/backClick/forwardClick/touchClick/penClick (button left|right|middle|back|forward + clicks 1-3; aliases x1/x2/4/5; touch/pen→left, eraser/barrel→right; omit button → Settings live default envInfo.desktopMouseButton (factory envInfo.desktopMouseButtonDefault; MCP+IPC sync via desktop:setMouseButton; explícito + rightClick/middleClick/backClick/forwardClick/touchClick/penClick ganan); omit clicks/count/repeat/clickCount → Settings live default envInfo.desktopMouseClickCount (factory envInfo.desktopMouseClickCountDefault; MCP+IPC sync via desktop:setMouseClickCount; explícito + doubleClick ganan) /scroll (dy/dx or direction up|down|left|right + amount; optional x,y; omit amount/notches/ticks/count and dy/dx/delta* → Settings live default envInfo.desktopMouseScrollAmount (factory envInfo.desktopMouseScrollAmountDefault; MCP+IPC sync via desktop:setMouseScrollAmount; explícito gana; direction-only still uses Settings amount) /drag|dragTo (from x,y + toX,toY or dx,dy; button omit → same Settings default; omit steps/stepCount/segments → Settings live default envInfo.desktopMouseDragSteps (factory envInfo.desktopMouseDragStepsDefault; MCP+IPC sync via desktop:setMouseDragSteps; explícito gana; steps 1-40)) /typeText (omit delay/keyDelay/delayMs/typeDelay/perKeyDelay → Settings live default envInfo.desktopTypeTextDelay (factory envInfo.desktopTypeTextDelayDefault=12ms; MCP+IPC sync via desktop:setTypeTextDelay; explícito gana; 0=fast; max 500ms))/hotkey (omit hold/holdMs/holdDelay/pressMs/duration/durationMs → Settings live default envInfo.desktopHotkeyHoldMs (factory envInfo.desktopHotkeyHoldMsDefault=0 tap; MCP+IPC sync via desktop:setHotkeyHold; explícito gana; 0=tap; max 5000ms hold key-down→up); omit times/repeat/presses/hotkeyTimes/taps → Settings live default envInfo.desktopHotkeyTimes (factory envInfo.desktopHotkeyTimesDefault=1; MCP+IPC sync via desktop:setHotkeyTimes; explícito gana; 1-10 multi-tap); omit gap/gapMs/timesGap/timesGapMs/interPressGap/pressGap/tapGap → Settings live default envInfo.desktopHotkeyTimesGapMs (factory envInfo.desktopHotkeyTimesGapMsDefault=50ms; MCP+IPC sync via desktop:setHotkeyTimesGap; explícito gana; 0=back-to-back; max 2000ms); chord sequences: keys array / \"^a → ^c\" / sequence|chords of {keys}|{text}; chord-then-type via text/thenType/typeAfter + optional thenEnter; omit stepGap/sequenceGap/between/betweenMs/stepGapMs → Settings live default envInfo.desktopHotkeySequenceStepGapMs (factory envInfo.desktopHotkeySequenceStepGapMsDefault=50ms; MCP+IPC sync via desktop:setHotkeySequenceStepGap; explícito gana; 0=back-to-back; max 2000ms between steps); max 12 steps) en Windows/macOS/Linux(xdotool X11/XWayland; wtype/ydotool en Wayland; ydotool también moveMouse/click/scroll/drag); coords usan escritorio virtual multi-monitor (pueden ser negativas; clamp a envInfo.screenBounds o workArea (clampRegion:\"workArea\" / useWorkArea:true excluye taskbar/dock; Settings Active displays live default = envInfo.desktopMouseClampRegion (factory envInfo.desktopMouseClampRegionDefault; MCP+IPC sync via desktop:setMouseClampRegion; omit → preferencia; explícito gana); envInfo.screenWorkArea); screenClamp reject|off (Settings Active displays live default = envInfo.desktopMouseScreenClamp (factory envInfo.desktopMouseScreenClampDefault; MCP+IPC sync via desktop:setMouseScreenClamp; omit → preferencia; explícito gana); screenClamp:\"reject\" → OUT_OF_SCREEN; screenClamp:false/off disables); opcional displayId|displayIndex|display:\"primary\"|displayName|display:\"internal\"|\"external\"|\"rot90\"|internal:true|external:true|rotation:90 → coords relativas al monitor + offset de origen (nombre case-insensitive; con workArea el origen es workArea; Settings Active displays live default = envInfo.desktopMouseDisplayTarget (factory envInfo.desktopMouseDisplayTargetDefault; none=virtual; primary|index:N|id/name|internal|external|rotN; MCP+IPC sync via desktop:setMouseDisplayTarget; omit → preferencia; explícito gana); envInfo.screenBounds.displays incluye label/scaleFactor/rotation/internal/workArea; chips en Settings muestran internal/external + rot≠0); coordSpace:absolute para no offset); clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx Windows UIA + macOS AX (listAx role/title optional browse; match=contains|exact|startsWith|endsWith; named:true skips empty labels; enabledOnly/disabledOnly or isEnabled; visibleOnly/hiddenOnly or isVisible; richer AX_NOT_FOUND/INDEX_OOB diagnostics); menuAx nested path via ExpandCollapse/AX; macOS requiere Accessibility; Linux mouse: xdotool+DISPLAY o ydotool+ydotoold; teclado Wayland: wtype/ydotool)", server: "oracle-builtin" },
  { name: "open_preview", description: "Servir carpeta estatica y abrir navegador", server: "oracle-builtin" },
  { name: "http_request", description: "HTTP GET/POST generico con timeout + cancel (Stop)", server: "oracle-builtin" },
  { name: "download_file", description: "Descargar URL al workspace (Full Access)", server: "oracle-builtin" },
  { name: "unzip", description: "Extraer zip en workspace (Full Access; Stop/cancelExec aborta; timeout tipado)", server: "oracle-builtin" },
  { name: "clipboard_read", description: "Leer portapapeles", server: "oracle-builtin" },
  { name: "clipboard_write", description: "Escribir portapapeles", server: "oracle-builtin" },
  { name: "env_info", description: "OS, Node, npm, Python, Git detectados", server: "oracle-builtin" },
  { name: "screenshot", description: "Capturar pantalla (opcional displayId/displayIndex/display/displayName/internal/rotation; omit → Settings live envInfo.desktopMouseDisplayTarget, factory none=primary; UNKNOWN_DISPLAY si no hay match)", server: "oracle-builtin" }
];

async function loadBridgeToken() {
  if (mcpBridgeToken) return mcpBridgeToken;
  const tokenPath = path.join(app.getPath("userData"), "mcp-bridge.token");
  try {
    mcpBridgeToken = String(await fsp.readFile(tokenPath, "utf8")).trim();
  } catch (_) {
    mcpBridgeToken = crypto.randomBytes(24).toString("hex");
    await fsp.writeFile(tokenPath, mcpBridgeToken, "utf8");
  }
  return mcpBridgeToken;
}

async function stopMcpBridge() {
  if (!mcpBridgeServer) return;
  await new Promise((resolve) => {
    try { mcpBridgeServer.close(() => resolve()); } catch (_) { resolve(); }
  });
  mcpBridgeServer = null;
}

async function ensureMcpBridge(forceRestart) {
  await loadBridgeToken();
  if (!mcpClientManager) {
    try { if (McpClientManager) mcpClientManager = new McpClientManager(); } catch (e) { console.error("MCP client init:", e); }
  }
  if (mcpBridgeServer && !forceRestart) return;
  if (mcpBridgeServer && forceRestart) await stopMcpBridge();

  mcpBridgeServer = http.createServer(async (req, res) => {
    const send = (code, obj) => {
      res.writeHead(code, {
        "content-type": "application/json; charset=utf-8",
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "content-type,x-oracle-token",
        "access-control-allow-methods": "GET,POST,OPTIONS"
      });
      res.end(JSON.stringify(obj));
    };
    try {
      if (req.method === "OPTIONS") { send(200, { ok: true }); return; }
      const u = new URL(req.url || "/", "http://127.0.0.1");
      const token = req.headers["x-oracle-token"] || u.searchParams.get("token") || "";
      if (u.pathname !== "/health" && token !== mcpBridgeToken) {
        send(401, { ok: false, error: "UNAUTHORIZED" });
        return;
      }
      if (req.method === "GET" && u.pathname === "/health") {
        send(200, {
          ok: true,
          oracle: true,
          version: "2.9.108",
          workspace: workspaceRoot || "",
          fullAccess,
          bridgePort: MCP_BRIDGE_PORT,
          lan: !!mcpLanAccess,
          ips: getLanIpv4List()
        });
        return;
      }
      if (req.method === "GET" && u.pathname === "/dispatch/jobs") {
        send(200, { ok: true, jobs: dispatchJobs.slice(0, 40) });
        return;
      }
      if (req.method === "GET" && u.pathname.startsWith("/dispatch/jobs/")) {
        const id = decodeURIComponent(u.pathname.slice("/dispatch/jobs/".length));
        const job = dispatchJobs.find((j) => j.id === id);
        if (!job) { send(404, { ok: false, error: "NOT_FOUND" }); return; }
        send(200, { ok: true, job });
        return;
      }
      if (req.method === "POST" && u.pathname === "/dispatch/chat") {
        const body = await readJsonBody(req);
        const job = makeDispatchJob("chat", body);
        broadcastToRenderer("oracle:dispatch", { type: "chat", job });
        send(200, { ok: true, job });
        return;
      }
      if (req.method === "POST" && u.pathname === "/dispatch/automation") {
        const body = await readJsonBody(req);
        const job = makeDispatchJob("automation", body);
        broadcastToRenderer("oracle:dispatch", { type: "automation", job });
        send(200, { ok: true, job });
        return;
      }
      if (req.method === "POST" && u.pathname.startsWith("/dispatch/jobs/") && u.pathname.endsWith("/complete")) {
        const id = decodeURIComponent(u.pathname.slice("/dispatch/jobs/".length, -"/complete".length));
        const body = await readJsonBody(req);
        const job = dispatchJobs.find((j) => j.id === id);
        if (!job) { send(404, { ok: false, error: "NOT_FOUND" }); return; }
        job.status = body.error ? "error" : "done";
        job.result = body.result || null;
        job.error = body.error || null;
        job.updatedAt = Date.now();
        send(200, { ok: true, job });
        return;
      }
      if (req.method !== "POST" || !u.pathname.startsWith("/tool/")) {
        send(404, { ok: false, error: "NOT_FOUND" });
        return;
      }
      const body = await readJsonBody(req);
      const tool = u.pathname.slice("/tool/".length);
      const result = await executeBuiltinMcpTool(tool, body);
      send(200, { ok: true, result });
    } catch (e) {
      send(500, { ok: false, error: String(e.message || e) });
    }
  });
  const host = mcpLanAccess ? "0.0.0.0" : "127.0.0.1";
  await new Promise((resolve, reject) => {
    mcpBridgeServer.once("error", reject);
    mcpBridgeServer.listen(MCP_BRIDGE_PORT, host, () => resolve());
  });
}

async function executeBuiltinMcpTool(tool, args) {
  args = args || {};
  if (tool === "web_search") {
    return await runWebSearchCascade(webSearchEngines(), String(args.query || args.q || ""));
  }
  if (tool === "web_fetch") {
    const url = String(args.url || "");
    const res = await fetchTextCancellableTimed(
      url,
      { headers: { "user-agent": "ORACLE-MCP" }, redirect: "follow" },
      WEB_FETCH_TIMEOUT_MS
    );
    return { url, status: res.status, text: stripHtml(res.text).slice(0, 9000) };
  }
  if (tool === "github_search") {
    return await githubApiSearch(String(args.query || ""), String(args.kind || "repositories"), String(args.token || ""));
  }
  if (tool === "read_file") {
    const full = normalizeInside(workspaceRoot || os.homedir(), args.path || ".");
    const text = await fsp.readFile(full, "utf8");
    return { path: full, text: text.slice(0, 12000) };
  }
  if (tool === "write_file") {
    if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
    const full = normalizeInside(workspaceRoot || os.homedir(), args.path || ".");
    await fsp.mkdir(path.dirname(full), { recursive: true });
    await fsp.writeFile(full, String(args.text || ""), "utf8");
    return { path: full };
  }
  if (tool === "run_command") {
    if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
    const cwd = normalizeInside(workspaceRoot || os.homedir(), args.cwd || ".");
    const command = String(args.command || "");
    if (isLongLivedCmd(command)) {
      return { code: 0, stdout: "", stderr: "SKIP_LONG_LIVED: usa open_preview o build", command, skipped: true };
    }
    const timeout = Math.min(Math.max(Number(args.timeout) || 90000, 1000), 300000);
    const result = await trackedExec(command, { cwd, timeout, __stdoutLimit: 20000, __stderrLimit: 20000 });
    return Object.assign({ command }, result);
  }
  if (tool === "cancel_exec") {
    return cancelAllTrackedExecs();
  }
  if (tool === "grep") {
    if (!workspaceRoot) throw new Error("NO_WORKSPACE");
    const pattern = String(args.pattern || "");
    let re;
    try { re = new RegExp(pattern, args.ignoreCase ? "i" : ""); } catch (e) { throw new Error("BAD_REGEX"); }
    const files = await walk(workspaceRoot, 800);
    const hits = [];
    for (const f of files) {
      if (hits.length >= 40) break;
      if (!/\.(ts|tsx|js|jsx|py|go|rs|java|cs|html|css|json|md|yaml|yml|toml|vue|svelte)$/i.test(f.path)) continue;
      const full = normalizeInside(workspaceRoot, f.path);
      const text = await fsp.readFile(full, "utf8").catch(() => "");
      const lines = text.split(/\r?\n/);
      for (let li = 0; li < lines.length; li++) {
        if (hits.length >= 40) break;
        if (re.test(lines[li])) hits.push({ path: f.path, line: li + 1, text: lines[li].trim().slice(0, 200) });
      }
    }
    return { pattern, hits, count: hits.length };
  }
  if (tool === "detect_project") {
    if (!workspaceRoot) throw new Error("NO_WORKSPACE");
    return await detectProjectProfile(workspaceRoot, { cwd: args.cwd });
  }
  if (tool === "build") {
    if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
    if (!workspaceRoot) throw new Error("NO_WORKSPACE");
    const profile = await detectProjectProfile(workspaceRoot, args);
    const cwd = normalizeInside(workspaceRoot, args.cwd || profile.projectDir || ".");
    const local = await detectProjectProfile(workspaceRoot, { cwd: path.relative(workspaceRoot, cwd) || profile.projectDir || "." });
    const kind = String(args.kind || "build");
    let cmd = args.command || args.cmd;
    if (!cmd) {
      if (kind === "install") cmd = local.install;
      else if (kind === "test") cmd = local.test;
      else if (kind === "start" || kind === "dev") cmd = local.start;
      else if (kind === "lint") cmd = local.lint;
      else cmd = local.build;
    }
    if (!cmd && kind === "build" && local.install) cmd = local.install;
    if (!cmd) throw new Error("NO_BUILD_CMD");
    if (kind === "start" || kind === "dev" || isLongLivedCmd(cmd)) {
      return { code: 0, stdout: "", stderr: "SKIP_LONG_LIVED: usa open_preview", command: cmd, skipped: true };
    }
    const result = await trackedExec(cmd, { cwd, timeout: 120000, __stdoutLimit: 25000, __stderrLimit: 25000 });
    return Object.assign({ command: cmd, cwd: relPath(workspaceRoot, cwd) }, result);
  }
  if (tool === "git_status") {
    return runGitStatus();
  }
  if (tool === "git_diff") {
    if (!workspaceRoot) throw new Error("NO_WORKSPACE");
    const p = String(args.path || "").trim();
    const r = await gitExec(workspaceRoot, p ? ("diff -- " + JSON.stringify(p)) : "diff");
    return { diff: String(r.stdout || "").slice(0, 30000), code: r.code || 0, stderr: r.stderr || "", timedOut: !!r.timedOut, canceled: !!r.canceled };
  }
  if (tool === "git_log") {
    if (!workspaceRoot) throw new Error("NO_WORKSPACE");
    const n = Math.min(Math.max(Number(args.limit) || 20, 1), 100);
    const pathArg = args.path ? " -- " + JSON.stringify(String(args.path)) : "";
    const r = await gitExec(workspaceRoot, "log -n " + n + " --pretty=format:%H%x09%h%x09%an%x09%ae%x09%cI%x09%s" + pathArg);
    if (r.code !== 0 && /not a git repository/i.test(r.stderr)) return { isRepo: false, commits: [] };
    const commits = String(r.stdout || "").split("\n").filter(Boolean).map((line) => {
      const p = line.split("\t");
      return { hash: p[0] || "", short: p[1] || "", author: p[2] || "", email: p[3] || "", date: p[4] || "", subject: p.slice(5).join("\t") || "" };
    });
    return { isRepo: true, commits, count: commits.length, timedOut: !!r.timedOut, canceled: !!r.canceled };
  }
  if (tool === "git_branch") {
    if (!workspaceRoot) throw new Error("NO_WORKSPACE");
    const cur = await gitExec(workspaceRoot, "branch --show-current");
    if (cur.code !== 0 && /not a git repository/i.test(cur.stderr)) return { isRepo: false, branches: [] };
    const list = await gitExec(workspaceRoot, "branch -a --no-color");
    const branches = String(list.stdout || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
      const current = l.startsWith("*");
      const raw = l.replace(/^\*\s+/, "");
      return { name: raw.replace(/^remotes\//, ""), current, remote: /remotes\//.test(raw) };
    });
    return { isRepo: true, current: String(cur.stdout || "").trim(), branches };
  }
  if (tool === "git_pull") {
    if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
    if (!workspaceRoot) throw new Error("NO_WORKSPACE");
    let gargs = "pull --ff-only --no-edit";
    if (args.remote || args.branch) {
      const remote = sanitizeGitRef(args.remote || "origin");
      gargs = "pull --ff-only --no-edit " + remote;
      if (args.branch) gargs += " " + sanitizeGitRef(args.branch);
    }
    const r = await gitExec(workspaceRoot, gargs, 120000);
    return summarizeGitSyncResult(r, "pull");
  }
  if (tool === "git_fetch") {
    if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
    if (!workspaceRoot) throw new Error("NO_WORKSPACE");
    let fargs = "fetch --prune";
    if (args.all) fargs = "fetch --all --prune";
    else if (args.remote || args.branch) {
      const remote = sanitizeGitRef(args.remote || "origin");
      fargs = "fetch --prune " + remote;
      if (args.branch) fargs += " " + sanitizeGitRef(args.branch);
    }
    const r = await gitExec(workspaceRoot, fargs, 120000);
    return summarizeGitSyncResult(r, "fetch");
  }
  if (tool === "git_commit") {
    return await runGitCommit({
      message: args.message || args.msg || (args.amend ? "" : "oracle commit"),
      stagedOnly: args.stagedOnly === true || args.staged === true,
      addAll: args.addAll,
      path: args.path,
      paths: args.paths,
      amend: args.amend === true,
      noEdit: args.noEdit === true,
      forceAmend: args.forceAmend === true || args.force === true
    });
  }
  if (tool === "git_stash") {
    return await runGitStash({
      action: args.action || args.op || args.cmd,
      message: args.message || args.msg,
      includeUntracked: args.includeUntracked === true || args.u === true,
      keepIndex: args.keepIndex === true,
      staged: args.staged === true || args.stagedOnly === true,
      stagedOnly: args.stagedOnly === true || args.staged === true,
      restoreIndex: args.restoreIndex === true || args.withIndex === true || args.indexRestore === true,
      branch: args.branch || args.name || args.branchName,
      ref: args.ref != null ? args.ref : (args.stash != null ? args.stash : args.index)
    });
  }
  if (tool === "desktop_action") {
    if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
    const action = String(args.action || args.type || "");
    if (action === "openPath" || action === "open") {
      await shell.openPath(String(args.path || ""));
      return { ok: true, action, path: args.path };
    }
    if (action === "openUrl" || action === "openScreenshotSettings" || action === "openAccessibilitySettings") {
      let url = String(args.url || "");
      if (action === "openScreenshotSettings" || args.screenshotSettings || args.privacyScreenRecording) {
        const guide = describeScreenshotPermissionGuidance();
        if (!guide.canOpenSettings || !guide.settingsUrl) {
          return {
            ok: false,
            action: "openScreenshotSettings",
            error: "SCREENSHOT_SETTINGS_UNSUPPORTED",
            hint: guide.hint || "No OS deep-link for screenshot permissions on this platform.",
            kind: guide.kind
          };
        }
        url = guide.settingsUrl;
      } else if (action === "openAccessibilitySettings" || args.accessibilitySettings || args.privacyAccessibility) {
        const guide = describeAccessibilityPermissionGuidance();
        if (!guide.canOpenSettings || !guide.settingsUrl) {
          return {
            ok: false,
            action: "openAccessibilitySettings",
            error: "ACCESSIBILITY_SETTINGS_UNSUPPORTED",
            hint: guide.hint || "No OS deep-link for Accessibility permissions on this platform.",
            kind: guide.kind
          };
        }
        url = guide.settingsUrl;
      }
      if (!isSafeDesktopExternalUrl(url)) throw new Error("BAD_URL");
      await shell.openExternal(url);
      const openedAction =
        action === "openScreenshotSettings"
          ? "openScreenshotSettings"
          : action === "openAccessibilitySettings"
            ? "openAccessibilitySettings"
            : "openUrl";
      return { ok: true, action: openedAction, url };
    }
    if (action === "wait") {
      const ms = Math.min(Math.max(Number(args.ms) || 500, 0), 30000);
      await new Promise((r) => setTimeout(r, ms));
      return { ok: true, type: action, ms };
    }
    if (action === "restartYdotoold" || action === "restartYdotooldSystemd" || action === "ydotooldRestart") {
      return await restartYdotooldSystemdUnit(args || {});
    }
    if (
      action === "enableYdotoold"
      || action === "enableYdotooldSystemd"
      || action === "enableNowYdotoold"
      || action === "ydotooldEnable"
      || action === "ydotooldEnableNow"
    ) {
      return await enableYdotooldSystemdUnit(args || {});
    }
    if (
      action === "moveMouse" ||
      action === "mousemove" ||
      action === "click" ||
      action === "doubleClick" ||
      action === "dblClick" ||
      action === "rightClick" ||
      action === "middleClick" ||
      action === "backClick" ||
      action === "x1Click" ||
      action === "forwardClick" ||
      action === "x2Click" ||
      action === "touchClick" ||
      action === "penClick" ||
      action === "stylusClick" ||
      action === "fingerClick" ||
      action === "browserBack" ||
      action === "browserForward" ||
      action === "sideClick" ||
      action === "extraClick" ||
      action === "fwdClick" ||
      isDesktopMouseScrollAction(action) ||
      isDesktopMouseDragAction(action) ||
      action === "typeText" ||
      action === "hotkey" ||
      action === "clickAx" ||
      action === "listAx" ||
      action === "focusAx" ||
      action === "setValueAx" ||
      action === "toggleAx" ||
      action === "selectAx" ||
      action === "menuAx"
    ) {
      return await runDesktopMouseKeyboardAction(action, args || {});
    }
    return {
      ok: false,
      error:
        "desktop_action unknown action: use openPath/openUrl/openScreenshotSettings/openAccessibilitySettings/wait/restartYdotoold/enableYdotoold/moveMouse/click/doubleClick/rightClick/middleClick/backClick/forwardClick/touchClick/penClick/scroll/drag/dragTo/typeText/hotkey/clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx"
    };
  }
  if (tool === "open_preview") {
    return await openProjectPreview(args);
  }
  if (tool === "http_request") {
    return await runHttpRequest(args || {});
  }
  if (tool === "download_file") {
    return await downloadUrlToWorkspace(args || {});
  }
  if (tool === "unzip") {
    return await runUnzip(args || {});
  }
  if (tool === "clipboard_read") {
    return { text: clipboard.readText() || "" };
  }
  if (tool === "clipboard_write") {
    clipboard.writeText(String(args.text || args || ""));
    return { ok: true };
  }
  if (tool === "env_info") {
    const run = (cmd) => new Promise((resolve) => {
      exec(cmd, { windowsHide: true, timeout: 8000 }, (err, stdout) => {
        resolve(err ? "" : String(stdout || "").trim().split(/\r?\n/)[0] || "");
      });
    });
    const display = detectDisplayServer();
    const [node, npm, python, git] = await Promise.all([
      run("node -v"),
      run("npm -v"),
      run(process.platform === "win32" ? "python --version" : "python3 --version"),
      run("git --version")
    ]);
    return {
      platform: process.platform,
      arch: process.arch,
      electron: process.versions.electron || "",
      node: node || process.versions.node || "",
      npm,
      python,
      git,
      workspace: workspaceRoot || "",
      fullAccess: !!fullAccess,
      version: "2.9.108",
      displayServer: display.sessionType,
      wayland: !!display.wayland,
      x11: !!display.x11,
      display: display.display || "",
      waylandDisplay: display.waylandDisplay || ""
    };
  }
  if (tool === "list_mcp_servers") {
    const servers = await loadMcpServers();
    return { servers: Object.values(servers).map((s) => ({ name: s.name, command: s.command || "", url: s.url || "", source: s.source || "" })) };
  }
  if (tool === "call_mcp") {
    return await invokeMcpTool(String(args.tool || ""), args.arguments || args.args || {}, {
      timeout: args.timeout
    });
  }
  if (tool === "screenshot") {
    if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
    try {
      const shot = await captureScreenshotWithFallback(args || {});
      return {
        ok: !!shot.ok,
        base64: shot.base64,
        mime: shot.mime || "image/png",
        via: shot.via || "electron",
        displayServer: shot.displayServer || "",
        wayland: !!shot.wayland,
        displayId: shot.displayId,
        displayIndex: shot.displayIndex,
        displayLabel: shot.displayLabel || "",
        displayTargeted: !!shot.displayTargeted,
        displayPrimary: !!shot.displayPrimary
      };
    } catch (e) {
      return summarizeScreenshotFailure(e, {
        waylandStack: (e && e.waylandStack) || cachedWaylandCaptureStack || null
      });
    }
  }
  throw new Error("UNKNOWN_MCP_TOOL " + tool);
}

async function invokeMcpTool(tool, args, opts) {
  opts = opts || {};
  await ensureMcpBridge();
  const servers = await loadMcpServers();
  let parsed = { kind: "builtin", name: String(tool || "").replace(/^server:/, "") };
  if (mcpClientManager) {
    parsed = mcpClientManager.parseToolName(tool, servers);
    if (parsed.kind === "external") {
      try {
        const out = await mcpClientManager.callExternal(servers, tool, args, {
          runTimed: runMcpCallCancellableTimed,
          timeoutMs: opts.timeout
        });
        return out.result || out;
      } catch (e) {
        const shaped = summarizeMcpCallFailure(e, { tool: tool, server: parsed.server });
        const err = new Error(shaped.error);
        err.code = shaped.code;
        err.canceled = shaped.canceled;
        err.timedOut = shaped.timedOut;
        err.mcpFailure = shaped;
        throw err;
      }
    }
  }
  const builtin = parsed.name || tool;
  if (ORACLE_BUILTIN_MCP_TOOLS.some((t) => t.name === builtin)) {
    return await executeBuiltinMcpTool(builtin, args);
  }
  throw new Error("UNKNOWN_MCP_TOOL " + tool);
}

function getMcpRuntimePaths() {
  const runtime = path.join(app.getPath("userData"), "mcp-runtime");
  const serverScript = path.join(runtime, "mcp", "oracle-mcp-server.mjs");
  const nodeModules = path.join(runtime, "node_modules");
  return { runtime, serverScript, nodeModules };
}

function findNodeExecutable() {
  const envNode = process.env.ORACLE_NODE || process.env.NODE_BINARY;
  if (envNode && fs.existsSync(envNode)) return envNode;
  const guesses = [
    path.join(process.env.ProgramFiles || "C:\\Program Files", "nodejs", "node.exe"),
    path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "nodejs", "node.exe"),
    path.join(os.homedir(), "AppData", "Local", "Programs", "nodejs", "node.exe")
  ];
  for (const g of guesses) if (fs.existsSync(g)) return g;
  return "";
}

function buildOracleMcpEntry(serverScript, runtime) {
  const nodePath = findNodeExecutable();
  const env = {
    ORACLE_BRIDGE_URL: "http://127.0.0.1:" + MCP_BRIDGE_PORT,
    ORACLE_BRIDGE_TOKEN: mcpBridgeToken,
    NODE_PATH: path.join(runtime, "node_modules")
  };
  if (nodePath) return { command: nodePath, args: [serverScript], env };
  return {
    command: process.execPath,
    args: [serverScript],
    env: Object.assign({}, env, { ELECTRON_RUN_AS_NODE: "1" })
  };
}

function buildOracleMcpServerSpec() {
  const { serverScript, runtime } = getMcpRuntimePaths();
  return buildOracleMcpEntry(serverScript, runtime);
}

ipcMain.handle("mcp:listServers", async () => {
  await ensureMcpBridge();
  const servers = await loadMcpServers();
  const oracleSpec = buildOracleMcpServerSpec();
  const list = Object.values(servers).map((s) => ({
    name: s.name,
    command: s.command || "",
    url: s.url || "",
    source: s.source || ""
  }));
  list.unshift({
    name: "ORACLE (export)",
    command: oracleSpec.command,
    args: oracleSpec.args,
    url: "",
    source: "oracle-builtin",
    description: "Servidor MCP de ORACLE para Cursor/Claude/ChatGPT/Codex/Gemini"
  });
  return { servers: list, builtin: ORACLE_BUILTIN_MCP_TOOLS.length, bridgePort: MCP_BRIDGE_PORT };
});

ipcMain.handle("mcp:listTools", async (_evt, opts = {}) => {
  await ensureMcpBridge();
  const servers = await loadMcpServers();
  const fast = !!(opts.fast || opts.builtinOnly);
  try {
    const tools = mcpClientManager
      ? await mcpClientManager.listAllTools(servers, ORACLE_BUILTIN_MCP_TOOLS, {
          fast: fast,
          force: !!opts.force,
          runTimed: fast ? undefined : runMcpListCancellableTimed,
          timeoutMs: opts.timeout
        })
      : ORACLE_BUILTIN_MCP_TOOLS.slice();
    if (opts.server === "oracle-builtin") {
      return { ok: true, tools: tools.filter((t) => t.server === "oracle-builtin") };
    }
    if (opts.server) {
      return {
        ok: true,
        tools: tools.filter((t) => t.server === opts.server || String(t.name || "").startsWith(opts.server + "/"))
      };
    }
    return { ok: true, tools };
  } catch (e) {
    if (isMcpCanceledError(e) || isMcpTimeoutError(e)) {
      return summarizeMcpListToolsFailure(e, { server: opts.server ? String(opts.server) : "" });
    }
    return {
      ok: false,
      tools: [],
      error: String((e && e.message) || e || "MCP_LIST_FAILED"),
      code: (e && e.code) ? String(e.code) : "MCP_LIST_FAILED"
    };
  }
});

ipcMain.handle("mcp:callTool", async (_evt, opts = {}) => {
  const tool = String(opts.tool || opts.name || "").trim();
  const args = opts.arguments || opts.args || {};
  try {
    const result = await invokeMcpTool(tool, args, { timeout: opts.timeout });
    return { ok: true, result };
  } catch (e) {
    if (e && e.mcpFailure) return e.mcpFailure;
    if (isMcpCanceledError(e) || isMcpTimeoutError(e)) {
      return summarizeMcpCallFailure(e, { tool: tool });
    }
    return { ok: false, error: String(e.message || e), code: (e && e.code) ? String(e.code) : "MCP_CALL_FAILED" };
  }
});

ipcMain.handle("mcp:getBridgeInfo", async () => {
  await ensureMcpBridge();
  const paths = getMcpRuntimePaths();
  const spec = buildOracleMcpServerSpec();
  const ips = getLanIpv4List();
  return {
    bridgeUrl: "http://127.0.0.1:" + MCP_BRIDGE_PORT,
    lanUrl: ips[0] ? ("http://" + ips[0] + ":" + MCP_BRIDGE_PORT) : "",
    lanIps: ips,
    lanAccess: !!mcpLanAccess,
    bridgeToken: mcpBridgeToken,
    bridgePort: MCP_BRIDGE_PORT,
    runtimePath: paths.runtime,
    serverScript: paths.serverScript,
    serverSpec: spec,
    clients: {
      cursor: path.join(os.homedir(), ".cursor", "mcp.json"),
      claude: path.join(process.env.APPDATA || "", "Claude", "claude_desktop_config.json"),
      vscode: path.join(process.env.APPDATA || "", "Code", "User", "mcp.json"),
      oracle: path.join(app.getPath("userData"), "mcp.json")
    }
  };
});

ipcMain.handle("mcp:setLanAccess", async (_evt, enabled) => {
  mcpLanAccess = !!enabled;
  await ensureMcpBridge(true);
  const ips = getLanIpv4List();
  return {
    ok: true,
    lanAccess: mcpLanAccess,
    lanIps: ips,
    lanUrl: ips[0] ? ("http://" + ips[0] + ":" + MCP_BRIDGE_PORT) : "",
    bridgeToken: mcpBridgeToken,
    bridgePort: MCP_BRIDGE_PORT
  };
});

ipcMain.handle("dispatch:updateJob", async (_evt, opts = {}) => {
  const job = dispatchJobs.find((j) => j.id === opts.id);
  if (!job) return { ok: false, error: "NOT_FOUND" };
  if (opts.status) job.status = opts.status;
  if (opts.result !== undefined) job.result = opts.result;
  if (opts.error !== undefined) job.error = opts.error;
  job.updatedAt = Date.now();
  return { ok: true, job };
});

ipcMain.handle("automations:tickStart", async () => {
  if (automationTimer) return { ok: true, running: true };
  automationTimer = setInterval(() => {
    broadcastToRenderer("oracle:automation-tick", { at: Date.now() });
  }, 30000);
  setTimeout(() => broadcastToRenderer("oracle:automation-tick", { at: Date.now() }), 2000);
  return { ok: true, running: true };
});

ipcMain.handle("automations:sync", async (_evt, opts = {}) => {
  const list = Array.isArray(opts.automations) ? opts.automations : [];
  return await saveStoredAutomations(list);
});
ipcMain.handle("automations:list", async () => {
  await loadStoredAutomations();
  return { ok: true, automations: storedAutomations };
});

ipcMain.handle("workspace:openPreview", async (_evt, opts = {}) => openProjectPreview(opts || {}));

async function runHttpRequest(opts = {}) {
  const url = requireHttpUrl(String(opts.url || "").trim());
  const init = buildHttpRequestInit(opts, { userAgent: ORACLE_UA });
  try {
    const res = await fetchHttpCancellableTimed(
      url,
      init,
      opts.timeout != null ? opts.timeout : WEB_HTTP_TIMEOUT_MS
    );
    return summarizeHttpRequestSuccess(res);
  } catch (e) {
    return summarizeHttpRequestFailure(e);
  }
}

ipcMain.handle("workspace:httpRequest", async (_evt, opts = {}) => runHttpRequest(opts || {}));

async function downloadUrlToWorkspace(opts = {}) {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
  const url = requireHttpUrl(String(opts.url || "").trim());
  const destRel = String(opts.path || opts.dest || ("downloads/" + path.basename(new URL(url).pathname || "file.bin")));
  const dest = normalizeInside(workspaceRoot, destRel);
  await fsp.mkdir(path.dirname(dest), { recursive: true });
  try {
    const res = await fetchBinaryCancellableTimed(
      url,
      { headers: { "user-agent": ORACLE_UA }, redirect: "follow" },
      opts.timeout != null ? opts.timeout : WEB_MEDIA_TIMEOUT_MS
    );
    if (!res.ok) return { ok: false, error: "DOWNLOAD_HTTP_" + res.status, status: res.status };
    await fsp.writeFile(dest, res.buffer);
    return { ok: true, path: relPath(workspaceRoot, dest), bytes: res.buffer.length };
  } catch (e) {
    return summarizeMediaFetchFailure(e);
  }
}

ipcMain.handle("workspace:downloadFile", async (_evt, opts = {}) => downloadUrlToWorkspace(opts || {}));

/** Extract a zip via trackedExec so Stop / cancelExec can abort mid-run. */
async function runUnzip(opts = {}) {
  if (!workspaceRoot) throw new Error("NO_WORKSPACE");
  if (!fullAccess) throw new Error("FULL_ACCESS_REQUIRED");
  const zipRel = String(opts.path || opts.zip || "");
  if (!zipRel.trim()) {
    return summarizeUnzipResult(
      { code: 1, stdout: "", stderr: "NO_ZIP", canceled: false, timedOut: false },
      { path: "" }
    );
  }
  const outRel = String(opts.dest || opts.out || path.dirname(zipRel));
  const zip = normalizeInside(workspaceRoot, zipRel);
  const out = normalizeInside(workspaceRoot, outRel);
  await fsp.mkdir(out, { recursive: true });
  const cmd = buildUnzipCommand(zip, out, process.platform);
  const timeout = clampUnzipTimeoutMs(
    opts.timeout != null ? opts.timeout : UNZIP_TIMEOUT_MS
  );
  const result = await trackedExec(cmd, {
    windowsHide: true,
    timeout,
    __stdoutLimit: 4000,
    __stderrLimit: 4000
  });
  return summarizeUnzipResult(result, { path: relPath(workspaceRoot, out) });
}

ipcMain.handle("workspace:unzip", async (_evt, opts = {}) => runUnzip(opts || {}));

ipcMain.handle("desktop:clipboardRead", async () => ({ text: clipboard.readText() || "" }));
ipcMain.handle("desktop:clipboardWrite", async (_evt, opts = {}) => {
  clipboard.writeText(String(opts.text || opts || ""));
  return { ok: true };
});

ipcMain.handle("system:envInfo", async () => {
  const run = (cmd) => new Promise((resolve) => {
    exec(cmd, { windowsHide: true, timeout: 8000 }, (err, stdout) => {
      resolve(err ? "" : String(stdout || "").trim().split(/\r?\n/)[0] || "");
    });
  });
  const display = detectDisplayServer();
  const waylandStack = await probeWaylandCaptureStack(true);
  const ydotoolStack =
    display.platform === "linux" || display.platform === "android"
      ? await probeYdotoolStack(true)
      : summarizeYdotoolStack({ linux: false });
  const shotGuide = describeScreenshotPermissionGuidance(process.env, process.platform, {
    waylandStack: display.wayland ? waylandStack : null
  });
  const accessGuide = describeAccessibilityPermissionGuidance(process.env, process.platform);
  const linuxBins =
    display.platform === "linux" || display.platform === "android"
      ? await Promise.all([whichBinary("xdotool"), whichBinary("wtype"), whichBinary("ydotool")])
      : ["", "", ""];
  const xdotoolPath = linuxBins[0] || "";
  const wtypePath = linuxBins[1] || "";
  const ydotoolPath = linuxBins[2] || "";
  const linuxUi =
    display.platform === "linux" || display.platform === "android"
      ? resolveLinuxDesktopUiSupport({
          display,
          hasXdotool: !!xdotoolPath,
          hasWtype: !!wtypePath,
          hasYdotool: !!ydotoolPath
        })
      : null;
  const [node, npm, python, git] = await Promise.all([
    run("node -v"),
    run("npm -v"),
    run(process.platform === "win32" ? "python --version" : "python3 --version"),
    run("git --version")
  ]);
  const screenBounds = probeDesktopScreenBounds();
  return {
    platform: process.platform,
    arch: process.arch,
    osRelease: os.release(),
    homedir: os.homedir(),
    workspace: workspaceRoot || "",
    fullAccess,
    node, npm, python, git,
    versions: process.versions,
    screenBounds: screenBounds && screenBounds.ok ? screenBounds : null,
    screenBoundsSummary: screenBounds && screenBounds.ok ? (screenBounds.summary || "") : "",
    screenBoundsDetailSummary:
      screenBounds && screenBounds.ok
        ? screenBounds.detailSummary || screenBounds.summary || ""
        : "",
    screenBoundsChips:
      screenBounds && screenBounds.ok && Array.isArray(screenBounds.chips) ? screenBounds.chips : [],
    screenWorkArea:
      screenBounds && screenBounds.ok && screenBounds.workArea && screenBounds.workArea.ok !== false
        ? screenBounds.workArea
        : null,
    screenWorkAreaSummary:
      screenBounds && screenBounds.ok && screenBounds.workArea
        ? screenBounds.workArea.summary || ""
        : "",
    desktopMouseClampRegionDefault: normalizeDesktopMouseClampRegionPreference(
      DESKTOP_MOUSE_CLAMP_REGION_DEFAULT
    ),
    /** Live Settings preference synced via desktop:setMouseClampRegion (MCP + IPC share this). */
    desktopMouseClampRegion: normalizeDesktopMouseClampRegionPreference(
      desktopMouseClampRegionPreference
    ),
    desktopMouseScreenClampDefault: normalizeDesktopMouseScreenClampPreference(
      DESKTOP_MOUSE_SCREEN_CLAMP_DEFAULT
    ),
    /** Live Settings preference synced via desktop:setMouseScreenClamp (MCP + IPC share this). */
    desktopMouseScreenClamp: normalizeDesktopMouseScreenClampPreference(
      desktopMouseScreenClampPreference
    ),
    desktopMouseDisplayTargetDefault: normalizeDesktopMouseDisplayTargetPreference(
      DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT
    ),
    /** Live Settings preference synced via desktop:setMouseDisplayTarget (MCP + IPC share this). */
    desktopMouseDisplayTarget: normalizeDesktopMouseDisplayTargetPreference(
      desktopMouseDisplayTargetPreference
    ),
    desktopMouseButtonDefault: normalizeDesktopMouseButtonPreference(DESKTOP_MOUSE_BUTTON_DEFAULT),
    /** Live Settings preference synced via desktop:setMouseButton (MCP + IPC share this). */
    desktopMouseButton: normalizeDesktopMouseButtonPreference(desktopMouseButtonPreference),
    desktopMouseClickCountDefault: normalizeDesktopMouseClickCountPreference(
      DESKTOP_MOUSE_CLICK_COUNT_DEFAULT
    ),
    /** Live Settings preference synced via desktop:setMouseClickCount (MCP + IPC share this). */
    desktopMouseClickCount: normalizeDesktopMouseClickCountPreference(
      desktopMouseClickCountPreference
    ),
    desktopMouseScrollAmountDefault: normalizeDesktopMouseScrollAmountPreference(
      DESKTOP_MOUSE_SCROLL_DEFAULT
    ),
    /** Live Settings preference synced via desktop:setMouseScrollAmount (MCP + IPC share this). */
    desktopMouseScrollAmount: normalizeDesktopMouseScrollAmountPreference(
      desktopMouseScrollAmountPreference
    ),
    desktopMouseDragStepsDefault: normalizeDesktopMouseDragStepsPreference(
      DESKTOP_MOUSE_DRAG_STEPS_DEFAULT
    ),
    /** Live Settings preference synced via desktop:setMouseDragSteps (MCP + IPC share this). */
    desktopMouseDragSteps: normalizeDesktopMouseDragStepsPreference(
      desktopMouseDragStepsPreference
    ),
    desktopTypeTextDelayDefault: normalizeDesktopTypeTextDelayPreference(
      DESKTOP_TYPE_TEXT_DELAY_DEFAULT
    ),
    /** Live Settings preference synced via desktop:setTypeTextDelay (MCP + IPC share this). */
    desktopTypeTextDelay: normalizeDesktopTypeTextDelayPreference(
      desktopTypeTextDelayPreference
    ),
    desktopHotkeyHoldMsDefault: normalizeDesktopHotkeyHoldPreference(
      DESKTOP_HOTKEY_HOLD_MS_DEFAULT
    ),
    /** Live Settings preference synced via desktop:setHotkeyHold (MCP + IPC share this). */
    desktopHotkeyHoldMs: normalizeDesktopHotkeyHoldPreference(
      desktopHotkeyHoldPreference
    ),
    desktopHotkeyTimesDefault: normalizeDesktopHotkeyTimesPreference(
      DESKTOP_HOTKEY_TIMES_DEFAULT
    ),
    /** Live Settings preference synced via desktop:setHotkeyTimes (MCP + IPC share this). */
    desktopHotkeyTimes: normalizeDesktopHotkeyTimesPreference(
      desktopHotkeyTimesPreference
    ),
    desktopHotkeyTimesGapMsDefault: normalizeDesktopHotkeyTimesGapPreference(
      DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT
    ),
    /** Live Settings preference synced via desktop:setHotkeyTimesGap (MCP + IPC share this). */
    desktopHotkeyTimesGapMs: normalizeDesktopHotkeyTimesGapPreference(
      desktopHotkeyTimesGapPreference
    ),
    desktopHotkeySequenceStepGapMsDefault: normalizeDesktopHotkeySequenceStepGapPreference(
      DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT
    ),
    /** Live Settings preference synced via desktop:setHotkeySequenceStepGap (MCP + IPC share this). */
    desktopHotkeySequenceStepGapMs: normalizeDesktopHotkeySequenceStepGapPreference(
      desktopHotkeySequenceStepGapPreference
    ),
    displayServer: display.sessionType,
    wayland: !!display.wayland,
    x11: !!display.x11,
    display: display.display || "",
    waylandDisplay: display.waylandDisplay || "",
    screenshotHint: shotGuide.hint || "",
    screenshotPermissionKind: shotGuide.kind,
    screenshotSettingsUrl: shotGuide.settingsUrl || "",
    screenshotSettingsTitle: shotGuide.title || "",
    canOpenScreenshotSettings: !!shotGuide.canOpenSettings,
    macosScreenRecordingUrl: display.platform === "darwin" ? macosScreenRecordingSettingsUrl() : "",
    accessibilityHint: accessGuide.hint || "",
    accessibilityPermissionKind: accessGuide.kind,
    accessibilitySettingsUrl: accessGuide.settingsUrl || "",
    accessibilitySettingsTitle: accessGuide.title || "",
    canOpenAccessibilitySettings: !!accessGuide.canOpenSettings,
    macosAccessibilityUrl: display.platform === "darwin" ? macosAccessibilitySettingsUrl() : "",
    xdotool: xdotoolPath || "",
    wtype: wtypePath || "",
    ydotool: ydotoolPath || "",
    xdotoolReady: !!(linuxUi && linuxUi.ok && linuxUi.engine === "xdotool"),
    wtypeReady: !!(wtypePath && linuxUi && linuxUi.engine === "wtype"),
    ydotoolReady: !!(ydotoolPath && linuxUi && linuxUi.engine === "ydotool"),
    linuxUi,
    linuxUiReady: linuxUi ? (linuxUi.ok ? "ok" : String(linuxUi.code || "missing")) : "n/a",
    linuxUiSummary: linuxUi
      ? (linuxUi.ok
          ? (linuxUi.engine === "xdotool"
              ? ("xdotool ready · DISPLAY=" + (linuxUi.display || display.display || "?"))
              : (linuxUi.engine +
                  " ready · Wayland" +
                  (linuxUi.waylandDisplay ? (" · " + linuxUi.waylandDisplay) : "") +
                  (linuxUi.keyboardOnly
                    ? " (typeText/hotkey)"
                    : linuxUi.engine === "ydotool"
                      ? " (mouse+keyboard)"
                      : "")))
          : String(linuxUi.error || linuxUi.code || "unavailable").slice(0, 240))
      : "",
    waylandCapture: display.wayland ? waylandStack : null,
    waylandCaptureReady: display.wayland ? (waylandStack && waylandStack.ready) || "missing" : "n/a",
    waylandCaptureSummary: display.wayland ? ((waylandStack && waylandStack.summary) || "") : "",
    ydotoolStack: (display.platform === "linux" || display.platform === "android") ? ydotoolStack : null,
    ydotoolStackReady:
      display.platform === "linux" || display.platform === "android"
        ? (ydotoolStack && ydotoolStack.ready) || "missing"
        : "n/a",
    ydotoolStackSummary:
      display.platform === "linux" || display.platform === "android"
        ? ((ydotoolStack && ydotoolStack.summary) || "")
        : "",
    canRestartYdotoold: !!(
      (display.platform === "linux" || display.platform === "android")
      && ydotoolStack
      && canRestartYdotooldSystemdUnit(ydotoolStack.systemd)
    ),
    ydotoolRestartUnit: (
      (display.platform === "linux" || display.platform === "android")
      && ydotoolStack
      && ydotoolStack.systemd
      && canRestartYdotooldSystemdUnit(ydotoolStack.systemd)
    )
      ? resolveYdotooldSystemdRestartUnit(ydotoolStack.systemd.unit)
      : "",
    canEnableYdotoold: !!(
      (display.platform === "linux" || display.platform === "android")
      && ydotoolStack
      && canEnableNowYdotooldSystemdUnit(ydotoolStack.systemd)
    ),
    ydotoolEnableUnit: (
      (display.platform === "linux" || display.platform === "android")
      && ydotoolStack
      && ydotoolStack.systemd
      && canEnableNowYdotooldSystemdUnit(ydotoolStack.systemd)
    )
      ? resolveYdotooldSystemdRestartUnit(ydotoolStack.systemd.unit)
      : "",
    ydotoolSocketWaitDefaultMs: YDOTOOL_SOCKET_WAIT_DEFAULT_MS,
    ydotoolSocketWaitMaxMs: YDOTOOL_SOCKET_WAIT_MAX_MS,
    /** Live Settings preference synced via desktop:setYdotoolSocketWait (MCP + IPC share this). */
    ydotoolSocketWaitMs: normalizeYdotoolSocketWaitBudgetMs(
      ydotoolSocketWaitPreference.ydotoolSocketWaitMs
    ),
    ydotoolSocketWaitIntervalDefaultMs: YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS,
    ydotoolSocketWaitIntervalMinMs: YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS,
    ydotoolSocketWaitIntervalMaxMs: YDOTOOL_SOCKET_WAIT_INTERVAL_MAX_MS,
    ydotoolSocketWaitIntervalMs: normalizeYdotoolSocketWaitIntervalMs(
      ydotoolSocketWaitPreference.ydotoolSocketWaitIntervalMs
    ),
    ydotoolSocketWaitAttemptsDefault: YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT,
    ydotoolSocketWaitAttemptsMin: YDOTOOL_SOCKET_WAIT_ATTEMPTS_MIN,
    ydotoolSocketWaitAttemptsMax: YDOTOOL_SOCKET_WAIT_MAX_ATTEMPTS,
    ydotoolSocketWaitMaxAttempts: normalizeYdotoolSocketWaitMaxAttempts(
      ydotoolSocketWaitPreference.ydotoolSocketWaitMaxAttempts
    ),
    ydotoolSocketWaitSummary: formatYdotoolSocketWaitPreferenceLabel(
      ydotoolSocketWaitPreference
    )
  };
});

let mcpConfigsInstalled = false;

async function installMcpClientConfigs() {
  await ensureMcpBridge();
  await ensureSeededMcpServers().catch(() => {});
  const { runtime, serverScript } = getMcpRuntimePaths();
  await fsp.mkdir(path.join(runtime, "mcp"), { recursive: true });
  await fsp.mkdir(path.join(runtime, "node_modules"), { recursive: true });
  const srcMcp = path.join(__dirname, "mcp", "oracle-mcp-server.mjs");
  await fsp.copyFile(srcMcp, path.join(runtime, "mcp", "oracle-mcp-server.mjs")).catch(() => {});
  const entry = buildOracleMcpEntry(serverScript, runtime);
  const sdkDest = path.join(runtime, "node_modules", "@modelcontextprotocol", "sdk", "package.json");
  if (!fs.existsSync(sdkDest)) {
    const copyDir = async (from, to) => {
      await fsp.mkdir(to, { recursive: true });
      const entries = await fsp.readdir(from, { withFileTypes: true }).catch(() => []);
      for (const ent of entries) {
        const sf = path.join(from, ent.name);
        const df = path.join(to, ent.name);
        if (ent.isDirectory()) await copyDir(sf, df);
        else await fsp.copyFile(sf, df).catch(() => {});
      }
    };
    await copyDir(path.join(__dirname, "node_modules", "@modelcontextprotocol"), path.join(runtime, "node_modules", "@modelcontextprotocol"));
    try {
      const pkg = JSON.parse(await fsp.readFile(path.join(__dirname, "node_modules", "@modelcontextprotocol", "sdk", "package.json"), "utf8"));
      for (const dep of Object.keys(pkg.dependencies || {})) {
        const depPath = path.join(__dirname, "node_modules", dep);
        if (fs.existsSync(depPath)) await copyDir(depPath, path.join(runtime, "node_modules", dep));
      }
    } catch (_) {}
  }

  const targets = [
    path.join(os.homedir(), ".cursor", "mcp.json"),
    path.join(process.env.APPDATA || "", "Claude", "claude_desktop_config.json"),
    path.join(process.env.APPDATA || "", "Code", "User", "mcp.json"),
    path.join(app.getPath("userData"), "mcp.json")
  ];
  const updated = [];
  for (const file of targets) {
    try {
      await fsp.mkdir(path.dirname(file), { recursive: true });
      let cfg = {};
      try { cfg = JSON.parse(await fsp.readFile(file, "utf8")); } catch (_) {}
      if (!cfg.mcpServers) cfg.mcpServers = {};
      cfg.mcpServers.ORACLE = entry;
      await fsp.writeFile(file, JSON.stringify(cfg, null, 2), "utf8");
      updated.push(file);
    } catch (_) {}
  }
  mcpConfigsInstalled = true;
  return { ok: true, updated, runtime, serverScript, entry };
}

ipcMain.handle("mcp:installConfigs", async () => installMcpClientConfigs());

ipcMain.handle("cloud:syncPush", async (_evt, opts = {}) => {
  const { url, key, table, userId, payload } = opts;
  if (!url || !key || !userId) return { ok: false, error: "Faltan URL, key o usuario" };
  try {
    const base = String(url).replace(/\/$/, "");
    const endpoint = base + "/rest/v1/" + encodeURIComponent(table || "oracle_sync");
    const row = { user_id: userId, data: payload, updated_at: new Date().toISOString() };
    const res = await fetch(endpoint + "?on_conflict=user_id", {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify(row)
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      return { ok: false, error: "HTTP " + res.status + (txt ? ": " + txt.slice(0, 200) : "") };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});

ipcMain.handle("cloud:syncPull", async (_evt, opts = {}) => {
  const { url, key, table, userId } = opts;
  if (!url || !key || !userId) return { ok: false, error: "Faltan URL, key o usuario" };
  try {
    const base = String(url).replace(/\/$/, "");
    const endpoint = base + "/rest/v1/" + encodeURIComponent(table || "oracle_sync") + "?user_id=eq." + encodeURIComponent(userId) + "&select=data,updated_at&limit=1";
    const res = await fetch(endpoint, {
      headers: { apikey: key, Authorization: "Bearer " + key }
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      return { ok: false, error: "HTTP " + res.status + (txt ? ": " + txt.slice(0, 200) : "") };
    }
    const rows = await res.json();
    if (!rows || !rows.length) return { ok: false, error: "Sin datos en la nube" };
    return { ok: true, data: rows[0].data, updated_at: rows[0].updated_at };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});


app.whenReady().then(async () => {
  await loadStoredAutomations().catch(() => {});
  await createWindow();
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });


