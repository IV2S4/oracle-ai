/**
 * Pure desktop/exec helpers (no Electron). Used by main process + smoke tests.
 */

/**
 * Normalize child_process exec callback error into a stable result shape.
 * Important: never treat timeout (error.code often null/string) as exit 0.
 * @param {Error|null|undefined} error
 * @param {string} [stdout]
 * @param {string} [stderr]
 * @param {{stdout?:number,stderr?:number}} [limits]
 */
function summarizeExecError(error, stdout, stderr, limits = {}) {
  const outLim = limits.stdout || 20000;
  const errLim = limits.stderr || 20000;
  const timedOut = !!(error && (error.killed || /ETIMEDOUT|timed out/i.test(String(error.message || ""))));
  let code = 0;
  if (error) {
    if (typeof error.code === "number") code = error.code;
    else if (timedOut) code = 124;
    else code = 1;
  }
  let errText = String(stderr || "");
  if (timedOut) {
    const tip = "TIMEOUT: comando cancelado por tiempo limite";
    errText = errText ? (tip + "\n" + errText) : tip;
  } else if (error && error.message && !errText) {
    errText = String(error.message);
  }
  return {
    code,
    stdout: String(stdout || "").slice(0, outLim),
    stderr: errText.slice(0, errLim),
    timedOut,
    canceled: false,
    signal: (error && error.signal) || null
  };
}

/** Default / max timeouts for workspace unzip (Stop cancels via trackedExec). */
const UNZIP_TIMEOUT_MS = 120000;
const UNZIP_TIMEOUT_MAX_MS = 300000;
const UNZIP_TIMEOUT_MIN_MS = 1000;

/**
 * Clamp unzip timeout; falls back to UNZIP_TIMEOUT_MS when unset/invalid.
 * @param {unknown} value
 * @param {number} [fallbackMs]
 */
function clampUnzipTimeoutMs(value, fallbackMs = UNZIP_TIMEOUT_MS) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    const fb = Number(fallbackMs);
    return Number.isFinite(fb) && fb > 0
      ? Math.min(UNZIP_TIMEOUT_MAX_MS, Math.max(UNZIP_TIMEOUT_MIN_MS, Math.round(fb)))
      : UNZIP_TIMEOUT_MS;
  }
  return Math.min(UNZIP_TIMEOUT_MAX_MS, Math.max(UNZIP_TIMEOUT_MIN_MS, Math.round(n)));
}

/**
 * Build a platform shell command to extract a zip archive.
 * Paths must already be absolute and workspace-normalized by the caller.
 * @param {string} zipAbs
 * @param {string} outAbs
 * @param {NodeJS.Platform|string} [platform]
 */
function buildUnzipCommand(zipAbs, outAbs, platform = process.platform) {
  const zip = String(zipAbs || "");
  const out = String(outAbs || "");
  if (!zip || !out) throw new Error("NO_ZIP_PATH");
  if (String(platform || "") === "win32") {
    const z = zip.replace(/'/g, "''");
    const o = out.replace(/'/g, "''");
    return (
      "powershell -NoProfile -Command \"Expand-Archive -Force -Path '" +
      z +
      "' -DestinationPath '" +
      o +
      "'\""
    );
  }
  return "unzip -o " + JSON.stringify(zip) + " -d " + JSON.stringify(out);
}

/**
 * Shape trackedExec / summarizeExecError output for unzip IPC + MCP + agent.
 * @param {{code?:number|string,stdout?:string,stderr?:string,canceled?:boolean,timedOut?:boolean}|null|undefined} execResult
 * @param {{path?:string}} [extras]
 * @returns {{ok:boolean,code:number|string,path:string,stdout:string,stderr:string,canceled:boolean,timedOut:boolean,error:string}}
 */
function summarizeUnzipResult(execResult, extras = {}) {
  const r = execResult || {};
  const canceled = !!r.canceled;
  const timedOut = !canceled && !!r.timedOut;
  const exit = typeof r.code === "number" ? r.code : canceled ? 130 : timedOut ? 124 : 1;
  const ok = !canceled && !timedOut && exit === 0;
  let code = exit;
  let error = "";
  if (canceled) {
    code = "CANCELED";
    error = /CANCELED:/i.test(String(r.stderr || ""))
      ? String(r.stderr || "").split(/\r?\n/)[0]
      : "CANCELED: unzip aborted";
  } else if (timedOut) {
    code = "TIMEOUT";
    error = "TIMEOUT";
  } else if (!ok) {
    error = String(r.stderr || r.stdout || "UNZIP_FAILED").split(/\r?\n/)[0] || "UNZIP_FAILED";
  }
  return {
    ok,
    code,
    path: String((extras && extras.path) || ""),
    stdout: String(r.stdout || "").slice(0, 4000),
    stderr: String(r.stderr || "").slice(0, 4000),
    canceled,
    timedOut,
    error
  };
}

/**
 * Detect display/session type for screenshot guidance.
 * @param {NodeJS.ProcessEnv} [env]
 * @param {NodeJS.Platform|string} [platform]
 */
function detectDisplayServer(env = process.env, platform = process.platform) {
  const e = env || {};
  if (platform === "win32") {
    return { platform: "win32", sessionType: "windows", wayland: false, x11: false, display: "", waylandDisplay: "" };
  }
  if (platform === "darwin") {
    return { platform: "darwin", sessionType: "aqua", wayland: false, x11: false, display: "", waylandDisplay: "" };
  }
  const session = String(e.XDG_SESSION_TYPE || "").toLowerCase();
  const waylandDisplay = String(e.WAYLAND_DISPLAY || "");
  const xDisplay = String(e.DISPLAY || "");
  const wayland = session === "wayland" || (!!waylandDisplay && session !== "x11");
  const x11 = session === "x11" || (!!xDisplay && !wayland);
  return {
    platform: platform || "linux",
    sessionType: session || (wayland ? "wayland" : (x11 ? "x11" : "unknown")),
    wayland,
    x11,
    display: xDisplay,
    waylandDisplay
  };
}

function waylandScreenshotHint() {
  return [
    "Linux Wayland often blocks Electron desktopCapturer until screen-share is allowed.",
    "When the portal/prompt appears, allow ORACLE / Electron to share the screen.",
    "Install/enable xdg-desktop-portal + a backend (e.g. xdg-desktop-portal-gnome/kde/wlr).",
    "If Electron capture stays blank, ORACLE tries CLI fallbacks: grim (Wayland/wlroots), gnome-screenshot, KDE spectacle, flameshot, ImageMagick import, scrot, or maim.",
    "Workarounds: install grim/spectacle/flameshot/maim, log into an X11 session, or launch with ELECTRON_OZONE_PLATFORM_HINT=x11.",
    "PipeWire must be running for modern Wayland / portal capture."
  ].join(" ");
}

/** Known xdg-desktop-portal backends used for Wayland screen share. */
const WAYLAND_PORTAL_BACKENDS = [
  { id: "gnome", binary: "xdg-desktop-portal-gnome", label: "GNOME" },
  { id: "kde", binary: "xdg-desktop-portal-kde", label: "KDE" },
  { id: "wlr", binary: "xdg-desktop-portal-wlr", label: "wlroots" },
  { id: "hyprland", binary: "xdg-desktop-portal-hyprland", label: "Hyprland" },
  { id: "gtk", binary: "xdg-desktop-portal-gtk", label: "GTK" }
];

function listWaylandPortalBackendIds() {
  return WAYLAND_PORTAL_BACKENDS.map((b) => b.id);
}

/**
 * Normalize installed-binary / socket probes into a Wayland capture stack status.
 * Pure helper — inject probe results so it stays unit-testable without Electron.
 * @param {{
 *   wayland?: boolean,
 *   sessionType?: string,
 *   portal?: boolean,
 *   backends?: Record<string, boolean>|string[],
 *   pipewire?: boolean,
 *   pipewireSocket?: boolean,
 *   pipewireCli?: boolean
 * }} [probes]
 */
function summarizeWaylandCaptureStack(probes = {}) {
  const wayland = !!probes.wayland;
  const sessionType = String(probes.sessionType || (wayland ? "wayland" : "") || "unknown");
  if (!wayland) {
    return {
      applicable: false,
      ready: "n/a",
      portalInstalled: false,
      backendOk: false,
      backendsFound: [],
      pipewireOk: false,
      missing: [],
      summary: sessionType === "x11" ? "X11 session (portal stack N/A)" : "Not a Wayland session",
      hint: "",
      chips: [],
      sessionType
    };
  }

  const portalInstalled = !!probes.portal;
  const backendMap = {};
  if (Array.isArray(probes.backends)) {
    for (const id of probes.backends) {
      if (id) backendMap[String(id)] = true;
    }
  } else if (probes.backends && typeof probes.backends === "object") {
    for (const [k, v] of Object.entries(probes.backends)) {
      if (v) backendMap[String(k)] = true;
    }
  }
  const backendsFound = WAYLAND_PORTAL_BACKENDS
    .filter((b) => backendMap[b.id] || backendMap[b.binary])
    .map((b) => b.id);
  const backendOk = backendsFound.length > 0;
  const pipewireOk = !!(probes.pipewire || probes.pipewireSocket || probes.pipewireCli);

  const missing = [];
  if (!portalInstalled) missing.push("xdg-desktop-portal");
  if (!backendOk) missing.push("portal-backend");
  if (!pipewireOk) missing.push("pipewire");

  let ready = "ok";
  if (missing.length === 3) ready = "missing";
  else if (missing.length > 0) ready = "partial";

  const backendLabels = backendsFound.map((id) => {
    const hit = WAYLAND_PORTAL_BACKENDS.find((b) => b.id === id);
    return hit ? hit.label : id;
  });

  const chips = [
    { id: "portal", label: "xdg-desktop-portal", ok: portalInstalled },
    {
      id: "backend",
      label: backendOk ? ("backend: " + backendLabels.join(", ")) : "portal backend",
      ok: backendOk
    },
    { id: "pipewire", label: "PipeWire", ok: pipewireOk }
  ];

  let summary = "";
  if (ready === "ok") {
    summary = "Wayland capture stack ready (" + backendLabels.join(", ") + " + PipeWire)";
  } else if (ready === "partial") {
    summary = "Wayland capture incomplete — missing " + missing.join(", ");
  } else {
    summary = "Wayland capture stack missing (portal + backend + PipeWire)";
  }

  const hintParts = [];
  if (!portalInstalled) {
    hintParts.push("Install xdg-desktop-portal.");
  }
  if (!backendOk) {
    hintParts.push(
      "Install a portal backend matching your desktop (xdg-desktop-portal-gnome, -kde, -wlr, -hyprland, or -gtk)."
    );
  }
  if (!pipewireOk) {
    hintParts.push("Start PipeWire (pipewire / pipewire-pulse) so the portal can share the screen.");
  }
  if (ready === "ok") {
    hintParts.push(
      "When the portal prompt appears, allow ORACLE / Electron to share the screen. CLI fallbacks still apply if capture stays blank."
    );
  }

  return {
    applicable: true,
    ready,
    portalInstalled,
    backendOk,
    backendsFound,
    pipewireOk,
    missing,
    summary,
    hint: hintParts.join(" "),
    chips,
    sessionType
  };
}

/**
 * One-line note for Settings / agent prompts from a stack summary.
 * @param {ReturnType<typeof summarizeWaylandCaptureStack>|null|undefined} stack
 */
function formatWaylandCaptureStackNote(stack) {
  if (!stack || !stack.applicable) return "";
  const base = String(stack.summary || "").trim();
  const extra = String(stack.hint || "").trim();
  if (!base) return extra;
  if (!extra || readyLooksOk(stack.ready)) return base;
  return base + ". " + extra;
}

function readyLooksOk(ready) {
  return String(ready || "") === "ok";
}

/** Deep-link into macOS Privacy → Screen Recording (works on modern System Settings). */
const MACOS_SCREEN_RECORDING_SETTINGS_URL =
  "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture";

/** Deep-link into macOS Privacy → Accessibility (required for mouse/keyboard UI automation). */
const MACOS_ACCESSIBILITY_SETTINGS_URL =
  "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility";

function macosScreenRecordingSettingsUrl() {
  return MACOS_SCREEN_RECORDING_SETTINGS_URL;
}

function macosAccessibilitySettingsUrl() {
  return MACOS_ACCESSIBILITY_SETTINGS_URL;
}

function macosScreenshotHint() {
  return [
    "macOS may block Electron desktopCapturer until Screen Recording is allowed for ORACLE / Electron.",
    "Open System Settings → Privacy & Security → Screen Recording, enable ORACLE (or Electron / Cursor), then quit and relaunch the app.",
    "ORACLE can open that pane via desktopAction openUrl with " + MACOS_SCREEN_RECORDING_SETTINGS_URL + ".",
    "If Electron capture stays blank or returns no sources, ORACLE tries the built-in screencapture CLI fallback (-x -t png).",
    "screencapture also needs Screen Recording permission; grant it and retry."
  ].join(" ");
}

function macosAccessibilityHint() {
  return [
    "macOS mouse/keyboard desktopAction (moveMouse/click/typeText/hotkey) requires Accessibility permission for ORACLE / Electron.",
    "Open System Settings → Privacy & Security → Accessibility, enable ORACLE (or Electron), then quit and relaunch the app.",
    "ORACLE can open that pane via desktopAction openAccessibilitySettings or openUrl with " + MACOS_ACCESSIBILITY_SETTINGS_URL + ".",
    "Automation uses osascript (JXA CGEvent for mouse; System Events for typing/hotkeys)."
  ].join(" ");
}

/** Key codes for AppleScript `key code` (US layout; special keys only). */
const MACOS_HOTKEY_KEYCODES = {
  ENTER: 36,
  RETURN: 36,
  TAB: 48,
  ESC: 53,
  ESCAPE: 53,
  DELETE: 51,
  BACKSPACE: 51,
  SPACE: 49,
  UP: 126,
  DOWN: 125,
  LEFT: 123,
  RIGHT: 124,
  F1: 122,
  F2: 120,
  F3: 99,
  F4: 118,
  F5: 96,
  F6: 97,
  F7: 98,
  F8: 100,
  F9: 101,
  F10: 109,
  F11: 103,
  F12: 111
};

/**
 * Escape a JS/AppleScript string for AppleScript double-quoted literals.
 * @param {unknown} value
 */
function applescriptStringLiteral(value) {
  return '"' + String(value == null ? "" : value).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
}

/**
 * Build `osascript` argv-safe shell command (JSON-quoted -e body).
 * @param {string} script
 * @param {"AppleScript"|"JavaScript"|"JXA"} [language]
 */
function buildMacosOsascriptCommand(script, language = "AppleScript") {
  const body = String(script || "");
  const lang = String(language || "AppleScript");
  if (/^javascript$|^jxa$/i.test(lang)) {
    return "osascript -l JavaScript -e " + JSON.stringify(body);
  }
  return "osascript -e " + JSON.stringify(body);
}

/**
 * JXA (Cocoa CGEvent) mouse move / optional left-click.
 * Quartz Y is flipped vs top-left screenshot / Electron coords.
 * @param {"moveMouse"|"click"} action
 * @param {unknown} x
 * @param {unknown} y
 */
function buildMacosMouseJxaScript(action, x, y) {
  const xi = Math.max(0, Math.round(Number(x) || 0));
  const yi = Math.max(0, Math.round(Number(y) || 0));
  const doClick = String(action || "") === "click";
  return [
    "ObjC.import('Cocoa');",
    "var x = " + xi + ";",
    "var y = " + yi + ";",
    "var displayH = $.CGDisplayPixelsHigh($.CGMainDisplayID());",
    "var pt = $.CGPointMake(x, displayH - y);",
    "var move = $.CGEventCreateMouseEvent(null, $.kCGEventMouseMoved, pt, $.kCGMouseButtonLeft);",
    "$.CGEventPost($.kCGHIDEventTap, move);",
    doClick
      ? [
          "var down = $.CGEventCreateMouseEvent(null, $.kCGEventLeftMouseDown, pt, $.kCGMouseButtonLeft);",
          "var up = $.CGEventCreateMouseEvent(null, $.kCGEventLeftMouseUp, pt, $.kCGMouseButtonLeft);",
          "$.CGEventPost($.kCGHIDEventTap, down);",
          "delay(0.05);",
          "$.CGEventPost($.kCGHIDEventTap, up);"
        ].join("\n")
      : ""
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * AppleScript System Events typing (newlines → key code 36). Caps at 4000 chars.
 * @param {unknown} text
 */
function buildMacosTypeTextScript(text) {
  const t = String(text == null ? "" : text).slice(0, 4000);
  const parts = t.split(/\r\n|\n|\r/);
  const lines = ['tell application "System Events"'];
  for (let i = 0; i < parts.length; i += 1) {
    if (parts[i]) lines.push("  keystroke " + applescriptStringLiteral(parts[i]));
    if (i < parts.length - 1) lines.push("  key code 36");
  }
  if (parts.length === 1 && !parts[0]) {
    // empty text — no-op keystroke block still valid
  }
  lines.push("end tell");
  return lines.join("\n");
}

/**
 * Parse Windows SendKeys-ish (`^s`, `%{F4}`) or mac-friendly (`cmd+s`, `command+shift+s`) hotkeys.
 * @param {unknown} keys
 * @returns {{modifiers:{command:boolean,control:boolean,option:boolean,shift:boolean},key:string,raw:string}|{error:string,raw:string}}
 */
function parseDesktopHotkeyKeys(keys) {
  const raw = String(keys == null ? "" : keys).trim();
  if (!raw) return { error: "NO_KEYS", raw };
  const modifiers = { command: false, control: false, option: false, shift: false };
  let s = raw;

  // Wordy "cmd+shift+s" / "ctrl+alt+delete"
  if (/(?:cmd|command|meta|win|ctrl|control|alt|option|opt|shift)\+/i.test(s)) {
    const chunks = s.split("+").map((x) => x.trim()).filter(Boolean);
    let key = "";
    for (const c of chunks) {
      const low = c.toLowerCase();
      if (low === "cmd" || low === "command" || low === "meta" || low === "win") modifiers.command = true;
      else if (low === "ctrl" || low === "control") modifiers.control = true;
      else if (low === "alt" || low === "option" || low === "opt") modifiers.option = true;
      else if (low === "shift") modifiers.shift = true;
      else key = c;
    }
    if (!key) return { error: "BAD_KEYS", raw };
    return { modifiers, key, raw };
  }

  // SendKeys prefixes: ^ control, % option, + shift, #/@ command
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === "^") {
      modifiers.control = true;
      i += 1;
      continue;
    }
    if (ch === "%") {
      modifiers.option = true;
      i += 1;
      continue;
    }
    if (ch === "+") {
      modifiers.shift = true;
      i += 1;
      continue;
    }
    if (ch === "#" || ch === "@") {
      modifiers.command = true;
      i += 1;
      continue;
    }
    break;
  }
  const rest = s.slice(i);
  if (!rest) return { error: "BAD_KEYS", raw };
  const brace = rest.match(/^\{([A-Za-z0-9]+)\}$/);
  if (brace) return { modifiers, key: brace[1], raw };
  if (rest.length === 1 || /^f\d{1,2}$/i.test(rest)) return { modifiers, key: rest, raw };
  return { error: "BAD_KEYS", raw };
}

/**
 * Build AppleScript for a parsed/raw hotkey. Returns `{ script, parsed }` or `{ error }`.
 * @param {unknown} keys
 */
function buildMacosHotkeyScript(keys) {
  const parsed = parseDesktopHotkeyKeys(keys);
  if (parsed.error) return { error: parsed.error, parsed, script: "" };
  const mods = [];
  if (parsed.modifiers.command) mods.push("command down");
  if (parsed.modifiers.control) mods.push("control down");
  if (parsed.modifiers.option) mods.push("option down");
  if (parsed.modifiers.shift) mods.push("shift down");
  const using = mods.length ? " using {" + mods.join(", ") + "}" : "";
  const keyName = String(parsed.key || "");
  const code = MACOS_HOTKEY_KEYCODES[keyName.toUpperCase()];
  let stroke;
  if (typeof code === "number") {
    stroke = "  key code " + code + using;
  } else if (keyName.length === 1) {
    stroke = "  keystroke " + applescriptStringLiteral(keyName.toLowerCase()) + using;
  } else {
    return { error: "BAD_KEYS", parsed, script: "" };
  }
  return {
    script: ['tell application "System Events"', stroke, "end tell"].join("\n"),
    parsed
  };
}

/**
 * @param {unknown} message
 */
function isMacosAccessibilityDeniedMessage(message) {
  const m = String(message || "");
  return /not allowed assistive access|assistive access|not trusted to control|not authorized to send apple events|accessibility/i.test(
    m
  );
}

/**
 * Structured failure when macOS TCC blocks UI automation.
 * @param {unknown} [detail]
 */
function describeMacosAccessibilityDenied(detail) {
  const extra = String(detail || "").trim();
  return {
    ok: false,
    error:
      "MACOS_ACCESSIBILITY_DENIED: " +
      macosAccessibilityHint() +
      (extra ? " | detail: " + extra.slice(0, 400) : ""),
    code: "MACOS_ACCESSIBILITY_DENIED",
    accessibilitySettingsUrl: macosAccessibilitySettingsUrl(),
    hint: "Open Accessibility settings with desktopAction openAccessibilitySettings, enable ORACLE/Electron, quit and relaunch, then retry."
  };
}

/**
 * Shape trackedExec/osascript result for macOS desktop UI actions.
 * @param {{code?:number,stdout?:string,stderr?:string,timedOut?:boolean,canceled?:boolean}|null|undefined} result
 * @param {Record<string, unknown>} [meta]
 */
function summarizeMacosDesktopUiResult(result, meta = {}) {
  const r = result || {};
  const base = Object.assign({}, meta || {});
  if (r.canceled) {
    return Object.assign(base, {
      ok: false,
      canceled: true,
      timedOut: false,
      code: "CANCELED",
      error: "CANCELED: macOS desktop UI aborted"
    });
  }
  if (r.timedOut || r.code === 124) {
    return Object.assign(base, {
      ok: false,
      canceled: false,
      timedOut: true,
      code: "TIMEOUT",
      error: "TIMEOUT: macOS desktop UI timed out"
    });
  }
  const errText = String(r.stderr || r.stdout || "").trim();
  if (r.code && r.code !== 0) {
    if (isMacosAccessibilityDeniedMessage(errText) || isMacosAccessibilityDeniedMessage(r.stderr)) {
      return Object.assign(base, describeMacosAccessibilityDenied(errText || r.stderr));
    }
    return Object.assign(base, {
      ok: false,
      code: "MACOS_UI_FAILED",
      error: errText || "MACOS_UI_FAILED: osascript exited " + r.code,
      stderr: String(r.stderr || "").slice(0, 2000)
    });
  }
  return Object.assign(base, { ok: true, code: 0 });
}

/**
 * Allow http(s) plus macOS Screen Recording / Accessibility privacy deep-links only.
 * Rejects arbitrary custom schemes to keep shell.openExternal safe.
 * @param {string} url
 */
function isSafeDesktopExternalUrl(url) {
  const u = String(url || "").trim();
  if (!u) return false;
  if (/^https?:\/\//i.test(u)) return true;
  const lower = u.toLowerCase();
  if (lower === MACOS_SCREEN_RECORDING_SETTINGS_URL.toLowerCase()) return true;
  if (lower === MACOS_ACCESSIBILITY_SETTINGS_URL.toLowerCase()) return true;
  // Accept Privacy_ScreenCapture / Privacy_Accessibility under preference.security or Settings extension ids
  if (
    /^x-apple\.systempreferences:/i.test(u) &&
    /privacy_(screencapture|accessibility)/i.test(u) &&
    !/[\s"'<>]/.test(u)
  ) {
    return true;
  }
  return false;
}

/**
 * Platform-aware Accessibility / UI-automation permission guidance for Settings / envInfo / agent.
 * @param {NodeJS.ProcessEnv} [env]
 * @param {NodeJS.Platform|string} [platform]
 * @returns {{kind:string,title:string,hint:string,settingsUrl:string,canOpenSettings:boolean,platform:string}}
 */
function describeAccessibilityPermissionGuidance(env = process.env, platform = process.platform) {
  const display = detectDisplayServer(env, platform);
  if (display.platform === "darwin") {
    return {
      kind: "macos-accessibility",
      title: "macOS Accessibility",
      hint: macosAccessibilityHint(),
      settingsUrl: macosAccessibilitySettingsUrl(),
      canOpenSettings: true,
      platform: display.platform
    };
  }
  if (display.platform === "win32") {
    return {
      kind: "windows-ui",
      title: "Windows UI automation",
      hint: "Mouse/keyboard desktopAction uses Windows UI Automation / SendKeys; no Accessibility TCC pane.",
      settingsUrl: "",
      canOpenSettings: false,
      platform: display.platform
    };
  }
  return {
    kind: "none",
    title: "Accessibility permissions",
    hint: "Mouse/keyboard desktopAction is available on Windows and macOS (macOS needs Accessibility). Linux has no UI automation yet.",
    settingsUrl: "",
    canOpenSettings: false,
    platform: display.platform
  };
}

/**
 * Shape DESKTOP_UI_UNSUPPORTED for platforms without mouse/keyboard automation.
 * Linux: hard unsupported. Darwin stub keeps Accessibility URL if osascript path is unavailable.
 * @param {NodeJS.Platform|string} [platform]
 * @returns {{ok:false,error:string,code:string,accessibilitySettingsUrl?:string,hint?:string}}
 */
function describeDesktopUiUnsupported(platform = process.platform) {
  const plat = String(platform || process.platform || "");
  if (plat === "darwin") {
    return {
      ok: false,
      error:
        "DESKTOP_UI_UNSUPPORTED: macOS mouse/keyboard needs osascript + Accessibility. " +
        macosAccessibilityHint(),
      code: "DESKTOP_UI_UNSUPPORTED",
      accessibilitySettingsUrl: macosAccessibilitySettingsUrl(),
      hint: "Grant Accessibility via openAccessibilitySettings, relaunch, then retry moveMouse/click/typeText/hotkey."
    };
  }
  return {
    ok: false,
    error:
      "DESKTOP_UI_UNSUPPORTED: mouse/keyboard automation is Windows/macOS only. Use openPath, openUrl, wait, or screenshot on " +
      plat +
      ".",
    code: "DESKTOP_UI_UNSUPPORTED"
  };
}

/**
 * Platform-aware screenshot permission guidance for Settings / envInfo / agent.
 * @param {NodeJS.ProcessEnv} [env]
 * @param {NodeJS.Platform|string} [platform]
 * @param {{waylandStack?: ReturnType<typeof summarizeWaylandCaptureStack>|null}} [extras]
 * @returns {{kind:string,title:string,hint:string,settingsUrl:string,canOpenSettings:boolean,platform:string,sessionType:string,waylandStack:object|null}}
 */
function describeScreenshotPermissionGuidance(env = process.env, platform = process.platform, extras = {}) {
  const display = detectDisplayServer(env, platform);
  if (display.platform === "darwin") {
    return {
      kind: "macos-screen-recording",
      title: "macOS Screen Recording",
      hint: macosScreenshotHint(),
      settingsUrl: macosScreenRecordingSettingsUrl(),
      canOpenSettings: true,
      platform: display.platform,
      sessionType: display.sessionType,
      waylandStack: null
    };
  }
  if (display.wayland) {
    const stack = extras && extras.waylandStack ? extras.waylandStack : null;
    const stackNote = formatWaylandCaptureStackNote(stack);
    const hint = stackNote
      ? (waylandScreenshotHint() + " Stack: " + stackNote)
      : waylandScreenshotHint();
    return {
      kind: "wayland-portal",
      title: "Linux Wayland screen share",
      hint,
      settingsUrl: "",
      canOpenSettings: false,
      platform: display.platform,
      sessionType: display.sessionType,
      waylandStack: stack
    };
  }
  return {
    kind: display.x11 ? "x11" : "none",
    title: display.x11 ? "X11 display" : "Screenshot permissions",
    hint: display.x11
      ? "X11 sessions usually allow Electron desktopCapturer; CLI fallbacks (gnome-screenshot / import / maim / spectacle / flameshot / scrot) are used if capture fails."
      : "",
    settingsUrl: "",
    canOpenSettings: false,
    platform: display.platform,
    sessionType: display.sessionType,
    waylandStack: null
  };
}

/**
 * Build execFile bin/args for macOS screencapture writing PNG to outPath.
 * @param {string} outPath
 * @param {string} [bin]
 * @returns {{bin:string,args:string[],tool:string}|null}
 */
function buildMacosScreenshotArgs(outPath, bin = "screencapture") {
  const out = String(outPath || "");
  if (!out) return null;
  return {
    tool: "screencapture",
    bin: String(bin || "screencapture"),
    // -x: no shutter sound; -t png: force PNG; path = interactive-less full-screen dump
    args: ["-x", "-t", "png", out]
  };
}

/** Preferred Linux screenshot CLIs (Wayland vs X11 / unknown). */
const LINUX_SCREENSHOT_CLI_ORDER_WAYLAND = [
  "grim",
  "gnome-screenshot",
  "spectacle",
  "flameshot",
  "import",
  "scrot",
  "maim"
];
const LINUX_SCREENSHOT_CLI_ORDER_X11 = [
  "gnome-screenshot",
  "import",
  "maim",
  "spectacle",
  "flameshot",
  "scrot",
  "grim"
];

/**
 * Choose a Linux screenshot CLI based on installed binaries + session type.
 * Wayland prefers grim; X11 prefers gnome-screenshot / ImageMagick import / maim;
 * spectacle (KDE), flameshot, and scrot cover more distros when primaries are missing.
 * @param {Record<string, boolean|string>} [available]
 * @param {{wayland?:boolean,x11?:boolean,sessionType?:string}|null} [displayServer]
 * @returns {"grim"|"gnome-screenshot"|"spectacle"|"flameshot"|"import"|"scrot"|"maim"|null}
 */
function pickLinuxScreenshotCli(available = {}, displayServer = null) {
  const has = (name) => !!(available && available[name]);
  const wayland = !!(displayServer && displayServer.wayland);
  const order = wayland ? LINUX_SCREENSHOT_CLI_ORDER_WAYLAND : LINUX_SCREENSHOT_CLI_ORDER_X11;
  for (let i = 0; i < order.length; i++) {
    if (has(order[i])) return order[i];
  }
  return null;
}

/**
 * Build execFile bin/args for a Linux screenshot CLI writing PNG to outPath.
 * @param {string} tool
 * @param {string} outPath
 * @returns {{bin:string,args:string[],tool:string}|null}
 */
function buildLinuxScreenshotArgs(tool, outPath) {
  const out = String(outPath || "");
  if (!out) return null;
  switch (String(tool || "")) {
    case "grim":
      return { tool: "grim", bin: "grim", args: [out] };
    case "gnome-screenshot":
      return { tool: "gnome-screenshot", bin: "gnome-screenshot", args: ["-f", out] };
    case "spectacle":
      // KDE Spectacle: background fullscreen capture, no notification GUI
      return { tool: "spectacle", bin: "spectacle", args: ["-b", "-n", "-o", out] };
    case "flameshot":
      // Non-interactive full-screen capture to path (works with portal on many Wayland setups)
      return { tool: "flameshot", bin: "flameshot", args: ["full", "-p", out] };
    case "import":
      // ImageMagick X11 root window grab
      return { tool: "import", bin: "import", args: ["-window", "root", out] };
    case "scrot":
      // Classic X11 scrot (may fail on pure Wayland; still useful as last resort)
      return { tool: "scrot", bin: "scrot", args: [out] };
    case "maim":
      // X11 maim fullscreen grab (usually fails on pure Wayland; last resort there)
      return { tool: "maim", bin: "maim", args: [out] };
    default:
      return null;
  }
}

/**
 * Heuristic: captured PNG file should be larger than a tiny empty/placeholder image.
 * @param {number} byteLength
 * @param {number} [minBytes]
 */
function pngFileLooksCaptureWorthy(byteLength, minBytes = 800) {
  const n = Number(byteLength);
  if (!Number.isFinite(n) || n <= 0) return false;
  return n >= (Number(minBytes) || 800);
}

/**
 * Build a typed screenshot error with Wayland/session hints.
 * @param {string} code
 * @param {string} [detail]
 * @param {NodeJS.ProcessEnv} [env]
 * @param {NodeJS.Platform|string} [platform]
 * @param {{waylandStack?: ReturnType<typeof summarizeWaylandCaptureStack>|null}} [extras]
 */
function enrichScreenshotError(code, detail, env = process.env, platform = process.platform, extras = {}) {
  const display = detectDisplayServer(env, platform);
  const parts = [String(code || "SCREENSHOT_FAILED")];
  if (detail) parts.push(String(detail));
  parts.push("session=" + (display.sessionType || "unknown"));
  let waylandStack = null;
  if (display.wayland) {
    waylandStack = extras && extras.waylandStack
      ? extras.waylandStack
      : null;
    const stackNote = formatWaylandCaptureStackNote(waylandStack);
    parts.push("WAYLAND_SCREEN_CAPTURE: " + waylandScreenshotHint() + (stackNote ? (" Stack: " + stackNote) : ""));
  } else if (display.platform === "darwin") {
    parts.push("MACOS_SCREEN_CAPTURE: " + macosScreenshotHint());
  } else if (display.platform === "linux" && !display.x11 && !display.wayland) {
    parts.push("HINT: could not detect X11/Wayland (check DISPLAY / WAYLAND_DISPLAY / XDG_SESSION_TYPE).");
  }
  const err = new Error(parts.join(" | "));
  err.code = String(code || "SCREENSHOT_FAILED");
  err.displayServer = display;
  if (waylandStack) err.waylandStack = waylandStack;
  return err;
}

/**
 * Strip WAYLAND/MACOS enrichment suffixes so the toast can show a short core + i18n hint.
 * @param {string|Error|null|undefined} err
 */
function extractScreenshotErrorCore(err) {
  const msg = String(err && err.message ? err.message : err || "SCREENSHOT_FAILED");
  const markers = [" | WAYLAND_SCREEN_CAPTURE:", " | MACOS_SCREEN_CAPTURE:"];
  for (const marker of markers) {
    const idx = msg.indexOf(marker);
    if (idx >= 0) {
      const core = msg.slice(0, idx).trim();
      return core || msg;
    }
  }
  return msg;
}

/**
 * Pull "Stack: …" from an enriched Wayland screenshot error message.
 * @param {string|Error|null|undefined} err
 */
function extractEmbeddedWaylandStackNote(err) {
  const msg = String(err && err.message ? err.message : err || "");
  const waylandIdx = msg.search(/WAYLAND_SCREEN_CAPTURE:/i);
  const region = waylandIdx >= 0 ? msg.slice(waylandIdx) : msg;
  const m = region.match(/\bStack:\s*([^|]+)/i);
  return m && m[1] ? String(m[1]).trim() : "";
}

/**
 * Resolve a one-line portal/PipeWire note for workspace + agent screenshot failure UX.
 * Prefers: embedded Stack: in the error → live stack object → summary string.
 * @param {string|Error|null|undefined} err
 * @param {{
 *   waylandStack?: ReturnType<typeof summarizeWaylandCaptureStack>|null,
 *   stack?: ReturnType<typeof summarizeWaylandCaptureStack>|null,
 *   envInfo?: {waylandCapture?: object, waylandCaptureSummary?: string}|null,
 *   waylandCaptureSummary?: string
 * }} [extras]
 */
function resolveScreenshotWaylandStackNote(err, extras = {}) {
  const embedded = extractEmbeddedWaylandStackNote(err);
  if (embedded) return embedded;

  const stack = (extras && (extras.waylandStack || extras.stack))
    || (extras && extras.envInfo && extras.envInfo.waylandCapture)
    || (err && err.waylandStack)
    || null;
  const fromStack = formatWaylandCaptureStackNote(stack);
  if (fromStack) return fromStack;

  const summary = (extras && extras.waylandCaptureSummary)
    || (extras && extras.envInfo && extras.envInfo.waylandCaptureSummary)
    || (stack && stack.summary)
    || "";
  return String(summary || "").trim();
}

/**
 * True when workspace/agent UX should offer a Wayland portal/PipeWire recheck.
 * Accepts toast kind strings or toast/offer objects with `.kind`.
 * @param {string|{kind?:string,offerRecheck?:boolean}|null|undefined} info
 */
function shouldOfferWaylandPortalRecheck(info) {
  if (!info) return false;
  if (typeof info === "string") return info === "wayland";
  if (info.offerRecheck === true) return true;
  return String(info.kind || "") === "wayland";
}

/**
 * Sticky workspace offer after a Wayland screenshot failure (recheck + retry).
 * @param {{kind?:string,stackNote?:string,offerRecheck?:boolean}|null|undefined} toastInfo
 * @returns {{kind:'wayland',stackNote:string,offerRecheck:true}|null}
 */
function nextShotFailOffer(toastInfo) {
  if (!shouldOfferWaylandPortalRecheck(toastInfo)) return null;
  return {
    kind: "wayland",
    stackNote: String((toastInfo && toastInfo.stackNote) || ""),
    offerRecheck: true
  };
}

/**
 * Labels + visibility for the workspace status-line portal actions.
 * @param {{kind?:string,stackNote?:string,offerRecheck?:boolean}|null|undefined} offer
 * @param {{recheckLabel?:string,retryLabel?:string}} [labels]
 * @returns {{show:boolean,kind:string,recheckLabel:string,retryLabel:string,stackNote:string}}
 */
function describeWorkspaceShotFailActions(offer, labels = {}) {
  if (!shouldOfferWaylandPortalRecheck(offer)) {
    return { show: false, kind: "", recheckLabel: "", retryLabel: "", stackNote: "" };
  }
  return {
    show: true,
    kind: "wayland",
    recheckLabel: String((labels && labels.recheckLabel) || "Recheck portal / PipeWire"),
    retryLabel: String((labels && labels.retryLabel) || "Capture screen"),
    stackNote: String((offer && offer.stackNote) || "")
  };
}

/**
 * Refresh sticky offer stackNote from live envInfo / waylandCapture after a portal recheck.
 * @param {{kind?:string,stackNote?:string,offerRecheck?:boolean}|null|undefined} offer
 * @param {{waylandCapture?:object,waylandCaptureSummary?:string}|null|undefined} envInfo
 * @returns {{kind:'wayland',stackNote:string,offerRecheck:true}|null}
 */
function refreshShotFailOfferFromEnv(offer, envInfo) {
  if (!shouldOfferWaylandPortalRecheck(offer)) return null;
  const note = resolveScreenshotWaylandStackNote("", {
    envInfo: envInfo || null,
    waylandStack: envInfo && envInfo.waylandCapture,
    waylandCaptureSummary: envInfo && envInfo.waylandCaptureSummary
  });
  return nextShotFailOffer({
    kind: "wayland",
    stackNote: note || (offer && offer.stackNote) || "",
    offerRecheck: true
  });
}

/**
 * Next sticky shotFailOffer when workspace status changes.
 * Unrelated status overwrites clear the offer unless keep/shotFailOffer is set.
 * @param {{kind?:string,stackNote?:string,offerRecheck?:boolean}|null|undefined} currentOffer
 * @param {{
 *   keepShotFailOffer?: boolean,
 *   clearShotFailOffer?: boolean,
 *   shotFailOffer?: {kind?:string,stackNote?:string,offerRecheck?:boolean}|null
 * }} [opts]
 * @returns {{kind:'wayland',stackNote:string,offerRecheck:true}|null}
 */
function nextWorkspaceShotFailOffer(currentOffer, opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
  if (o.clearShotFailOffer === true) return null;
  if (Object.prototype.hasOwnProperty.call(o, "shotFailOffer")) {
    return shouldOfferWaylandPortalRecheck(o.shotFailOffer)
      ? nextShotFailOffer(o.shotFailOffer)
      : null;
  }
  if (o.keepShotFailOffer === true) {
    return shouldOfferWaylandPortalRecheck(currentOffer)
      ? nextShotFailOffer(currentOffer)
      : null;
  }
  return null;
}

/**
 * Pure reducer for workspace status text + sticky Wayland fail offer.
 * Default: any status write clears sticky Recheck/Capture actions.
 * @param {{kind?:string,stackNote?:string,offerRecheck?:boolean}|null|undefined} currentOffer
 * @param {string|null|undefined} status
 * @param {{
 *   keepShotFailOffer?: boolean,
 *   clearShotFailOffer?: boolean,
 *   shotFailOffer?: {kind?:string,stackNote?:string,offerRecheck?:boolean}|null
 * }} [opts]
 * @returns {{status:string, shotFailOffer:{kind:'wayland',stackNote:string,offerRecheck:true}|null}}
 */
function resolveWorkspaceStatusUpdate(currentOffer, status, opts = {}) {
  return {
    status: status == null ? "" : String(status),
    shotFailOffer: nextWorkspaceShotFailOffer(currentOffer, opts)
  };
}

/**
 * Build workspace/agent toast text for screenshot failures.
 * Hints are UI-supplied (i18n); defaults fall back to English helper strings.
 * @param {string|Error|null|undefined} err
 * @param {{
 *   waylandHint?: string,
 *   macosHint?: string,
 *   waylandStack?: object|null,
 *   stack?: object|null,
 *   envInfo?: object|null,
 *   waylandCaptureSummary?: string
 * }} [extras]
 * @returns {{core:string, kind:'macos'|'wayland'|'other', stackNote:string, toast:string, offerRecheck:boolean}}
 */
function describeScreenshotFailureToast(err, extras = {}) {
  const raw = String(err && err.message ? err.message : err || "SCREENSHOT_FAILED");
  const core = extractScreenshotErrorCore(raw);
  if (/MACOS_SCREEN_CAPTURE|MACOS_CLI_/i.test(raw)) {
    const hint = String((extras && extras.macosHint) || macosScreenshotHint());
    return { core, kind: "macos", stackNote: "", toast: core + " — " + hint, offerRecheck: false };
  }
  if (/WAYLAND_SCREEN_CAPTURE|BLANK_SCREEN|NO_SCREEN_SOURCE|DESKTOP_CAPTURER_FAILED|LINUX_CLI_/i.test(raw)) {
    const hint = String((extras && extras.waylandHint) || waylandScreenshotHint());
    const stackNote = resolveScreenshotWaylandStackNote(raw, Object.assign({}, extras, {
      waylandStack: (extras && extras.waylandStack) || (err && err.waylandStack) || null
    }));
    const toast = stackNote
      ? (core + " — " + hint + " · Stack: " + stackNote)
      : (core + " — " + hint);
    return { core, kind: "wayland", stackNote, toast, offerRecheck: true };
  }
  return { core: raw, kind: "other", stackNote: "", toast: raw, offerRecheck: false };
}

/**
 * Shape a safe IPC/MCP screenshot failure payload (no throw required).
 * @param {Error|string|null|undefined} err
 * @param {{waylandStack?: object|null}} [extras]
 */
function summarizeScreenshotFailure(err, extras = {}) {
  const message = String(err && err.message ? err.message : err || "SCREENSHOT_FAILED");
  const code = String((err && err.code) || "SCREENSHOT_FAILED");
  const waylandStack = (extras && extras.waylandStack)
    || (err && err.waylandStack)
    || null;
  const displayServer = (err && err.displayServer) || null;
  const toast = describeScreenshotFailureToast(err, { waylandStack });
  return {
    ok: false,
    error: message,
    code,
    waylandStack: waylandStack && typeof waylandStack === "object" ? waylandStack : null,
    displayServer,
    stackNote: toast.stackNote || "",
    kind: toast.kind,
    offerRecheck: !!toast.offerRecheck
  };
}

/**
 * Heuristic: mostly-black / empty BGRA bitmap buffer (Electron nativeImage.toBitmap()).
 * @param {Buffer|Uint8Array|null|undefined} bitmap
 */
function bitmapBufferLooksBlank(bitmap) {
  if (!bitmap || !bitmap.length) return true;
  const step = Math.max(16, Math.floor(bitmap.length / 6000) * 4) || 16;
  let lit = 0;
  for (let i = 0; i + 3 < bitmap.length; i += step) {
    const b = bitmap[i];
    const g = bitmap[i + 1];
    const r = bitmap[i + 2];
    const a = bitmap[i + 3];
    if (a > 10 && (r > 12 || g > 12 || b > 12)) {
      lit += 1;
      if (lit > 4) return false;
    }
  }
  return lit <= 4;
}

/**
 * Detect empty/black Electron NativeImage thumbnails (common Wayland deny case).
 * Accepts any duck-typed object with isEmpty/getSize/toBitmap.
 * @param {{isEmpty?:Function,getSize?:Function,toBitmap?:Function}|null|undefined} nativeImage
 */
function thumbnailLooksBlank(nativeImage) {
  if (!nativeImage) return true;
  try {
    if (typeof nativeImage.isEmpty === "function" && nativeImage.isEmpty()) return true;
  } catch (_) {}
  let size = { width: 0, height: 0 };
  try { size = nativeImage.getSize() || size; } catch (_) {}
  if (!size.width || !size.height || size.width < 2 || size.height < 2) return true;
  try {
    if (typeof nativeImage.toBitmap !== "function") return false;
    return bitmapBufferLooksBlank(nativeImage.toBitmap());
  } catch (_) {
    return false;
  }
}

module.exports = {
  summarizeExecError,
  UNZIP_TIMEOUT_MS,
  UNZIP_TIMEOUT_MAX_MS,
  UNZIP_TIMEOUT_MIN_MS,
  clampUnzipTimeoutMs,
  buildUnzipCommand,
  summarizeUnzipResult,
  detectDisplayServer,
  waylandScreenshotHint,
  WAYLAND_PORTAL_BACKENDS,
  listWaylandPortalBackendIds,
  summarizeWaylandCaptureStack,
  formatWaylandCaptureStackNote,
  macosScreenshotHint,
  MACOS_SCREEN_RECORDING_SETTINGS_URL,
  macosScreenRecordingSettingsUrl,
  MACOS_ACCESSIBILITY_SETTINGS_URL,
  macosAccessibilitySettingsUrl,
  macosAccessibilityHint,
  MACOS_HOTKEY_KEYCODES,
  applescriptStringLiteral,
  buildMacosOsascriptCommand,
  buildMacosMouseJxaScript,
  buildMacosTypeTextScript,
  parseDesktopHotkeyKeys,
  buildMacosHotkeyScript,
  isMacosAccessibilityDeniedMessage,
  describeMacosAccessibilityDenied,
  summarizeMacosDesktopUiResult,
  isSafeDesktopExternalUrl,
  describeScreenshotPermissionGuidance,
  describeAccessibilityPermissionGuidance,
  describeDesktopUiUnsupported,
  LINUX_SCREENSHOT_CLI_ORDER_WAYLAND,
  LINUX_SCREENSHOT_CLI_ORDER_X11,
  pickLinuxScreenshotCli,
  buildLinuxScreenshotArgs,
  buildMacosScreenshotArgs,
  pngFileLooksCaptureWorthy,
  enrichScreenshotError,
  extractScreenshotErrorCore,
  extractEmbeddedWaylandStackNote,
  resolveScreenshotWaylandStackNote,
  describeScreenshotFailureToast,
  shouldOfferWaylandPortalRecheck,
  nextShotFailOffer,
  describeWorkspaceShotFailActions,
  refreshShotFailOfferFromEnv,
  nextWorkspaceShotFailOffer,
  resolveWorkspaceStatusUpdate,
  summarizeScreenshotFailure,
  bitmapBufferLooksBlank,
  thumbnailLooksBlank
};
