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
    "macOS mouse/keyboard desktopAction (moveMouse/click/typeText/hotkey/clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx nested path) requires Accessibility permission for ORACLE / Electron.",
    "Open System Settings → Privacy & Security → Accessibility, enable ORACLE (or Electron), then quit and relaunch the app.",
    "ORACLE can open that pane via desktopAction openAccessibilitySettings or openUrl with " + MACOS_ACCESSIBILITY_SETTINGS_URL + ".",
    "Automation uses osascript (JXA CGEvent for mouse; System Events for typing/hotkeys/AX role+title targeting, focus, set value, toggle, select, and menu bar)."
  ].join(" ");
}

/** Short role aliases → AX* role names for System Events. */
const MACOS_AX_ROLE_ALIASES = {
  button: "AXButton",
  btn: "AXButton",
  textfield: "AXTextField",
  text: "AXTextField",
  field: "AXTextField",
  textarea: "AXTextArea",
  securefield: "AXSecureTextField",
  securetextfield: "AXSecureTextField",
  password: "AXSecureTextField",
  statictext: "AXStaticText",
  label: "AXStaticText",
  checkbox: "AXCheckBox",
  check: "AXCheckBox",
  radio: "AXRadioButton",
  radiobutton: "AXRadioButton",
  link: "AXLink",
  menu: "AXMenu",
  menuitem: "AXMenuItem",
  menubar: "AXMenuBar",
  menubaritem: "AXMenuBarItem",
  window: "AXWindow",
  dialog: "AXDialog",
  sheet: "AXSheet",
  tab: "AXRadioButton",
  tabgroup: "AXTabGroup",
  slider: "AXSlider",
  combobox: "AXComboBox",
  popup: "AXPopUpButton",
  popupbutton: "AXPopUpButton",
  image: "AXImage",
  scrollarea: "AXScrollArea",
  table: "AXTable",
  row: "AXRow",
  cell: "AXCell",
  toolbar: "AXToolbar",
  group: "AXGroup",
  list: "AXList",
  outline: "AXOutline",
  heading: "AXHeading",
  webarea: "AXWebArea"
};

/** Max characters accepted by setValueAx (AppleScript value payload). */
const MACOS_AX_VALUE_MAX = 4000;
/** Max segments for menuAx path (top menu + intermediates + leaf item). */
const MACOS_AX_MENU_PATH_MAX = 6;
/** Min segments for menuAx path (top menu + leaf item). */
const MACOS_AX_MENU_PATH_MIN = 2;

/**
 * Normalize a role alias or AX* name. Empty string = any role.
 * @param {unknown} role
 * @returns {{role:string}|{error:string,role:string}}
 */
function normalizeMacosAxRole(role) {
  const raw = String(role == null ? "" : role).trim();
  if (!raw) return { role: "" };
  if (/^AX[A-Za-z][A-Za-z0-9]*$/.test(raw)) return { role: raw };
  const alias = MACOS_AX_ROLE_ALIASES[raw.toLowerCase()];
  if (alias) return { role: alias };
  return { error: "BAD_AX_ROLE", role: raw };
}

/**
 * Sanitize AX title/name for AppleScript + stdout TSV (no tabs/newlines).
 * @param {unknown} value
 * @param {number} [max]
 */
function sanitizeMacosAxTitle(value, max = 200) {
  const cap = Math.max(1, Number(max) || 200);
  return String(value == null ? "" : value)
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, cap);
}

/**
 * Normalize AX action mode from agent/IPC opts.
 * @param {unknown} raw
 * @returns {"click"|"list"|"focus"|"setvalue"|"toggle"|"select"|"menu"}
 */
function normalizeMacosAxMode(raw) {
  const modeRaw = String(raw == null ? "click" : raw).toLowerCase();
  if (modeRaw === "list" || modeRaw === "listax" || modeRaw === "find" || modeRaw === "findax") {
    return "list";
  }
  if (modeRaw === "focus" || modeRaw === "focusax" || modeRaw === "setfocus" || modeRaw === "activate") {
    return "focus";
  }
  if (
    modeRaw === "setvalue" ||
    modeRaw === "setvalueax" ||
    modeRaw === "set_value" ||
    modeRaw === "set-value" ||
    modeRaw === "fill" ||
    modeRaw === "fillax" ||
    modeRaw === "typeax"
  ) {
    return "setvalue";
  }
  if (
    modeRaw === "toggle" ||
    modeRaw === "toggleax" ||
    modeRaw === "check" ||
    modeRaw === "checkax" ||
    modeRaw === "uncheck"
  ) {
    return "toggle";
  }
  if (
    modeRaw === "select" ||
    modeRaw === "selectax" ||
    modeRaw === "choose" ||
    modeRaw === "chooseax" ||
    modeRaw === "pick"
  ) {
    return "select";
  }
  if (
    modeRaw === "menu" ||
    modeRaw === "menuax" ||
    modeRaw === "menubar" ||
    modeRaw === "pickmenu" ||
    modeRaw === "menuitem"
  ) {
    return "menu";
  }
  return "click";
}

/**
 * Sanitize setValueAx payload (preserve spaces; strip NULs; cap length).
 * @param {unknown} value
 * @param {number} [max]
 */
function sanitizeMacosAxValue(value, max = MACOS_AX_VALUE_MAX) {
  const cap = Math.max(1, Number(max) || MACOS_AX_VALUE_MAX);
  return String(value == null ? "" : value)
    .replace(/\u0000/g, "")
    .slice(0, cap);
}

/**
 * Parse optional toggleAx desired state. null = flip/click; 0/1 = force off/on.
 * @param {unknown} raw
 * @returns {{ok:true,state:null|0|1}|{ok:false,code:string,error:string}}
 */
function parseMacosAxToggleState(raw) {
  if (raw == null || raw === "") return { ok: true, state: null };
  if (typeof raw === "boolean") return { ok: true, state: raw ? 1 : 0 };
  if (typeof raw === "number" && Number.isFinite(raw)) {
    if (raw === 0 || raw === 1) return { ok: true, state: raw };
    return {
      ok: false,
      code: "BAD_AX_VALUE",
      error: "BAD_AX_VALUE: toggleAx state must be 0/1, on/off, true/false (or omit to flip)"
    };
  }
  const s = String(raw).trim().toLowerCase();
  if (!s) return { ok: true, state: null };
  if (s === "1" || s === "true" || s === "on" || s === "yes" || s === "checked" || s === "check") {
    return { ok: true, state: 1 };
  }
  if (s === "0" || s === "false" || s === "off" || s === "no" || s === "unchecked" || s === "uncheck") {
    return { ok: true, state: 0 };
  }
  return {
    ok: false,
    code: "BAD_AX_VALUE",
    error: "BAD_AX_VALUE: toggleAx state must be 0/1, on/off, true/false (or omit to flip)"
  };
}

/**
 * Format menuAx path segments for agent/UI lines.
 * @param {unknown} path
 * @param {string} [sep]
 */
function formatMacosAxMenuPath(path, sep = " → ") {
  const segs = Array.isArray(path)
    ? path.map((s) => String(s == null ? "" : s).trim()).filter(Boolean)
    : [];
  return segs.join(sep || " → ");
}

/**
 * Normalize menuAx path from path/menuPath array|string, or menu+item(+submenu/submenus).
 * Path order: top menu → optional nested flyouts → leaf item (2–6 segments).
 * @param {Record<string, unknown>} [opts]
 * @returns {{ok:true,path:string[],menu:string,item:string,submenu:string,submenus:string[],pathLabel:string}|{ok:false,code:string,error:string}}
 */
function normalizeMacosAxMenuPath(opts = {}) {
  const o = opts || {};
  const rawPath = o.path != null ? o.path : o.menuPath != null ? o.menuPath : o.menu_path;
  let segs = [];

  if (Array.isArray(rawPath)) {
    segs = rawPath.map((s) => sanitizeMacosAxTitle(s, 200)).filter(Boolean);
  } else if (rawPath != null && String(rawPath).trim()) {
    const text = String(rawPath).trim();
    const parts = text.includes("→")
      ? text.split(/\s*→\s*/)
      : text.includes(">")
        ? text.split(/\s*>\s*/)
        : text.includes("|")
          ? text.split(/\s*\|\s*/)
          : text.includes("/")
            ? text.split(/\s*\/\s*/)
            : [text];
    segs = parts.map((s) => sanitizeMacosAxTitle(s, 200)).filter(Boolean);
  } else {
    const menu = sanitizeMacosAxTitle(
      o.menu != null
        ? o.menu
        : o.menuBar != null
          ? o.menuBar
          : o.menuTitle != null
            ? o.menuTitle
            : o.menuName != null
              ? o.menuName
              : "",
      120
    );
    const item = sanitizeMacosAxTitle(
      o.item != null
        ? o.item
        : o.menuItem != null
          ? o.menuItem
          : o.title != null
            ? o.title
            : o.name != null
              ? o.name
              : o.label != null
                ? o.label
                : "",
      200
    );
    let mids = [];
    const rawSubs =
      o.submenus != null
        ? o.submenus
        : o.subMenus != null
          ? o.subMenus
          : o.submenuPath != null
            ? o.submenuPath
            : null;
    if (Array.isArray(rawSubs)) {
      mids = rawSubs.map((s) => sanitizeMacosAxTitle(s, 200)).filter(Boolean);
    } else if (rawSubs != null && String(rawSubs).trim()) {
      mids = String(rawSubs)
        .split(/\s*(?:→|>|\|)\s*/)
        .map((s) => sanitizeMacosAxTitle(s, 200))
        .filter(Boolean);
    } else {
      const one = sanitizeMacosAxTitle(
        o.submenu != null ? o.submenu : o.subMenu != null ? o.subMenu : o.submenuItem != null ? o.submenuItem : "",
        200
      );
      if (one) mids = [one];
    }
    if (menu) segs.push(menu);
    segs = segs.concat(mids);
    if (item) segs.push(item);
  }

  if (segs.length < MACOS_AX_MENU_PATH_MIN) {
    return {
      ok: false,
      code: "BAD_AX_QUERY",
      error:
        "BAD_AX_QUERY: menuAx requires path (≥2 segments) or menu + item (optional submenu/submenus; aliases: path/menuPath or menuBar + menuItem)"
    };
  }
  if (segs.length > MACOS_AX_MENU_PATH_MAX) {
    return {
      ok: false,
      code: "BAD_AX_QUERY",
      error:
        "BAD_AX_QUERY: menuAx path too deep (max " +
        MACOS_AX_MENU_PATH_MAX +
        " segments: menu → … → item)"
    };
  }

  const menu = segs[0];
  const item = segs[segs.length - 1];
  const submenus = segs.length > 2 ? segs.slice(1, -1) : [];
  const submenu = submenus.length === 1 ? submenus[0] : submenus.join(" > ");
  return {
    ok: true,
    path: segs,
    menu,
    item,
    submenu,
    submenus,
    pathLabel: formatMacosAxMenuPath(segs)
  };
}

/**
 * Normalize AX/UIA title match mode.
 * @param {unknown} raw
 * @returns {"contains"|"exact"|"startsWith"|"endsWith"}
 */
function normalizeMacosAxMatchMode(raw) {
  const s = String(raw == null ? "contains" : raw)
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
  if (s === "exact" || s === "equals" || s === "equal" || s === "is" || s === "eq") return "exact";
  if (s === "startswith" || s === "prefix" || s === "starts" || s === "begin" || s === "beginswith") {
    return "startsWith";
  }
  if (s === "endswith" || s === "suffix" || s === "ends" || s === "finish" || s === "finishwith") {
    return "endsWith";
  }
  return "contains";
}

/**
 * Whether opts request named-only AX/UIA hits (skip empty name+description/help).
 * @param {Record<string, unknown>} [opts]
 */
function resolveMacosAxNamedFilter(opts = {}) {
  const o = opts || {};
  if (Object.prototype.hasOwnProperty.call(o, "named")) return !!o.named;
  if (Object.prototype.hasOwnProperty.call(o, "hasName")) return !!o.hasName;
  if (Object.prototype.hasOwnProperty.call(o, "requireName")) return !!o.requireName;
  if (Object.prototype.hasOwnProperty.call(o, "namedOnly")) return !!o.namedOnly;
  return false;
}

/**
 * Optional enabled-state filter for AX/UIA element match.
 * Returns null (no filter), true (must be enabled), or false (must be disabled).
 * Prefer enabledOnly/disabledOnly/isEnabled — plain `enabled` is ignored in toggle mode
 * (toggleAx uses `enabled` as desired checked state).
 * @param {Record<string, unknown>} [opts]
 * @param {unknown} [mode]
 * @returns {null|boolean}
 */
function resolveMacosAxEnabledFilter(opts = {}, mode = "") {
  const o = opts || {};
  const m = normalizeMacosAxMode(mode || o.mode || o.action || o.type || "");
  if (o.enabledOnly || o.requireEnabled || o.onlyEnabled) return true;
  if (o.disabledOnly || o.requireDisabled || o.onlyDisabled) return false;
  if (Object.prototype.hasOwnProperty.call(o, "isEnabled")) return !!o.isEnabled;
  // Avoid clashing with toggleAx desired-state alias `enabled`.
  if (m !== "toggle" && Object.prototype.hasOwnProperty.call(o, "enabled")) return !!o.enabled;
  return null;
}

/**
 * Optional visibility filter for AX/UIA element match.
 * Returns null (no filter), true (must be visible / on-screen), or false (hidden/offscreen).
 * @param {Record<string, unknown>} [opts]
 * @returns {null|boolean}
 */
function resolveMacosAxVisibleFilter(opts = {}) {
  const o = opts || {};
  if (o.visibleOnly || o.requireVisible || o.onlyVisible) return true;
  if (o.hiddenOnly || o.requireHidden || o.onlyHidden || o.offscreenOnly) return false;
  if (Object.prototype.hasOwnProperty.call(o, "isVisible")) return !!o.isVisible;
  if (Object.prototype.hasOwnProperty.call(o, "visible")) return !!o.visible;
  return null;
}

/**
 * Compact query label for AX/UIA failure diagnostics and agent lines.
 * @param {Record<string, unknown>} [meta]
 */
function formatMacosAxQueryLabel(meta = {}) {
  const m = meta || {};
  const bits = [];
  const role = m.role || m.axRole || "";
  if (role) bits.push("role=" + String(role));
  if (m.controlType) bits.push("controlType=" + String(m.controlType));
  if (m.title) bits.push('title="' + String(m.title).slice(0, 80) + '"');
  const match = normalizeMacosAxMatchMode(m.match || m.matchMode || "contains");
  if (match !== "contains") bits.push("match=" + match);
  if (m.named || m.hasName || m.requireName || m.namedOnly) bits.push("named");
  const enabled =
    m.enabled === true || m.enabled === false
      ? m.enabled
      : m.enabledFilter === true || m.enabledFilter === false
        ? m.enabledFilter
        : null;
  if (enabled === true) bits.push("enabled");
  else if (enabled === false) bits.push("disabled");
  const visible =
    m.visible === true || m.visible === false
      ? m.visible
      : m.visibleFilter === true || m.visibleFilter === false
        ? m.visibleFilter
        : null;
  if (visible === true) bits.push("visible");
  else if (visible === false) bits.push("hidden");
  if (m.process) bits.push("process=" + String(m.process));
  const index = Number(m.index);
  if (Number.isFinite(index) && index > 0) bits.push("index=" + Math.floor(index));
  return bits.join(" ");
}

/**
 * Resolve clickAx / listAx / focusAx / setValueAx / toggleAx / selectAx / menuAx query.
 * Element modes require role and/or title (listAx may omit both to browse frontmost/process).
 * menuAx requires path (≥2) or menu + item (+ nested submenu/submenus).
 * setValueAx requires value; toggleAx optional checked/state/value to force on/off.
 * @param {Record<string, unknown>} [opts]
 * @returns {{ok:true,mode:string,role:string,title:string,process:string,index:number,match:string,named:boolean,enabled:null|boolean,visible:null|boolean,limit:number,value:string,toggleState:null|0|1,menu:string,item:string,submenu:string,submenus:string[],path:string[],pathLabel:string}|{ok:false,error:string,code:string}}
 */
function resolveMacosAxQuery(opts = {}) {
  const o = opts || {};
  const mode = normalizeMacosAxMode(o.mode || o.action || o.type || "click");
  const roleNorm = normalizeMacosAxRole(o.role || o.axRole || o.axrole || "");
  if (roleNorm.error) {
    return {
      ok: false,
      code: "BAD_AX_ROLE",
      error:
        "BAD_AX_ROLE: use AXButton or aliases (button, textfield, textarea, checkbox, link, menuitem, window…). got=" +
        roleNorm.role
    };
  }
  const processName = sanitizeMacosAxTitle(o.process || o.app || o.application || o.appName || "", 120);
  let index = Number(o.index != null ? o.index : o.nth != null ? o.nth : 0);
  if (!Number.isFinite(index) || index < 0) {
    return { ok: false, code: "BAD_AX_INDEX", error: "BAD_AX_INDEX: index must be >= 0" };
  }
  index = Math.min(Math.floor(index), 200);
  const match = normalizeMacosAxMatchMode(o.match != null ? o.match : o.matchMode);
  const named = resolveMacosAxNamedFilter(o);
  const enabled = resolveMacosAxEnabledFilter(o, mode);
  const visible = resolveMacosAxVisibleFilter(o);
  let limit = Number(o.limit != null ? o.limit : o.max != null ? o.max : 20);
  if (!Number.isFinite(limit) || limit < 1) limit = 20;
  limit = Math.min(Math.floor(limit), 50);

  if (mode === "menu") {
    const menuPath = normalizeMacosAxMenuPath(o);
    if (!menuPath.ok) return menuPath;
    return {
      ok: true,
      mode,
      role: roleNorm.role,
      title: menuPath.item,
      process: processName,
      index,
      match,
      named,
      enabled,
      visible,
      limit,
      value: "",
      toggleState: null,
      menu: menuPath.menu,
      item: menuPath.item,
      submenu: menuPath.submenu,
      submenus: menuPath.submenus,
      path: menuPath.path,
      pathLabel: menuPath.pathLabel
    };
  }

  const titleFromText = mode !== "setvalue" && mode !== "toggle";
  const title = sanitizeMacosAxTitle(
    o.title != null
      ? o.title
      : o.name != null
        ? o.name
        : o.label != null
          ? o.label
          : o.query != null
            ? o.query
            : titleFromText && o.text != null
              ? o.text
              : ""
  );
  // listAx may omit role+title to browse the frontmost (or process-scoped) UI tree.
  if (!roleNorm.role && !title && mode !== "list") {
    return {
      ok: false,
      code: "BAD_AX_QUERY",
      error:
        "BAD_AX_QUERY: provide role and/or title (name/label) for clickAx/focusAx/setValueAx/toggleAx/selectAx; listAx may omit both to browse"
    };
  }
  let value = "";
  let toggleState = null;
  if (mode === "setvalue") {
    const hasValueKey =
      Object.prototype.hasOwnProperty.call(o, "value") ||
      Object.prototype.hasOwnProperty.call(o, "setValue") ||
      Object.prototype.hasOwnProperty.call(o, "newValue") ||
      Object.prototype.hasOwnProperty.call(o, "contents") ||
      Object.prototype.hasOwnProperty.call(o, "input") ||
      Object.prototype.hasOwnProperty.call(o, "text");
    if (!hasValueKey) {
      return {
        ok: false,
        code: "BAD_AX_VALUE",
        error:
          "BAD_AX_VALUE: setValueAx requires value (aliases: setValue, newValue, contents, input, text)"
      };
    }
    value = sanitizeMacosAxValue(
      o.value != null
        ? o.value
        : o.setValue != null
          ? o.setValue
          : o.newValue != null
            ? o.newValue
            : o.contents != null
              ? o.contents
              : o.input != null
                ? o.input
                : o.text
    );
  } else if (mode === "toggle") {
    const hasToggleKey =
      Object.prototype.hasOwnProperty.call(o, "checked") ||
      Object.prototype.hasOwnProperty.call(o, "state") ||
      Object.prototype.hasOwnProperty.call(o, "value") ||
      Object.prototype.hasOwnProperty.call(o, "on") ||
      Object.prototype.hasOwnProperty.call(o, "enabled");
    if (hasToggleKey) {
      const rawState =
        o.checked != null
          ? o.checked
          : o.state != null
            ? o.state
            : o.on != null
              ? o.on
              : o.enabled != null
                ? o.enabled
                : o.value;
      const parsed = parseMacosAxToggleState(rawState);
      if (!parsed.ok) return parsed;
      toggleState = parsed.state;
      if (toggleState != null) value = String(toggleState);
    }
  }
  return {
    ok: true,
    mode,
    role: roleNorm.role,
    title,
    process: processName,
    index,
    match,
    named,
    enabled,
    visible,
    limit,
    value,
    toggleState,
    menu: "",
    item: "",
    submenu: "",
    submenus: [],
    path: [],
    pathLabel: ""
  };
}

/** Shared AppleScript handlers for AX stdout cleaning. */
function macosAxScriptHelpers() {
  return [
    "on oracleAxClean(s)",
    "  set t to s as text",
    "  set t to my oracleAxReplace(t, tab, \" \")",
    "  set t to my oracleAxReplace(t, return, \" \")",
    "  set t to my oracleAxReplace(t, linefeed, \" \")",
    "  if (length of t) > 200 then set t to text 1 thru 200 of t",
    "  return t",
    "end oracleAxClean",
    "on oracleAxReplace(theText, needle, replacement)",
    "  set AppleScript's text item delimiters to needle",
    "  set parts to text items of theText",
    "  set AppleScript's text item delimiters to replacement",
    "  set out to parts as text",
    "  set AppleScript's text item delimiters to \"\"",
    "  return out",
    "end oracleAxReplace"
  ];
}

/**
 * Build System Events AppleScript for AX click/list/focus/setValue/toggle/select/menu.
 * Stdout protocol: AX_HIT\\t... ; AX_CLICKED|AX_FOCUSED|AX_SET_VALUE|AX_TOGGLED|AX_SELECTED|AX_MENU\\tseg0\\tseg1… ; AX_DONE\\ttotal
 * @param {"click"|"list"|"focus"|"setvalue"|"toggle"|"select"|"menu"} mode
 * @param {{role?:string,title?:string,process?:string,index?:number,match?:string,limit?:number,value?:string,toggleState?:null|0|1,menu?:string,item?:string,submenu?:string,submenus?:string[],path?:string[]}} query
 */
function buildMacosAxScript(mode, query = {}) {
  const q = query || {};
  const axAction = normalizeMacosAxMode(mode || "click");
  const processName = sanitizeMacosAxTitle(q.process || "", 120);
  const procLit = applescriptStringLiteral(processName);

  if (axAction === "menu") {
    const resolved =
      Array.isArray(q.path) && q.path.length >= MACOS_AX_MENU_PATH_MIN
        ? normalizeMacosAxMenuPath({ path: q.path })
        : normalizeMacosAxMenuPath(q);
    const pathSegs =
      resolved && resolved.ok
        ? resolved.path
        : [
            sanitizeMacosAxTitle(q.menu || "", 120),
            sanitizeMacosAxTitle(q.item || q.title || "", 200)
          ].filter(Boolean);
    const pathLits = pathSegs.map((s) => applescriptStringLiteral(s));
    // AppleScript: click leaf of nested menu item/menu chain under menu bar 1.
    // path [File, Export, PDF] → click menu item "PDF" of menu "Export" of menu item "Export" of menu "File" of menu bar 1
    let clickExpr = "menu " + pathLits[0] + " of menu bar 1";
    for (let i = 1; i < pathSegs.length - 1; i++) {
      clickExpr =
        "menu " + pathLits[i] + " of menu item " + pathLits[i] + " of " + clickExpr;
    }
    clickExpr = "click menu item " + pathLits[pathSegs.length - 1] + " of " + clickExpr;
    const pathLogParts = pathSegs.map((_, i) => "my oracleAxClean(pathSegs's item " + (i + 1) + ")");
    return [
      "set processName to " + procLit,
      "set pathSegs to {" + pathLits.join(", ") + "}",
      "tell application \"System Events\"",
      "  if processName is \"\" then",
      "    set targetProc to first process whose frontmost is true",
      "  else",
      "    if not (exists process processName) then error \"AX_PROCESS_NOT_FOUND\"",
      "    set targetProc to process processName",
      "  end if",
      "  tell targetProc",
      "    set outLines to {}",
      "    try",
      "      " + clickExpr,
      "    on error",
      "      error \"AX_MENU_NOT_FOUND\"",
      "    end try",
      "    set AppleScript's text item delimiters to tab",
      "    set end of outLines to \"AX_MENU\\t\" & (" + pathLogParts.join(" & tab & ") + ")",
      "    set AppleScript's text item delimiters to \"\"",
      "    set end of outLines to \"AX_DONE\\t1\"",
      "    set AppleScript's text item delimiters to linefeed",
      "    return outLines as text",
      "  end tell",
      "end tell"
    ]
      .concat(macosAxScriptHelpers())
      .join("\n");
  }

  const role = sanitizeMacosAxTitle(q.role || "", 80);
  const title = sanitizeMacosAxTitle(q.title || "", 200);
  const index = Math.max(0, Math.min(Math.floor(Number(q.index) || 0), 200));
  const match = normalizeMacosAxMatchMode(q.match);
  const named = !!q.named;
  const enabledFilter = q.enabled === true ? 1 : q.enabled === false ? 0 : -1;
  const visibleFilter = q.visible === true ? 1 : q.visible === false ? 0 : -1;
  const limit = Math.max(1, Math.min(Math.floor(Number(q.limit) || 20), 50));
  const value = sanitizeMacosAxValue(q.value);
  let desiredToggle = -1;
  if (axAction === "toggle" && q.toggleState != null && (q.toggleState === 0 || q.toggleState === 1)) {
    desiredToggle = q.toggleState;
  } else if (axAction === "toggle" && (value === "0" || value === "1")) {
    desiredToggle = Number(value);
  }
  const roleLit = applescriptStringLiteral(role);
  const titleLit = applescriptStringLiteral(title);
  const matchLit = applescriptStringLiteral(match);
  const actionLit = applescriptStringLiteral(axAction);
  const valueLit = applescriptStringLiteral(value);
  return [
    "set matchRole to " + roleLit,
    "set matchTitle to " + titleLit,
    "set processName to " + procLit,
    "set matchMode to " + matchLit,
    "set requireNamed to " + (named ? "true" : "false"),
    "set enabledFilter to " + enabledFilter,
    "set visibleFilter to " + visibleFilter,
    "set matchIndex to " + index,
    "set maxList to " + limit,
    "set axAction to " + actionLit,
    "set setValueText to " + valueLit,
    "set desiredToggle to " + desiredToggle,
    "tell application \"System Events\"",
    "  if processName is \"\" then",
    "    set targetProc to first process whose frontmost is true",
    "  else",
    "    if not (exists process processName) then error \"AX_PROCESS_NOT_FOUND\"",
    "    set targetProc to process processName",
    "  end if",
    "  tell targetProc",
    "    set matches to {}",
    "    set elems to entire contents",
    "    repeat with e in elems",
    "      try",
    "        set r to role of e as text",
    "        set n to \"\"",
    "        try",
    "          set n to name of e as text",
    "        end try",
    "        set d to \"\"",
    "        try",
    "          set d to description of e as text",
    "        end try",
    "        set roleOk to (matchRole is \"\" or r is matchRole)",
    "        set nameOk to false",
    "        if matchTitle is \"\" then",
    "          set nameOk to true",
    "        else if matchMode is \"exact\" then",
    "          set nameOk to (n is matchTitle or d is matchTitle)",
    "        else if matchMode is \"startsWith\" then",
    "          set nameOk to ((n starts with matchTitle) or (d starts with matchTitle))",
    "        else if matchMode is \"endsWith\" then",
    "          set nameOk to ((n ends with matchTitle) or (d ends with matchTitle))",
    "        else",
    "          set nameOk to ((n contains matchTitle) or (d contains matchTitle))",
    "        end if",
    "        set namedOk to true",
    "        if requireNamed then",
    "          set namedOk to (n is not \"\" or d is not \"\")",
    "        end if",
    "        set en to true",
    "        try",
    "          set en to enabled of e",
    "        end try",
    "        set enOk to true",
    "        if enabledFilter is 1 then",
    "          set enOk to en",
    "        else if enabledFilter is 0 then",
    "          set enOk to (en is false)",
    "        end if",
    "        set vis to true",
    "        try",
    "          set vis to visible of e",
    "        end try",
    "        set visOk to true",
    "        if visibleFilter is 1 then",
    "          set visOk to vis",
    "        else if visibleFilter is 0 then",
    "          set visOk to (vis is false)",
    "        end if",
    "        if roleOk and nameOk and namedOk and enOk and visOk then set end of matches to e",
    "      end try",
    "    end repeat",
    "    set total to count of matches",
    "    if total is 0 then error \"AX_NOT_FOUND\"",
    "    set outLines to {}",
    "    set listCount to total",
    "    if listCount > maxList then set listCount to maxList",
    "    repeat with i from 1 to listCount",
    "      set e to item i of matches",
    "      set r to \"\"",
    "      set n to \"\"",
    "      set d to \"\"",
    "      try",
    "        set r to role of e as text",
    "      end try",
    "      try",
    "        set n to name of e as text",
    "      end try",
    "      try",
    "        set d to description of e as text",
    "      end try",
    "      set enFlag to \"1\"",
    "      try",
    "        if (enabled of e) is false then set enFlag to \"0\"",
    "      end try",
    "      set visFlag to \"1\"",
    "      try",
    "        if (visible of e) is false then set visFlag to \"0\"",
    "      end try",
    "      set nClean to my oracleAxClean(n)",
    "      set dClean to my oracleAxClean(d)",
    "      set end of outLines to \"AX_HIT\\t\" & (i - 1) & \"\\t\" & r & \"\\t\" & nClean & \"\\t\" & dClean & \"\\t\" & enFlag & \"\\t\" & visFlag",
    "    end repeat",
    "    if axAction is not \"list\" then",
    "      if matchIndex is greater than or equal to total then error \"AX_INDEX_OOB\"",
    "      set target to item (matchIndex + 1) of matches",
    "      set tr to \"\"",
    "      set tn to \"\"",
    "      try",
    "        set tr to role of target as text",
    "      end try",
    "      try",
    "        set tn to name of target as text",
    "      end try",
    "      if axAction is \"click\" then",
    "        click target",
    "        set end of outLines to \"AX_CLICKED\\t\" & matchIndex & \"\\t\" & tr & \"\\t\" & my oracleAxClean(tn)",
    "      else if axAction is \"focus\" then",
    "        try",
    "          set focused of target to true",
    "        on error",
    "          error \"AX_FOCUS_FAILED\"",
    "        end try",
    "        set end of outLines to \"AX_FOCUSED\\t\" & matchIndex & \"\\t\" & tr & \"\\t\" & my oracleAxClean(tn)",
    "      else if axAction is \"setvalue\" then",
    "        try",
    "          set focused of target to true",
    "        end try",
    "        try",
    "          set value of target to setValueText",
    "        on error",
    "          error \"AX_SET_VALUE_FAILED\"",
    "        end try",
    "        set end of outLines to \"AX_SET_VALUE\\t\" & matchIndex & \"\\t\" & tr & \"\\t\" & my oracleAxClean(tn) & \"\\t\" & my oracleAxClean(setValueText)",
    "      else if axAction is \"toggle\" then",
    "        set curVal to -1",
    "        try",
    "          set curVal to value of target as integer",
    "        end try",
    "        if desiredToggle is -1 then",
    "          try",
    "            click target",
    "          on error",
    "            error \"AX_TOGGLE_FAILED\"",
    "          end try",
    "        else if curVal is not desiredToggle then",
    "          try",
    "            set value of target to desiredToggle",
    "          on error",
    "            try",
    "              click target",
    "            on error",
    "              error \"AX_TOGGLE_FAILED\"",
    "            end try",
    "          end try",
    "        end if",
    "        set finalVal to desiredToggle",
    "        try",
    "          set finalVal to value of target as integer",
    "        end try",
    "        if desiredToggle is not -1 and finalVal is not desiredToggle then error \"AX_TOGGLE_FAILED\"",
    "        if finalVal is -1 then set finalVal to 0",
    "        set end of outLines to \"AX_TOGGLED\\t\" & matchIndex & \"\\t\" & tr & \"\\t\" & my oracleAxClean(tn) & \"\\t\" & (finalVal as text)",
    "      else if axAction is \"select\" then",
    "        try",
    "          select target",
    "        on error",
    "          try",
    "            click target",
    "          on error",
    "            error \"AX_SELECT_FAILED\"",
    "          end try",
    "        end try",
    "        set end of outLines to \"AX_SELECTED\\t\" & matchIndex & \"\\t\" & tr & \"\\t\" & my oracleAxClean(tn)",
    "      else",
    "        error \"AX_ERROR\"",
    "      end if",
    "    end if",
    "    set end of outLines to \"AX_DONE\\t\" & total",
    "    set AppleScript's text item delimiters to linefeed",
    "    return outLines as text",
    "  end tell",
    "end tell"
  ]
    .concat(macosAxScriptHelpers())
    .join("\n");
}

/**
 * Parse AX script stdout TSV protocol into structured hits / action meta.
 * @param {unknown} stdout
 */
function parseMacosAxScriptOutput(stdout) {
  const hits = [];
  let clicked = null;
  let focused = null;
  let setValue = null;
  let toggled = null;
  let selected = null;
  let menu = null;
  let total = null;
  let errorCode = "";
  const text = String(stdout || "");
  const lines = text.split(/\r\n|\n|\r/);
  for (const line of lines) {
    if (!line) continue;
    const parts = line.split("\t");
    const tag = parts[0];
    if (tag === "AX_HIT") {
      const enRaw = parts[5] != null ? String(parts[5]).trim() : "";
      const visRaw = parts[6] != null ? String(parts[6]).trim() : "";
      const hit = {
        index: Number(parts[1]) || 0,
        role: String(parts[2] || ""),
        name: String(parts[3] || ""),
        description: String(parts[4] || "")
      };
      if (enRaw === "1" || enRaw === "0") hit.enabled = enRaw === "1";
      if (visRaw === "1" || visRaw === "0") hit.visible = visRaw === "1";
      hits.push(hit);
    } else if (tag === "AX_CLICKED") {
      clicked = {
        index: Number(parts[1]) || 0,
        role: String(parts[2] || ""),
        name: String(parts[3] || "")
      };
    } else if (tag === "AX_FOCUSED") {
      focused = {
        index: Number(parts[1]) || 0,
        role: String(parts[2] || ""),
        name: String(parts[3] || "")
      };
    } else if (tag === "AX_SET_VALUE") {
      setValue = {
        index: Number(parts[1]) || 0,
        role: String(parts[2] || ""),
        name: String(parts[3] || ""),
        value: String(parts[4] || "")
      };
    } else if (tag === "AX_TOGGLED") {
      const stateNum = Number(parts[4]);
      toggled = {
        index: Number(parts[1]) || 0,
        role: String(parts[2] || ""),
        name: String(parts[3] || ""),
        state: Number.isFinite(stateNum) ? stateNum : 0,
        checked: Number.isFinite(stateNum) ? stateNum === 1 : false
      };
    } else if (tag === "AX_SELECTED") {
      selected = {
        index: Number(parts[1]) || 0,
        role: String(parts[2] || ""),
        name: String(parts[3] || "")
      };
    } else if (tag === "AX_MENU") {
      // Path-order protocol: AX_MENU\tmenu[\tmid…]\titem (drop trailing empty pads).
      let segs = parts.slice(1).map((p) => String(p || ""));
      while (segs.length && !String(segs[segs.length - 1] || "").trim()) segs.pop();
      const menuName = segs[0] || "";
      const itemName = segs.length ? segs[segs.length - 1] : "";
      const mids = segs.length > 2 ? segs.slice(1, -1) : [];
      menu = {
        menu: menuName,
        item: itemName,
        submenu: mids.length === 1 ? mids[0] : mids.join(" > "),
        submenus: mids,
        path: segs,
        pathLabel: formatMacosAxMenuPath(segs)
      };
    } else if (tag === "AX_DONE") {
      const n = Number(parts[1]);
      total = Number.isFinite(n) ? n : hits.length;
    } else if (tag === "AX_ERROR") {
      errorCode = String(parts[1] || "AX_ERROR");
    }
  }
  if (total == null) total = hits.length;
  return { hits, clicked, focused, setValue, toggled, selected, menu, total, errorCode };
}

/**
 * Map osascript failure text to AX error codes.
 * @param {unknown} message
 */
function classifyMacosAxFailure(message) {
  const m = String(message || "");
  if (/AX_NOT_FOUND/i.test(m)) return "AX_NOT_FOUND";
  if (/AX_INDEX_OOB/i.test(m)) return "AX_INDEX_OOB";
  if (/AX_PROCESS_NOT_FOUND/i.test(m)) return "AX_PROCESS_NOT_FOUND";
  if (/AX_FOCUS_FAILED/i.test(m)) return "AX_FOCUS_FAILED";
  if (/AX_SET_VALUE_FAILED/i.test(m)) return "AX_SET_VALUE_FAILED";
  if (/AX_TOGGLE_FAILED/i.test(m)) return "AX_TOGGLE_FAILED";
  if (/AX_SELECT_FAILED/i.test(m)) return "AX_SELECT_FAILED";
  if (/AX_MENU_NOT_FOUND/i.test(m)) return "AX_MENU_NOT_FOUND";
  if (/AX_ERROR/i.test(m)) return "AX_ERROR";
  return "";
}

/**
 * Human hint for typed AX failure codes.
 * @param {string} axCode
 * @param {string} fallback
 */
function describeMacosAxFailure(axCode, fallback, meta = {}) {
  const m = meta || {};
  const q = formatMacosAxQueryLabel(m);
  const qSuffix = q ? " (" + q + ")" : "";
  if (axCode === "AX_NOT_FOUND") {
    return (
      "AX_NOT_FOUND: no UI element matched" +
      qSuffix +
      " — try listAx (role/title optional; match=contains|exact|startsWith|endsWith; named:true; enabledOnly/disabledOnly; visibleOnly/hiddenOnly), broaden title, or set process"
    );
  }
  if (axCode === "AX_INDEX_OOB") {
    const total = m.total != null ? m.total : Array.isArray(m.hits) ? m.hits.length : null;
    const idx = m.index;
    let detail = "";
    if (idx != null || total != null) {
      detail =
        " (index=" +
        (idx != null ? idx : "?") +
        (total != null ? " total=" + total : "") +
        ")";
    } else if (qSuffix) {
      detail = qSuffix;
    }
    return "AX_INDEX_OOB: index past last match" + detail + " — use listAx or lower index";
  }
  if (axCode === "AX_PROCESS_NOT_FOUND") {
    return "AX_PROCESS_NOT_FOUND: process/app name not running" + (m.process ? " (" + m.process + ")" : "");
  }
  if (axCode === "AX_FOCUS_FAILED") {
    return "AX_FOCUS_FAILED: element matched but could not take focus (try clickAx or another role)";
  }
  if (axCode === "AX_SET_VALUE_FAILED") {
    return "AX_SET_VALUE_FAILED: element matched but value could not be set (prefer AXTextField/AXTextArea; try focusAx + typeText)";
  }
  if (axCode === "AX_TOGGLE_FAILED") {
    return "AX_TOGGLE_FAILED: checkbox/radio matched but could not toggle (try clickAx or set checked on/off)";
  }
  if (axCode === "AX_SELECT_FAILED") {
    return "AX_SELECT_FAILED: element matched but select/click failed (try clickAx or menuAx for menu bar items)";
  }
  if (axCode === "AX_MENU_NOT_FOUND") {
    return "AX_MENU_NOT_FOUND: menu bar path missing (check path/menu/item/submenu names and process)";
  }
  return fallback;
}

/**
 * Shape trackedExec/osascript result for macOS AX desktop actions.
 * @param {{code?:number,stdout?:string,stderr?:string,timedOut?:boolean,canceled?:boolean}|null|undefined} result
 * @param {Record<string, unknown>} [meta]
 */
function summarizeMacosAxResult(result, meta = {}) {
  const baseUi = summarizeMacosDesktopUiResult(result, meta);
  if (!baseUi.ok) {
    const axCode = classifyMacosAxFailure(baseUi.error || (result && result.stderr) || "");
    if (axCode) {
      const parsed = parseMacosAxScriptOutput(result && result.stdout);
      const enriched = Object.assign({}, meta || {}, {
        total: parsed.total != null ? parsed.total : Array.isArray(parsed.hits) ? parsed.hits.length : meta && meta.total,
        hits: parsed.hits
      });
      return Object.assign({}, baseUi, {
        code: axCode,
        error: describeMacosAxFailure(axCode, baseUi.error, enriched),
        hits: parsed.hits,
        total: enriched.total,
        query: formatMacosAxQueryLabel(meta || {})
      });
    }
    return baseUi;
  }
  const parsed = parseMacosAxScriptOutput(result && result.stdout);
  if (parsed.errorCode) {
    const enriched = Object.assign({}, meta || {}, {
      total: parsed.total,
      hits: parsed.hits
    });
    return Object.assign({}, meta || {}, {
      ok: false,
      code: parsed.errorCode,
      error: describeMacosAxFailure(parsed.errorCode, parsed.errorCode, enriched),
      hits: parsed.hits,
      total: parsed.total,
      query: formatMacosAxQueryLabel(meta || {})
    });
  }
  const out = Object.assign({}, meta || {}, {
    ok: true,
    code: 0,
    hits: parsed.hits,
    total: parsed.total,
    engine: "system-events-ax",
    query: formatMacosAxQueryLabel(meta || {})
  });
  if (parsed.clicked) {
    out.clicked = parsed.clicked;
    out.role = parsed.clicked.role;
    out.name = parsed.clicked.name;
    out.index = parsed.clicked.index;
  }
  if (parsed.focused) {
    out.focused = parsed.focused;
    out.role = parsed.focused.role;
    out.name = parsed.focused.name;
    out.index = parsed.focused.index;
  }
  if (parsed.setValue) {
    out.setValue = parsed.setValue;
    out.role = parsed.setValue.role;
    out.name = parsed.setValue.name;
    out.index = parsed.setValue.index;
    out.value = parsed.setValue.value;
    out.chars = String(parsed.setValue.value || "").length;
  }
  if (parsed.toggled) {
    out.toggled = parsed.toggled;
    out.role = parsed.toggled.role;
    out.name = parsed.toggled.name;
    out.index = parsed.toggled.index;
    out.state = parsed.toggled.state;
    out.checked = parsed.toggled.checked;
  }
  if (parsed.selected) {
    out.selected = parsed.selected;
    out.role = parsed.selected.role;
    out.name = parsed.selected.name;
    out.index = parsed.selected.index;
  }
  if (parsed.menu) {
    out.menu = parsed.menu;
    out.menuName = parsed.menu.menu;
    out.item = parsed.menu.item;
    out.submenu = parsed.menu.submenu;
    out.submenus = parsed.menu.submenus || [];
    out.path = parsed.menu.path || [];
    out.pathLabel = parsed.menu.pathLabel || formatMacosAxMenuPath(out.path);
  }
  return out;
}

/**
 * Map macOS AX roles (after normalizeMacosAxRole) to Windows UI Automation ControlType names.
 * Empty role = any control type.
 */
const WINDOWS_UIA_FROM_AX_ROLE = {
  AXButton: "Button",
  AXTextField: "Edit",
  AXTextArea: "Edit",
  AXSecureTextField: "Edit",
  AXStaticText: "Text",
  AXCheckBox: "CheckBox",
  AXRadioButton: "RadioButton",
  AXLink: "Hyperlink",
  AXMenu: "Menu",
  AXMenuItem: "MenuItem",
  AXMenuBar: "MenuBar",
  AXMenuBarItem: "MenuItem",
  AXWindow: "Window",
  AXDialog: "Window",
  AXSheet: "Window",
  AXSlider: "Slider",
  AXComboBox: "ComboBox",
  AXPopUpButton: "ComboBox",
  AXImage: "Image",
  AXScrollArea: "Pane",
  AXTable: "Table",
  AXRow: "DataItem",
  AXCell: "DataItem",
  AXToolbar: "ToolBar",
  AXGroup: "Group",
  AXList: "List",
  AXOutline: "Tree",
  AXHeading: "Text",
  AXWebArea: "Document",
  AXTabGroup: "Tab"
};

/** Modes implemented for Windows UIA role targeting (parity: +setvalue/toggle/select/menu). */
const WINDOWS_UIA_MODES = Object.freeze([
  "click",
  "list",
  "focus",
  "setvalue",
  "toggle",
  "select",
  "menu"
]);

/**
 * Escape a string for PowerShell single-quoted literals (`'` → `''`).
 * @param {unknown} value
 */
function powershellStringLiteral(value) {
  return "'" + String(value == null ? "" : value).replace(/'/g, "''") + "'";
}

/**
 * Resolve UIA ControlType name from AX role / alias / raw UIA name.
 * @param {unknown} role
 * @returns {{controlType:string,axRole:string}|{error:string,role:string,axRole:string,controlType:string}}
 */
function resolveWindowsUiaControlType(role) {
  const raw = String(role == null ? "" : role).trim();
  if (!raw) return { controlType: "", axRole: "" };
  const axNorm = normalizeMacosAxRole(raw);
  if (!axNorm.error && axNorm.role) {
    const mapped = WINDOWS_UIA_FROM_AX_ROLE[axNorm.role];
    if (mapped) return { controlType: mapped, axRole: axNorm.role };
  }
  // Accept raw UIA ControlType names (Button, Edit, …) and ControlType.Foo.
  const uiaRaw = raw.replace(/^ControlType\./i, "");
  if (/^[A-Za-z][A-Za-z0-9]*$/.test(uiaRaw)) {
    const titled = uiaRaw.charAt(0).toUpperCase() + uiaRaw.slice(1);
    // Prefer known mapped targets when alias already normalized above failed only on AX* unknown.
    const known = Object.keys(WINDOWS_UIA_FROM_AX_ROLE).reduce((acc, k) => {
      acc[WINDOWS_UIA_FROM_AX_ROLE[k].toLowerCase()] = WINDOWS_UIA_FROM_AX_ROLE[k];
      return acc;
    }, /** @type {Record<string,string>} */ ({}));
    if (known[titled.toLowerCase()]) {
      return { controlType: known[titled.toLowerCase()], axRole: axNorm.role || "" };
    }
    // Passthrough PascalCase UIA type (e.g. SplitButton).
    if (titled === uiaRaw || /^[A-Z]/.test(uiaRaw)) {
      return { controlType: titled, axRole: axNorm.role || "" };
    }
  }
  return {
    error: "BAD_AX_ROLE",
    role: raw,
    axRole: axNorm.role || "",
    controlType: ""
  };
}

/**
 * Whether a normalized AX mode is supported by Windows UIA helpers.
 * @param {unknown} mode
 */
function isWindowsUiaModeSupported(mode) {
  const m = normalizeMacosAxMode(mode);
  return WINDOWS_UIA_MODES.indexOf(m) !== -1;
}

/**
 * Resolve clickAx / listAx / focusAx / setValueAx / toggleAx / selectAx / menuAx for Windows UIA
 * (reuses AX query shaping + shared menu path normalization).
 * @param {Record<string, unknown>} [opts]
 */
function resolveWindowsUiaQuery(opts = {}) {
  const o = opts || {};
  const mode = normalizeMacosAxMode(o.mode || o.action || o.type || "click");
  if (!isWindowsUiaModeSupported(mode)) {
    return {
      ok: false,
      code: "AX_UNSUPPORTED",
      error:
        "AX_UNSUPPORTED: unknown Windows UIA desktop mode. Use clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx (UI Automation) or typeText/hotkey/click."
    };
  }
  const base = resolveMacosAxQuery(Object.assign({}, o, { mode }));
  if (!base.ok) return base;
  if (mode === "menu") {
    return Object.assign({}, base, {
      controlType: "",
      axRole: base.role || "AXMenuItem"
    });
  }
  const uia = resolveWindowsUiaControlType(base.role);
  if (uia.error) {
    return {
      ok: false,
      code: "BAD_AX_ROLE",
      error:
        "BAD_AX_ROLE: use button/textfield/checkbox/link/… (AX* or UIA ControlType). got=" +
        (uia.role || base.role)
    };
  }
  return Object.assign({}, base, {
    controlType: uia.controlType,
    axRole: uia.axRole || base.role
  });
}

/**
 * Shared PowerShell helper functions for Windows UIA scripts.
 * @returns {string[]}
 */
function windowsUiaScriptHelpers() {
  return [
    "function Oracle-UiaClean([string]$s){",
    "  if($null -eq $s){return ''}",
    "  $t=($s -replace '[\\r\\n\\t]+',' ')",
    "  if($t.Length -gt 200){$t=$t.Substring(0,200)}",
    "  return $t",
    "}",
    "function Oracle-UiaEmit([string]$tag,[string[]]$parts){",
    "  $line=$tag",
    "  foreach($p in $parts){$line=$line+[char]9+[string]$p}",
    "  Write-Output $line",
    "}",
    "function Oracle-UiaClick($el){",
    "  $inv=$null",
    "  try{$inv=$el.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)}catch{}",
    "  if($inv){$inv.Invoke(); return}",
    "  $pt=$el.GetClickablePoint()",
    "  Add-Type -AssemblyName System.Windows.Forms",
    "  Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class OracleUiaMouse { [DllImport(\"user32.dll\")] public static extern bool SetCursorPos(int X,int Y); [DllImport(\"user32.dll\")] public static extern void mouse_event(uint f,uint dx,uint dy,uint data,UIntPtr extra); }'",
    "  [OracleUiaMouse]::SetCursorPos([int]$pt.X,[int]$pt.Y)|Out-Null",
    "  Start-Sleep -Milliseconds 40",
    "  [OracleUiaMouse]::mouse_event(0x0002,0,0,0,[UIntPtr]::Zero)",
    "  Start-Sleep -Milliseconds 40",
    "  [OracleUiaMouse]::mouse_event(0x0004,0,0,0,[UIntPtr]::Zero)",
    "}"
  ];
}

/**
 * Build PowerShell UI Automation script for menuAx menu-bar path walk.
 * Walks MenuBar → MenuItem(+ExpandCollapse) → … → leaf Invoke/click.
 * Stdout: AX_MENU\\tseg0\\tseg1… ; AX_DONE\\t1 (shared with macOS AX).
 * @param {{process?:string,match?:string,path?:string[],menu?:string,item?:string,submenu?:string,submenus?:string[]}} query
 */
function buildWindowsUiaMenuScript(query = {}) {
  const q = query || {};
  const resolved =
    Array.isArray(q.path) && q.path.length >= MACOS_AX_MENU_PATH_MIN
      ? normalizeMacosAxMenuPath({ path: q.path })
      : normalizeMacosAxMenuPath(q);
  const pathSegs =
    resolved && resolved.ok
      ? resolved.path
      : [
          sanitizeMacosAxTitle(q.menu || "", 120),
          sanitizeMacosAxTitle(q.item || q.title || "", 200)
        ].filter(Boolean);
  const processName = sanitizeMacosAxTitle(q.process || "", 120).replace(/\.exe$/i, "");
  const match = normalizeMacosAxMatchMode(q.match);
  const pathLits = pathSegs.map((s) => powershellStringLiteral(s));
  const procLit = powershellStringLiteral(processName);
  const matchLit = powershellStringLiteral(match);
  return [
    "$ErrorActionPreference='Stop'",
    "Add-Type -AssemblyName UIAutomationClient",
    "Add-Type -AssemblyName UIAutomationTypes"
  ]
    .concat(windowsUiaScriptHelpers())
    .concat([
      "function Oracle-UiaMenuLabel([string]$s){ return (Oracle-UiaClean (($s -replace '&',''))) }",
      "function Oracle-UiaNameMatch([string]$name,[string]$want,[string]$mode){",
      "  $n=Oracle-UiaMenuLabel $name; $w=Oracle-UiaMenuLabel $want",
      "  if(-not $w){return $true}",
      "  if($mode -eq 'exact'){ return ($n -ieq $w) }",
      "  if($mode -eq 'startsWith'){ return $n.StartsWith($w,[StringComparison]::OrdinalIgnoreCase) }",
      "  if($mode -eq 'endsWith'){ return $n.EndsWith($w,[StringComparison]::OrdinalIgnoreCase) }",
      "  return ($n.IndexOf($w,[StringComparison]::OrdinalIgnoreCase) -ge 0)",
      "}",
      "function Oracle-UiaFindMenuNamed($root,$want,[string]$mode){",
      "  if($null -eq $root){return $null}",
      "  $types=@([System.Windows.Automation.ControlType]::MenuItem,[System.Windows.Automation.ControlType]::Menu,[System.Windows.Automation.ControlType]::Button)",
      "  foreach($scope in @([System.Windows.Automation.TreeScope]::Children,[System.Windows.Automation.TreeScope]::Descendants)){",
      "    foreach($ct in $types){",
      "      $cond=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty,$ct)",
      "      foreach($el in $root.FindAll($scope,$cond)){",
      "        if($null -eq $el){continue}",
      "        try{",
      "          if(Oracle-UiaNameMatch ([string]$el.Current.Name) $want $mode){ return $el }",
      "        }catch{}",
      "      }",
      "    }",
      "  }",
      "  return $null",
      "}",
      "function Oracle-UiaExpandMenu($el){",
      "  $ec=$null",
      "  try{$ec=$el.GetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern)}catch{}",
      "  if($ec){",
      "    try{",
      "      if([int]$ec.Current.ExpandCollapseState -ne 1){ $ec.Expand() }",
      "      return",
      "    }catch{}",
      "  }",
      "  Oracle-UiaClick $el",
      "}",
      "$pathSegs=@(" + pathLits.join(",") + ")",
      "$wantProc=" + procLit,
      "$matchMode=" + matchLit,
      "if($pathSegs.Count -lt 2){Oracle-UiaEmit 'AX_ERROR' @('BAD_AX_QUERY'); exit 1}",
      "$root=[System.Windows.Automation.AutomationElement]::RootElement",
      "$pidSet=$null",
      "if($wantProc){",
      "  $procs=@(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -ieq $wantProc -or ($_.ProcessName + '.exe') -ieq $wantProc })",
      "  if(-not $procs -or $procs.Count -lt 1){Oracle-UiaEmit 'AX_ERROR' @('AX_PROCESS_NOT_FOUND'); exit 1}",
      "  $pidSet=@{}",
      "  foreach($p in $procs){$pidSet[[int]$p.Id]=$true}",
      "}",
      "$menuBarCond=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::MenuBar)",
      "$menuBars=New-Object System.Collections.Generic.List[object]",
      "foreach($w in $root.FindAll([System.Windows.Automation.TreeScope]::Children,(New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Window)))){",
      "  if($null -eq $w){continue}",
      "  if($pidSet){ try{if(-not $pidSet.ContainsKey([int]$w.Current.ProcessId)){continue}}catch{continue} }",
      "  foreach($mb in $w.FindAll([System.Windows.Automation.TreeScope]::Descendants,$menuBarCond)){",
      "    if($null -ne $mb){ $menuBars.Add($mb) | Out-Null }",
      "  }",
      "}",
      "if($menuBars.Count -lt 1){",
      "  foreach($mb in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants,$menuBarCond)){",
      "    if($null -eq $mb){continue}",
      "    if($pidSet){ try{if(-not $pidSet.ContainsKey([int]$mb.Current.ProcessId)){continue}}catch{continue} }",
      "    $menuBars.Add($mb) | Out-Null",
      "  }",
      "}",
      "if($menuBars.Count -lt 1){Oracle-UiaEmit 'AX_ERROR' @('AX_MENU_NOT_FOUND'); exit 1}",
      "$walked=$false",
      "foreach($menuBar in $menuBars){",
      "  try{",
      "    $current=$menuBar",
      "    for($i=0;$i -lt $pathSegs.Count;$i++){",
      "      $seg=[string]$pathSegs[$i]",
      "      $el=Oracle-UiaFindMenuNamed $current $seg $matchMode",
      "      if($null -eq $el){ throw 'AX_MENU_NOT_FOUND' }",
      "      $isLeaf=($i -eq ($pathSegs.Count-1))",
      "      if($isLeaf){",
      "        Oracle-UiaClick $el",
      "      }else{",
      "        Oracle-UiaExpandMenu $el",
      "        Start-Sleep -Milliseconds 140",
      "        $nextMenu=$null",
      "        $menuCond=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Menu)",
      "        foreach($scope in @([System.Windows.Automation.TreeScope]::Children,[System.Windows.Automation.TreeScope]::Descendants)){",
      "          $found=$el.FindFirst($scope,$menuCond)",
      "          if($null -ne $found){ $nextMenu=$found; break }",
      "        }",
      "        if($null -eq $nextMenu){",
      "          foreach($mb2 in $menuBars){",
      "            $found2=$mb2.FindFirst([System.Windows.Automation.TreeScope]::Descendants,$menuCond)",
      "            if($null -ne $found2){ $nextMenu=$found2; break }",
      "          }",
      "        }",
      "        if($null -ne $nextMenu){ $current=$nextMenu } else { $current=$el }",
      "      }",
      "    }",
      "    $walked=$true",
      "    break",
      "  }catch{}",
      "}",
      "if(-not $walked){Oracle-UiaEmit 'AX_ERROR' @('AX_MENU_NOT_FOUND'); exit 1}",
      "$clean=@()",
      "foreach($s in $pathSegs){ $clean += ,(Oracle-UiaMenuLabel ([string]$s)) }",
      "Oracle-UiaEmit 'AX_MENU' $clean",
      "Oracle-UiaEmit 'AX_DONE' @('1')",
      "exit 0"
    ])
    .join("\n");
}

/**
 * Build PowerShell UI Automation script for click/list/focus/setvalue/toggle/select/menu.
 * Stdout protocol matches macOS AX tags (AX_HIT / AX_CLICKED / AX_FOCUSED / AX_SET_VALUE /
 * AX_TOGGLED / AX_SELECTED / AX_MENU / AX_DONE / AX_ERROR) so agent UI + summarize stay shared.
 * @param {"click"|"list"|"focus"|"setvalue"|"toggle"|"select"|"menu"|string} mode
 * @param {{role?:string,controlType?:string,title?:string,process?:string,index?:number,match?:string,limit?:number,value?:string,toggleState?:null|0|1,path?:string[],menu?:string,item?:string,submenu?:string,submenus?:string[]}} query
 */
function buildWindowsUiaScript(mode, query = {}) {
  const q = query || {};
  const axAction = normalizeMacosAxMode(mode || "click");
  if (axAction === "menu") {
    return buildWindowsUiaMenuScript(q);
  }
  const resolvedType =
    q.controlType ||
    (resolveWindowsUiaControlType(q.role || q.axRole || "").controlType || "");
  const title = sanitizeMacosAxTitle(q.title || "", 200);
  const processName = sanitizeMacosAxTitle(q.process || "", 120).replace(/\.exe$/i, "");
  let index = Number(q.index != null ? q.index : 0);
  if (!Number.isFinite(index) || index < 0) index = 0;
  index = Math.min(Math.floor(index), 200);
  const match = normalizeMacosAxMatchMode(q.match);
  const named = !!q.named;
  const enabledFilter = q.enabled === true ? 1 : q.enabled === false ? 0 : -1;
  const visibleFilter = q.visible === true ? 1 : q.visible === false ? 0 : -1;
  let limit = Number(q.limit != null ? q.limit : 20);
  if (!Number.isFinite(limit) || limit < 1) limit = 20;
  limit = Math.min(Math.floor(limit), 50);
  const setValueText = sanitizeMacosAxValue(q.value != null ? q.value : "");
  let desiredToggle = -1;
  if (q.toggleState === 0 || q.toggleState === 1) desiredToggle = q.toggleState;

  const typeLit = powershellStringLiteral(resolvedType);
  const titleLit = powershellStringLiteral(title);
  const procLit = powershellStringLiteral(processName);
  const matchLit = powershellStringLiteral(match);
  const actionLit = powershellStringLiteral(axAction);
  const valueLit = powershellStringLiteral(setValueText);

  // Compact PowerShell: FindAll by ControlType (optional), filter Name/Process, emit AX_* TSV.
  // Tabs via Oracle-UiaEmit (+[char]9) — single-quoted PS strings do not expand `t.
  return [
    "$ErrorActionPreference='Stop'",
    "Add-Type -AssemblyName UIAutomationClient",
    "Add-Type -AssemblyName UIAutomationTypes"
  ]
    .concat(windowsUiaScriptHelpers())
    .concat([
    "function Oracle-UiaTitleMatch([string]$name,[string]$help,[string]$want,[string]$mode){",
    "  if(-not $want){return $true}",
    "  if($mode -eq 'exact'){ return ($name -ieq $want -or $help -ieq $want) }",
    "  if($mode -eq 'startsWith'){",
    "    return ($name.StartsWith($want,[StringComparison]::OrdinalIgnoreCase) -or $help.StartsWith($want,[StringComparison]::OrdinalIgnoreCase))",
    "  }",
    "  if($mode -eq 'endsWith'){",
    "    return ($name.EndsWith($want,[StringComparison]::OrdinalIgnoreCase) -or $help.EndsWith($want,[StringComparison]::OrdinalIgnoreCase))",
    "  }",
    "  return ($name.IndexOf($want,[StringComparison]::OrdinalIgnoreCase) -ge 0 -or $help.IndexOf($want,[StringComparison]::OrdinalIgnoreCase) -ge 0)",
    "}",
    "$action=" + actionLit,
    "$wantType=" + typeLit,
    "$wantTitle=" + titleLit,
    "$wantProc=" + procLit,
    "$matchMode=" + matchLit,
    "$requireNamed=" + (named ? "$true" : "$false"),
    "$enabledFilter=" + String(enabledFilter),
    "$visibleFilter=" + String(visibleFilter),
    "$pickIndex=" + String(index),
    "$limit=" + String(limit),
    "$setValue=" + valueLit,
    "$desiredToggle=" + String(desiredToggle),
    "$root=[System.Windows.Automation.AutomationElement]::RootElement",
    "$scope=[System.Windows.Automation.TreeScope]::Subtree",
    "if($wantType){",
    "  try{$ct=[System.Windows.Automation.ControlType]::$wantType}catch{Oracle-UiaEmit 'AX_ERROR' @('BAD_AX_ROLE'); exit 1}",
    "  $cond=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty,$ct)",
    "}elseif($wantTitle -and $matchMode -eq 'exact'){",
    "  $cond=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::NameProperty,$wantTitle)",
    "}else{",
    "  $winType=[System.Windows.Automation.ControlType]::Window",
    "  $cond=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty,$winType)",
    "}",
    "$pidSet=$null",
    "if($wantProc){",
    "  $procs=@(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -ieq $wantProc -or ($_.ProcessName + '.exe') -ieq $wantProc })",
    "  if(-not $procs -or $procs.Count -lt 1){Oracle-UiaEmit 'AX_ERROR' @('AX_PROCESS_NOT_FOUND'); exit 1}",
    "  $pidSet=@{}",
    "  foreach($p in $procs){$pidSet[[int]$p.Id]=$true}",
    "}",
    "$roots=New-Object System.Collections.Generic.List[object]",
    "if($wantType -or ($wantTitle -and $matchMode -eq 'exact')){",
    "  $roots.Add($root) | Out-Null",
    "}else{",
    "  foreach($w in $root.FindAll([System.Windows.Automation.TreeScope]::Children,$cond)){",
    "    if($null -eq $w){continue}",
    "    if($pidSet){",
    "      try{if(-not $pidSet.ContainsKey([int]$w.Current.ProcessId)){continue}}catch{continue}",
    "    }",
    "    $roots.Add($w) | Out-Null",
    "  }",
    "  if($roots.Count -lt 1){$roots.Add($root) | Out-Null}",
    "  $cond=[System.Windows.Automation.Condition]::TrueCondition",
    "}",
    "$hits=New-Object System.Collections.Generic.List[object]",
    "foreach($searchRoot in $roots){",
    "  foreach($el in $searchRoot.FindAll($scope,$cond)){",
    "    if($null -eq $el){continue}",
    "    try{",
    "      $pid=[int]$el.Current.ProcessId",
    "      if($pidSet -and -not $pidSet.ContainsKey($pid)){continue}",
    "      $name=Oracle-UiaClean ([string]$el.Current.Name)",
    "      $help=Oracle-UiaClean ([string]$el.Current.HelpText)",
    "      if($wantTitle -and -not (Oracle-UiaTitleMatch $name $help $wantTitle $matchMode)){continue}",
    "      if($requireNamed -and -not $name -and -not $help){continue}",
    "      $isEnabled=$true",
    "      try{$isEnabled=[bool]$el.Current.IsEnabled}catch{}",
    "      if($enabledFilter -eq 1 -and -not $isEnabled){continue}",
    "      if($enabledFilter -eq 0 -and $isEnabled){continue}",
    "      $isVisible=$true",
    "      try{$isVisible=(-not [bool]$el.Current.IsOffscreen)}catch{}",
    "      if($visibleFilter -eq 1 -and -not $isVisible){continue}",
    "      if($visibleFilter -eq 0 -and $isVisible){continue}",
    "      $roleName=Oracle-UiaClean ([string]$el.Current.ControlType.ProgrammaticName)",
    "      if($roleName.StartsWith('ControlType.')){$roleName=$roleName.Substring(12)}",
    "      $enFlag=($(if($isEnabled){'1'}else{'0'}))",
    "      $visFlag=($(if($isVisible){'1'}else{'0'}))",
    "      $hits.Add([pscustomobject]@{El=$el;Role=$roleName;Name=$name;Help=$help;Enabled=$enFlag;Visible=$visFlag}) | Out-Null",
    "      if($action -ne 'list' -and $hits.Count -gt ($pickIndex+8)){break}",
    "    }catch{}",
    "  }",
    "  if($action -ne 'list' -and $hits.Count -gt ($pickIndex+8)){break}",
    "}",
    "if($hits.Count -lt 1){Oracle-UiaEmit 'AX_ERROR' @('AX_NOT_FOUND'); exit 1}",
    "$emitLimit=[Math]::Min($hits.Count,$limit)",
    "for($i=0;$i -lt $emitLimit;$i++){",
    "  $h=$hits[$i]",
    "  Oracle-UiaEmit 'AX_HIT' @([string]$i,$h.Role,$h.Name,$h.Help,$h.Enabled,$h.Visible)",
    "}",
    "if($action -eq 'list'){Oracle-UiaEmit 'AX_DONE' @([string]$hits.Count); exit 0}",
    "if($pickIndex -ge $hits.Count){Oracle-UiaEmit 'AX_ERROR' @('AX_INDEX_OOB'); exit 1}",
    "$target=$hits[$pickIndex]",
    "if($action -eq 'focus'){",
    "  try{",
    "    $target.El.SetFocus()",
    "    Oracle-UiaEmit 'AX_FOCUSED' @([string]$pickIndex,$target.Role,$target.Name)",
    "    Oracle-UiaEmit 'AX_DONE' @([string]$hits.Count)",
    "    exit 0",
    "  }catch{Oracle-UiaEmit 'AX_ERROR' @('AX_FOCUS_FAILED'); exit 1}",
    "}",
    "if($action -eq 'setvalue'){",
    "  try{",
    "    try{$target.El.SetFocus()}catch{}",
    "    $vp=$null",
    "    try{$vp=$target.El.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)}catch{}",
    "    if(-not $vp){Oracle-UiaEmit 'AX_ERROR' @('AX_SET_VALUE_FAILED'); exit 1}",
    "    if($vp.Current.IsReadOnly){Oracle-UiaEmit 'AX_ERROR' @('AX_SET_VALUE_FAILED'); exit 1}",
    "    $vp.SetValue([string]$setValue)",
    "    Oracle-UiaEmit 'AX_SET_VALUE' @([string]$pickIndex,$target.Role,$target.Name,(Oracle-UiaClean ([string]$setValue)))",
    "    Oracle-UiaEmit 'AX_DONE' @([string]$hits.Count)",
    "    exit 0",
    "  }catch{Oracle-UiaEmit 'AX_ERROR' @('AX_SET_VALUE_FAILED'); exit 1}",
    "}",
    "if($action -eq 'toggle'){",
    "  try{",
    "    $tp=$null",
    "    try{$tp=$target.El.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern)}catch{}",
    "    if(-not $tp){",
    "      if($desiredToggle -ne -1){Oracle-UiaEmit 'AX_ERROR' @('AX_TOGGLE_FAILED'); exit 1}",
    "      Oracle-UiaClick $target.El",
    "      Oracle-UiaEmit 'AX_TOGGLED' @([string]$pickIndex,$target.Role,$target.Name,'0')",
    "      Oracle-UiaEmit 'AX_DONE' @([string]$hits.Count)",
    "      exit 0",
    "    }",
    "    $cur=[int]$tp.Current.ToggleState",
    "    if($desiredToggle -eq -1){",
    "      $tp.Toggle()",
    "    }elseif($cur -ne $desiredToggle){",
    "      $tp.Toggle()",
    "      $cur=[int]$tp.Current.ToggleState",
    "      if($cur -ne $desiredToggle){$tp.Toggle(); $cur=[int]$tp.Current.ToggleState}",
    "    }",
    "    $final=[int]$tp.Current.ToggleState",
    "    if($final -gt 1){$final=($(if($desiredToggle -ne -1){$desiredToggle}else{0}))}",
    "    if($desiredToggle -ne -1 -and $final -ne $desiredToggle){Oracle-UiaEmit 'AX_ERROR' @('AX_TOGGLE_FAILED'); exit 1}",
    "    Oracle-UiaEmit 'AX_TOGGLED' @([string]$pickIndex,$target.Role,$target.Name,[string]$final)",
    "    Oracle-UiaEmit 'AX_DONE' @([string]$hits.Count)",
    "    exit 0",
    "  }catch{Oracle-UiaEmit 'AX_ERROR' @('AX_TOGGLE_FAILED'); exit 1}",
    "}",
    "if($action -eq 'select'){",
    "  try{",
    "    $sp=$null",
    "    try{$sp=$target.El.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)}catch{}",
    "    if($sp){$sp.Select()}else{Oracle-UiaClick $target.El}",
    "    Oracle-UiaEmit 'AX_SELECTED' @([string]$pickIndex,$target.Role,$target.Name)",
    "    Oracle-UiaEmit 'AX_DONE' @([string]$hits.Count)",
    "    exit 0",
    "  }catch{Oracle-UiaEmit 'AX_ERROR' @('AX_SELECT_FAILED'); exit 1}",
    "}",
    "try{",
    "  Oracle-UiaClick $target.El",
    "  Oracle-UiaEmit 'AX_CLICKED' @([string]$pickIndex,$target.Role,$target.Name)",
    "  Oracle-UiaEmit 'AX_DONE' @([string]$hits.Count)",
    "  exit 0",
    "}catch{Oracle-UiaEmit 'AX_ERROR' @('AX_ERROR'); exit 1}"
  ]).join("\n");
}

/**
 * Wrap a PowerShell script for trackedExec (Windows desktop UIA).
 * @param {string} script
 */
function buildWindowsUiaPowerShellCommand(script) {
  return "powershell -NoProfile -ExecutionPolicy Bypass -Command " + JSON.stringify(String(script || ""));
}

/**
 * Shape trackedExec/PowerShell result for Windows UIA click/list/focus/setValue/toggle/select/menu.
 * Reuses AX stdout protocol + failure codes for agent UI parity.
 * @param {{code?:number,stdout?:string,stderr?:string,timedOut?:boolean,canceled?:boolean}|null|undefined} result
 * @param {Record<string, unknown>} [meta]
 */
function summarizeWindowsUiaResult(result, meta = {}) {
  const r = result || {};
  const base = Object.assign({}, meta || {});
  if (r.canceled) {
    return Object.assign(base, {
      ok: false,
      canceled: true,
      timedOut: false,
      code: "CANCELED",
      error: "CANCELED: Windows UIA desktop action aborted",
      engine: "uia"
    });
  }
  if (r.timedOut || r.code === 124) {
    return Object.assign(base, {
      ok: false,
      canceled: false,
      timedOut: true,
      code: "TIMEOUT",
      error: "TIMEOUT: Windows UIA desktop action timed out",
      engine: "uia"
    });
  }
  const parsed = parseMacosAxScriptOutput(r.stdout);
  if (parsed.errorCode) {
    const enriched = Object.assign({}, meta || {}, {
      total: parsed.total,
      hits: parsed.hits
    });
    return Object.assign(base, {
      ok: false,
      code: parsed.errorCode,
      error: describeMacosAxFailure(parsed.errorCode, parsed.errorCode, enriched),
      hits: parsed.hits,
      total: parsed.total,
      query: formatMacosAxQueryLabel(meta || {}),
      engine: "uia",
      stderr: String(r.stderr || "").slice(0, 2000)
    });
  }
  const errText = String(r.stderr || "").trim();
  if (r.code && r.code !== 0) {
    const axCode = classifyMacosAxFailure(errText || r.stdout || "");
    const enriched = Object.assign({}, meta || {}, {
      total: parsed.total,
      hits: parsed.hits
    });
    return Object.assign(base, {
      ok: false,
      code: axCode || "WINDOWS_UIA_FAILED",
      error: axCode
        ? describeMacosAxFailure(axCode, errText || axCode, enriched)
        : errText || "WINDOWS_UIA_FAILED: powershell exited " + r.code,
      hits: parsed.hits,
      total: parsed.total != null ? parsed.total : base.total,
      query: formatMacosAxQueryLabel(meta || {}),
      engine: "uia",
      stderr: String(r.stderr || "").slice(0, 2000)
    });
  }
  const shaped = summarizeMacosAxResult(
    { code: 0, stdout: r.stdout || "", stderr: "" },
    Object.assign({}, meta || {}, { engine: "uia" })
  );
  if (shaped && shaped.ok) shaped.engine = "uia";
  return shaped;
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
 * JXA (Cocoa CGEvent) mouse move / optional multi-button click (left/right/middle, 1–3 clicks).
 * Quartz Y is flipped vs top-left screenshot / Electron coords.
 * @param {"moveMouse"|"click"|string} action
 * @param {unknown} x
 * @param {unknown} y
 * @param {{button?:unknown,clicks?:unknown}} [opts]
 */
function buildMacosMouseJxaScript(action, x, y, opts = {}) {
  const xi = Math.max(0, Math.round(Number(x) || 0));
  const yi = Math.max(0, Math.round(Number(y) || 0));
  const resolved = resolveDesktopMouseClickOptions(action, opts || {});
  const doClick = resolved.ok && resolved.type === "click";
  const button = resolved.ok ? resolved.button : "left";
  const clicks = resolved.ok ? resolved.clicks || 1 : 1;
  let downEvt = "$.kCGEventLeftMouseDown";
  let upEvt = "$.kCGEventLeftMouseUp";
  // Quartz mouse button: 0=left, 1=right, 2=center, 3=back(X1), 4=forward(X2).
  let btnConst = "$.kCGMouseButtonLeft";
  if (button === "right") {
    downEvt = "$.kCGEventRightMouseDown";
    upEvt = "$.kCGEventRightMouseUp";
    btnConst = "$.kCGMouseButtonRight";
  } else if (button === "middle") {
    downEvt = "$.kCGEventOtherMouseDown";
    upEvt = "$.kCGEventOtherMouseUp";
    btnConst = "$.kCGMouseButtonCenter";
  } else if (button === "back") {
    downEvt = "$.kCGEventOtherMouseDown";
    upEvt = "$.kCGEventOtherMouseUp";
    btnConst = "3";
  } else if (button === "forward") {
    downEvt = "$.kCGEventOtherMouseDown";
    upEvt = "$.kCGEventOtherMouseUp";
    btnConst = "4";
  }
  const clickLines = [];
  if (doClick) {
    for (let i = 1; i <= clicks; i += 1) {
      clickLines.push(
        "var down" + i + " = $.CGEventCreateMouseEvent(null, " + downEvt + ", pt, " + btnConst + ");",
        "$.CGEventSetIntegerValueField(down" + i + ", $.kCGMouseEventClickState, " + i + ");",
        "var up" + i + " = $.CGEventCreateMouseEvent(null, " + upEvt + ", pt, " + btnConst + ");",
        "$.CGEventSetIntegerValueField(up" + i + ", $.kCGMouseEventClickState, " + i + ");",
        "$.CGEventPost($.kCGHIDEventTap, down" + i + ");",
        "delay(0.05);",
        "$.CGEventPost($.kCGHIDEventTap, up" + i + ");"
      );
      if (i < clicks) clickLines.push("delay(0.06);");
    }
  }
  return [
    "ObjC.import('Cocoa');",
    "var x = " + xi + ";",
    "var y = " + yi + ";",
    "var displayH = $.CGDisplayPixelsHigh($.CGMainDisplayID());",
    "var pt = $.CGPointMake(x, displayH - y);",
    "var move = $.CGEventCreateMouseEvent(null, $.kCGEventMouseMoved, pt, $.kCGMouseButtonLeft);",
    "$.CGEventPost($.kCGHIDEventTap, move);",
    clickLines.join("\n")
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * AppleScript System Events typing (newlines → key code 36). Caps at 4000 chars.
 * When delayMs > 0, types character-by-character with AppleScript `delay` between keys
 * (slow UIs). delayMs 0 keeps the fast whole-line keystroke path.
 * @param {unknown} text
 * @param {unknown} [delayMs]
 */
function buildMacosTypeTextScript(text, delayMs) {
  const delay = normalizeDesktopTypeTextDelay(
    delayMs == null || delayMs === "" ? DESKTOP_TYPE_TEXT_DELAY_DEFAULT : delayMs
  );
  const t = String(text == null ? "" : text).slice(0, 4000);
  const lines = ['tell application "System Events"'];
  if (delay <= 0) {
    const parts = t.split(/\r\n|\n|\r/);
    for (let i = 0; i < parts.length; i += 1) {
      if (parts[i]) lines.push("  keystroke " + applescriptStringLiteral(parts[i]));
      if (i < parts.length - 1) lines.push("  key code 36");
    }
  } else {
    const delaySec = Math.max(0.001, delay / 1000);
    const delayLit = String(Number(delaySec.toFixed(3)));
    for (let i = 0; i < t.length; i += 1) {
      const ch = t[i];
      if (ch === "\r") continue;
      if (ch === "\n") lines.push("  key code 36");
      else lines.push("  keystroke " + applescriptStringLiteral(ch));
      if (i < t.length - 1 && t[i + 1] !== "\r") lines.push("  delay " + delayLit);
    }
  }
  if (lines.length === 1) {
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
 * Build AppleScript/JXA for a parsed/raw hotkey.
 * holdMs 0 → System Events tap (AppleScript). holdMs > 0 → CGEvent key-down/hold/key-up (JXA).
 * times > 1 → repeat the full press with an inter-press gap between taps.
 * Returns `{ script, parsed, hold, times, gap, language }` or `{ error }`.
 * @param {unknown} keys
 * @param {unknown} [holdMs]
 * @param {unknown} [times]
 * @param {unknown} [gapMs]
 */
function buildMacosHotkeyScript(keys, holdMs, times, gapMs) {
  const parsed = parseDesktopHotkeyKeys(keys);
  if (parsed.error) {
    return { error: parsed.error, parsed, script: "", hold: 0, times: 1, gap: DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT, language: "AppleScript" };
  }
  const hold = normalizeDesktopHotkeyHoldMs(
    holdMs == null || holdMs === "" ? DESKTOP_HOTKEY_HOLD_MS_DEFAULT : holdMs
  );
  const pressTimes = normalizeDesktopHotkeyTimes(
    times == null || times === "" ? DESKTOP_HOTKEY_TIMES_DEFAULT : times
  );
  const gap = normalizeDesktopHotkeyTimesGapMs(
    gapMs == null || gapMs === "" ? DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT : gapMs
  );
  const gapSec = formatDesktopHotkeyHoldSleepSeconds(gap);
  if (hold > 0) {
    const keyCode = resolveMacosHotkeyKeyCode(parsed.key);
    if (keyCode == null) {
      return { error: "BAD_KEYS", parsed, script: "", hold, times: pressTimes, gap, language: "JavaScript" };
    }
    const delaySec = formatDesktopHotkeyHoldSleepSeconds(hold);
    const modCodes = [];
    // Left modifier keycodes: command=55, shift=56, option=58, control=59
    if (parsed.modifiers.command) modCodes.push(55);
    if (parsed.modifiers.shift) modCodes.push(56);
    if (parsed.modifiers.option) modCodes.push(58);
    if (parsed.modifiers.control) modCodes.push(59);
    const lines = [
      "ObjC.import('Cocoa');",
      "var src = $.CGEventSourceCreate($.kCGEventSourceStateHIDSystemState);"
    ];
    for (let t = 0; t < pressTimes; t += 1) {
      if (t > 0 && gap > 0) lines.push("delay(" + gapSec + ");");
      for (let i = 0; i < modCodes.length; i += 1) {
        lines.push(
          "$.CGEventPost($.kCGHIDEventTap, $.CGEventCreateKeyboardEvent(src, " +
            modCodes[i] +
            ", true));"
        );
      }
      lines.push(
        "$.CGEventPost($.kCGHIDEventTap, $.CGEventCreateKeyboardEvent(src, " + keyCode + ", true));",
        "delay(" + delaySec + ");",
        "$.CGEventPost($.kCGHIDEventTap, $.CGEventCreateKeyboardEvent(src, " + keyCode + ", false));"
      );
      for (let i = modCodes.length - 1; i >= 0; i -= 1) {
        lines.push(
          "$.CGEventPost($.kCGHIDEventTap, $.CGEventCreateKeyboardEvent(src, " +
            modCodes[i] +
            ", false));"
        );
      }
    }
    return { script: lines.join("\n"), parsed, hold, times: pressTimes, gap, language: "JavaScript" };
  }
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
    return { error: "BAD_KEYS", parsed, script: "", hold: 0, times: pressTimes, gap, language: "AppleScript" };
  }
  const body = [];
  for (let t = 0; t < pressTimes; t += 1) {
    if (t > 0 && gap > 0) body.push("  delay " + gapSec);
    body.push(stroke);
  }
  return {
    script: ['tell application "System Events"'].concat(body, ["end tell"]).join("\n"),
    parsed,
    hold: 0,
    times: pressTimes,
    gap,
    language: "AppleScript"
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

/** xdotool keysym names for special keys (hotkey). */
const LINUX_XDOTOOL_KEY_NAMES = {
  ENTER: "Return",
  RETURN: "Return",
  TAB: "Tab",
  ESC: "Escape",
  ESCAPE: "Escape",
  DELETE: "Delete",
  BACKSPACE: "BackSpace",
  SPACE: "space",
  UP: "Up",
  DOWN: "Down",
  LEFT: "Left",
  RIGHT: "Right",
  F1: "F1",
  F2: "F2",
  F3: "F3",
  F4: "F4",
  F5: "F5",
  F6: "F6",
  F7: "F7",
  F8: "F8",
  F9: "F9",
  F10: "F10",
  F11: "F11",
  F12: "F12"
};

/** wtype / xkb key names for special keys (hotkey). */
const LINUX_WTYPE_KEY_NAMES = Object.assign({}, LINUX_XDOTOOL_KEY_NAMES, {
  SPACE: "space"
});

/** Linux input-event-codes for ydotool key down/up (KEY:1 KEY:0). */
const LINUX_YDOTOOL_KEY_CODES = {
  ENTER: 28,
  RETURN: 28,
  TAB: 15,
  ESC: 1,
  ESCAPE: 1,
  BACKSPACE: 14,
  DELETE: 111,
  SPACE: 57,
  UP: 103,
  DOWN: 108,
  LEFT: 105,
  RIGHT: 106,
  F1: 59,
  F2: 60,
  F3: 61,
  F4: 62,
  F5: 63,
  F6: 64,
  F7: 65,
  F8: 66,
  F9: 67,
  F10: 68,
  F11: 87,
  F12: 88
};

const LINUX_YDOTOOL_LETTER_CODES = {
  a: 30,
  b: 48,
  c: 46,
  d: 32,
  e: 18,
  f: 33,
  g: 34,
  h: 35,
  i: 23,
  j: 36,
  k: 37,
  l: 38,
  m: 50,
  n: 49,
  o: 24,
  p: 25,
  q: 16,
  r: 19,
  s: 31,
  t: 20,
  u: 22,
  v: 47,
  w: 17,
  x: 45,
  y: 21,
  z: 44,
  "1": 2,
  "2": 3,
  "3": 4,
  "4": 5,
  "5": 6,
  "6": 7,
  "7": 8,
  "8": 9,
  "9": 10,
  "0": 11
};

/** ydotool left-button full click (down|up bitmask). */
const LINUX_YDOTOOL_BTN_LEFT_CLICK = "0xC0";
/** ydotool right-button full click (down|up bitmask). */
const LINUX_YDOTOOL_BTN_RIGHT_CLICK = "0xC1";
/** ydotool middle-button full click (down|up bitmask). */
const LINUX_YDOTOOL_BTN_MIDDLE_CLICK = "0xC2";
/** ydotool back/side (BTN_SIDE / X1) full click. */
const LINUX_YDOTOOL_BTN_BACK_CLICK = "0xC3";
/** ydotool forward/extra (BTN_EXTRA / X2) full click. */
const LINUX_YDOTOOL_BTN_FORWARD_CLICK = "0xC4";

/** Max click repetitions for desktopAction click / doubleClick (triple allowed). */
const DESKTOP_MOUSE_CLICK_COUNT_MAX = 3;
const DESKTOP_MOUSE_CLICK_COUNT_DEFAULT = 1;

/** Max |dx|/|dy| notches for desktopAction scroll (wheel ticks). */
const DESKTOP_MOUSE_SCROLL_DELTA_MAX = 50;
/** Default vertical notches when scroll has no dx/dy/direction (scroll down). */
const DESKTOP_MOUSE_SCROLL_DEFAULT = 3;
/** Windows WHEEL_DELTA per notch. */
const DESKTOP_MOUSE_SCROLL_WHEEL_DELTA = 120;

/**
 * Normalize a mouse pixel coordinate (allows negatives for multi-monitor virtual desktops).
 * @param {unknown} value
 * @param {number} [fallback=0]
 * @returns {number}
 */
function normalizeDesktopMouseCoord(value, fallback = 0) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) {
    const fb = Math.round(Number(fallback));
    return Number.isFinite(fb) ? fb : 0;
  }
  return n;
}

/**
 * Resolve screenClamp mode from desktopAction opts.
 * Default clamp (snap to virtual desktop). reject → OUT_OF_SCREEN. off → no clamp.
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {"clamp"|"reject"|"off"}
 */
function resolveDesktopMouseScreenClampMode(opts) {
  const o = opts || {};
  const raw =
    o.screenClamp != null
      ? o.screenClamp
      : o.clampScreen != null
        ? o.clampScreen
        : o.clampCoords != null
          ? o.clampCoords
          : o.clamp;
  if (raw === false || raw === 0 || raw === "0") return "off";
  const s = String(raw == null ? "clamp" : raw)
    .trim()
    .toLowerCase();
  if (!s || s === "clamp" || s === "true" || s === "on" || s === "yes" || s === "1") return "clamp";
  if (s === "off" || s === "none" || s === "false" || s === "no" || s === "disable" || s === "disabled") {
    return "off";
  }
  if (s === "reject" || s === "error" || s === "strict" || s === "fail") return "reject";
  return "clamp";
}

/**
 * Normalize a DIP rect {x,y,width,height}. Returns null when invalid.
 * @param {unknown} rect
 * @returns {{x:number,y:number,width:number,height:number}|null}
 */
function normalizeDesktopRect(rect) {
  if (!rect || typeof rect !== "object") return null;
  const r = /** @type {Record<string, unknown>} */ (rect);
  const x = Math.round(Number(r.x));
  const y = Math.round(Number(r.y));
  const w = Math.round(Number(r.width));
  const h = Math.round(Number(r.height));
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) {
    return null;
  }
  return { x, y, width: w, height: h };
}

/**
 * Extract usable workArea (excludes taskbar/dock) from an Electron-like Display.
 * Falls back to full bounds when workArea is missing/invalid.
 * @param {Record<string, unknown>|null|undefined} display
 * @param {{x?:number,y?:number,width?:number,height?:number}|null|undefined} [fallbackBounds]
 * @returns {{x:number,y:number,width:number,height:number}|null}
 */
function normalizeDesktopDisplayWorkArea(display, fallbackBounds) {
  const d = display || {};
  const direct =
    normalizeDesktopRect(d.workArea) ||
    normalizeDesktopRect(d.workarea) ||
    normalizeDesktopRect(d.usableBounds) ||
    normalizeDesktopRect(d.usableArea);
  if (direct) return direct;
  const size = d.workAreaSize && typeof d.workAreaSize === "object" ? d.workAreaSize : null;
  const fb = normalizeDesktopRect(fallbackBounds);
  if (size && fb) {
    const w = Math.round(Number(/** @type {Record<string, unknown>} */ (size).width));
    const h = Math.round(Number(/** @type {Record<string, unknown>} */ (size).height));
    if (Number.isFinite(w) && Number.isFinite(h) && w >= 1 && h >= 1) {
      return { x: fb.x, y: fb.y, width: w, height: h };
    }
  }
  return fb;
}

/**
 * Resolve clamp/targeting region: full display bounds vs usable workArea (no taskbar/dock).
 * Default bounds. Aliases: clampRegion|region|boundsMode|clampTo|mouseRegion; booleans useWorkArea|workArea|usable.
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {"bounds"|"workArea"}
 */
function resolveDesktopMouseClampRegion(opts) {
  const o = opts || {};
  if (o.useWorkArea === true || o.workArea === true || o.usable === true || o.useUsableBounds === true) {
    return "workArea";
  }
  if (o.useWorkArea === false || o.workArea === false || o.usable === false) return "bounds";
  const raw =
    o.clampRegion != null
      ? o.clampRegion
      : o.region != null
        ? o.region
        : o.boundsMode != null
          ? o.boundsMode
          : o.clampTo != null
            ? o.clampTo
            : o.mouseRegion;
  if (raw === true) return "workArea";
  if (raw === false || raw == null || String(raw).trim() === "") return "bounds";
  const s = String(raw)
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-");
  if (
    s === "workarea" ||
    s === "work-area" ||
    s === "work" ||
    s === "usable" ||
    s === "usable-bounds" ||
    s === "content" ||
    s === "dock" ||
    s === "taskbar" ||
    s === "safe" ||
    s === "safe-area"
  ) {
    return "workArea";
  }
  if (
    s === "bounds" ||
    s === "full" ||
    s === "screen" ||
    s === "display" ||
    s === "frame" ||
    s === "raw" ||
    s === "outer" ||
    s === "desktop"
  ) {
    return "bounds";
  }
  return "bounds";
}

/** Factory / Settings default when clampRegion is omitted on a desktopAction. */
const DESKTOP_MOUSE_CLAMP_REGION_DEFAULT = "bounds";

/**
 * True when opts already pick a clamp/targeting region (explicit wins over Settings default).
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopMouseClampRegion(opts) {
  const o = opts || {};
  if (o.useWorkArea === true || o.useWorkArea === false) return true;
  if (o.workArea === true || o.workArea === false) return true;
  if (o.usable === true || o.usable === false) return true;
  if (o.useUsableBounds === true || o.useUsableBounds === false) return true;
  const keys = ["clampRegion", "region", "boundsMode", "clampTo", "mouseRegion"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  return false;
}

/**
 * Normalize a Settings / env preference to "bounds" | "workArea".
 * @param {unknown} raw
 * @returns {"bounds"|"workArea"}
 */
function normalizeDesktopMouseClampRegionPreference(raw) {
  if (raw == null || raw === "") return DESKTOP_MOUSE_CLAMP_REGION_DEFAULT;
  return resolveDesktopMouseClampRegion({ clampRegion: raw });
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} region
 */
function formatDesktopMouseClampRegionLabel(region) {
  return normalizeDesktopMouseClampRegionPreference(region) === "workArea"
    ? "workArea (usable)"
    : "full bounds";
}

/**
 * Apply persisted Settings default when the action omits clampRegion / useWorkArea / aliases.
 * Explicit action opts always win. Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @returns {Record<string, unknown>}
 */
function applyDesktopMouseClampRegionDefault(opts, preference) {
  const o = Object.assign({}, opts || {});
  if (hasExplicitDesktopMouseClampRegion(o)) return o;
  o.clampRegion = normalizeDesktopMouseClampRegionPreference(preference);
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live clampRegion preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopMouseClampRegion:"bounds"|"workArea",desktopMouseClampRegionDefault:"bounds"|"workArea",label:string}}
 */
function summarizeDesktopMouseClampRegionPreference(raw) {
  const region = normalizeDesktopMouseClampRegionPreference(raw);
  return {
    ok: true,
    desktopMouseClampRegion: region,
    desktopMouseClampRegionDefault: DESKTOP_MOUSE_CLAMP_REGION_DEFAULT,
    label: formatDesktopMouseClampRegionLabel(region)
  };
}

/** Factory / Settings default when screenClamp is omitted on a desktopAction. */
const DESKTOP_MOUSE_SCREEN_CLAMP_DEFAULT = "clamp";

/**
 * True when opts already pick a screenClamp mode (explicit wins over Settings default).
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopMouseScreenClamp(opts) {
  const o = opts || {};
  const keys = ["screenClamp", "clampScreen", "clampCoords", "clamp"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false || v === 0 || v === 1) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  return false;
}

/**
 * Normalize a Settings / env preference to "clamp" | "reject" | "off".
 * @param {unknown} raw
 * @returns {"clamp"|"reject"|"off"}
 */
function normalizeDesktopMouseScreenClampPreference(raw) {
  if (raw == null || raw === "") return DESKTOP_MOUSE_SCREEN_CLAMP_DEFAULT;
  return resolveDesktopMouseScreenClampMode({ screenClamp: raw });
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} mode
 */
function formatDesktopMouseScreenClampLabel(mode) {
  const m = normalizeDesktopMouseScreenClampPreference(mode);
  if (m === "reject") return "reject (strict)";
  if (m === "off") return "off (no clamp)";
  return "clamp (snap)";
}

/**
 * Apply persisted Settings default when the action omits screenClamp / aliases.
 * Explicit action opts always win. Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @returns {Record<string, unknown>}
 */
function applyDesktopMouseScreenClampDefault(opts, preference) {
  const o = Object.assign({}, opts || {});
  if (hasExplicitDesktopMouseScreenClamp(o)) return o;
  o.screenClamp = normalizeDesktopMouseScreenClampPreference(preference);
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live screenClamp preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopMouseScreenClamp:"clamp"|"reject"|"off",desktopMouseScreenClampDefault:"clamp"|"reject"|"off",label:string}}
 */
function summarizeDesktopMouseScreenClampPreference(raw) {
  const mode = normalizeDesktopMouseScreenClampPreference(raw);
  return {
    ok: true,
    desktopMouseScreenClamp: mode,
    desktopMouseScreenClampDefault: DESKTOP_MOUSE_SCREEN_CLAMP_DEFAULT,
    label: formatDesktopMouseScreenClampLabel(mode)
  };
}

/** Factory / Settings default when display targeting is omitted on a desktopAction. */
const DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT = "none";

/**
 * True when opts already pick a display target (explicit wins over Settings default).
 * Mirrors keys understood by resolveDesktopMouseDisplayTarget.
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopMouseDisplayTarget(opts) {
  const o = opts || {};
  const idKeys = [
    "displayId",
    "display",
    "displayName",
    "monitorId",
    "screenId",
    "monitor",
    "screen",
    "monitorName",
    "screenName"
  ];
  for (let i = 0; i < idKeys.length; i += 1) {
    const v = o[idKeys[i]];
    if (v === true || v === false || v === 0 || v === 1) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  const indexKeys = ["displayIndex", "monitorIndex", "screenIndex", "displayIdx"];
  for (let j = 0; j < indexKeys.length; j += 1) {
    const iv = o[indexKeys[j]];
    if (iv === true || iv === false || iv === 0 || iv === 1) return true;
    if (iv != null && String(iv).trim() !== "") return true;
  }
  // Exotic-layout selectors: internal/external panel + rotation degrees.
  if (o.internal === true || o.internal === false || o.internal === 0 || o.internal === 1) return true;
  if (o.internal != null && String(o.internal).trim() !== "") return true;
  if (o.external === true || o.external === false || o.external === 0 || o.external === 1) return true;
  if (o.external != null && String(o.external).trim() !== "") return true;
  if (o.builtin === true || o.builtIn === true || o.built_in === true) return true;
  if (o.builtin === false || o.builtIn === false || o.built_in === false) return true;
  if (o.rotation === 0 || o.rotation === 90 || o.rotation === 180 || o.rotation === 270) return true;
  if (o.rotation != null && String(o.rotation).trim() !== "") return true;
  if (o.displayRotation != null && String(o.displayRotation).trim() !== "") return true;
  if (o.rotate != null && String(o.rotate).trim() !== "") return true;
  return false;
}

/**
 * Normalize a Settings / env preference to:
 * - "none" (virtual desktop / no auto-target)
 * - "primary"
 * - "index:N" (0-based)
 * - otherwise a trimmed id/name token for resolveDesktopMouseDisplayTarget
 * @param {unknown} raw
 * @returns {string}
 */
function normalizeDesktopMouseDisplayTargetPreference(raw) {
  if (raw == null || raw === "" || raw === false || raw === 0) {
    return DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT;
  }
  if (raw === true) return "primary";
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const n = Math.round(raw);
    if (n < 0) return DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT;
    return "index:" + n;
  }
  const s = String(raw).trim();
  if (!s) return DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT;
  const lower = s.toLowerCase().replace(/[_\s]+/g, "-");
  if (
    lower === "none" ||
    lower === "off" ||
    lower === "virtual" ||
    lower === "absolute" ||
    lower === "global" ||
    lower === "desktop" ||
    lower === "screen" ||
    lower === "no" ||
    lower === "false" ||
    lower === "disable" ||
    lower === "disabled"
  ) {
    return "none";
  }
  if (
    lower === "primary" ||
    lower === "main" ||
    lower === "default" ||
    lower === "yes" ||
    lower === "on" ||
    lower === "true"
  ) {
    return "primary";
  }
  const idxMatch = /^(?:index|idx|display-?index|monitor-?index|screen-?index)[:#=\s-]*(\d+)$/i.exec(s);
  if (idxMatch) return "index:" + Number(idxMatch[1]);
  return s;
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} target
 */
function formatDesktopMouseDisplayTargetLabel(target) {
  const pref = normalizeDesktopMouseDisplayTargetPreference(target);
  if (pref === "none") return "virtual (no target)";
  if (pref === "primary") return "primary";
  const idxMatch = /^index:(\d+)$/i.exec(pref);
  if (idxMatch) return "index " + idxMatch[1];
  return pref;
}

/**
 * Build a preference token from a Settings display chip / envInfo display.
 * Primary monitors collapse to "primary"; otherwise prefer id, then index, then name.
 * @param {{id?:unknown,displayId?:unknown,displayIndex?:unknown,index?:unknown,primary?:boolean,label?:string,name?:string}|null|undefined} chip
 * @returns {string}
 */
function desktopMouseDisplayTargetFromChip(chip) {
  if (!chip) return DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT;
  if (chip.primary) return "primary";
  if (chip.id != null && String(chip.id).trim() !== "") return String(chip.id).trim();
  if (chip.displayId != null && String(chip.displayId).trim() !== "") return String(chip.displayId).trim();
  const idx =
    chip.displayIndex != null
      ? Number(chip.displayIndex)
      : chip.index != null
        ? Number(chip.index)
        : NaN;
  if (Number.isFinite(idx) && idx >= 0) return "index:" + Math.round(idx);
  const name = normalizeDesktopDisplayName(chip);
  if (name) return name;
  return DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT;
}

/**
 * Whether a display chip matches the live Settings display-target preference.
 * @param {unknown} preference
 * @param {{id?:unknown,displayId?:unknown,displayIndex?:unknown,index?:unknown,primary?:boolean,label?:string,name?:string}|null|undefined} chip
 */
function desktopMouseDisplayTargetPreferenceMatches(preference, chip) {
  const pref = normalizeDesktopMouseDisplayTargetPreference(preference);
  if (pref === "none" || !chip) return false;
  if (pref === "primary") return !!chip.primary;
  const idxMatch = /^index:(\d+)$/i.exec(pref);
  if (idxMatch) {
    const want = Number(idxMatch[1]);
    const idx =
      chip.displayIndex != null
        ? Number(chip.displayIndex)
        : chip.index != null
          ? Number(chip.index)
          : NaN;
    return Number.isFinite(idx) && Math.round(idx) === want;
  }
  const id = chip.id != null ? chip.id : chip.displayId;
  if (id != null && String(id) === pref) return true;
  const want = pref.toLowerCase();
  const name = normalizeDesktopDisplayName(chip);
  if (name && name.toLowerCase() === want) return true;
  // Also match raw name/label fields (chips often put a "#N …" label ahead of name).
  if (chip.name != null && String(chip.name).trim().toLowerCase() === want) return true;
  if (chip.label != null && String(chip.label).trim().toLowerCase() === want) return true;
  return false;
}

/**
 * Apply persisted Settings default when the action omits displayId / displayIndex / aliases.
 * Explicit action opts always win. "none" leaves opts untouched (virtual desktop coords).
 * Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @returns {Record<string, unknown>}
 */
function applyDesktopMouseDisplayTargetDefault(opts, preference) {
  const o = Object.assign({}, opts || {});
  if (hasExplicitDesktopMouseDisplayTarget(o)) return o;
  const pref = normalizeDesktopMouseDisplayTargetPreference(preference);
  if (pref === "none") return o;
  const idxMatch = /^index:(\d+)$/i.exec(pref);
  if (idxMatch) {
    o.displayIndex = Number(idxMatch[1]);
    return o;
  }
  o.display = pref;
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live display-target preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopMouseDisplayTarget:string,desktopMouseDisplayTargetDefault:string,label:string}}
 */
function summarizeDesktopMouseDisplayTargetPreference(raw) {
  const target = normalizeDesktopMouseDisplayTargetPreference(raw);
  return {
    ok: true,
    desktopMouseDisplayTarget: target,
    desktopMouseDisplayTargetDefault: DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT,
    label: formatDesktopMouseDisplayTargetLabel(target)
  };
}

/** Factory / Settings default when click/drag button is omitted on a desktopAction. */
const DESKTOP_MOUSE_BUTTON_DEFAULT = "left";

/**
 * True when opts already pick a mouse button (explicit wins over Settings default).
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopMouseButton(opts) {
  const o = opts || {};
  const keys = ["button", "mouseButton", "btn"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false || v === 0 || v === 1) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  return false;
}

/**
 * Actions whose name encodes a button (rightClick / middleClick / backClick / …).
 * Settings button default must not override these aliases.
 * @param {unknown} action
 */
function desktopMouseActionImpliesButton(action) {
  const low = String(action || "")
    .trim()
    .toLowerCase();
  if (!low) return false;
  return (
    low === "rightclick" ||
    low === "contextclick" ||
    low === "middleclick" ||
    low === "midclick" ||
    low === "backclick" ||
    low === "x1click" ||
    low === "browserback" ||
    low === "sideclick" ||
    low === "forwardclick" ||
    low === "fwdclick" ||
    low === "x2click" ||
    low === "browserforward" ||
    low === "extraclick" ||
    low === "touchclick" ||
    low === "penclick" ||
    low === "stylusclick" ||
    low === "fingerclick"
  );
}

/**
 * Normalize a Settings / env preference to left|right|middle|back|forward.
 * Invalid values fall back to factory left (Settings must always resolve).
 * @param {unknown} raw
 * @returns {"left"|"right"|"middle"|"back"|"forward"}
 */
function normalizeDesktopMouseButtonPreference(raw) {
  if (raw == null || raw === "") return DESKTOP_MOUSE_BUTTON_DEFAULT;
  const b = normalizeDesktopMouseButton(raw);
  return b || DESKTOP_MOUSE_BUTTON_DEFAULT;
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} button
 */
function formatDesktopMouseButtonLabel(button) {
  const b = normalizeDesktopMouseButtonPreference(button);
  if (b === "right") return "right (secondary)";
  if (b === "middle") return "middle (wheel)";
  if (b === "back") return "back (X1)";
  if (b === "forward") return "forward (X2)";
  return "left (primary)";
}

/**
 * Apply persisted Settings default when the action omits button / mouseButton / btn
 * and the action name does not already imply a button (rightClick, etc.).
 * Explicit action opts always win. Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @param {unknown} [action] optional action type when not present on opts
 * @returns {Record<string, unknown>}
 */
function applyDesktopMouseButtonDefault(opts, preference, action) {
  const o = Object.assign({}, opts || {});
  if (hasExplicitDesktopMouseButton(o)) return o;
  const act =
    action != null && String(action).trim() !== ""
      ? action
      : o.action != null
        ? o.action
        : o.desktopAction != null
          ? o.desktopAction
          : o.type;
  if (desktopMouseActionImpliesButton(act)) return o;
  o.button = normalizeDesktopMouseButtonPreference(preference);
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live mouse-button preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopMouseButton:"left"|"right"|"middle"|"back"|"forward",desktopMouseButtonDefault:"left"|"right"|"middle"|"back"|"forward",label:string}}
 */
function summarizeDesktopMouseButtonPreference(raw) {
  const button = normalizeDesktopMouseButtonPreference(raw);
  return {
    ok: true,
    desktopMouseButton: button,
    desktopMouseButtonDefault: DESKTOP_MOUSE_BUTTON_DEFAULT,
    label: formatDesktopMouseButtonLabel(button)
  };
}

/**
 * True when opts already pick a click count (explicit wins over Settings default).
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopMouseClickCount(opts) {
  const o = opts || {};
  const keys = ["clicks", "count", "repeat", "clickCount"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false || v === 0 || v === 1) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  return false;
}

/**
 * Actions whose name encodes a click count (doubleClick → 2).
 * Settings click-count default must not override these aliases.
 * @param {unknown} action
 */
function desktopMouseActionImpliesClickCount(action) {
  const low = String(action || "")
    .trim()
    .toLowerCase();
  if (!low) return false;
  return low === "doubleclick" || low === "dblclick" || low === "double";
}

/**
 * Normalize a Settings / env preference to 1..DESKTOP_MOUSE_CLICK_COUNT_MAX.
 * Invalid values fall back to factory 1 (Settings must always resolve).
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopMouseClickCountPreference(raw) {
  if (raw == null || raw === "") return DESKTOP_MOUSE_CLICK_COUNT_DEFAULT;
  return normalizeDesktopMouseClickCount(raw);
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} clicks
 */
function formatDesktopMouseClickCountLabel(clicks) {
  const n = normalizeDesktopMouseClickCountPreference(clicks);
  if (n === 2) return "2 (double)";
  if (n === 3) return "3 (triple)";
  return "1 (single)";
}

/**
 * Apply persisted Settings default when the action omits clicks / count / repeat / clickCount
 * and the action name does not already imply a count (doubleClick).
 * Explicit action opts always win. Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @param {unknown} [action] optional action type when not present on opts
 * @returns {Record<string, unknown>}
 */
function applyDesktopMouseClickCountDefault(opts, preference, action) {
  const o = Object.assign({}, opts || {});
  if (hasExplicitDesktopMouseClickCount(o)) return o;
  const act =
    action != null && String(action).trim() !== ""
      ? action
      : o.action != null
        ? o.action
        : o.desktopAction != null
          ? o.desktopAction
          : o.type;
  if (desktopMouseActionImpliesClickCount(act)) return o;
  o.clicks = normalizeDesktopMouseClickCountPreference(preference);
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live mouse click-count preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopMouseClickCount:number,desktopMouseClickCountDefault:number,label:string}}
 */
function summarizeDesktopMouseClickCountPreference(raw) {
  const clicks = normalizeDesktopMouseClickCountPreference(raw);
  return {
    ok: true,
    desktopMouseClickCount: clicks,
    desktopMouseClickCountDefault: DESKTOP_MOUSE_CLICK_COUNT_DEFAULT,
    label: formatDesktopMouseClickCountLabel(clicks)
  };
}

/**
 * True when opts already pick a scroll magnitude (explicit wins over Settings default).
 * Direction alone is NOT explicit amount — Settings amount still applies with direction.
 * Explicit dy/dx/delta* or amount/notches/ticks/count win.
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopMouseScrollAmount(opts) {
  const o = opts || {};
  const keys = ["amount", "notches", "ticks", "count", "dy", "dx", "deltaY", "deltaX", "delta", "scroll"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false || v === 0 || v === 1) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  return false;
}

/**
 * Normalize a Settings / env preference to 1..DESKTOP_MOUSE_SCROLL_DELTA_MAX notches.
 * Invalid values fall back to factory DESKTOP_MOUSE_SCROLL_DEFAULT (3).
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopMouseScrollAmountPreference(raw) {
  if (raw == null || raw === "") return DESKTOP_MOUSE_SCROLL_DEFAULT;
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n < 1) return DESKTOP_MOUSE_SCROLL_DEFAULT;
  return Math.min(DESKTOP_MOUSE_SCROLL_DELTA_MAX, n);
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} amount
 */
function formatDesktopMouseScrollAmountLabel(amount) {
  const n = normalizeDesktopMouseScrollAmountPreference(amount);
  return n === 1 ? "1 notch" : n + " notches";
}

/**
 * Apply persisted Settings default when a scroll action omits amount / notches / ticks / count
 * and also omits dy/dx/delta*. Direction-only scrolls receive the Settings amount.
 * Non-scroll actions are left unchanged. Explicit action opts always win.
 * Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @param {unknown} [action] optional action type when not present on opts
 * @returns {Record<string, unknown>}
 */
function applyDesktopMouseScrollAmountDefault(opts, preference, action) {
  const o = Object.assign({}, opts || {});
  const act =
    action != null && String(action).trim() !== ""
      ? action
      : o.action != null
        ? o.action
        : o.desktopAction != null
          ? o.desktopAction
          : o.type;
  if (act == null || String(act).trim() === "") return o;
  if (!isDesktopMouseScrollAction(act)) return o;
  if (hasExplicitDesktopMouseScrollAmount(o)) return o;
  o.amount = normalizeDesktopMouseScrollAmountPreference(preference);
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live mouse scroll-amount preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopMouseScrollAmount:number,desktopMouseScrollAmountDefault:number,label:string}}
 */
function summarizeDesktopMouseScrollAmountPreference(raw) {
  const amount = normalizeDesktopMouseScrollAmountPreference(raw);
  return {
    ok: true,
    desktopMouseScrollAmount: amount,
    desktopMouseScrollAmountDefault: DESKTOP_MOUSE_SCROLL_DEFAULT,
    label: formatDesktopMouseScrollAmountLabel(amount)
  };
}

/**
 * True when opts already pick a drag step count (explicit wins over Settings default).
 * Explicit keys: steps / stepCount / segments.
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopMouseDragSteps(opts) {
  const o = opts || {};
  const keys = ["steps", "stepCount", "segments"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false || v === 0 || v === 1) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  return false;
}

/**
 * Normalize a Settings / env preference to 1..DESKTOP_MOUSE_DRAG_STEPS_MAX steps.
 * Invalid values fall back to factory DESKTOP_MOUSE_DRAG_STEPS_DEFAULT (10).
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopMouseDragStepsPreference(raw) {
  return normalizeDesktopMouseDragSteps(raw);
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} steps
 */
function formatDesktopMouseDragStepsLabel(steps) {
  const n = normalizeDesktopMouseDragStepsPreference(steps);
  return n === 1 ? "1 step" : n + " steps";
}

/**
 * Apply persisted Settings default when a drag action omits steps / stepCount / segments.
 * Non-drag actions are left unchanged. Explicit action opts always win.
 * Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @param {unknown} [action] optional action type when not present on opts
 * @returns {Record<string, unknown>}
 */
function applyDesktopMouseDragStepsDefault(opts, preference, action) {
  const o = Object.assign({}, opts || {});
  const act =
    action != null && String(action).trim() !== ""
      ? action
      : o.action != null
        ? o.action
        : o.desktopAction != null
          ? o.desktopAction
          : o.type;
  if (act == null || String(act).trim() === "") return o;
  if (!isDesktopMouseDragAction(act)) return o;
  if (hasExplicitDesktopMouseDragSteps(o)) return o;
  o.steps = normalizeDesktopMouseDragStepsPreference(preference);
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live mouse drag-steps preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopMouseDragSteps:number,desktopMouseDragStepsDefault:number,label:string}}
 */
function summarizeDesktopMouseDragStepsPreference(raw) {
  const steps = normalizeDesktopMouseDragStepsPreference(raw);
  return {
    ok: true,
    desktopMouseDragSteps: steps,
    desktopMouseDragStepsDefault: DESKTOP_MOUSE_DRAG_STEPS_DEFAULT,
    label: formatDesktopMouseDragStepsLabel(steps)
  };
}

/** Max per-key typeText delay in milliseconds. */
const DESKTOP_TYPE_TEXT_DELAY_MAX = 500;
/** Factory per-key typeText delay (matches xdotool / ydotool defaults). */
const DESKTOP_TYPE_TEXT_DELAY_DEFAULT = 12;

/**
 * Whether action is typeText (or common aliases).
 * @param {unknown} action
 * @returns {boolean}
 */
function isDesktopTypeTextAction(action) {
  const a = String(action || "")
    .trim()
    .toLowerCase();
  return a === "typetext" || a === "type" || a === "keyboardtype" || a === "typekeys";
}

/**
 * True when opts already pick a per-key type delay (explicit wins over Settings default).
 * Explicit keys: delay / keyDelay / delayMs / typeDelay / perKeyDelay.
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopTypeTextDelay(opts) {
  const o = opts || {};
  const keys = ["delay", "keyDelay", "delayMs", "typeDelay", "perKeyDelay"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false || v === 0 || v === 1) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  return false;
}

/**
 * Normalize per-key typeText delay to 0..DESKTOP_TYPE_TEXT_DELAY_MAX ms.
 * Invalid values fall back to factory DESKTOP_TYPE_TEXT_DELAY_DEFAULT (12).
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopTypeTextDelay(raw) {
  if (raw == null || raw === "") return DESKTOP_TYPE_TEXT_DELAY_DEFAULT;
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n < 0) return DESKTOP_TYPE_TEXT_DELAY_DEFAULT;
  return Math.min(DESKTOP_TYPE_TEXT_DELAY_MAX, n);
}

/**
 * Normalize a Settings / env preference to 0..DESKTOP_TYPE_TEXT_DELAY_MAX ms.
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopTypeTextDelayPreference(raw) {
  return normalizeDesktopTypeTextDelay(raw);
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} delay
 */
function formatDesktopTypeTextDelayLabel(delay) {
  const n = normalizeDesktopTypeTextDelayPreference(delay);
  if (n === 0) return "0ms (fast)";
  return n + "ms";
}

/**
 * Resolve per-key delay from action opts (after Settings default may have filled delay).
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {number}
 */
function resolveDesktopTypeTextDelay(opts) {
  const o = opts || {};
  const keys = ["delay", "keyDelay", "delayMs", "typeDelay", "perKeyDelay"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false) continue;
    if (v == null || String(v).trim() === "") continue;
    return normalizeDesktopTypeTextDelay(v);
  }
  return DESKTOP_TYPE_TEXT_DELAY_DEFAULT;
}

/**
 * Apply persisted Settings default when typeText omits delay / keyDelay / delayMs / typeDelay / perKeyDelay.
 * Non-typeText actions are left unchanged. Explicit action opts always win.
 * Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @param {unknown} [action] optional action type when not present on opts
 * @returns {Record<string, unknown>}
 */
function applyDesktopTypeTextDelayDefault(opts, preference, action) {
  const o = Object.assign({}, opts || {});
  const act =
    action != null && String(action).trim() !== ""
      ? action
      : o.action != null
        ? o.action
        : o.desktopAction != null
          ? o.desktopAction
          : o.type;
  if (act == null || String(act).trim() === "") return o;
  if (!isDesktopTypeTextAction(act)) return o;
  if (hasExplicitDesktopTypeTextDelay(o)) return o;
  o.delay = normalizeDesktopTypeTextDelayPreference(preference);
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live typeText delay preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopTypeTextDelay:number,desktopTypeTextDelayDefault:number,label:string}}
 */
function summarizeDesktopTypeTextDelayPreference(raw) {
  const delay = normalizeDesktopTypeTextDelayPreference(raw);
  return {
    ok: true,
    desktopTypeTextDelay: delay,
    desktopTypeTextDelayDefault: DESKTOP_TYPE_TEXT_DELAY_DEFAULT,
    label: formatDesktopTypeTextDelayLabel(delay)
  };
}

/** Max hotkey hold (key-down → key-up) duration in milliseconds. */
const DESKTOP_HOTKEY_HOLD_MS_MAX = 5000;
/** Factory hotkey hold (0 = instant tap; matches prior hotkey behavior). */
const DESKTOP_HOTKEY_HOLD_MS_DEFAULT = 0;

/**
 * Whether action is hotkey (or common aliases).
 * @param {unknown} action
 * @returns {boolean}
 */
function isDesktopHotkeyAction(action) {
  const a = String(action || "")
    .trim()
    .toLowerCase();
  return a === "hotkey" || a === "keypress" || a === "shortcut" || a === "sendkeys";
}

/**
 * True when opts already pick a hold duration (explicit wins over Settings default).
 * Explicit keys: hold / holdMs / holdDelay / pressMs / duration / durationMs.
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopHotkeyHold(opts) {
  const o = opts || {};
  const keys = ["hold", "holdMs", "holdDelay", "pressMs", "duration", "durationMs"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false || v === 0 || v === 1) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  return false;
}

/**
 * Normalize hotkey hold to 0..DESKTOP_HOTKEY_HOLD_MS_MAX ms.
 * Invalid values fall back to factory DESKTOP_HOTKEY_HOLD_MS_DEFAULT (0 = tap).
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopHotkeyHoldMs(raw) {
  if (raw == null || raw === "") return DESKTOP_HOTKEY_HOLD_MS_DEFAULT;
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n < 0) return DESKTOP_HOTKEY_HOLD_MS_DEFAULT;
  return Math.min(DESKTOP_HOTKEY_HOLD_MS_MAX, n);
}

/**
 * Normalize a Settings / env preference to 0..DESKTOP_HOTKEY_HOLD_MS_MAX ms.
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopHotkeyHoldPreference(raw) {
  return normalizeDesktopHotkeyHoldMs(raw);
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} hold
 */
function formatDesktopHotkeyHoldLabel(hold) {
  const n = normalizeDesktopHotkeyHoldPreference(hold);
  if (n === 0) return "0ms (tap)";
  return n + "ms hold";
}

/**
 * Resolve hold duration from action opts (after Settings default may have filled hold).
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {number}
 */
function resolveDesktopHotkeyHoldMs(opts) {
  const o = opts || {};
  const keys = ["hold", "holdMs", "holdDelay", "pressMs", "duration", "durationMs"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false) continue;
    if (v == null || String(v).trim() === "") continue;
    return normalizeDesktopHotkeyHoldMs(v);
  }
  return DESKTOP_HOTKEY_HOLD_MS_DEFAULT;
}

/**
 * Apply persisted Settings default when hotkey omits hold / holdMs / holdDelay / pressMs / duration / durationMs.
 * Non-hotkey actions are left unchanged. Explicit action opts always win.
 * Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @param {unknown} [action] optional action type when not present on opts
 * @returns {Record<string, unknown>}
 */
function applyDesktopHotkeyHoldDefault(opts, preference, action) {
  const o = Object.assign({}, opts || {});
  const act =
    action != null && String(action).trim() !== ""
      ? action
      : o.action != null
        ? o.action
        : o.desktopAction != null
          ? o.desktopAction
          : o.type;
  if (act == null || String(act).trim() === "") return o;
  if (!isDesktopHotkeyAction(act)) return o;
  if (hasExplicitDesktopHotkeyHold(o)) return o;
  o.hold = normalizeDesktopHotkeyHoldPreference(preference);
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live hotkey hold preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopHotkeyHoldMs:number,desktopHotkeyHoldMsDefault:number,label:string}}
 */
function summarizeDesktopHotkeyHoldPreference(raw) {
  const hold = normalizeDesktopHotkeyHoldPreference(raw);
  return {
    ok: true,
    desktopHotkeyHoldMs: hold,
    desktopHotkeyHoldMsDefault: DESKTOP_HOTKEY_HOLD_MS_DEFAULT,
    label: formatDesktopHotkeyHoldLabel(hold)
  };
}

/**
 * Format a shell `sleep` duration (seconds) for hold waits.
 * @param {unknown} holdMs
 * @returns {string}
 */
function formatDesktopHotkeyHoldSleepSeconds(holdMs) {
  const ms = normalizeDesktopHotkeyHoldMs(holdMs);
  if (ms <= 0) return "0";
  const sec = Math.max(0.001, ms / 1000);
  return String(Number(sec.toFixed(3)));
}

/** Max hotkey press-count (multi-tap) for a single hotkey action. */
const DESKTOP_HOTKEY_TIMES_MAX = 10;
/** Factory hotkey press-count (1 = single press; matches prior hotkey behavior). */
const DESKTOP_HOTKEY_TIMES_DEFAULT = 1;
/** Max inter-press gap for hotkey multi-tap (ms). */
const DESKTOP_HOTKEY_TIMES_GAP_MS_MAX = 2000;
/** Factory inter-press gap between repeated hotkey presses (ms). */
const DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT = 50;
/** Alias for factory gap (kept for callers/tests that still reference the constant). */
const DESKTOP_HOTKEY_TIMES_GAP_MS = DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT;

/**
 * True when opts already pick a hotkey press-count (explicit wins over Settings default).
 * Explicit keys: times / repeat / presses / hotkeyTimes / taps.
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopHotkeyTimes(opts) {
  const o = opts || {};
  const keys = ["times", "repeat", "presses", "hotkeyTimes", "taps"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false || v === 0 || v === 1) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  return false;
}

/**
 * Normalize hotkey press-count to 1..DESKTOP_HOTKEY_TIMES_MAX.
 * Invalid values fall back to factory DESKTOP_HOTKEY_TIMES_DEFAULT (1).
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopHotkeyTimes(raw) {
  if (raw == null || raw === "") return DESKTOP_HOTKEY_TIMES_DEFAULT;
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n < 1) return DESKTOP_HOTKEY_TIMES_DEFAULT;
  return Math.min(DESKTOP_HOTKEY_TIMES_MAX, n);
}

/**
 * Normalize a Settings / env preference to 1..DESKTOP_HOTKEY_TIMES_MAX.
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopHotkeyTimesPreference(raw) {
  return normalizeDesktopHotkeyTimes(raw);
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} times
 */
function formatDesktopHotkeyTimesLabel(times) {
  const n = normalizeDesktopHotkeyTimesPreference(times);
  if (n === 1) return "1× (single)";
  return n + "×";
}

/**
 * Resolve press-count from action opts (after Settings default may have filled times).
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {number}
 */
function resolveDesktopHotkeyTimes(opts) {
  const o = opts || {};
  const keys = ["times", "repeat", "presses", "hotkeyTimes", "taps"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false) continue;
    if (v == null || String(v).trim() === "") continue;
    return normalizeDesktopHotkeyTimes(v);
  }
  return DESKTOP_HOTKEY_TIMES_DEFAULT;
}

/**
 * Apply persisted Settings default when hotkey omits times / repeat / presses / hotkeyTimes / taps.
 * Non-hotkey actions are left unchanged. Explicit action opts always win.
 * Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @param {unknown} [action] optional action type when not present on opts
 * @returns {Record<string, unknown>}
 */
function applyDesktopHotkeyTimesDefault(opts, preference, action) {
  const o = Object.assign({}, opts || {});
  const act =
    action != null && String(action).trim() !== ""
      ? action
      : o.action != null
        ? o.action
        : o.desktopAction != null
          ? o.desktopAction
          : o.type;
  if (act == null || String(act).trim() === "") return o;
  if (!isDesktopHotkeyAction(act)) return o;
  if (hasExplicitDesktopHotkeyTimes(o)) return o;
  o.times = normalizeDesktopHotkeyTimesPreference(preference);
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live hotkey press-count preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopHotkeyTimes:number,desktopHotkeyTimesDefault:number,label:string}}
 */
function summarizeDesktopHotkeyTimesPreference(raw) {
  const times = normalizeDesktopHotkeyTimesPreference(raw);
  return {
    ok: true,
    desktopHotkeyTimes: times,
    desktopHotkeyTimesDefault: DESKTOP_HOTKEY_TIMES_DEFAULT,
    label: formatDesktopHotkeyTimesLabel(times)
  };
}

/**
 * True when opts already pick an inter-press gap (explicit wins over Settings default).
 * Explicit keys: gap / gapMs / timesGap / timesGapMs / interPressGap / pressGap / tapGap.
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopHotkeyTimesGap(opts) {
  const o = opts || {};
  const keys = ["gap", "gapMs", "timesGap", "timesGapMs", "interPressGap", "pressGap", "tapGap"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false || v === 0 || v === 1) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  return false;
}

/**
 * Normalize hotkey multi-tap inter-press gap to 0..DESKTOP_HOTKEY_TIMES_GAP_MS_MAX ms.
 * Invalid values fall back to factory DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT (50).
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopHotkeyTimesGapMs(raw) {
  if (raw == null || raw === "") return DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT;
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n < 0) return DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT;
  return Math.min(DESKTOP_HOTKEY_TIMES_GAP_MS_MAX, n);
}

/**
 * Normalize a Settings / env preference to 0..DESKTOP_HOTKEY_TIMES_GAP_MS_MAX ms.
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopHotkeyTimesGapPreference(raw) {
  return normalizeDesktopHotkeyTimesGapMs(raw);
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} gap
 */
function formatDesktopHotkeyTimesGapLabel(gap) {
  const n = normalizeDesktopHotkeyTimesGapPreference(gap);
  if (n === 0) return "0ms (back-to-back)";
  return n + "ms gap";
}

/**
 * Resolve inter-press gap from action opts (after Settings default may have filled gap).
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {number}
 */
function resolveDesktopHotkeyTimesGapMs(opts) {
  const o = opts || {};
  const keys = ["gap", "gapMs", "timesGap", "timesGapMs", "interPressGap", "pressGap", "tapGap"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false) continue;
    if (v == null || String(v).trim() === "") continue;
    return normalizeDesktopHotkeyTimesGapMs(v);
  }
  return DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT;
}

/**
 * Apply persisted Settings default when hotkey omits gap / gapMs / timesGap / …
 * Non-hotkey actions are left unchanged. Explicit action opts always win.
 * Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @param {unknown} [action] optional action type when not present on opts
 * @returns {Record<string, unknown>}
 */
function applyDesktopHotkeyTimesGapDefault(opts, preference, action) {
  const o = Object.assign({}, opts || {});
  const act =
    action != null && String(action).trim() !== ""
      ? action
      : o.action != null
        ? o.action
        : o.desktopAction != null
          ? o.desktopAction
          : o.type;
  if (act == null || String(act).trim() === "") return o;
  if (!isDesktopHotkeyAction(act)) return o;
  if (hasExplicitDesktopHotkeyTimesGap(o)) return o;
  o.gap = normalizeDesktopHotkeyTimesGapPreference(preference);
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live hotkey multi-tap gap preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopHotkeyTimesGapMs:number,desktopHotkeyTimesGapMsDefault:number,label:string}}
 */
function summarizeDesktopHotkeyTimesGapPreference(raw) {
  const gap = normalizeDesktopHotkeyTimesGapPreference(raw);
  return {
    ok: true,
    desktopHotkeyTimesGapMs: gap,
    desktopHotkeyTimesGapMsDefault: DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT,
    label: formatDesktopHotkeyTimesGapLabel(gap)
  };
}

/** Max steps in a hotkey chord sequence / chord-then-type chain. */
const DESKTOP_HOTKEY_SEQUENCE_MAX = 12;
/** Factory gap between distinct sequence steps (ms). Reuses multi-tap factory. */
const DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT = DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT;
/** Max gap between distinct sequence steps (ms). */
const DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_MAX = DESKTOP_HOTKEY_TIMES_GAP_MS_MAX;

/**
 * Normalize inter-step gap for hotkey sequences to 0..DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_MAX.
 * Invalid values fall back to factory DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT (50).
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopHotkeySequenceStepGapMs(raw) {
  if (raw == null || raw === "") return DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT;
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n < 0) return DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT;
  return Math.min(DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_MAX, n);
}

/**
 * True when opts pick an explicit sequence step-gap
 * (stepGap / sequenceGap / between / betweenMs / stepGapMs).
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitDesktopHotkeySequenceStepGap(opts) {
  const o = opts || {};
  const keys = ["stepGap", "sequenceGap", "between", "betweenMs", "stepGapMs"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v === true || v === false || v === 0 || v === 1) return true;
    if (v != null && String(v).trim() !== "") return true;
  }
  return false;
}

/**
 * Normalize a Settings / env preference to 0..DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_MAX ms.
 * @param {unknown} raw
 * @returns {number}
 */
function normalizeDesktopHotkeySequenceStepGapPreference(raw) {
  return normalizeDesktopHotkeySequenceStepGapMs(raw);
}

/**
 * Human label for Settings chips / agent notes.
 * @param {unknown} gap
 */
function formatDesktopHotkeySequenceStepGapLabel(gap) {
  const n = normalizeDesktopHotkeySequenceStepGapPreference(gap);
  if (n === 0) return "0ms (back-to-back)";
  return n + "ms step gap";
}

/**
 * Resolve inter-step gap for a hotkey sequence.
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {number}
 */
function resolveDesktopHotkeySequenceStepGapMs(opts) {
  const o = opts || {};
  if (hasExplicitDesktopHotkeySequenceStepGap(o)) {
    if (o.stepGap != null && o.stepGap !== "") return normalizeDesktopHotkeySequenceStepGapMs(o.stepGap);
    if (o.sequenceGap != null && o.sequenceGap !== "") {
      return normalizeDesktopHotkeySequenceStepGapMs(o.sequenceGap);
    }
    if (o.between != null && o.between !== "") return normalizeDesktopHotkeySequenceStepGapMs(o.between);
    if (o.betweenMs != null && o.betweenMs !== "") {
      return normalizeDesktopHotkeySequenceStepGapMs(o.betweenMs);
    }
    if (o.stepGapMs != null && o.stepGapMs !== "") {
      return normalizeDesktopHotkeySequenceStepGapMs(o.stepGapMs);
    }
  }
  return DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT;
}

/**
 * Apply persisted Settings default when hotkey sequence omits stepGap / sequenceGap / between / …
 * Non-hotkey actions are left unchanged. Explicit action opts always win.
 * Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @param {unknown} [action] optional action type when not present on opts
 * @returns {Record<string, unknown>}
 */
function applyDesktopHotkeySequenceStepGapDefault(opts, preference, action) {
  const o = Object.assign({}, opts || {});
  const act =
    action != null && String(action).trim() !== ""
      ? action
      : o.action != null
        ? o.action
        : o.desktopAction != null
          ? o.desktopAction
          : o.type;
  if (act == null || String(act).trim() === "") return o;
  if (!isDesktopHotkeyAction(act)) return o;
  if (hasExplicitDesktopHotkeySequenceStepGap(o)) return o;
  o.stepGap = normalizeDesktopHotkeySequenceStepGapPreference(preference);
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of the live hotkey sequence step-gap preference.
 * Used by main-process IPC so MCP desktop_action shares the same default as the agent.
 * @param {unknown} raw
 * @returns {{ok:true,desktopHotkeySequenceStepGapMs:number,desktopHotkeySequenceStepGapMsDefault:number,label:string}}
 */
function summarizeDesktopHotkeySequenceStepGapPreference(raw) {
  const gap = normalizeDesktopHotkeySequenceStepGapPreference(raw);
  return {
    ok: true,
    desktopHotkeySequenceStepGapMs: gap,
    desktopHotkeySequenceStepGapMsDefault: DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT,
    label: formatDesktopHotkeySequenceStepGapLabel(gap)
  };
}

/**
 * Split a keys string into chord tokens on " → " / "->" / " then ".
 * Single chords (no separator) return a one-element array.
 * @param {unknown} raw
 * @returns {string[]}
 */
function splitDesktopHotkeyKeysString(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return [];
  if (!/(?:\s*→\s*|\s*->\s*|\s+then\s+)/i.test(s)) return [s];
  return s
    .split(/(?:\s*→\s*|\s*->\s*|\s+then\s+)/i)
    .map((x) => String(x || "").trim())
    .filter(Boolean);
}

/**
 * True when opts describe a multi-chord sequence and/or chord-then-type chain
 * (beyond a single hotkey string).
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasDesktopHotkeySequence(opts) {
  const o = opts || {};
  if (Array.isArray(o.sequence) && o.sequence.length) return true;
  if (Array.isArray(o.chords) && o.chords.length) return true;
  if (Array.isArray(o.steps) && o.steps.length) return true;
  if (Array.isArray(o.keys) && o.keys.length) return true;
  if (typeof o.keys === "string" && splitDesktopHotkeyKeysString(o.keys).length > 1) return true;
  const textKeys = ["text", "typeText", "type", "thenType", "typeAfter", "afterText"];
  for (let i = 0; i < textKeys.length; i += 1) {
    const v = o[textKeys[i]];
    if (v != null && String(v).length) return true;
  }
  if (o.thenEnter === true || o.enter === true || o.submit === true) return true;
  return false;
}

/**
 * Pick trailing typeText for chord-then-type shorthand on a hotkey action.
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {string}
 */
function resolveDesktopHotkeyThenTypeText(opts) {
  const o = opts || {};
  const keys = ["text", "typeText", "type", "thenType", "typeAfter", "afterText"];
  for (let i = 0; i < keys.length; i += 1) {
    const v = o[keys[i]];
    if (v != null && String(v).length) return String(v).slice(0, 4000);
  }
  return "";
}

/**
 * Normalize one sequence step (string hotkey, {keys}, or {text}).
 * @param {unknown} step
 * @param {Record<string, unknown>} [defaults]
 * @returns {{kind:"hotkey",keys:string,hold:number,times:number,gap:number}|{kind:"typeText",text:string,delay:number}|{error:string,code:string}}
 */
function normalizeDesktopHotkeySequenceStep(step, defaults = {}) {
  const d = defaults || {};
  if (typeof step === "string" || typeof step === "number") {
    const keys = String(step).trim();
    if (!keys) return { error: "NO_KEYS", code: "NO_KEYS" };
    const parsed = parseDesktopHotkeyKeys(keys);
    if (parsed.error) return { error: parsed.error, code: parsed.error };
    return {
      kind: "hotkey",
      keys: keys.slice(0, 80),
      hold: normalizeDesktopHotkeyHoldMs(d.hold),
      times: normalizeDesktopHotkeyTimes(d.times),
      gap: normalizeDesktopHotkeyTimesGapMs(d.gap)
    };
  }
  if (!step || typeof step !== "object") {
    return { error: "BAD_SEQUENCE_STEP", code: "BAD_SEQUENCE_STEP" };
  }
  const o = /** @type {Record<string, unknown>} */ (step);
  const kindRaw = String(o.kind || o.type || o.action || "").trim().toLowerCase();
  const text =
    o.text != null && String(o.text).length
      ? String(o.text).slice(0, 4000)
      : o.typeText != null && String(o.typeText).length
        ? String(o.typeText).slice(0, 4000)
        : o.thenType != null && String(o.thenType).length
          ? String(o.thenType).slice(0, 4000)
          : "";
  const keysRaw = o.keys != null ? o.keys : o.key != null ? o.key : o.hotkey;
  const isType =
    kindRaw === "typetext" ||
    kindRaw === "type" ||
    kindRaw === "text" ||
    kindRaw === "thentype" ||
    (text && (keysRaw == null || String(keysRaw).trim() === "") && !kindRaw);
  if (isType) {
    if (!text) return { error: "NO_TEXT", code: "NO_TEXT" };
    return {
      kind: "typeText",
      text,
      delay: normalizeDesktopTypeTextDelay(
        o.delay != null && o.delay !== ""
          ? o.delay
          : o.keyDelay != null && o.keyDelay !== ""
            ? o.keyDelay
            : o.delayMs != null && o.delayMs !== ""
              ? o.delayMs
              : d.delay != null
                ? d.delay
                : DESKTOP_TYPE_TEXT_DELAY_DEFAULT
      )
    };
  }
  const keys = String(keysRaw == null ? "" : keysRaw).trim();
  if (!keys) return { error: "NO_KEYS", code: "NO_KEYS" };
  const parsed = parseDesktopHotkeyKeys(keys);
  if (parsed.error) return { error: parsed.error, code: parsed.error };
  return {
    kind: "hotkey",
    keys: keys.slice(0, 80),
    hold: normalizeDesktopHotkeyHoldMs(
      o.hold != null && o.hold !== ""
        ? o.hold
        : o.holdMs != null && o.holdMs !== ""
          ? o.holdMs
          : d.hold
    ),
    times: normalizeDesktopHotkeyTimes(
      o.times != null && o.times !== ""
        ? o.times
        : o.repeat != null && o.repeat !== ""
          ? o.repeat
          : o.presses != null && o.presses !== ""
            ? o.presses
            : d.times
    ),
    gap: normalizeDesktopHotkeyTimesGapMs(
      o.gap != null && o.gap !== ""
        ? o.gap
        : o.gapMs != null && o.gapMs !== ""
          ? o.gapMs
          : d.gap
    )
  };
}

/**
 * Format a short label for sequence steps (agent OK / diagnostics).
 * @param {Array<{kind?:string,keys?:string,text?:string}>} steps
 * @returns {string}
 */
function formatDesktopHotkeySequenceLabel(steps) {
  const list = Array.isArray(steps) ? steps : [];
  if (!list.length) return "";
  return list
    .map((s) => {
      if (!s) return "?";
      if (s.kind === "typeText") {
        const n = String(s.text || "").length;
        return "type(" + n + ")";
      }
      return String(s.keys || "?").slice(0, 40);
    })
    .join(" → ");
}

/**
 * Normalize hotkey opts into an ordered chord / typeText sequence.
 * Supports:
 * - keys string (single) + optional text/thenType (+ thenEnter)
 * - keys array, or keys string with " → " / "->" / " then "
 * - sequence / chords / steps arrays of strings or {keys}|{text} objects
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {{ok:true,steps:Array,stepGap:number,label:string,hasTypeText:boolean,needsSequence:boolean}|{ok:false,error:string,code:string,steps:Array,stepGap:number,label:string,hasTypeText:boolean,needsSequence:boolean}}
 */
function normalizeDesktopHotkeySequence(opts) {
  const o = opts || {};
  const stepGap = resolveDesktopHotkeySequenceStepGapMs(o);
  const holdDefault = resolveDesktopHotkeyHoldMs(o);
  const timesDefault = resolveDesktopHotkeyTimes(o);
  const gapDefault = resolveDesktopHotkeyTimesGapMs(o);
  const delayDefault = resolveDesktopTypeTextDelay(o);
  const defaults = {
    hold: holdDefault,
    times: timesDefault,
    gap: gapDefault,
    delay: delayDefault
  };
  /** @type {unknown[]} */
  let rawSteps = [];
  if (Array.isArray(o.sequence) && o.sequence.length) rawSteps = o.sequence.slice();
  else if (Array.isArray(o.chords) && o.chords.length) rawSteps = o.chords.slice();
  else if (Array.isArray(o.steps) && o.steps.length) rawSteps = o.steps.slice();
  else if (Array.isArray(o.keys) && o.keys.length) rawSteps = o.keys.slice();
  else if (o.keys != null && String(o.keys).trim() !== "") {
    rawSteps = splitDesktopHotkeyKeysString(o.keys);
  }

  const thenText = resolveDesktopHotkeyThenTypeText(o);
  const wantsThenEnter = o.thenEnter === true || o.enter === true || o.submit === true;
  // Chord-then-type shorthand needs at least one chord (keys / sequence / chords).
  if (!rawSteps.length && (thenText || wantsThenEnter)) {
    return {
      ok: false,
      error: "NO_KEYS",
      code: "NO_KEYS",
      steps: [],
      stepGap,
      label: "",
      hasTypeText: Boolean(thenText),
      needsSequence: true
    };
  }

  /** @type {Array<{kind:string,keys?:string,hold?:number,times?:number,gap?:number,text?:string,delay?:number}>} */
  const steps = [];
  for (let i = 0; i < rawSteps.length; i += 1) {
    if (steps.length >= DESKTOP_HOTKEY_SEQUENCE_MAX) {
      return {
        ok: false,
        error: "SEQUENCE_TOO_LONG: max " + DESKTOP_HOTKEY_SEQUENCE_MAX + " steps",
        code: "SEQUENCE_TOO_LONG",
        steps,
        stepGap,
        label: formatDesktopHotkeySequenceLabel(steps),
        hasTypeText: steps.some((s) => s.kind === "typeText"),
        needsSequence: true
      };
    }
    const norm = normalizeDesktopHotkeySequenceStep(rawSteps[i], defaults);
    if (norm.error) {
      return {
        ok: false,
        error:
          norm.code === "NO_KEYS"
            ? "NO_KEYS"
            : norm.code === "NO_TEXT"
              ? "NO_TEXT"
              : "BAD_KEYS: use ^s / ctrl+s / cmd+s / {ENTER} or sequence of chords / {text}",
        code: norm.code || "BAD_KEYS",
        steps,
        stepGap,
        label: formatDesktopHotkeySequenceLabel(steps),
        hasTypeText: steps.some((s) => s.kind === "typeText"),
        needsSequence: true
      };
    }
    steps.push(norm);
  }

  if (thenText) {
    if (steps.length >= DESKTOP_HOTKEY_SEQUENCE_MAX) {
      return {
        ok: false,
        error: "SEQUENCE_TOO_LONG: max " + DESKTOP_HOTKEY_SEQUENCE_MAX + " steps",
        code: "SEQUENCE_TOO_LONG",
        steps,
        stepGap,
        label: formatDesktopHotkeySequenceLabel(steps),
        hasTypeText: true,
        needsSequence: true
      };
    }
    steps.push({ kind: "typeText", text: thenText, delay: delayDefault });
  }

  if (o.thenEnter === true || o.enter === true || o.submit === true) {
    if (steps.length >= DESKTOP_HOTKEY_SEQUENCE_MAX) {
      return {
        ok: false,
        error: "SEQUENCE_TOO_LONG: max " + DESKTOP_HOTKEY_SEQUENCE_MAX + " steps",
        code: "SEQUENCE_TOO_LONG",
        steps,
        stepGap,
        label: formatDesktopHotkeySequenceLabel(steps),
        hasTypeText: steps.some((s) => s.kind === "typeText"),
        needsSequence: true
      };
    }
    steps.push({
      kind: "hotkey",
      keys: "{ENTER}",
      hold: 0,
      times: 1,
      gap: DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT
    });
  }

  if (!steps.length) {
    return {
      ok: false,
      error: "NO_KEYS",
      code: "NO_KEYS",
      steps,
      stepGap,
      label: "",
      hasTypeText: false,
      needsSequence: false
    };
  }

  const hasTypeText = steps.some((s) => s.kind === "typeText");
  const needsSequence = steps.length > 1 || hasTypeText;
  return {
    ok: true,
    steps,
    stepGap,
    label: formatDesktopHotkeySequenceLabel(steps),
    hasTypeText,
    needsSequence
  };
}

/**
 * Join shell commands with an optional sleep gap between steps.
 * @param {string[]} commands
 * @param {unknown} [gapMs]
 * @returns {string}
 */
function joinShellCommandsWithGap(commands, gapMs) {
  const list = (Array.isArray(commands) ? commands : [])
    .map((c) => String(c || "").trim())
    .filter(Boolean);
  if (!list.length) return "";
  if (list.length === 1) return list[0];
  const gap = normalizeDesktopHotkeySequenceStepGapMs(
    gapMs == null || gapMs === "" ? DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT : gapMs
  );
  const parts = [];
  for (let i = 0; i < list.length; i += 1) {
    if (i > 0 && gap > 0) parts.push("sleep " + formatDesktopHotkeyHoldSleepSeconds(gap));
    parts.push(list[i]);
  }
  return parts.join(" && ");
}

/**
 * Join PowerShell statement strings with an optional Start-Sleep gap.
 * @param {string[]} commands
 * @param {unknown} [gapMs]
 * @returns {string}
 */
function joinPowerShellCommandsWithGap(commands, gapMs) {
  const list = (Array.isArray(commands) ? commands : [])
    .map((c) => String(c || "").trim())
    .filter(Boolean);
  if (!list.length) return "";
  if (list.length === 1) return list[0];
  const gap = normalizeDesktopHotkeySequenceStepGapMs(
    gapMs == null || gapMs === "" ? DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT : gapMs
  );
  const parts = [];
  for (let i = 0; i < list.length; i += 1) {
    if (i > 0 && gap > 0) parts.push("Start-Sleep -Milliseconds " + gap);
    parts.push(list[i]);
  }
  return parts.join(";");
}

/**
 * Build a Linux xdotool/wtype/ydotool command for a hotkey chord sequence / chord-then-type.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {"xdotool"|"wtype"|"ydotool"} [engine]
 * @param {string} [bin]
 * @returns {{command:string,steps:Array,stepGap:number,label:string,engine:string,hold?:number,times?:number,gap?:number}|{error:string,code:string,command:string,steps:Array,stepGap:number,label:string,engine:string}}
 */
function buildLinuxDesktopHotkeySequenceCommand(opts, engine = "xdotool", bin) {
  const eng = String(engine || "xdotool").trim() || "xdotool";
  const tool = String(bin || eng).trim() || eng;
  const seq = normalizeDesktopHotkeySequence(opts);
  if (!seq.ok) {
    return {
      error: seq.error,
      code: seq.code,
      command: "",
      steps: seq.steps,
      stepGap: seq.stepGap,
      label: seq.label,
      engine: eng === "wtype" || eng === "ydotool" ? eng : "xdotool"
    };
  }
  const cmds = [];
  for (let i = 0; i < seq.steps.length; i += 1) {
    const step = seq.steps[i];
    if (step.kind === "typeText") {
      const built = buildLinuxDesktopKeyboardCommand(
        "typeText",
        { text: step.text, delay: step.delay },
        eng,
        tool
      );
      if (!built.command) {
        return {
          error: "BAD_SEQUENCE_STEP",
          code: "BAD_SEQUENCE_STEP",
          command: "",
          steps: seq.steps,
          stepGap: seq.stepGap,
          label: seq.label,
          engine: eng === "wtype" || eng === "ydotool" ? eng : "xdotool"
        };
      }
      cmds.push(built.command);
      continue;
    }
    let built;
    if (eng === "wtype") {
      built = buildLinuxWtypeHotkeyCommand(step.keys, tool, step.hold, step.times, step.gap);
    } else if (eng === "ydotool") {
      built = buildLinuxYdotoolHotkeyCommand(step.keys, tool, step.hold, step.times, step.gap);
    } else {
      built = buildLinuxXdotoolHotkeyCommand(step.keys, tool, step.hold, step.times, step.gap);
    }
    if (built.error) {
      return {
        error: built.error === "NO_KEYS" ? "NO_KEYS" : "BAD_KEYS: use ^s / ctrl+s / cmd+s / {ENTER}",
        code: built.error,
        command: "",
        steps: seq.steps,
        stepGap: seq.stepGap,
        label: seq.label,
        engine: eng === "wtype" || eng === "ydotool" ? eng : "xdotool"
      };
    }
    cmds.push(built.command);
  }
  const firstHotkey = seq.steps.find((s) => s.kind === "hotkey");
  return {
    command: joinShellCommandsWithGap(cmds, seq.stepGap),
    steps: seq.steps,
    stepGap: seq.stepGap,
    label: seq.label,
    engine: eng === "wtype" || eng === "ydotool" ? eng : "xdotool",
    hold: firstHotkey ? firstHotkey.hold : undefined,
    times: firstHotkey ? firstHotkey.times : undefined,
    gap: firstHotkey ? firstHotkey.gap : undefined
  };
}

/**
 * Build Windows PowerShell for a hotkey chord sequence / chord-then-type.
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {{command:string,steps:Array,stepGap:number,label:string,hold?:number,times?:number,gap?:number}|{error:string,code:string,command:string,steps:Array,stepGap:number,label:string}}
 */
function buildWindowsHotkeySequencePowerShell(opts) {
  const seq = normalizeDesktopHotkeySequence(opts);
  if (!seq.ok) {
    return {
      error: seq.error,
      code: seq.code,
      command: "",
      steps: seq.steps,
      stepGap: seq.stepGap,
      label: seq.label
    };
  }
  const cmds = [];
  for (let i = 0; i < seq.steps.length; i += 1) {
    const step = seq.steps[i];
    if (step.kind === "typeText") {
      cmds.push(buildWindowsTypeTextPowerShell(step.text, step.delay));
      continue;
    }
    const built = buildWindowsHotkeyPowerShell(step.keys, step.hold, step.times, step.gap);
    if (built.error) {
      return {
        error: built.error === "NO_KEYS" ? "NO_KEYS" : "BAD_KEYS: use ^s / ctrl+s / cmd+s / {ENTER}",
        code: built.error,
        command: "",
        steps: seq.steps,
        stepGap: seq.stepGap,
        label: seq.label
      };
    }
    cmds.push(built.command);
  }
  const firstHotkey = seq.steps.find((s) => s.kind === "hotkey");
  return {
    command: joinPowerShellCommandsWithGap(cmds, seq.stepGap),
    steps: seq.steps,
    stepGap: seq.stepGap,
    label: seq.label,
    hold: firstHotkey ? firstHotkey.hold : undefined,
    times: firstHotkey ? firstHotkey.times : undefined,
    gap: firstHotkey ? firstHotkey.gap : undefined
  };
}

/**
 * Build a shell-chained osascript command for a macOS hotkey sequence / chord-then-type.
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {{command:string,steps:Array,stepGap:number,label:string,hold?:number,times?:number,gap?:number}|{error:string,code:string,command:string,steps:Array,stepGap:number,label:string}}
 */
function buildMacosHotkeySequenceCommand(opts) {
  const seq = normalizeDesktopHotkeySequence(opts);
  if (!seq.ok) {
    return {
      error: seq.error,
      code: seq.code,
      command: "",
      steps: seq.steps,
      stepGap: seq.stepGap,
      label: seq.label
    };
  }
  const cmds = [];
  for (let i = 0; i < seq.steps.length; i += 1) {
    const step = seq.steps[i];
    if (step.kind === "typeText") {
      const script = buildMacosTypeTextScript(step.text, step.delay);
      cmds.push(buildMacosOsascriptCommand(script, "AppleScript"));
      continue;
    }
    const built = buildMacosHotkeyScript(step.keys, step.hold, step.times, step.gap);
    if (built.error) {
      return {
        error: built.error === "NO_KEYS" ? "NO_KEYS" : "BAD_KEYS: use ^s / cmd+s / {ENTER}",
        code: built.error,
        command: "",
        steps: seq.steps,
        stepGap: seq.stepGap,
        label: seq.label
      };
    }
    const lang = built.language === "JavaScript" ? "JavaScript" : "AppleScript";
    cmds.push(buildMacosOsascriptCommand(built.script, lang));
  }
  const firstHotkey = seq.steps.find((s) => s.kind === "hotkey");
  return {
    command: joinShellCommandsWithGap(cmds, seq.stepGap),
    steps: seq.steps,
    stepGap: seq.stepGap,
    label: seq.label,
    hold: firstHotkey ? firstHotkey.hold : undefined,
    times: firstHotkey ? firstHotkey.times : undefined,
    gap: firstHotkey ? firstHotkey.gap : undefined
  };
}

/**
 * Repeat a shell command N times with a short sleep gap between presses.
 * @param {string} command
 * @param {unknown} times
 * @param {unknown} [gapMs]
 * @returns {string}
 */
function expandShellCommandTimes(command, times, gapMs) {
  const cmd = String(command || "");
  const t = normalizeDesktopHotkeyTimes(times);
  if (t <= 1 || !cmd) return cmd;
  const gap = normalizeDesktopHotkeyTimesGapMs(
    gapMs == null || gapMs === "" ? DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT : gapMs
  );
  const parts = [];
  for (let i = 0; i < t; i += 1) {
    if (i > 0 && gap > 0) parts.push("sleep " + formatDesktopHotkeyHoldSleepSeconds(gap));
    parts.push(cmd);
  }
  return parts.join(" && ");
}

/**
 * Repeat a PowerShell statement sequence N times with Start-Sleep between presses.
 * @param {string} command
 * @param {unknown} times
 * @param {unknown} [gapMs]
 * @returns {string}
 */
function expandPowerShellCommandTimes(command, times, gapMs) {
  const cmd = String(command || "");
  const t = normalizeDesktopHotkeyTimes(times);
  if (t <= 1 || !cmd) return cmd;
  const gap = normalizeDesktopHotkeyTimesGapMs(
    gapMs == null || gapMs === "" ? DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT : gapMs
  );
  const parts = [];
  for (let i = 0; i < t; i += 1) {
    if (i > 0 && gap > 0) parts.push("Start-Sleep -Milliseconds " + gap);
    parts.push(cmd);
  }
  return parts.join(";");
}

/**
 * US-layout letter/digit keycodes for macOS CGEvent / System Events hold path.
 * @type {Record<string, number>}
 */
const MACOS_LETTER_KEYCODES = {
  A: 0,
  S: 1,
  D: 2,
  F: 3,
  H: 4,
  G: 5,
  Z: 6,
  X: 7,
  C: 8,
  V: 9,
  B: 11,
  Q: 12,
  W: 13,
  E: 14,
  R: 15,
  Y: 16,
  T: 17,
  "1": 18,
  "2": 19,
  "3": 20,
  "4": 21,
  "6": 22,
  "5": 23,
  "=": 24,
  "9": 25,
  "7": 26,
  "-": 27,
  "8": 28,
  "0": 29,
  "]": 30,
  O: 31,
  U: 32,
  "[": 33,
  I: 34,
  P: 35,
  L: 37,
  J: 38,
  "'": 39,
  K: 40,
  ";": 41,
  "\\": 42,
  ",": 43,
  "/": 44,
  N: 45,
  M: 46,
  ".": 47,
  "`": 50
};

/**
 * Resolve a macOS CGEvent / key code for a parsed hotkey key token.
 * @param {unknown} key
 * @returns {number|null}
 */
function resolveMacosHotkeyKeyCode(key) {
  const raw = String(key == null ? "" : key).trim();
  if (!raw) return null;
  const special = MACOS_HOTKEY_KEYCODES[raw.toUpperCase()];
  if (typeof special === "number") return special;
  if (/^f\d{1,2}$/i.test(raw)) {
    const mapped = MACOS_HOTKEY_KEYCODES[raw.toUpperCase()];
    return typeof mapped === "number" ? mapped : null;
  }
  if (raw.length === 1) {
    const code = MACOS_LETTER_KEYCODES[raw.toUpperCase()];
    return typeof code === "number" ? code : null;
  }
  return null;
}

/** Windows virtual-key codes for hotkey hold (keybd_event). */
const WINDOWS_VK_CODES = {
  BACKSPACE: 0x08,
  TAB: 0x09,
  ENTER: 0x0d,
  RETURN: 0x0d,
  SHIFT: 0x10,
  CONTROL: 0x11,
  MENU: 0x12,
  ALT: 0x12,
  ESCAPE: 0x1b,
  ESC: 0x1b,
  SPACE: 0x20,
  LEFT: 0x25,
  UP: 0x26,
  RIGHT: 0x27,
  DOWN: 0x28,
  DELETE: 0x2e,
  LWIN: 0x5b,
  F1: 0x70,
  F2: 0x71,
  F3: 0x72,
  F4: 0x73,
  F5: 0x74,
  F6: 0x75,
  F7: 0x76,
  F8: 0x77,
  F9: 0x78,
  F10: 0x79,
  F11: 0x7a,
  F12: 0x7b
};

/**
 * Map a parsed hotkey key token to a Windows VK code.
 * @param {unknown} key
 * @returns {number|null}
 */
function mapWindowsVkCode(key) {
  const raw = String(key == null ? "" : key).trim();
  if (!raw) return null;
  const special = WINDOWS_VK_CODES[raw.toUpperCase()];
  if (special != null) return special;
  if (/^f\d{1,2}$/i.test(raw)) {
    const n = Number(raw.slice(1));
    if (n >= 1 && n <= 12) return 0x6f + n; // F1=0x70
    return null;
  }
  if (raw.length === 1) {
    const ch = raw.toUpperCase();
    const code = ch.charCodeAt(0);
    if (code >= 0x30 && code <= 0x39) return code; // 0-9
    if (code >= 0x41 && code <= 0x5a) return code; // A-Z
  }
  return null;
}

/**
 * Build inclusive virtual-desktop bounds from a list of DIP rects.
 * @param {Array<{x:number,y:number,width:number,height:number}>} rects
 * @param {{displayCount?:number,displays?:Array<object>,label?:string}|null|undefined} [extras]
 * @returns {{ok:true,minX:number,minY:number,maxX:number,maxY:number,width:number,height:number,displayCount:number,displays:Array<object>,summary:string}|null}
 */
function summarizeDesktopRectUnion(rects, extras = {}) {
  const list = Array.isArray(rects) ? rects : [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let count = 0;
  for (let i = 0; i < list.length; i += 1) {
    const r = normalizeDesktopRect(list[i]);
    if (!r) continue;
    count += 1;
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + r.width - 1);
    maxY = Math.max(maxY, r.y + r.height - 1);
  }
  if (!count || !Number.isFinite(minX)) return null;
  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const displayCount =
    extras && Number.isFinite(Number(extras.displayCount)) ? Number(extras.displayCount) : count;
  const out = {
    ok: true,
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    displayCount,
    displays: extras && Array.isArray(extras.displays) ? extras.displays : [],
    summary: ""
  };
  const label = extras && extras.label ? String(extras.label) : "";
  const base = formatDesktopScreenBoundsSummary(out);
  out.summary = label && base ? label + " · " + base : base || label;
  return out;
}

/**
 * Pick clamp bounds for full virtual desktop or workArea union.
 * Falls back to full bounds when workArea data is unavailable.
 * @param {{ok?:boolean,minX?:number,minY?:number,maxX?:number,maxY?:number,workArea?:object,displays?:Array<object>}|null|undefined} bounds
 * @param {Record<string, unknown>|null|undefined} [opts]
 * @returns {{bounds:object|null,region:"bounds"|"workArea",fallback:boolean}}
 */
function pickDesktopMouseClampBounds(bounds, opts = {}) {
  const region = resolveDesktopMouseClampRegion(opts);
  const usable = bounds && bounds.ok !== false ? bounds : null;
  if (!usable) return { bounds: null, region: "bounds", fallback: false };
  if (region !== "workArea") return { bounds: usable, region: "bounds", fallback: false };
  const wa = usable.workArea;
  if (
    wa &&
    wa.ok !== false &&
    Number.isFinite(Number(wa.minX)) &&
    Number.isFinite(Number(wa.minY)) &&
    Number.isFinite(Number(wa.maxX)) &&
    Number.isFinite(Number(wa.maxY))
  ) {
    return {
      bounds: Object.assign({}, wa, {
        ok: true,
        displayCount: wa.displayCount != null ? wa.displayCount : usable.displayCount,
        displays: Array.isArray(wa.displays) ? wa.displays : usable.displays || []
      }),
      region: "workArea",
      fallback: false
    };
  }
  const rects = (Array.isArray(usable.displays) ? usable.displays : [])
    .map((d) => normalizeDesktopDisplayWorkArea(d, d))
    .filter(Boolean);
  const synthesized = summarizeDesktopRectUnion(rects, {
    displayCount: usable.displayCount,
    displays: usable.displays,
    label: "workArea"
  });
  if (synthesized) return { bounds: synthesized, region: "workArea", fallback: false };
  return { bounds: usable, region: "bounds", fallback: true };
}

/**
 * Human summary for virtual desktop bounds (envInfo / agent).
 * @param {{minX?:number,minY?:number,maxX?:number,maxY?:number,width?:number,height?:number,displayCount?:number}|null|undefined} bounds
 * @returns {string}
 */
function formatDesktopScreenBoundsSummary(bounds) {
  const b = bounds || {};
  const count = Number(b.displayCount);
  const w = Number(b.width);
  const h = Number(b.height);
  if (!Number.isFinite(count) || count < 1 || !Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) {
    return "";
  }
  const minX = Number(b.minX);
  const minY = Number(b.minY);
  const maxX = Number(b.maxX);
  const maxY = Number(b.maxY);
  if (![minX, minY, maxX, maxY].every((n) => Number.isFinite(n))) return "";
  return (
    count +
    " display" +
    (count === 1 ? "" : "s") +
    " · " +
    w +
    "×" +
    h +
    " @(" +
    minX +
    "," +
    minY +
    ")–(" +
    maxX +
    "," +
    maxY +
    ")"
  );
}

/**
 * Extract a human display name from an Electron-like Display object.
 * Prefers label / name / displayName / productName (non-numeric).
 * @param {Record<string, unknown>|null|undefined} display
 * @returns {string}
 */
function normalizeDesktopDisplayName(display) {
  const d = display || {};
  const candidates = [d.label, d.name, d.displayName, d.productName, d.monitorName, d.title];
  for (let i = 0; i < candidates.length; i += 1) {
    const raw = candidates[i];
    if (raw == null) continue;
    const s = String(raw).trim();
    if (!s) continue;
    // Ignore bare numeric labels that collide with id/index matching.
    if (/^-?\d+(\.\d+)?$/.test(s)) continue;
    return s;
  }
  return "";
}

/**
 * Normalize Electron scaleFactor (device pixel ratio). Default 1 when missing/invalid.
 * @param {unknown} scale
 * @param {number} [fallback=1]
 * @returns {number}
 */
function normalizeDesktopDisplayScaleFactor(scale, fallback = 1) {
  const n = Number(scale);
  if (!Number.isFinite(n) || n <= 0) {
    const fb = Number(fallback);
    return Number.isFinite(fb) && fb > 0 ? fb : 1;
  }
  // Keep one decimal for fractional DPR (1.25 / 1.5 / 2).
  return Math.round(n * 1000) / 1000;
}

/**
 * Format scale for chips / agent lines: "@2x", "@1.5x".
 * @param {unknown} scale
 * @returns {string}
 */
function formatDesktopDisplayScaleSuffix(scale) {
  const n = normalizeDesktopDisplayScaleFactor(scale, 1);
  if (Math.abs(n - 1) < 0.001) return "@1x";
  const text = Number.isInteger(n) ? String(n) : String(n);
  return "@" + text + "x";
}

/**
 * Normalize Electron display.rotation (degrees clockwise). Valid: 0|90|180|270.
 * @param {unknown} raw
 * @param {number|null} [fallback=0]
 * @returns {number|null}
 */
function normalizeDesktopDisplayRotation(raw, fallback = 0) {
  const fb =
    fallback === null
      ? null
      : fallback === 0 || fallback === 90 || fallback === 180 || fallback === 270
        ? fallback
        : 0;
  if (raw == null || raw === "") return fb;
  if (typeof raw === "boolean") return fb;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    let n = Math.round(raw) % 360;
    if (n < 0) n += 360;
    if (n === 0 || n === 90 || n === 180 || n === 270) return n;
    return fb;
  }
  const s = String(raw)
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "");
  const m = /^(?:rot(?:ation)?)?(0|90|180|270)(?:deg|degrees)?$/.exec(s);
  if (m) return Number(m[1]);
  return fb;
}

/**
 * Chip / agent suffix for non-zero rotation: "rot90". Empty when 0 or unknown.
 * @param {unknown} rotation
 * @returns {string}
 */
function formatDesktopDisplayRotationSuffix(rotation) {
  const n = normalizeDesktopDisplayRotation(rotation, null);
  if (n == null || n === 0) return "";
  return "rot" + n;
}

/**
 * Normalize Electron display.internal (built-in panel vs external monitor).
 * Returns true/false, or null when unknown / not provided.
 * @param {unknown} raw
 * @returns {boolean|null}
 */
function normalizeDesktopDisplayInternal(raw) {
  if (raw === true || raw === 1) return true;
  if (raw === false || raw === 0) return false;
  if (raw == null || raw === "") return null;
  const s = String(raw)
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-");
  if (
    s === "internal" ||
    s === "built-in" ||
    s === "builtin" ||
    s === "laptop" ||
    s === "lid" ||
    s === "embedded" ||
    s === "yes" ||
    s === "true" ||
    s === "on"
  ) {
    return true;
  }
  if (
    s === "external" ||
    s === "external-display" ||
    s === "ext" ||
    s === "no" ||
    s === "false" ||
    s === "off"
  ) {
    return false;
  }
  return null;
}

/**
 * Chip / agent label for internal/external. Empty when unknown.
 * @param {unknown} internal
 * @returns {string}
 */
function formatDesktopDisplayInternalLabel(internal) {
  const v = normalizeDesktopDisplayInternal(internal);
  if (v === true) return "internal";
  if (v === false) return "external";
  return "";
}

/**
 * Match a unique display by internal/external flag.
 * @param {boolean} wantInternal
 * @param {Array<object>} list
 * @returns {{ok:true,display:object,displayIndex:number}|{ok:false,code?:string,error?:string,ambiguous?:boolean}}
 */
function matchDesktopDisplayByInternal(wantInternal, list) {
  const arr = Array.isArray(list) ? list : [];
  const want = !!wantInternal;
  const hits = [];
  for (let i = 0; i < arr.length; i += 1) {
    const d = arr[i];
    const flag = normalizeDesktopDisplayInternal(d && d.internal);
    if (flag === null) continue;
    if (flag === want) hits.push({ display: d, displayIndex: i });
  }
  const kind = want ? "internal" : "external";
  if (hits.length === 1) return { ok: true, display: hits[0].display, displayIndex: hits[0].displayIndex };
  if (hits.length > 1) {
    return {
      ok: false,
      ambiguous: true,
      code: "UNKNOWN_DISPLAY",
      error:
        "UNKNOWN_DISPLAY: display \"" +
        kind +
        "\" is ambiguous (known: " +
        formatDesktopDisplayKnownList(arr) +
        ")"
    };
  }
  return {
    ok: false,
    code: "UNKNOWN_DISPLAY",
    error:
      "UNKNOWN_DISPLAY: no " +
      kind +
      " display (known: " +
      formatDesktopDisplayKnownList(arr) +
      ")"
  };
}

/**
 * Match a unique display by rotation degrees (0|90|180|270).
 * @param {number} wantRotation
 * @param {Array<object>} list
 * @returns {{ok:true,display:object,displayIndex:number}|{ok:false,code?:string,error?:string,ambiguous?:boolean}}
 */
function matchDesktopDisplayByRotation(wantRotation, list) {
  const arr = Array.isArray(list) ? list : [];
  const want = normalizeDesktopDisplayRotation(wantRotation, null);
  if (want == null) return { ok: false };
  const hits = [];
  for (let i = 0; i < arr.length; i += 1) {
    const d = arr[i];
    const rot = normalizeDesktopDisplayRotation(d && d.rotation, 0);
    if (rot === want) hits.push({ display: d, displayIndex: i });
  }
  const token = "rot" + want;
  if (hits.length === 1) return { ok: true, display: hits[0].display, displayIndex: hits[0].displayIndex };
  if (hits.length > 1) {
    return {
      ok: false,
      ambiguous: true,
      code: "UNKNOWN_DISPLAY",
      error:
        "UNKNOWN_DISPLAY: display \"" +
        token +
        "\" is ambiguous (known: " +
        formatDesktopDisplayKnownList(arr) +
        ")"
    };
  }
  return {
    ok: false,
    code: "UNKNOWN_DISPLAY",
    error:
      "UNKNOWN_DISPLAY: no display with " +
      token +
      " (known: " +
      formatDesktopDisplayKnownList(arr) +
      ")"
  };
}

/**
 * Settings / envInfo chip label for one display.
 * Example: "#0 Built-in Retina · 1512×982 @2x · internal · primary"
 * @param {{id?:unknown,label?:string,name?:string,x?:number,y?:number,width?:number,height?:number,scaleFactor?:number,rotation?:unknown,internal?:unknown,primary?:boolean}|null|undefined} display
 * @param {number} [index]
 * @returns {{id:string,ok:boolean,label:string,displayId:unknown,displayIndex:number,name:string,scaleFactor:number,rotation:number,internal:boolean|null,primary:boolean}}
 */
function formatDesktopDisplayChip(display, index) {
  const d = display || {};
  const idx = Number.isFinite(Number(index)) && Number(index) >= 0 ? Math.round(Number(index)) : 0;
  const name = normalizeDesktopDisplayName(d) || (d.label != null ? String(d.label).trim() : "");
  const scale = normalizeDesktopDisplayScaleFactor(d.scaleFactor, 1);
  const rotation = normalizeDesktopDisplayRotation(d.rotation, 0);
  const internal = normalizeDesktopDisplayInternal(d.internal);
  const w = Math.round(Number(d.width));
  const h = Math.round(Number(d.height));
  const size =
    Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0 ? w + "×" + h : "?×?";
  const idPart = d.id != null && String(d.id).trim() !== "" ? String(d.id) : String(idx);
  const namePart = name || ("display #" + idPart);
  const bits = ["#" + idx + " " + namePart, size, formatDesktopDisplayScaleSuffix(scale)];
  const wa = normalizeDesktopDisplayWorkArea(d, {
    x: Number.isFinite(Number(d.x)) ? Number(d.x) : 0,
    y: Number.isFinite(Number(d.y)) ? Number(d.y) : 0,
    width: w,
    height: h
  });
  if (wa && Number.isFinite(w) && Number.isFinite(h) && (wa.width !== w || wa.height !== h || wa.x !== Math.round(Number(d.x)) || wa.y !== Math.round(Number(d.y)))) {
    bits.push("work " + wa.width + "×" + wa.height);
  }
  const internalLabel = formatDesktopDisplayInternalLabel(internal);
  if (internalLabel) bits.push(internalLabel);
  const rotSuffix = formatDesktopDisplayRotationSuffix(rotation);
  if (rotSuffix) bits.push(rotSuffix);
  if (d.primary) bits.push("primary");
  return {
    id: "display-" + idPart,
    ok: true,
    label: bits.join(" · "),
    displayId: d.id != null ? d.id : idx,
    displayIndex: idx,
    name: name || "",
    scaleFactor: scale,
    rotation: rotation == null ? 0 : rotation,
    internal,
    primary: !!d.primary,
    workArea: wa || null
  };
}

/**
 * Build Settings chips for all active displays.
 * @param {{ok?:boolean,displays?:Array<object>}|null|undefined} bounds
 * @returns {Array<object>}
 */
function buildDesktopDisplayChips(bounds) {
  const list =
    bounds && bounds.ok !== false && Array.isArray(bounds.displays) ? bounds.displays : [];
  return list.map((d, i) => formatDesktopDisplayChip(d, i));
}

/**
 * Detail summary with names + scale factors for envInfo / Settings.
 * Example: "2 displays · #0 Built-in 1512×982 @2x (primary); #1 HDMI-1 1920×1080 @1x @(-1920,0)"
 * @param {{ok?:boolean,displayCount?:number,displays?:Array<object>,summary?:string}|null|undefined} bounds
 * @returns {string}
 */
function formatDesktopDisplaysDetailSummary(bounds) {
  const b = bounds || {};
  if (b.ok === false) return "";
  const list = Array.isArray(b.displays) ? b.displays : [];
  if (!list.length) return b.summary || "";
  const parts = list.map((d, i) => {
    const chip = formatDesktopDisplayChip(d, i);
    const x = Math.round(Number(d && d.x));
    const y = Math.round(Number(d && d.y));
    const origin =
      Number.isFinite(x) && Number.isFinite(y) && (x !== 0 || y !== 0)
        ? " @(" + x + "," + y + ")"
        : "";
    const primary = d && d.primary ? " (primary)" : "";
    const wa = normalizeDesktopDisplayWorkArea(d, d);
    const workNote =
      wa &&
      (wa.width !== Math.round(Number(d && d.width)) ||
        wa.height !== Math.round(Number(d && d.height)) ||
        wa.x !== x ||
        wa.y !== y)
        ? " work " + wa.width + "×" + wa.height + " @(" + wa.x + "," + wa.y + ")"
        : "";
    const internalLabel = formatDesktopDisplayInternalLabel(
      chip.internal != null ? chip.internal : d && d.internal
    );
    const rotSuffix = formatDesktopDisplayRotationSuffix(
      chip.rotation != null ? chip.rotation : d && d.rotation
    );
    return (
      "#" +
      i +
      " " +
      (chip.name || ("#" + String(d && d.id != null ? d.id : i))) +
      " " +
      (Number.isFinite(Number(d && d.width)) && Number.isFinite(Number(d && d.height))
        ? Math.round(Number(d.width)) + "×" + Math.round(Number(d.height))
        : "?×?") +
      " " +
      formatDesktopDisplayScaleSuffix(chip.scaleFactor) +
      (internalLabel ? " " + internalLabel : "") +
      (rotSuffix ? " " + rotSuffix : "") +
      primary +
      origin +
      workNote
    );
  });
  const count = Number(b.displayCount) || list.length;
  let out = count + " display" + (count === 1 ? "" : "s") + " · " + parts.join("; ");
  if (b.workArea && b.workArea.summary) out += " · " + b.workArea.summary;
  return out;
}

/**
 * Summarize virtual desktop from Electron-like display list (multi-monitor aware).
 * Bounds use inclusive max pixels (last addressable pixel on each axis).
 * Captures optional label/name + scaleFactor + rotation + internal + workArea for Settings chips and targeting.
 * @param {Array<{id?:unknown,label?:string,name?:string,scaleFactor?:number,rotation?:unknown,internal?:unknown,bounds?:{x?:unknown,y?:unknown,width?:unknown,height?:unknown},workArea?:{x?:unknown,y?:unknown,width?:unknown,height?:unknown},primary?:boolean}|{x?:unknown,y?:unknown,width?:unknown,height?:unknown}>|null|undefined} displays
 * @param {{primaryId?:unknown,primary?:{id?:unknown}}|null|undefined} [extras]
 * @returns {{ok:true,minX:number,minY:number,maxX:number,maxY:number,width:number,height:number,displayCount:number,displays:Array<object>,workArea:object|null,summary:string,detailSummary:string,chips:Array<object>}|{ok:false,code:string,error:string,displayCount:0,chips:Array,detailSummary:string,workArea:null}}
 */
function summarizeDesktopScreenBounds(displays, extras = {}) {
  const list = Array.isArray(displays) ? displays : [];
  const primaryId =
    extras && extras.primaryId != null
      ? extras.primaryId
      : extras && extras.primary && extras.primary.id != null
        ? extras.primary.id
        : null;
  const monitors = [];
  const workRects = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < list.length; i += 1) {
    const d = list[i] || {};
    const b = d.bounds && typeof d.bounds === "object" ? d.bounds : d;
    const x = Math.round(Number(b.x));
    const y = Math.round(Number(b.y));
    const w = Math.round(Number(b.width));
    const h = Math.round(Number(b.height));
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) {
      continue;
    }
    const id = d.id != null ? d.id : i;
    const primary =
      primaryId != null ? id === primaryId : !!(d.primary || (extras && extras.primary === d));
    const label = normalizeDesktopDisplayName(d);
    const scaleFactor = normalizeDesktopDisplayScaleFactor(
      d.scaleFactor != null ? d.scaleFactor : d.scale != null ? d.scale : d.devicePixelRatio,
      1
    );
    const rotation = normalizeDesktopDisplayRotation(
      d.rotation != null ? d.rotation : d.rotate != null ? d.rotate : d.orientation,
      0
    );
    const internal = normalizeDesktopDisplayInternal(
      d.internal != null ? d.internal : d.builtin != null ? d.builtin : d.builtIn
    );
    const mon = {
      id,
      x,
      y,
      width: w,
      height: h,
      primary: !!primary,
      scaleFactor,
      rotation: rotation == null ? 0 : rotation
    };
    if (internal !== null) mon.internal = internal;
    if (label) {
      mon.label = label;
      mon.name = label;
    }
    const workArea = normalizeDesktopDisplayWorkArea(d, { x, y, width: w, height: h });
    if (workArea) {
      mon.workArea = workArea;
      workRects.push(workArea);
    }
    monitors.push(mon);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    // Electron bounds are exclusive on the far edge; last addressable pixel is x+w-1.
    maxX = Math.max(maxX, x + w - 1);
    maxY = Math.max(maxY, y + h - 1);
  }
  if (!monitors.length) {
    return {
      ok: false,
      code: "NO_DISPLAYS",
      error: "NO_DISPLAYS: no screen bounds available",
      displayCount: 0,
      chips: [],
      detailSummary: "",
      workArea: null
    };
  }
  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const workArea = summarizeDesktopRectUnion(workRects, {
    displayCount: monitors.length,
    displays: monitors,
    label: "workArea"
  });
  const out = {
    ok: true,
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    displayCount: monitors.length,
    displays: monitors,
    workArea: workArea || null,
    summary: "",
    detailSummary: "",
    chips: []
  };
  out.summary = formatDesktopScreenBoundsSummary(out);
  out.detailSummary = formatDesktopDisplaysDetailSummary(out);
  out.chips = buildDesktopDisplayChips(out);
  return out;
}

/**
 * Clamp or validate a point against virtual desktop bounds.
 * Without bounds: clamp mode falls back to non-negative (legacy single-monitor).
 * @param {unknown} x
 * @param {unknown} y
 * @param {{ok?:boolean,minX?:number,minY?:number,maxX?:number,maxY?:number,summary?:string}|null|undefined} bounds
 * @param {{mode?:string}|null|undefined} [opts]
 * @returns {{ok:true,x:number,y:number,rawX:number,rawY:number,clamped:boolean,outOfBounds:boolean,mode:string,screenBounds:object|null}|{ok:false,code:string,error:string,x:number,y:number,rawX:number,rawY:number,clamped:boolean,outOfBounds:boolean,mode:string,screenBounds:object|null}}
 */
function clampDesktopMousePoint(x, y, bounds, opts = {}) {
  const modeRaw = opts && opts.mode != null ? opts.mode : "clamp";
  const mode =
    modeRaw === "reject" || modeRaw === "off" || modeRaw === "clamp"
      ? modeRaw
      : resolveDesktopMouseScreenClampMode({ screenClamp: modeRaw });
  const xi = normalizeDesktopMouseCoord(x, 0);
  const yi = normalizeDesktopMouseCoord(y, 0);
  const usable =
    bounds &&
    bounds.ok !== false &&
    Number.isFinite(Number(bounds.minX)) &&
    Number.isFinite(Number(bounds.minY)) &&
    Number.isFinite(Number(bounds.maxX)) &&
    Number.isFinite(Number(bounds.maxY));

  if (!usable) {
    if (mode === "off") {
      return {
        ok: true,
        x: xi,
        y: yi,
        rawX: xi,
        rawY: yi,
        clamped: false,
        outOfBounds: false,
        mode,
        screenBounds: null
      };
    }
    const cx = Math.max(0, xi);
    const cy = Math.max(0, yi);
    const clamped = cx !== xi || cy !== yi;
    return {
      ok: true,
      x: cx,
      y: cy,
      rawX: xi,
      rawY: yi,
      clamped,
      outOfBounds: clamped,
      mode,
      screenBounds: null
    };
  }

  const minX = Number(bounds.minX);
  const minY = Number(bounds.minY);
  const maxX = Number(bounds.maxX);
  const maxY = Number(bounds.maxY);
  const outOfBounds = xi < minX || xi > maxX || yi < minY || yi > maxY;

  if (mode === "off") {
    return {
      ok: true,
      x: xi,
      y: yi,
      rawX: xi,
      rawY: yi,
      clamped: false,
      outOfBounds,
      mode,
      screenBounds: bounds
    };
  }

  if (mode === "reject" && outOfBounds) {
    const label = bounds.summary || minX + "," + minY + "–" + maxX + "," + maxY;
    const regionHint =
      (bounds.region === "workArea" || /workArea/i.test(String(label))) && !/virtual desktop/i.test(String(label))
        ? "work area"
        : "virtual desktop";
    return {
      ok: false,
      code: "OUT_OF_SCREEN",
      error: "OUT_OF_SCREEN: point " + xi + "," + yi + " outside " + regionHint + " (" + label + ")",
      x: xi,
      y: yi,
      rawX: xi,
      rawY: yi,
      clamped: false,
      outOfBounds: true,
      mode,
      screenBounds: bounds
    };
  }

  const cx = Math.min(maxX, Math.max(minX, xi));
  const cy = Math.min(maxY, Math.max(minY, yi));
  return {
    ok: true,
    x: cx,
    y: cy,
    rawX: xi,
    rawY: yi,
    clamped: cx !== xi || cy !== yi,
    outOfBounds,
    mode,
    screenBounds: bounds
  };
}

/**
 * Apply virtual-desktop clamp to a point and optional drag endpoint.
 * @param {{x?:unknown,y?:unknown,toX?:unknown,toY?:unknown}|null|undefined} coords
 * @param {object|null|undefined} bounds
 * @param {Record<string, unknown>|null|undefined} [opts]
 * @returns {{ok:true,x:number,y:number,rawX:number,rawY:number,toX?:number,toY?:number,rawToX?:number,rawToY?:number,clamped:boolean,outOfBounds:boolean,mode:string,screenBounds:object|null}|{ok:false,code:string,error:string,x?:number,y?:number,rawX?:number,rawY?:number,clamped:boolean,outOfBounds:boolean,mode:string,screenBounds:object|null}}
 */
function applyDesktopMouseScreenClamp(coords, bounds, opts = {}) {
  const mode = resolveDesktopMouseScreenClampMode(opts);
  const c = coords || {};
  const hasTo = c.toX != null && c.toY != null && String(c.toX).trim() !== "" && String(c.toY).trim() !== "";
  const p1 = clampDesktopMousePoint(c.x, c.y, bounds, { mode });
  if (!p1.ok) {
    return {
      ok: false,
      code: p1.code,
      error: p1.error,
      x: p1.x,
      y: p1.y,
      rawX: p1.rawX,
      rawY: p1.rawY,
      clamped: false,
      outOfBounds: true,
      mode,
      screenBounds: p1.screenBounds || null
    };
  }
  let p2 = null;
  if (hasTo) {
    p2 = clampDesktopMousePoint(c.toX, c.toY, bounds, { mode });
    if (!p2.ok) {
      return {
        ok: false,
        code: p2.code,
        error: p2.error,
        x: p1.x,
        y: p1.y,
        rawX: p1.rawX,
        rawY: p1.rawY,
        toX: p2.x,
        toY: p2.y,
        rawToX: p2.rawX,
        rawToY: p2.rawY,
        clamped: false,
        outOfBounds: true,
        mode,
        screenBounds: p2.screenBounds || p1.screenBounds || null
      };
    }
  }
  const out = {
    ok: true,
    x: p1.x,
    y: p1.y,
    rawX: p1.rawX,
    rawY: p1.rawY,
    clamped: !!(p1.clamped || (p2 && p2.clamped)),
    outOfBounds: !!(p1.outOfBounds || (p2 && p2.outOfBounds)),
    mode,
    screenBounds: (p2 && p2.screenBounds) || p1.screenBounds || null
  };
  if (p2) {
    out.toX = p2.x;
    out.toY = p2.y;
    out.rawToX = p2.rawX;
    out.rawToY = p2.rawY;
  }
  return out;
}

/**
 * Human label for a display target (agent OK / errors).
 * Prefers primary → name/label → #id → index.
 * @param {{id?:unknown,primary?:boolean,label?:string,name?:string,width?:number,height?:number}|null|undefined} display
 * @param {number} [index]
 * @returns {string}
 */
function formatDesktopMouseDisplayLabel(display, index) {
  const d = display || {};
  if (d.primary) return "display primary";
  const name = normalizeDesktopDisplayName(d);
  if (name) return "display " + name;
  if (d.id != null && String(d.id).trim() !== "") return "display #" + String(d.id);
  if (Number.isFinite(Number(index)) && Number(index) >= 0) return "display index " + Number(index);
  return "display";
}

/**
 * List known displays for UNKNOWN_DISPLAY errors (id + optional name).
 * @param {Array<object>|null|undefined} list
 * @returns {string}
 */
function formatDesktopDisplayKnownList(list) {
  const arr = Array.isArray(list) ? list : [];
  return arr
    .map((d, i) => {
      const id = d && d.id != null ? String(d.id) : String(i);
      const name = normalizeDesktopDisplayName(d);
      const flags = [];
      const internalLabel = formatDesktopDisplayInternalLabel(d && d.internal);
      if (internalLabel) flags.push(internalLabel);
      const rotSuffix = formatDesktopDisplayRotationSuffix(d && d.rotation);
      if (rotSuffix) flags.push(rotSuffix);
      const flagPart = flags.length ? "(" + flags.join(",") + ")" : "";
      return (name ? id + ":" + name : id) + flagPart;
    })
    .join(", ");
}

/**
 * Match a display by human name (exact case-insensitive, then unique substring).
 * @param {string} want
 * @param {Array<object>} list
 * @returns {{ok:true,display:object,displayIndex:number}|{ok:false,code?:string,error?:string,ambiguous?:boolean}}
 */
function matchDesktopDisplayByName(want, list) {
  const q = String(want || "")
    .trim()
    .toLowerCase();
  if (!q) return { ok: false };
  const arr = Array.isArray(list) ? list : [];
  const exact = [];
  const partial = [];
  for (let i = 0; i < arr.length; i += 1) {
    const d = arr[i];
    const name = normalizeDesktopDisplayName(d).toLowerCase();
    if (!name) continue;
    if (name === q) exact.push({ display: d, displayIndex: i });
    else if (name.indexOf(q) >= 0 || q.indexOf(name) >= 0) partial.push({ display: d, displayIndex: i });
  }
  if (exact.length === 1) return { ok: true, display: exact[0].display, displayIndex: exact[0].displayIndex };
  if (exact.length > 1) {
    return {
      ok: false,
      ambiguous: true,
      code: "UNKNOWN_DISPLAY",
      error:
        "UNKNOWN_DISPLAY: display name \"" +
        String(want).trim() +
        "\" is ambiguous (known: " +
        formatDesktopDisplayKnownList(arr) +
        ")"
    };
  }
  if (partial.length === 1) {
    return { ok: true, display: partial[0].display, displayIndex: partial[0].displayIndex };
  }
  if (partial.length > 1) {
    return {
      ok: false,
      ambiguous: true,
      code: "UNKNOWN_DISPLAY",
      error:
        "UNKNOWN_DISPLAY: display name \"" +
        String(want).trim() +
        "\" matches multiple (known: " +
        formatDesktopDisplayKnownList(arr) +
        ")"
    };
  }
  return { ok: false };
}

/**
 * Build inclusive bounds object for one display (for clamp/reject scoped to that monitor).
 * When opts request workArea, uses usable bounds (taskbar/dock excluded) when available.
 * @param {{x?:number,y?:number,width?:number,height?:number,workArea?:object,id?:unknown,primary?:boolean}|null|undefined} display
 * @param {number} [index]
 * @param {Record<string, unknown>|null|undefined} [opts]
 * @returns {{ok:true,minX:number,minY:number,maxX:number,maxY:number,width:number,height:number,displayCount:1,displays:Array<object>,summary:string,region:"bounds"|"workArea"}|null}
 */
function desktopMouseDisplayBounds(display, index, opts = {}) {
  const d = display || {};
  const region = resolveDesktopMouseClampRegion(opts);
  let x = Math.round(Number(d.x));
  let y = Math.round(Number(d.y));
  let w = Math.round(Number(d.width));
  let h = Math.round(Number(d.height));
  let usedRegion = "bounds";
  if (region === "workArea") {
    const wa = normalizeDesktopDisplayWorkArea(d, { x, y, width: w, height: h });
    if (wa) {
      x = wa.x;
      y = wa.y;
      w = wa.width;
      h = wa.height;
      usedRegion = "workArea";
    }
  }
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) {
    return null;
  }
  const maxX = x + w - 1;
  const maxY = y + h - 1;
  const label = formatDesktopMouseDisplayLabel(d, index);
  const regionTag = usedRegion === "workArea" ? "workArea · " : "";
  return {
    ok: true,
    minX: x,
    minY: y,
    maxX,
    maxY,
    width: w,
    height: h,
    displayCount: 1,
    displays: [d],
    region: usedRegion,
    summary:
      label +
      " · " +
      regionTag +
      w +
      "×" +
      h +
      " @(" +
      x +
      "," +
      y +
      ")–(" +
      maxX +
      "," +
      maxY +
      ")"
  };
}

/**
 * Resolve internal/external want from desktopAction opts.
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {boolean|null} true=internal, false=external, null=unspecified
 */
function resolveDesktopMouseInternalWant(opts) {
  const o = opts || {};
  if (o.internal != null && o.internal !== "") {
    const fromInternal = normalizeDesktopDisplayInternal(o.internal);
    if (fromInternal !== null) return fromInternal;
  }
  if (o.builtin === true || o.builtIn === true || o.built_in === true) return true;
  if (o.builtin === false || o.builtIn === false || o.built_in === false) return false;
  if (typeof o.builtin === "string" || typeof o.builtIn === "string" || typeof o.built_in === "string") {
    const fromBuiltin = normalizeDesktopDisplayInternal(
      o.builtin != null ? o.builtin : o.builtIn != null ? o.builtIn : o.built_in
    );
    if (fromBuiltin !== null) return fromBuiltin;
  }
  if (o.external != null && o.external !== "") {
    if (o.external === true || o.external === 1) return false;
    if (o.external === false || o.external === 0) return true;
    const fromExternal = normalizeDesktopDisplayInternal(o.external);
    // "external" → false (not internal); invert only for explicit true/false handled above.
    if (fromExternal !== null) return fromExternal;
  }
  return null;
}

/**
 * Resolve rotation want from desktopAction opts (null when unspecified).
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {number|null}
 */
function resolveDesktopMouseRotationWant(opts) {
  const o = opts || {};
  const raw =
    o.rotation != null
      ? o.rotation
      : o.displayRotation != null
        ? o.displayRotation
        : o.rotate;
  if (raw == null || raw === "") return null;
  return normalizeDesktopDisplayRotation(raw, null);
}

/**
 * Resolve a display target from desktopAction opts against screenBounds.displays.
 * Aliases: displayId|display|monitorId|screenId|monitor|screen|displayName
 * Index: displayIndex|monitorIndex|screenIndex|displayIdx
 * Special values: "primary"|"main"|"default"|"internal"|"external"|"rot90"|…
 * Also: internal/external/builtin booleans + rotation/displayRotation degrees.
 * Also matches human label/name (exact case-insensitive, then unique substring).
 * Omitted / empty → null (use absolute virtual-desktop coords).
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {{ok?:boolean,displays?:Array<object>}|null|undefined} bounds
 * @returns {{ok:true,display:object|null,displayIndex:number|null,displayLabel:string,targeted:boolean}|{ok:false,code:string,error:string,display:null,displayIndex:null,displayLabel:string,targeted:boolean}}
 */
function resolveDesktopMouseDisplayTarget(opts, bounds) {
  const o = opts || {};
  const rawId =
    o.displayId != null
      ? o.displayId
      : o.display != null
        ? o.display
        : o.displayName != null
          ? o.displayName
          : o.monitorId != null
            ? o.monitorId
            : o.screenId != null
              ? o.screenId
              : o.monitor != null
                ? o.monitor
                : o.screen != null
                  ? o.screen
                  : o.monitorName != null
                    ? o.monitorName
                    : o.screenName;
  const rawIndex =
    o.displayIndex != null
      ? o.displayIndex
      : o.monitorIndex != null
        ? o.monitorIndex
        : o.screenIndex != null
          ? o.screenIndex
          : o.displayIdx;
  const wantInternal = resolveDesktopMouseInternalWant(o);
  const wantRotation = resolveDesktopMouseRotationWant(o);
  const hasId = rawId != null && String(rawId).trim() !== "";
  const hasIndex = rawIndex != null && String(rawIndex).trim() !== "";
  const hasInternal = wantInternal !== null;
  const hasRotation = wantRotation !== null;
  if (!hasId && !hasIndex && !hasInternal && !hasRotation) {
    return {
      ok: true,
      display: null,
      displayIndex: null,
      displayLabel: "",
      targeted: false
    };
  }

  const list =
    bounds && bounds.ok !== false && Array.isArray(bounds.displays) ? bounds.displays : [];
  if (!list.length) {
    return {
      ok: false,
      code: "UNKNOWN_DISPLAY",
      error: "UNKNOWN_DISPLAY: no displays available for display targeting",
      display: null,
      displayIndex: null,
      displayLabel: "",
      targeted: true
    };
  }

  let idx = -1;
  let matched = null;
  const idStr = hasId ? String(rawId).trim().toLowerCase() : "";
  const idCompact = idStr.replace(/[_\s]+/g, "-");
  if (hasId && (idStr === "primary" || idStr === "main" || idStr === "default")) {
    idx = list.findIndex((d) => d && d.primary);
    if (idx < 0) idx = 0;
    matched = list[idx] || null;
  } else if (
    hasId &&
    (idCompact === "internal" ||
      idCompact === "built-in" ||
      idCompact === "builtin" ||
      idCompact === "laptop")
  ) {
    const byInternal = matchDesktopDisplayByInternal(true, list);
    if (byInternal.ok) {
      matched = byInternal.display;
      idx = byInternal.displayIndex;
    } else {
      return {
        ok: false,
        code: byInternal.code || "UNKNOWN_DISPLAY",
        error: byInternal.error || "UNKNOWN_DISPLAY: no internal display",
        display: null,
        displayIndex: null,
        displayLabel: "",
        targeted: true
      };
    }
  } else if (hasId && (idCompact === "external" || idCompact === "external-display" || idCompact === "ext")) {
    const byExternal = matchDesktopDisplayByInternal(false, list);
    if (byExternal.ok) {
      matched = byExternal.display;
      idx = byExternal.displayIndex;
    } else {
      return {
        ok: false,
        code: byExternal.code || "UNKNOWN_DISPLAY",
        error: byExternal.error || "UNKNOWN_DISPLAY: no external display",
        display: null,
        displayIndex: null,
        displayLabel: "",
        targeted: true
      };
    }
  } else if (hasId && normalizeDesktopDisplayRotation(idStr, null) != null) {
    const rotWant = normalizeDesktopDisplayRotation(idStr, null);
    const byRot = matchDesktopDisplayByRotation(rotWant, list);
    if (byRot.ok) {
      matched = byRot.display;
      idx = byRot.displayIndex;
    } else {
      return {
        ok: false,
        code: byRot.code || "UNKNOWN_DISPLAY",
        error: byRot.error || "UNKNOWN_DISPLAY: no display with that rotation",
        display: null,
        displayIndex: null,
        displayLabel: "",
        targeted: true
      };
    }
  } else if (hasId) {
    idx = list.findIndex((d) => d && String(d.id) === String(rawId).trim());
    if (idx < 0 && /^-?\d+$/.test(String(rawId).trim())) {
      // Numeric id miss: treat as 0-based index when it matches a list slot.
      const asIndex = Number(String(rawId).trim());
      if (Number.isInteger(asIndex) && asIndex >= 0 && asIndex < list.length) {
        const byId = list.find((d) => d && Number(d.id) === asIndex);
        if (byId) {
          matched = byId;
          idx = list.indexOf(byId);
        } else {
          idx = asIndex;
          matched = list[idx];
        }
      }
    } else if (idx >= 0) {
      matched = list[idx];
    }
    if (!matched) {
      const byName = matchDesktopDisplayByName(String(rawId).trim(), list);
      if (byName.ok) {
        matched = byName.display;
        idx = byName.displayIndex;
      } else if (byName.ambiguous) {
        return {
          ok: false,
          code: byName.code || "UNKNOWN_DISPLAY",
          error: byName.error,
          display: null,
          displayIndex: null,
          displayLabel: "",
          targeted: true
        };
      }
    }
  }

  if (!matched && hasIndex) {
    const n = Math.round(Number(rawIndex));
    if (!Number.isFinite(n) || n < 0 || n >= list.length) {
      return {
        ok: false,
        code: "UNKNOWN_DISPLAY",
        error:
          "UNKNOWN_DISPLAY: displayIndex " +
          String(rawIndex) +
          " out of range (0–" +
          (list.length - 1) +
          "; " +
          list.length +
          " display" +
          (list.length === 1 ? "" : "s") +
          ")",
        display: null,
        displayIndex: null,
        displayLabel: "",
        targeted: true
      };
    }
    idx = n;
    matched = list[idx];
  }

  if (!matched && hasInternal) {
    const byInternal = matchDesktopDisplayByInternal(wantInternal, list);
    if (byInternal.ok) {
      matched = byInternal.display;
      idx = byInternal.displayIndex;
    } else {
      return {
        ok: false,
        code: byInternal.code || "UNKNOWN_DISPLAY",
        error: byInternal.error || "UNKNOWN_DISPLAY: internal/external display not found",
        display: null,
        displayIndex: null,
        displayLabel: "",
        targeted: true
      };
    }
  }

  if (!matched && hasRotation) {
    const byRot = matchDesktopDisplayByRotation(wantRotation, list);
    if (byRot.ok) {
      matched = byRot.display;
      idx = byRot.displayIndex;
    } else {
      return {
        ok: false,
        code: byRot.code || "UNKNOWN_DISPLAY",
        error: byRot.error || "UNKNOWN_DISPLAY: rotation display not found",
        display: null,
        displayIndex: null,
        displayLabel: "",
        targeted: true
      };
    }
  }

  if (!matched) {
    const want = hasId
      ? String(rawId).trim()
      : hasIndex
        ? String(rawIndex)
        : hasInternal
          ? wantInternal
            ? "internal"
            : "external"
          : "rot" + String(wantRotation);
    const known = formatDesktopDisplayKnownList(list);
    return {
      ok: false,
      code: "UNKNOWN_DISPLAY",
      error: "UNKNOWN_DISPLAY: display " + want + " not found (known: " + known + ")",
      display: null,
      displayIndex: null,
      displayLabel: "",
      targeted: true
    };
  }

  // Extra filters must agree with the matched display when both are present.
  if (hasInternal) {
    const flag = normalizeDesktopDisplayInternal(matched.internal);
    if (flag !== null && flag !== wantInternal) {
      return {
        ok: false,
        code: "UNKNOWN_DISPLAY",
        error:
          "UNKNOWN_DISPLAY: display does not match " +
          (wantInternal ? "internal" : "external") +
          " (known: " +
          formatDesktopDisplayKnownList(list) +
          ")",
        display: null,
        displayIndex: null,
        displayLabel: "",
        targeted: true
      };
    }
  }
  if (hasRotation) {
    const rot = normalizeDesktopDisplayRotation(matched.rotation, 0);
    if (rot !== wantRotation) {
      return {
        ok: false,
        code: "UNKNOWN_DISPLAY",
        error:
          "UNKNOWN_DISPLAY: display does not match rot" +
          String(wantRotation) +
          " (known: " +
          formatDesktopDisplayKnownList(list) +
          ")",
        display: null,
        displayIndex: null,
        displayLabel: "",
        targeted: true
      };
    }
  }

  return {
    ok: true,
    display: matched,
    displayIndex: idx,
    displayLabel: formatDesktopMouseDisplayLabel(matched, idx),
    targeted: true
  };
}

/**
 * Whether opts request display-relative coordinates (default true when a display is targeted).
 * coordSpace/absolute|virtual|global → no offset; display|relative|local → offset.
 * @param {Record<string, unknown>|null|undefined} opts
 * @returns {boolean}
 */
function resolveDesktopMouseDisplayRelative(opts) {
  const o = opts || {};
  if (o.relative === false || o.displayRelative === false || o.offsetDisplay === false) return false;
  if (o.relative === true || o.displayRelative === true || o.offsetDisplay === true) return true;
  const space = o.coordSpace != null ? o.coordSpace : o.coords != null ? o.coords : o.coordinateSpace;
  if (space == null || String(space).trim() === "") return true;
  const s = String(space).trim().toLowerCase();
  if (s === "absolute" || s === "virtual" || s === "global" || s === "screen" || s === "desktop") return false;
  if (s === "display" || s === "relative" || s === "local" || s === "monitor") return true;
  return true;
}

/**
 * Offset a display-relative point by the display origin → virtual-desktop absolute.
 * @param {unknown} x
 * @param {unknown} y
 * @param {{x?:number,y?:number}|null|undefined} display
 * @returns {{x:number,y:number,relativeX:number,relativeY:number,originX:number,originY:number}}
 */
function offsetDesktopMousePointToDisplay(x, y, display) {
  const relX = normalizeDesktopMouseCoord(x, 0);
  const relY = normalizeDesktopMouseCoord(y, 0);
  const originX = display && Number.isFinite(Number(display.x)) ? Math.round(Number(display.x)) : 0;
  const originY = display && Number.isFinite(Number(display.y)) ? Math.round(Number(display.y)) : 0;
  return {
    x: relX + originX,
    y: relY + originY,
    relativeX: relX,
    relativeY: relY,
    originX,
    originY
  };
}

/**
 * Apply display origin offset to point / optional drag endpoint.
 * No-op when no display target is selected.
 * @param {{x?:unknown,y?:unknown,toX?:unknown,toY?:unknown}|null|undefined} coords
 * @param {{ok?:boolean,displays?:Array<object>}|null|undefined} bounds
 * @param {Record<string, unknown>|null|undefined} [opts]
 * @returns {{ok:true,x:number,y:number,toX?:number,toY?:number,offsetApplied:boolean,display:object|null,displayId:unknown,displayIndex:number|null,displayLabel:string,displayOrigin:{x:number,y:number}|null,relativeX?:number,relativeY?:number,relativeToX?:number,relativeToY?:number}|{ok:false,code:string,error:string,offsetApplied:boolean,display:null,displayId:null,displayIndex:null,displayLabel:string,displayOrigin:null}}
 */
function applyDesktopMouseDisplayOffset(coords, bounds, opts = {}) {
  const target = resolveDesktopMouseDisplayTarget(opts, bounds);
  if (!target.ok) {
    return {
      ok: false,
      code: target.code,
      error: target.error,
      offsetApplied: false,
      display: null,
      displayId: null,
      displayIndex: null,
      displayLabel: "",
      displayName: "",
      scaleFactor: null,
      rotation: null,
      internal: null,
      displayOrigin: null
    };
  }
  const c = coords || {};
  const xi = normalizeDesktopMouseCoord(c.x, 0);
  const yi = normalizeDesktopMouseCoord(c.y, 0);
  const hasTo = c.toX != null && c.toY != null && String(c.toX).trim() !== "" && String(c.toY).trim() !== "";
  if (!target.targeted || !target.display) {
    const out = {
      ok: true,
      x: xi,
      y: yi,
      offsetApplied: false,
      display: null,
      displayId: null,
      displayIndex: null,
      displayLabel: "",
      displayName: "",
      scaleFactor: null,
      rotation: null,
      internal: null,
      displayOrigin: null
    };
    if (hasTo) {
      out.toX = normalizeDesktopMouseCoord(c.toX, 0);
      out.toY = normalizeDesktopMouseCoord(c.toY, 0);
    }
    return out;
  }

  const relative = resolveDesktopMouseDisplayRelative(opts);
  const clampRegion = resolveDesktopMouseClampRegion(opts);
  let originDisplay = target.display;
  let originRegion = "bounds";
  if (clampRegion === "workArea") {
    const wa = normalizeDesktopDisplayWorkArea(target.display, target.display);
    if (wa) {
      originDisplay = { x: wa.x, y: wa.y, width: wa.width, height: wa.height };
      originRegion = "workArea";
    }
  }
  const origin = {
    x: Math.round(Number(originDisplay.x)) || 0,
    y: Math.round(Number(originDisplay.y)) || 0
  };
  const displayName = normalizeDesktopDisplayName(target.display);
  const scaleFactor = normalizeDesktopDisplayScaleFactor(
    target.display.scaleFactor != null ? target.display.scaleFactor : 1,
    1
  );
  const rotation = normalizeDesktopDisplayRotation(
    target.display.rotation != null ? target.display.rotation : 0,
    0
  );
  const internal = normalizeDesktopDisplayInternal(target.display.internal);
  const out = {
    ok: true,
    offsetApplied: !!relative,
    display: target.display,
    displayId: target.display.id != null ? target.display.id : target.displayIndex,
    displayIndex: target.displayIndex,
    displayLabel: target.displayLabel,
    displayName,
    scaleFactor,
    rotation: rotation == null ? 0 : rotation,
    internal,
    displayOrigin: origin,
    clampRegion: originRegion
  };

  if (relative) {
    const p1 = offsetDesktopMousePointToDisplay(xi, yi, originDisplay);
    out.x = p1.x;
    out.y = p1.y;
    out.relativeX = p1.relativeX;
    out.relativeY = p1.relativeY;
    if (hasTo) {
      const p2 = offsetDesktopMousePointToDisplay(c.toX, c.toY, originDisplay);
      out.toX = p2.x;
      out.toY = p2.y;
      out.relativeToX = p2.relativeX;
      out.relativeToY = p2.relativeY;
    }
  } else {
    out.x = xi;
    out.y = yi;
    if (hasTo) {
      out.toX = normalizeDesktopMouseCoord(c.toX, 0);
      out.toY = normalizeDesktopMouseCoord(c.toY, 0);
    }
  }
  return out;
}

/**
 * Display-target offset then virtual-desktop (or display-scoped) screen clamp.
 * When a display is targeted, clamp/reject uses that display's inclusive bounds
 * (or workArea when clampRegion/workArea is requested).
 * @param {{x?:unknown,y?:unknown,toX?:unknown,toY?:unknown}|null|undefined} coords
 * @param {{ok?:boolean,displays?:Array<object>,minX?:number,minY?:number,maxX?:number,maxY?:number,workArea?:object}|null|undefined} bounds
 * @param {Record<string, unknown>|null|undefined} [opts]
 * @returns {object}
 */
function resolveDesktopMouseActionCoords(coords, bounds, opts = {}) {
  const requestedRegion = resolveDesktopMouseClampRegion(opts);
  const offset = applyDesktopMouseDisplayOffset(coords, bounds, opts);
  if (!offset.ok) {
    return {
      ok: false,
      code: offset.code,
      error: offset.error,
      clamped: false,
      outOfBounds: false,
      mode: resolveDesktopMouseScreenClampMode(opts),
      clampRegion: requestedRegion,
      offsetApplied: false,
      display: null,
      displayId: null,
      displayIndex: null,
      displayLabel: "",
      displayName: "",
      scaleFactor: null,
      rotation: null,
      internal: null,
      displayOrigin: null,
      screenBounds: bounds && bounds.ok !== false ? bounds : null
    };
  }

  let clampBounds = null;
  let clampRegion = offset.clampRegion || "bounds";
  if (offset.display) {
    const scoped = desktopMouseDisplayBounds(offset.display, offset.displayIndex, opts);
    if (scoped) {
      clampBounds = scoped;
      clampRegion = scoped.region || clampRegion;
    }
  } else {
    const picked = pickDesktopMouseClampBounds(bounds, opts);
    clampBounds = picked.bounds;
    clampRegion = picked.region || clampRegion;
  }

  const clamped = applyDesktopMouseScreenClamp(
    {
      x: offset.x,
      y: offset.y,
      toX: offset.toX,
      toY: offset.toY
    },
    clampBounds,
    opts
  );

  const meta = {
    offsetApplied: !!offset.offsetApplied,
    display: offset.display,
    displayId: offset.displayId,
    displayIndex: offset.displayIndex,
    displayLabel: offset.displayLabel,
    displayName: offset.displayName || "",
    scaleFactor: offset.scaleFactor != null ? offset.scaleFactor : null,
    rotation: offset.rotation != null ? offset.rotation : null,
    internal: offset.internal != null ? offset.internal : null,
    displayOrigin: offset.displayOrigin,
    clampRegion
  };
  if (offset.relativeX != null) {
    meta.relativeX = offset.relativeX;
    meta.relativeY = offset.relativeY;
  }
  if (offset.relativeToX != null) {
    meta.relativeToX = offset.relativeToX;
    meta.relativeToY = offset.relativeToY;
  }

  if (!clamped.ok) {
    return Object.assign({}, clamped, meta);
  }
  return Object.assign({}, clamped, meta);
}

/**
 * Fields to merge onto desktopAction mouse results from resolve/clamp meta.
 * @param {object|null|undefined} resolved
 * @param {{includeTo?:boolean,success?:boolean}|null|undefined} [opts]
 * @returns {Record<string, unknown>}
 */
function pickDesktopMouseCoordMeta(resolved, opts = {}) {
  const r = resolved || {};
  const success = !!(opts && opts.success);
  const includeTo = !!(opts && opts.includeTo) || r.toX != null || r.rawToX != null;
  const out = {};
  if (!success) {
    if (r.x != null) out.x = r.x;
    if (r.y != null) out.y = r.y;
    if (includeTo) {
      if (r.toX != null) out.toX = r.toX;
      if (r.toY != null) out.toY = r.toY;
    }
    out.rawX = r.rawX;
    out.rawY = r.rawY;
    if (includeTo) {
      if (r.rawToX != null) out.rawToX = r.rawToX;
      if (r.rawToY != null) out.rawToY = r.rawToY;
    }
    out.screenBounds = r.screenBounds || null;
  } else {
    out.clamped = !!r.clamped;
    out.rawX = r.clamped ? r.rawX : undefined;
    out.rawY = r.clamped ? r.rawY : undefined;
    if (includeTo) {
      out.rawToX = r.clamped ? r.rawToX : undefined;
      out.rawToY = r.clamped ? r.rawToY : undefined;
    }
    out.screenBounds = r.screenBounds || undefined;
  }
  if (r.displayLabel || r.displayId != null || r.offsetApplied || r.displayName || r.scaleFactor != null || r.rotation != null || r.internal != null) {
    out.displayId = r.displayId;
    out.displayIndex = r.displayIndex;
    out.displayLabel = r.displayLabel || "";
    out.displayName = r.displayName || "";
    out.scaleFactor = r.scaleFactor != null ? r.scaleFactor : undefined;
    out.rotation = r.rotation != null ? r.rotation : undefined;
    out.internal = r.internal != null ? r.internal : undefined;
    out.displayOrigin = r.displayOrigin || undefined;
    out.offsetApplied = !!r.offsetApplied;
    if (r.relativeX != null) out.relativeX = r.relativeX;
    if (r.relativeY != null) out.relativeY = r.relativeY;
    if (r.relativeToX != null) out.relativeToX = r.relativeToX;
    if (r.relativeToY != null) out.relativeToY = r.relativeToY;
  }
  if (r.clampRegion === "workArea" || r.clampRegion === "bounds") {
    out.clampRegion = r.clampRegion;
  }
  return out;
}

/**
 * Agent OK suffix for display targeting, e.g. " [display #2 relative workArea @2x internal rot90]".
 * @param {{displayLabel?:string,offsetApplied?:boolean,scaleFactor?:unknown,rotation?:unknown,internal?:unknown,clampRegion?:string}|null|undefined} meta
 * @returns {string}
 */
function formatDesktopMouseDisplayOkSuffix(meta) {
  const m = meta || {};
  const label = m.displayLabel != null ? String(m.displayLabel).trim() : "";
  if (!label) return "";
  let scale = "";
  if (m.scaleFactor != null && Number.isFinite(Number(m.scaleFactor)) && Number(m.scaleFactor) > 0) {
    const n = normalizeDesktopDisplayScaleFactor(m.scaleFactor, 1);
    // Keep @1x silent in agent OK; surface Retina / fractional DPR only.
    if (Math.abs(n - 1) >= 0.001) scale = " " + formatDesktopDisplayScaleSuffix(n);
  }
  const work = m.clampRegion === "workArea" ? " workArea" : "";
  const internalLabel = formatDesktopDisplayInternalLabel(m.internal);
  const internalBit = internalLabel ? " " + internalLabel : "";
  const rotSuffix = formatDesktopDisplayRotationSuffix(m.rotation);
  const rotBit = rotSuffix ? " " + rotSuffix : "";
  return " [" + label + (m.offsetApplied ? " relative" : "") + work + scale + internalBit + rotBit + "]";
}

/**
 * Agent OK note when clampRegion is workArea without a display target.
 * @param {{clampRegion?:string,displayLabel?:string}|null|undefined} meta
 * @returns {string}
 */
function formatDesktopMouseWorkAreaOkSuffix(meta) {
  const m = meta || {};
  if (m.clampRegion !== "workArea") return "";
  const label = m.displayLabel != null ? String(m.displayLabel).trim() : "";
  // Display-targeted suffix already includes workArea.
  if (label) return "";
  return " (workArea)";
}

/**
 * Normalize mouse button to left|right|middle.
 * Accepts aliases: 1/primary/lmb, 2/middle/mmb/wheel, 3/secondary/rmb/context.
 * @param {unknown} button
 * @returns {"left"|"right"|"middle"|null}
 */
function normalizeDesktopMouseButton(button) {
  if (button == null || button === "") return "left";
  const raw = String(button).trim().toLowerCase();
  if (!raw) return "left";
  // Touch / pen digitizer aliases → primary/secondary mouse buttons.
  if (
    raw === "touch" ||
    raw === "finger" ||
    raw === "pen" ||
    raw === "stylus" ||
    raw === "tip" ||
    raw === "ink" ||
    raw === "digitizer"
  ) {
    return "left";
  }
  if (raw === "eraser" || raw === "barrel" || raw === "barrelbutton" || raw === "penright" || raw === "stylusright") {
    return "right";
  }
  if (raw === "left" || raw === "l" || raw === "lmb" || raw === "primary" || raw === "1") return "left";
  if (raw === "right" || raw === "r" || raw === "rmb" || raw === "secondary" || raw === "context" || raw === "3") {
    return "right";
  }
  if (raw === "middle" || raw === "m" || raw === "mmb" || raw === "center" || raw === "wheel" || raw === "2") {
    return "middle";
  }
  // Browser / mouse side buttons (Windows XBUTTON1/2, Linux BTN_SIDE/EXTRA).
  if (
    raw === "back" ||
    raw === "x1" ||
    raw === "xbutton1" ||
    raw === "browserback" ||
    raw === "side" ||
    raw === "btn_side" ||
    raw === "btnside" ||
    raw === "thumb1" ||
    raw === "4"
  ) {
    return "back";
  }
  if (
    raw === "forward" ||
    raw === "fwd" ||
    raw === "x2" ||
    raw === "xbutton2" ||
    raw === "browserforward" ||
    raw === "extra" ||
    raw === "btn_extra" ||
    raw === "btnextra" ||
    raw === "thumb2" ||
    raw === "5"
  ) {
    return "forward";
  }
  return null;
}

/**
 * Normalize click count to 1..DESKTOP_MOUSE_CLICK_COUNT_MAX (default 1).
 * @param {unknown} clicks
 * @returns {number}
 */
function normalizeDesktopMouseClickCount(clicks) {
  if (clicks == null || clicks === "") return DESKTOP_MOUSE_CLICK_COUNT_DEFAULT;
  const n = Math.round(Number(clicks));
  if (!Number.isFinite(n) || n < 1) return DESKTOP_MOUSE_CLICK_COUNT_DEFAULT;
  return Math.min(DESKTOP_MOUSE_CLICK_COUNT_MAX, n);
}

/**
 * Resolve moveMouse / click / doubleClick / rightClick / middleClick / backClick / forwardClick options.
 * Touch/pen action aliases map to left; eraser/barrel button opts map via normalizeDesktopMouseButton.
 * @param {unknown} action
 * @param {Record<string, unknown>} [opts]
 * @returns {{ok:true,type:"moveMouse"|"click",button:"left"|"right"|"middle"|"back"|"forward",clicks:number,buttonExplicit:boolean,clicksExplicit:boolean}|{ok:false,code:string,error:string}}
 */
function resolveDesktopMouseClickOptions(action, opts = {}) {
  const o = opts || {};
  const rawAction = String(action || "").trim();
  const low = rawAction.toLowerCase();
  let type = "click";
  let buttonPref = o.button != null ? o.button : o.mouseButton != null ? o.mouseButton : o.btn;
  let clicksPref = o.clicks != null ? o.clicks : o.count != null ? o.count : o.repeat != null ? o.repeat : o.clickCount;
  let buttonExplicit = buttonPref != null && String(buttonPref).trim() !== "";
  let clicksExplicit = clicksPref != null && String(clicksPref).trim() !== "";

  if (low === "movemouse" || low === "mousemove" || low === "move") {
    type = "moveMouse";
  } else if (low === "doubleclick" || low === "dblclick" || low === "double") {
    type = "click";
    if (!clicksExplicit) {
      clicksPref = 2;
      clicksExplicit = true;
    }
  } else if (low === "rightclick" || low === "contextclick") {
    type = "click";
    if (!buttonExplicit) {
      buttonPref = "right";
      buttonExplicit = true;
    }
  } else if (low === "middleclick" || low === "midclick") {
    type = "click";
    if (!buttonExplicit) {
      buttonPref = "middle";
      buttonExplicit = true;
    }
  } else if (low === "backclick" || low === "x1click" || low === "browserback" || low === "sideclick") {
    type = "click";
    if (!buttonExplicit) {
      buttonPref = "back";
      buttonExplicit = true;
    }
  } else if (
    low === "forwardclick" ||
    low === "fwdclick" ||
    low === "x2click" ||
    low === "browserforward" ||
    low === "extraclick"
  ) {
    type = "click";
    if (!buttonExplicit) {
      buttonPref = "forward";
      buttonExplicit = true;
    }
  } else if (low === "touchclick" || low === "penclick" || low === "stylusclick" || low === "fingerclick") {
    type = "click";
    if (!buttonExplicit) {
      buttonPref = "left";
      buttonExplicit = true;
    }
  } else if (low === "click" || low === "mouseclick") {
    type = "click";
  } else if (rawAction) {
    // Unknown mouse action — callers filter first; treat as click for opts reuse.
    type = "click";
  }

  const button = normalizeDesktopMouseButton(buttonPref);
  if (!button) {
    return {
      ok: false,
      code: "BAD_MOUSE_BUTTON",
      error:
        "BAD_MOUSE_BUTTON: use left|right|middle|back|forward (aliases 1/2/3/4/5, lmb/rmb/mmb/x1/x2; touch/pen→left, eraser/barrel→right)"
    };
  }
  const clicks = type === "moveMouse" ? 0 : normalizeDesktopMouseClickCount(clicksPref);
  return {
    ok: true,
    type,
    button,
    clicks: type === "moveMouse" ? 0 : clicks,
    buttonExplicit: type === "moveMouse" ? false : buttonExplicit,
    clicksExplicit: type === "moveMouse" ? false : clicksExplicit
  };
}

/**
 * xdotool button number: left=1, middle=2, right=3, back=8, forward=9.
 * @param {"left"|"right"|"middle"|"back"|"forward"} button
 */
function linuxXdotoolBtnNumber(button) {
  const b = normalizeDesktopMouseButton(button) || "left";
  if (b === "right") return 3;
  if (b === "middle") return 2;
  if (b === "back") return 8;
  if (b === "forward") return 9;
  return 1;
}

/**
 * ydotool full-click bitmask for button.
 * @param {"left"|"right"|"middle"|"back"|"forward"} button
 */
function linuxYdotoolBtnCode(button) {
  const b = normalizeDesktopMouseButton(button) || "left";
  if (b === "right") return LINUX_YDOTOOL_BTN_RIGHT_CLICK;
  if (b === "middle") return LINUX_YDOTOOL_BTN_MIDDLE_CLICK;
  if (b === "back") return LINUX_YDOTOOL_BTN_BACK_CLICK;
  if (b === "forward") return LINUX_YDOTOOL_BTN_FORWARD_CLICK;
  return LINUX_YDOTOOL_BTN_LEFT_CLICK;
}

/**
 * ydotool button-down bitmask (0x40 | btn index).
 * @param {"left"|"right"|"middle"|"back"|"forward"} button
 */
function linuxYdotoolBtnDownCode(button) {
  const b = normalizeDesktopMouseButton(button) || "left";
  if (b === "right") return "0x41";
  if (b === "middle") return "0x42";
  if (b === "back") return "0x43";
  if (b === "forward") return "0x44";
  return "0x40";
}

/**
 * ydotool button-up bitmask (0x80 | btn index).
 * @param {"left"|"right"|"middle"|"back"|"forward"} button
 */
function linuxYdotoolBtnUpCode(button) {
  const b = normalizeDesktopMouseButton(button) || "left";
  if (b === "right") return "0x81";
  if (b === "middle") return "0x82";
  if (b === "back") return "0x83";
  if (b === "forward") return "0x84";
  return "0x80";
}

/**
 * Windows mouse_event down/up flags (+ dwData for XBUTTON1/2).
 * @param {"left"|"right"|"middle"|"back"|"forward"} button
 * @returns {{down:number,up:number,data:number}}
 */
function windowsMouseButtonFlags(button) {
  const b = normalizeDesktopMouseButton(button) || "left";
  if (b === "right") return { down: 0x0008, up: 0x0010, data: 0 };
  if (b === "middle") return { down: 0x0020, up: 0x0040, data: 0 };
  // MOUSEEVENTF_XDOWN/XUP + XBUTTON1 (back) / XBUTTON2 (forward) in dwData.
  if (b === "back") return { down: 0x0080, up: 0x0100, data: 0x0001 };
  if (b === "forward") return { down: 0x0080, up: 0x0100, data: 0x0002 };
  return { down: 0x0002, up: 0x0004, data: 0 };
}

/**
 * Build Windows PowerShell for SetCursorPos + optional multi-button click.
 * @param {"moveMouse"|"click"} action
 * @param {unknown} x
 * @param {unknown} y
 * @param {{button?:unknown,clicks?:unknown}|string} [opts]
 */
function buildWindowsMousePowerShell(action, x, y, opts = {}) {
  const xi = Math.max(0, Math.round(Number(x) || 0));
  const yi = Math.max(0, Math.round(Number(y) || 0));
  const resolved = resolveDesktopMouseClickOptions(action, typeof opts === "string" ? {} : opts || {});
  const doClick = resolved.ok && resolved.type === "click";
  let ps =
    "Add-Type -AssemblyName System.Windows.Forms;Add-Type -TypeDefinition \"using System; using System.Runtime.InteropServices; public class U { [DllImport(\\\"user32.dll\\\")] public static extern bool SetCursorPos(int X,int Y); [DllImport(\\\"user32.dll\\\")] public static extern void mouse_event(uint f,uint dx,uint dy,uint data,UIntPtr extra); }\";[U]::SetCursorPos(" +
    xi +
    "," +
    yi +
    ")|Out-Null;";
  if (doClick) {
    const flags = windowsMouseButtonFlags(resolved.button);
    const data = Number(flags.data) || 0;
    const n = resolved.clicks || 1;
    for (let i = 0; i < n; i += 1) {
      ps +=
        "Start-Sleep -Milliseconds " +
        (i === 0 ? 80 : 60) +
        ";[U]::mouse_event(" +
        flags.down +
        ",0,0," +
        data +
        ",[UIntPtr]::Zero);Start-Sleep -Milliseconds 60;[U]::mouse_event(" +
        flags.up +
        ",0,0," +
        data +
        ",[UIntPtr]::Zero);";
    }
  }
  return ps;
}

/**
 * Normalize a scroll notch count to ±1..DESKTOP_MOUSE_SCROLL_DELTA_MAX (0 allowed).
 * @param {unknown} value
 * @param {number} [fallback=0]
 * @returns {number}
 */
function normalizeDesktopMouseScrollDelta(value, fallback = 0) {
  if (value == null || value === "") return fallback;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  if (n === 0) return 0;
  const sign = n < 0 ? -1 : 1;
  return sign * Math.min(DESKTOP_MOUSE_SCROLL_DELTA_MAX, Math.abs(n));
}

/**
 * Whether action names a mouse-wheel scroll.
 * @param {unknown} action
 * @returns {boolean}
 */
function isDesktopMouseScrollAction(action) {
  const a = String(action || "").trim().toLowerCase();
  return a === "scroll" || a === "mousescroll" || a === "scrollwheel" || a === "wheel" || a === "mousewheel";
}

/**
 * Resolve scroll / mouseScroll / wheel options.
 * Convention (browser-like): positive dy = scroll down, positive dx = scroll right.
 * Accepts direction up|down|left|right (+ amount/notches) and/or dx/dy/deltaX/deltaY.
 * Optional x/y moves the cursor before scrolling when either is provided.
 * @param {unknown} action
 * @param {Record<string, unknown>} [opts]
 * @returns {{ok:true,type:"scroll",dx:number,dy:number,x:number,y:number,moveCursor:boolean}|{ok:false,code:string,error:string}}
 */
function resolveDesktopMouseScrollOptions(action, opts = {}) {
  const o = opts || {};
  const rawAction = String(action || "").trim();
  if (rawAction && !isDesktopMouseScrollAction(rawAction)) {
    return {
      ok: false,
      code: "BAD_MOUSE_SCROLL",
      error: "BAD_MOUSE_SCROLL: action must be scroll (aliases mouseScroll|scrollWheel|wheel)"
    };
  }

  const amountRaw = o.amount != null ? o.amount : o.notches != null ? o.notches : o.ticks != null ? o.ticks : o.count;
  const amountAbs = Math.max(
    1,
    Math.abs(normalizeDesktopMouseScrollDelta(amountRaw, DESKTOP_MOUSE_SCROLL_DEFAULT)) || DESKTOP_MOUSE_SCROLL_DEFAULT
  );

  let dx = null;
  let dy = null;
  const dir = String(o.direction || o.dir || "").trim().toLowerCase();
  if (dir === "up" || dir === "north") dy = -amountAbs;
  else if (dir === "down" || dir === "south") dy = amountAbs;
  else if (dir === "left" || dir === "west") dx = -amountAbs;
  else if (dir === "right" || dir === "east") dx = amountAbs;
  else if (dir) {
    return {
      ok: false,
      code: "BAD_MOUSE_SCROLL",
      error: "BAD_MOUSE_SCROLL: direction must be up|down|left|right"
    };
  }

  const dyPref = o.dy != null ? o.dy : o.deltaY != null ? o.deltaY : o.vertical != null ? o.vertical : o.yDelta;
  const dxPref = o.dx != null ? o.dx : o.deltaX != null ? o.deltaX : o.horizontal != null ? o.horizontal : o.xDelta;
  if (dyPref != null && String(dyPref).trim() !== "") dy = normalizeDesktopMouseScrollDelta(dyPref, 0);
  if (dxPref != null && String(dxPref).trim() !== "") dx = normalizeDesktopMouseScrollDelta(dxPref, 0);

  if (dx == null && dy == null) {
    // Bare scroll / amount-only → scroll down by amount (default 3).
    dy = amountAbs;
    dx = 0;
  } else {
    if (dx == null) dx = 0;
    if (dy == null) dy = 0;
  }

  if (dx === 0 && dy === 0) {
    return {
      ok: false,
      code: "BAD_MOUSE_SCROLL",
      error: "BAD_MOUSE_SCROLL: provide dy/dx (or deltaY/deltaX) or direction up|down|left|right (amount 1-" +
        DESKTOP_MOUSE_SCROLL_DELTA_MAX +
        ")"
    };
  }

  const xExplicit = o.x != null && String(o.x).trim() !== "";
  const yExplicit = o.y != null && String(o.y).trim() !== "";
  // Allow negative coords (multi-monitor); screen clamp applied in main when moveCursor.
  const x = normalizeDesktopMouseCoord(o.x, 0);
  const y = normalizeDesktopMouseCoord(o.y, 0);
  return {
    ok: true,
    type: "scroll",
    dx,
    dy,
    x,
    y,
    moveCursor: !!(xExplicit || yExplicit)
  };
}

/**
 * Format signed scroll component for agent OK lines (e.g. +3 / -2).
 * @param {unknown} n
 * @returns {string}
 */
function formatDesktopMouseScrollDelta(n) {
  const v = Math.round(Number(n) || 0);
  if (v > 0) return "+" + v;
  return String(v);
}

/**
 * Build Windows PowerShell SetCursorPos (optional) + mouse_event wheel / hwheel.
 * Positive dy = scroll down; positive dx = scroll right (browser-like).
 * @param {unknown} x
 * @param {unknown} y
 * @param {unknown} dx
 * @param {unknown} dy
 * @param {{moveCursor?:boolean}} [opts]
 */
function buildWindowsMouseScrollPowerShell(x, y, dx, dy, opts = {}) {
  const xi = Math.max(0, Math.round(Number(x) || 0));
  const yi = Math.max(0, Math.round(Number(y) || 0));
  const dxi = normalizeDesktopMouseScrollDelta(dx, 0);
  const dyi = normalizeDesktopMouseScrollDelta(dy, 0);
  const moveCursor = !!(opts && opts.moveCursor);
  let ps =
    "Add-Type -AssemblyName System.Windows.Forms;Add-Type -TypeDefinition \"using System; using System.Runtime.InteropServices; public class U { [DllImport(\\\"user32.dll\\\")] public static extern bool SetCursorPos(int X,int Y); [DllImport(\\\"user32.dll\\\")] public static extern void mouse_event(uint f,uint dx,uint dy,uint data,UIntPtr extra); }\";";
  if (moveCursor) {
    ps += "[U]::SetCursorPos(" + xi + "," + yi + ")|Out-Null;Start-Sleep -Milliseconds 40;";
  }
  // MOUSEEVENTF_WHEEL=0x0800: positive dwData scrolls up → invert browser dy.
  if (dyi !== 0) {
    const wheel = (-dyi) * DESKTOP_MOUSE_SCROLL_WHEEL_DELTA;
    ps +=
      "[U]::mouse_event(0x0800,0,0,[uint32]" +
      wheel +
      ",[UIntPtr]::Zero);";
  }
  // MOUSEEVENTF_HWHEEL=0x1000: positive dwData tilts right.
  if (dxi !== 0) {
    const hwheel = dxi * DESKTOP_MOUSE_SCROLL_WHEEL_DELTA;
    if (dyi !== 0) ps += "Start-Sleep -Milliseconds 40;";
    ps +=
      "[U]::mouse_event(0x1000,0,0,[uint32]" +
      hwheel +
      ",[UIntPtr]::Zero);";
  }
  return ps;
}

/**
 * JXA CGEvent scroll wheel (optional cursor move). Positive dy = down; positive dx = right.
 * Quartz wheel1 positive = scroll up → invert dy. wheel2 = horizontal.
 * @param {unknown} x
 * @param {unknown} y
 * @param {unknown} dx
 * @param {unknown} dy
 * @param {{moveCursor?:boolean}} [opts]
 */
function buildMacosMouseScrollJxaScript(x, y, dx, dy, opts = {}) {
  const xi = Math.max(0, Math.round(Number(x) || 0));
  const yi = Math.max(0, Math.round(Number(y) || 0));
  const dxi = normalizeDesktopMouseScrollDelta(dx, 0);
  const dyi = normalizeDesktopMouseScrollDelta(dy, 0);
  const moveCursor = !!(opts && opts.moveCursor);
  const wheelY = -dyi;
  const wheelX = dxi;
  const lines = [
    "ObjC.import('Cocoa');",
    "var x = " + xi + ";",
    "var y = " + yi + ";",
    "var displayH = $.CGDisplayPixelsHigh($.CGMainDisplayID());",
    "var pt = $.CGPointMake(x, displayH - y);"
  ];
  if (moveCursor) {
    lines.push(
      "var move = $.CGEventCreateMouseEvent(null, $.kCGEventMouseMoved, pt, $.kCGMouseButtonLeft);",
      "$.CGEventPost($.kCGHIDEventTap, move);",
      "delay(0.04);"
    );
  }
  lines.push(
    "var scroll = $.CGEventCreateScrollWheelEvent(null, $.kCGScrollEventUnitLine, 2, " +
      wheelY +
      ", " +
      wheelX +
      ");",
    "$.CGEventPost($.kCGHIDEventTap, scroll);"
  );
  return lines.join("\n");
}

/**
 * Build xdotool scroll (buttons 4=up 5=down 6=left 7=right) with optional mousemove.
 * @param {unknown} x
 * @param {unknown} y
 * @param {unknown} dx
 * @param {unknown} dy
 * @param {string} [bin]
 * @param {{moveCursor?:boolean}} [opts]
 */
function buildLinuxXdotoolScrollCommand(x, y, dx, dy, bin = "xdotool", opts = {}) {
  let tool = "xdotool";
  let scrollOpts = opts || {};
  if (bin && typeof bin === "object") {
    scrollOpts = bin;
  } else {
    tool = String(bin || "xdotool").trim() || "xdotool";
  }
  const xi = Math.max(0, Math.round(Number(x) || 0));
  const yi = Math.max(0, Math.round(Number(y) || 0));
  const dxi = normalizeDesktopMouseScrollDelta(dx, 0);
  const dyi = normalizeDesktopMouseScrollDelta(dy, 0);
  const parts = [tool];
  if (scrollOpts.moveCursor) {
    parts.push("mousemove --sync " + xi + " " + yi);
  }
  const pushClick = (btn, n) => {
    if (n <= 0) return;
    if (n > 1) parts.push("click --repeat " + n + " --delay 40 " + btn);
    else parts.push("click " + btn);
  };
  if (dyi !== 0) pushClick(dyi > 0 ? 5 : 4, Math.abs(dyi));
  if (dxi !== 0) pushClick(dxi > 0 ? 7 : 6, Math.abs(dxi));
  return parts.join(" ");
}

/**
 * Build ydotool scroll via `mousemove -w` (REL_WHEEL). Positive dy = down → wheel Y = -dy.
 * @param {unknown} x
 * @param {unknown} y
 * @param {unknown} dx
 * @param {unknown} dy
 * @param {string} [bin]
 * @param {{moveCursor?:boolean}} [opts]
 */
function buildLinuxYdotoolScrollCommand(x, y, dx, dy, bin = "ydotool", opts = {}) {
  let tool = "ydotool";
  let scrollOpts = opts || {};
  if (bin && typeof bin === "object") {
    scrollOpts = bin;
  } else {
    tool = String(bin || "ydotool").trim() || "ydotool";
  }
  const xi = Math.max(0, Math.round(Number(x) || 0));
  const yi = Math.max(0, Math.round(Number(y) || 0));
  const dxi = normalizeDesktopMouseScrollDelta(dx, 0);
  const dyi = normalizeDesktopMouseScrollDelta(dy, 0);
  const wheelX = dxi;
  const wheelY = -dyi;
  const wheel = tool + " mousemove -w -- " + wheelX + " " + wheelY;
  if (scrollOpts.moveCursor) {
    return tool + " mousemove --absolute -x " + xi + " -y " + yi + " && " + wheel;
  }
  return wheel;
}

/** Max intermediate drag steps (exclusive of start/end). */
const DESKTOP_MOUSE_DRAG_STEPS_MAX = 40;
/** Default intermediate drag steps for smoother paths. */
const DESKTOP_MOUSE_DRAG_STEPS_DEFAULT = 10;

/**
 * Whether action names a click-drag / dragTo.
 * @param {unknown} action
 * @returns {boolean}
 */
function isDesktopMouseDragAction(action) {
  const a = String(action || "").trim().toLowerCase();
  return (
    a === "drag" ||
    a === "dragto" ||
    a === "mousedrag" ||
    a === "clickdrag" ||
    a === "dragmouse" ||
    a === "draganddrop" ||
    a === "dragdrop"
  );
}

/**
 * Normalize drag step count to 1..DESKTOP_MOUSE_DRAG_STEPS_MAX.
 * @param {unknown} steps
 * @returns {number}
 */
function normalizeDesktopMouseDragSteps(steps) {
  if (steps == null || steps === "") return DESKTOP_MOUSE_DRAG_STEPS_DEFAULT;
  const n = Math.round(Number(steps));
  if (!Number.isFinite(n) || n < 1) return DESKTOP_MOUSE_DRAG_STEPS_DEFAULT;
  return Math.min(DESKTOP_MOUSE_DRAG_STEPS_MAX, n);
}

/**
 * Read an optional finite coordinate from opts / nested object.
 * @param {Record<string, unknown>} o
 * @param {string[]} keys
 * @returns {number|null}
 */
function pickDesktopMouseCoord(o, keys) {
  const src = o || {};
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    if (src[k] != null && String(src[k]).trim() !== "") {
      const n = Math.round(Number(src[k]));
      // Allow negatives (multi-monitor); reject NaN/Infinity.
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
}

/**
 * Resolve drag / dragTo / mouseDrag options.
 * From: x,y | fromX,fromY | startX,startY | x1,y1 | from:{x,y}
 * To: toX,toY | endX,endY | x2,y2 | to:{x,y} | dx,dy relative to from
 * Optional button left|right|middle; steps 1–40 (default 10).
 * @param {unknown} action
 * @param {Record<string, unknown>} [opts]
 * @returns {{ok:true,type:"drag",x:number,y:number,toX:number,toY:number,button:"left"|"right"|"middle",steps:number,buttonExplicit:boolean}|{ok:false,code:string,error:string}}
 */
function resolveDesktopMouseDragOptions(action, opts = {}) {
  const o = opts || {};
  const rawAction = String(action || "").trim();
  if (rawAction && !isDesktopMouseDragAction(rawAction)) {
    return {
      ok: false,
      code: "BAD_MOUSE_DRAG",
      error: "BAD_MOUSE_DRAG: action must be drag (aliases dragTo|mouseDrag|clickDrag|dragMouse)"
    };
  }

  const fromObj = o.from && typeof o.from === "object" ? o.from : null;
  const toObj = o.to && typeof o.to === "object" ? o.to : null;

  let x = pickDesktopMouseCoord(o, ["fromX", "startX", "x1"]);
  let y = pickDesktopMouseCoord(o, ["fromY", "startY", "y1"]);
  if (x == null && fromObj) x = pickDesktopMouseCoord(fromObj, ["x", "X"]);
  if (y == null && fromObj) y = pickDesktopMouseCoord(fromObj, ["y", "Y"]);
  // Bare x,y = drag start (dragTo style) when from* not set.
  if (x == null) x = pickDesktopMouseCoord(o, ["x"]);
  if (y == null) y = pickDesktopMouseCoord(o, ["y"]);

  let toX = pickDesktopMouseCoord(o, ["toX", "endX", "x2", "destX"]);
  let toY = pickDesktopMouseCoord(o, ["toY", "endY", "y2", "destY"]);
  if (toX == null && toObj) toX = pickDesktopMouseCoord(toObj, ["x", "X"]);
  if (toY == null && toObj) toY = pickDesktopMouseCoord(toObj, ["y", "Y"]);

  const dxPref = o.dx != null ? o.dx : o.deltaX != null ? o.deltaX : o.offsetX;
  const dyPref = o.dy != null ? o.dy : o.deltaY != null ? o.deltaY : o.offsetY;
  const hasDx = dxPref != null && String(dxPref).trim() !== "";
  const hasDy = dyPref != null && String(dyPref).trim() !== "";
  if ((toX == null || toY == null) && (hasDx || hasDy) && x != null && y != null) {
    const dxi = Math.round(Number(hasDx ? dxPref : 0) || 0);
    const dyi = Math.round(Number(hasDy ? dyPref : 0) || 0);
    // Allow negative endpoints (multi-monitor); screen clamp applied in main.
    if (toX == null) toX = x + (Number.isFinite(dxi) ? dxi : 0);
    if (toY == null) toY = y + (Number.isFinite(dyi) ? dyi : 0);
  }

  if (x == null || y == null || toX == null || toY == null) {
    return {
      ok: false,
      code: "BAD_MOUSE_DRAG",
      error:
        "BAD_MOUSE_DRAG: provide from x,y (or fromX/fromY / startX/startY) and to toX,toY (or endX/endY / x2,y2 / dx,dy)"
    };
  }

  const buttonPref = o.button != null ? o.button : o.mouseButton != null ? o.mouseButton : o.btn;
  const buttonExplicit = buttonPref != null && String(buttonPref).trim() !== "";
  const button = normalizeDesktopMouseButton(buttonPref);
  if (!button) {
    return {
      ok: false,
      code: "BAD_MOUSE_BUTTON",
      error:
        "BAD_MOUSE_BUTTON: use left|right|middle|back|forward (aliases 1/2/3/4/5, lmb/rmb/mmb/x1/x2; touch/pen→left, eraser/barrel→right)"
    };
  }

  const stepsPref = o.steps != null ? o.steps : o.stepCount != null ? o.stepCount : o.segments;
  const steps = normalizeDesktopMouseDragSteps(stepsPref);

  return {
    ok: true,
    type: "drag",
    x,
    y,
    toX,
    toY,
    button,
    steps,
    buttonExplicit
  };
}

/**
 * Format drag endpoints for agent OK lines: @x,y→toX,toY [button].
 * @param {{x?:unknown,y?:unknown,toX?:unknown,toY?:unknown,button?:unknown}} meta
 * @returns {string}
 */
function formatDesktopMouseDragDelta(meta) {
  const m = meta || {};
  const x = Math.max(0, Math.round(Number(m.x) || 0));
  const y = Math.max(0, Math.round(Number(m.y) || 0));
  const toX = Math.max(0, Math.round(Number(m.toX) || 0));
  const toY = Math.max(0, Math.round(Number(m.toY) || 0));
  let s = "@" + x + "," + y + "→" + toX + "," + toY;
  const btn = normalizeDesktopMouseButton(m.button);
  if (btn && btn !== "left") s += " " + btn;
  return s;
}

/**
 * Intermediate points between start and end (exclusive of endpoints), length = steps.
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @param {number} steps
 * @returns {Array<{x:number,y:number}>}
 */
function desktopMouseDragWaypoints(x1, y1, x2, y2, steps) {
  const n = normalizeDesktopMouseDragSteps(steps);
  const pts = [];
  for (let i = 1; i <= n; i += 1) {
    const t = i / (n + 1);
    pts.push({
      x: Math.max(0, Math.round(x1 + (x2 - x1) * t)),
      y: Math.max(0, Math.round(y1 + (y2 - y1) * t))
    });
  }
  return pts;
}

/**
 * Build Windows PowerShell click-drag: down at from, move through steps, up at to.
 * @param {unknown} x
 * @param {unknown} y
 * @param {unknown} toX
 * @param {unknown} toY
 * @param {{button?:unknown,steps?:unknown}} [opts]
 */
function buildWindowsMouseDragPowerShell(x, y, toX, toY, opts = {}) {
  const resolved = resolveDesktopMouseDragOptions("drag", {
    x,
    y,
    toX,
    toY,
    button: opts && opts.button,
    steps: opts && opts.steps
  });
  if (!resolved.ok) return "";
  const flags = windowsMouseButtonFlags(resolved.button);
  const data = Number(flags.data) || 0;
  const pts = desktopMouseDragWaypoints(resolved.x, resolved.y, resolved.toX, resolved.toY, resolved.steps);
  let ps =
    "Add-Type -AssemblyName System.Windows.Forms;Add-Type -TypeDefinition \"using System; using System.Runtime.InteropServices; public class U { [DllImport(\\\"user32.dll\\\")] public static extern bool SetCursorPos(int X,int Y); [DllImport(\\\"user32.dll\\\")] public static extern void mouse_event(uint f,uint dx,uint dy,uint data,UIntPtr extra); }\";[U]::SetCursorPos(" +
    resolved.x +
    "," +
    resolved.y +
    ")|Out-Null;Start-Sleep -Milliseconds 40;[U]::mouse_event(" +
    flags.down +
    ",0,0," +
    data +
    ",[UIntPtr]::Zero);";
  for (let i = 0; i < pts.length; i += 1) {
    ps +=
      "Start-Sleep -Milliseconds 16;[U]::SetCursorPos(" +
      pts[i].x +
      "," +
      pts[i].y +
      ")|Out-Null;";
  }
  ps +=
    "Start-Sleep -Milliseconds 16;[U]::SetCursorPos(" +
    resolved.toX +
    "," +
    resolved.toY +
    ")|Out-Null;Start-Sleep -Milliseconds 40;[U]::mouse_event(" +
    flags.up +
    ",0,0," +
    data +
    ",[UIntPtr]::Zero);";
  return ps;
}

/**
 * Escape text for Windows Forms SendKeys (brace specials).
 * @param {unknown} text
 */
function escapeWindowsSendKeysText(text) {
  return String(text == null ? "" : text).replace(/[+^%~(){}\[\]]/g, "{$&}");
}

/**
 * Build Windows PowerShell SendKeys typeText. Caps at 4000 chars.
 * delayMs 0 → single SendWait (fast). delayMs > 0 → per-key SendWait + Sleep.
 * @param {unknown} text
 * @param {unknown} [delayMs]
 */
function buildWindowsTypeTextPowerShell(text, delayMs) {
  const delay = normalizeDesktopTypeTextDelay(
    delayMs == null || delayMs === "" ? DESKTOP_TYPE_TEXT_DELAY_DEFAULT : delayMs
  );
  const t = String(text == null ? "" : text).slice(0, 4000);
  if (delay <= 0) {
    return (
      "Add-Type -AssemblyName System.Windows.Forms;[System.Windows.Forms.SendKeys]::SendWait(" +
      powershellStringLiteral(escapeWindowsSendKeysText(t)) +
      ")"
    );
  }
  const parts = ["Add-Type -AssemblyName System.Windows.Forms"];
  let pendingSleep = false;
  for (let i = 0; i < t.length; i += 1) {
    const ch = t[i];
    if (ch === "\r") continue;
    if (pendingSleep) {
      parts.push("Start-Sleep -Milliseconds " + delay);
      pendingSleep = false;
    }
    if (ch === "\n") {
      parts.push("[System.Windows.Forms.SendKeys]::SendWait('{ENTER}')");
    } else {
      parts.push(
        "[System.Windows.Forms.SendKeys]::SendWait(" +
          powershellStringLiteral(escapeWindowsSendKeysText(ch)) +
          ")"
      );
    }
    pendingSleep = true;
  }
  return parts.join(";");
}

/**
 * Build Windows PowerShell hotkey.
 * holdMs 0 → SendKeys tap (raw keys string). holdMs > 0 → keybd_event down/hold/up.
 * times > 1 → repeat the full press with an inter-press gap between taps.
 * @param {unknown} keys
 * @param {unknown} [holdMs]
 * @param {unknown} [times]
 * @param {unknown} [gapMs]
 * @returns {{command:string,parsed?:object,hold:number,times:number,gap:number}|{error:string,parsed?:object,command:string,hold:number,times:number,gap:number}}
 */
function buildWindowsHotkeyPowerShell(keys, holdMs, times, gapMs) {
  const hold = normalizeDesktopHotkeyHoldMs(
    holdMs == null || holdMs === "" ? DESKTOP_HOTKEY_HOLD_MS_DEFAULT : holdMs
  );
  const pressTimes = normalizeDesktopHotkeyTimes(
    times == null || times === "" ? DESKTOP_HOTKEY_TIMES_DEFAULT : times
  );
  const gap = normalizeDesktopHotkeyTimesGapMs(
    gapMs == null || gapMs === "" ? DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT : gapMs
  );
  const raw = String(keys == null ? "" : keys).slice(0, 80);
  if (!raw.trim()) return { error: "NO_KEYS", command: "", hold, times: pressTimes, gap };
  if (hold <= 0) {
    const once =
      "[System.Windows.Forms.SendKeys]::SendWait(" + powershellStringLiteral(raw) + ")";
    return {
      command:
        "Add-Type -AssemblyName System.Windows.Forms;" +
        expandPowerShellCommandTimes(once, pressTimes, gap),
      hold: 0,
      times: pressTimes,
      gap
    };
  }
  const parsed = parseDesktopHotkeyKeys(raw);
  if (parsed.error) return { error: parsed.error, parsed, command: "", hold, times: pressTimes, gap };
  const keyVk = mapWindowsVkCode(parsed.key);
  if (keyVk == null) return { error: "BAD_KEYS", parsed, command: "", hold, times: pressTimes, gap };
  const modVks = [];
  if (parsed.modifiers.control) modVks.push(WINDOWS_VK_CODES.CONTROL);
  if (parsed.modifiers.option) modVks.push(WINDOWS_VK_CODES.MENU);
  if (parsed.modifiers.shift) modVks.push(WINDOWS_VK_CODES.SHIFT);
  if (parsed.modifiers.command) modVks.push(WINDOWS_VK_CODES.LWIN);
  const parts = [
    'Add-Type -TypeDefinition @"',
    "using System;",
    "using System.Runtime.InteropServices;",
    "public class OracleHotkey {",
    "  [DllImport(\"user32.dll\")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);",
    "}",
    '"@'
  ];
  const pressParts = [];
  for (let i = 0; i < modVks.length; i += 1) {
    pressParts.push("[OracleHotkey]::keybd_event(" + modVks[i] + ",0,0,[UIntPtr]::Zero)");
  }
  pressParts.push("[OracleHotkey]::keybd_event(" + keyVk + ",0,0,[UIntPtr]::Zero)");
  pressParts.push("Start-Sleep -Milliseconds " + hold);
  pressParts.push("[OracleHotkey]::keybd_event(" + keyVk + ",0,2,[UIntPtr]::Zero)");
  for (let i = modVks.length - 1; i >= 0; i -= 1) {
    pressParts.push("[OracleHotkey]::keybd_event(" + modVks[i] + ",0,2,[UIntPtr]::Zero)");
  }
  parts.push(expandPowerShellCommandTimes(pressParts.join(";"), pressTimes, gap));
  return { command: parts.join(";"), parsed, hold, times: pressTimes, gap };
}

/**
 * JXA CGEvent click-drag (left/right/middle/back/forward). Quartz Y flipped vs top-left coords.
 * @param {unknown} x
 * @param {unknown} y
 * @param {unknown} toX
 * @param {unknown} toY
 * @param {{button?:unknown,steps?:unknown}} [opts]
 */
function buildMacosMouseDragJxaScript(x, y, toX, toY, opts = {}) {
  const resolved = resolveDesktopMouseDragOptions("drag", {
    x,
    y,
    toX,
    toY,
    button: opts && opts.button,
    steps: opts && opts.steps
  });
  if (!resolved.ok) return "";
  let downEvt = "$.kCGEventLeftMouseDown";
  let dragEvt = "$.kCGEventLeftMouseDragged";
  let upEvt = "$.kCGEventLeftMouseUp";
  let btnConst = "$.kCGMouseButtonLeft";
  if (resolved.button === "right") {
    downEvt = "$.kCGEventRightMouseDown";
    dragEvt = "$.kCGEventRightMouseDragged";
    upEvt = "$.kCGEventRightMouseUp";
    btnConst = "$.kCGMouseButtonRight";
  } else if (resolved.button === "middle") {
    downEvt = "$.kCGEventOtherMouseDown";
    dragEvt = "$.kCGEventOtherMouseDragged";
    upEvt = "$.kCGEventOtherMouseUp";
    btnConst = "$.kCGMouseButtonCenter";
  } else if (resolved.button === "back") {
    downEvt = "$.kCGEventOtherMouseDown";
    dragEvt = "$.kCGEventOtherMouseDragged";
    upEvt = "$.kCGEventOtherMouseUp";
    btnConst = "3";
  } else if (resolved.button === "forward") {
    downEvt = "$.kCGEventOtherMouseDown";
    dragEvt = "$.kCGEventOtherMouseDragged";
    upEvt = "$.kCGEventOtherMouseUp";
    btnConst = "4";
  }
  const pts = desktopMouseDragWaypoints(resolved.x, resolved.y, resolved.toX, resolved.toY, resolved.steps);
  const lines = [
    "ObjC.import('Cocoa');",
    "var displayH = $.CGDisplayPixelsHigh($.CGMainDisplayID());",
    "function ptAt(px, py) { return $.CGPointMake(px, displayH - py); }",
    "var p0 = ptAt(" + resolved.x + ", " + resolved.y + ");",
    "var move = $.CGEventCreateMouseEvent(null, $.kCGEventMouseMoved, p0, " + btnConst + ");",
    "$.CGEventPost($.kCGHIDEventTap, move);",
    "delay(0.04);",
    "var down = $.CGEventCreateMouseEvent(null, " + downEvt + ", p0, " + btnConst + ");",
    "$.CGEventPost($.kCGHIDEventTap, down);"
  ];
  for (let i = 0; i < pts.length; i += 1) {
    lines.push(
      "delay(0.016);",
      "var d" +
        i +
        " = $.CGEventCreateMouseEvent(null, " +
        dragEvt +
        ", ptAt(" +
        pts[i].x +
        ", " +
        pts[i].y +
        "), " +
        btnConst +
        ");",
      "$.CGEventPost($.kCGHIDEventTap, d" + i + ");"
    );
  }
  lines.push(
    "delay(0.016);",
    "var p1 = ptAt(" + resolved.toX + ", " + resolved.toY + ");",
    "var dragEnd = $.CGEventCreateMouseEvent(null, " + dragEvt + ", p1, " + btnConst + ");",
    "$.CGEventPost($.kCGHIDEventTap, dragEnd);",
    "delay(0.04);",
    "var up = $.CGEventCreateMouseEvent(null, " + upEvt + ", p1, " + btnConst + ");",
    "$.CGEventPost($.kCGHIDEventTap, up);"
  );
  return lines.join("\n");
}

/**
 * Build xdotool mousedown → mousemove → mouseup drag.
 * @param {unknown} x
 * @param {unknown} y
 * @param {unknown} toX
 * @param {unknown} toY
 * @param {string} [bin]
 * @param {{button?:unknown,steps?:unknown}} [opts]
 */
function buildLinuxXdotoolDragCommand(x, y, toX, toY, bin = "xdotool", opts = {}) {
  let tool = "xdotool";
  let dragOpts = opts || {};
  if (bin && typeof bin === "object") {
    dragOpts = bin;
  } else {
    tool = String(bin || "xdotool").trim() || "xdotool";
  }
  const resolved = resolveDesktopMouseDragOptions("drag", {
    x,
    y,
    toX,
    toY,
    button: dragOpts.button,
    steps: dragOpts.steps
  });
  if (!resolved.ok) return "";
  const btn = linuxXdotoolBtnNumber(resolved.button);
  const pts = desktopMouseDragWaypoints(resolved.x, resolved.y, resolved.toX, resolved.toY, resolved.steps);
  const parts = [
    tool,
    "mousemove --sync " + resolved.x + " " + resolved.y,
    "mousedown " + btn
  ];
  for (let i = 0; i < pts.length; i += 1) {
    parts.push("mousemove --sync " + pts[i].x + " " + pts[i].y);
  }
  parts.push("mousemove --sync " + resolved.toX + " " + resolved.toY);
  parts.push("mouseup " + btn);
  return parts.join(" ");
}

/**
 * Build ydotool absolute drag: move → click down → move → click up.
 * @param {unknown} x
 * @param {unknown} y
 * @param {unknown} toX
 * @param {unknown} toY
 * @param {string} [bin]
 * @param {{button?:unknown,steps?:unknown}} [opts]
 */
function buildLinuxYdotoolDragCommand(x, y, toX, toY, bin = "ydotool", opts = {}) {
  let tool = "ydotool";
  let dragOpts = opts || {};
  if (bin && typeof bin === "object") {
    dragOpts = bin;
  } else {
    tool = String(bin || "ydotool").trim() || "ydotool";
  }
  const resolved = resolveDesktopMouseDragOptions("drag", {
    x,
    y,
    toX,
    toY,
    button: dragOpts.button,
    steps: dragOpts.steps
  });
  if (!resolved.ok) return "";
  const down = linuxYdotoolBtnDownCode(resolved.button);
  const up = linuxYdotoolBtnUpCode(resolved.button);
  const pts = desktopMouseDragWaypoints(resolved.x, resolved.y, resolved.toX, resolved.toY, resolved.steps);
  const cmds = [
    tool + " mousemove --absolute -x " + resolved.x + " -y " + resolved.y,
    tool + " click " + down
  ];
  for (let i = 0; i < pts.length; i += 1) {
    cmds.push(tool + " mousemove --absolute -x " + pts[i].x + " -y " + pts[i].y);
  }
  cmds.push(tool + " mousemove --absolute -x " + resolved.toX + " -y " + resolved.toY);
  cmds.push(tool + " click " + up);
  return cmds.join(" && ");
}

/** Candidate systemd --user units that may own ydotoold. */
const YDOTOOLD_SYSTEMD_UNIT_CANDIDATES = Object.freeze([
  "ydotoold.service",
  "ydotool.service"
]);

/** Post-restart / post-enable wait for ydotoold Unix socket (daemon bind lag). */
const YDOTOOL_SOCKET_WAIT_DEFAULT_MS = 4000;
const YDOTOOL_SOCKET_WAIT_MAX_MS = 15000;
const YDOTOOL_SOCKET_WAIT_MIN_MS = 0;
const YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS = 250;
const YDOTOOL_SOCKET_WAIT_INTERVAL_MAX_MS = 2000;
const YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS = 50;
const YDOTOOL_SOCKET_WAIT_MAX_ATTEMPTS = 40;
/** 0 = auto (budget ÷ interval + 1, capped at MAX_ATTEMPTS). */
const YDOTOOL_SOCKET_WAIT_ATTEMPTS_MIN = 0;
const YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT = 0;

/**
 * Candidate Unix socket paths for ydotoold ↔ ydotool.
 * Order: YDOTOOL_SOCKET, $XDG_RUNTIME_DIR/.ydotool_socket, /run/user/<uid>/…, /tmp, /run.
 * @param {NodeJS.ProcessEnv} [env]
 * @param {number|null|undefined} [uid]
 * @returns {string[]}
 */
function listYdotoolSocketCandidates(env = process.env, uid = null) {
  const e = env || {};
  const out = [];
  const push = (p) => {
    const s = String(p || "").trim();
    if (s && !out.includes(s)) out.push(s);
  };
  push(e.YDOTOOL_SOCKET);
  const runtimeDir = String(e.XDG_RUNTIME_DIR || "").trim()
    || (uid != null && Number.isFinite(Number(uid)) ? ("/run/user/" + Number(uid)) : "");
  if (runtimeDir) {
    push(runtimeDir.replace(/\\/g, "/").replace(/\/+$/, "") + "/.ydotool_socket");
  }
  push("/tmp/.ydotool_socket");
  push("/run/ydotool.sock");
  return out;
}

/**
 * Parse `systemctl show` key=value lines into a fixed property bag.
 * Includes last-exit fields used when ActiveState=failed.
 * @param {string} [stdout]
 * @returns {{
 *   Id:string,LoadState:string,ActiveState:string,SubState:string,UnitFileState:string,
 *   Result:string,ExecMainCode:string,ExecMainStatus:string,NRestarts:string,
 *   ExecMainExitTimestamp:string,ExecMainStartTimestamp:string
 * }}
 */
function parseSystemctlShowOutput(stdout) {
  const out = {
    Id: "",
    LoadState: "",
    ActiveState: "",
    SubState: "",
    UnitFileState: "",
    Result: "",
    ExecMainCode: "",
    ExecMainStatus: "",
    NRestarts: "",
    ExecMainExitTimestamp: "",
    ExecMainStartTimestamp: ""
  };
  String(stdout || "").split(/\r?\n/).forEach((line) => {
    const m = /^([A-Za-z]+)=(.*)$/.exec(String(line || "").trim());
    if (!m) return;
    if (Object.prototype.hasOwnProperty.call(out, m[1])) {
      out[m[1]] = String(m[2] || "").trim();
    }
  });
  return out;
}

/**
 * Trim journalctl output into a short, Settings/agent-safe snippet.
 * @param {string} [text]
 * @param {{maxLines?:number,maxChars?:number}|number} [opts]
 * @returns {{lines:string[],text:string}}
 */
function sanitizeSystemdJournalSnippet(text, opts = {}) {
  const options = typeof opts === "number" ? { maxLines: opts } : (opts || {});
  const maxLines = Math.max(1, Math.min(40, Number(options.maxLines) || 8));
  const maxChars = Math.max(40, Math.min(2000, Number(options.maxChars) || 600));
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => String(l || "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(-maxLines);
  let joined = lines.join(" · ");
  if (joined.length > maxChars) {
    joined = joined.slice(0, Math.max(0, maxChars - 1)) + "…";
  }
  return { lines, text: joined };
}

/**
 * Normalize systemd last-exit / Result fields for failed-unit diagnostics.
 * Pure helper — no journalctl / dbus.
 * @param {{
 *   result?: string,
 *   execMainCode?: string,
 *   execMainStatus?: string|number,
 *   nRestarts?: string|number,
 *   execMainExitTimestamp?: string,
 *   activeState?: string
 * }} [probes]
 */
function summarizeSystemdUnitLastExit(probes = {}) {
  const result = String(probes.result || "").trim().toLowerCase();
  const execMainCode = String(probes.execMainCode || "").trim().toLowerCase();
  const statusRaw = probes.execMainStatus;
  const execMainStatus = statusRaw == null || statusRaw === ""
    ? ""
    : String(statusRaw).trim();
  const restartsNum = Number(probes.nRestarts);
  const nRestarts = Number.isFinite(restartsNum) && restartsNum >= 0 ? restartsNum : 0;
  let exitTs = String(probes.execMainExitTimestamp || "").trim();
  if (
    !exitTs
    || /^n\/?a$/i.test(exitTs)
    || /^0+$/.test(exitTs)
    || /Thu\s+1970-01-01|Jan\s+1\s+1970|1970-01-01/i.test(exitTs)
  ) {
    exitTs = "";
  }
  const activeState = String(probes.activeState || "").trim().toLowerCase();
  const failedByResult = !!(
    result
    && result !== "success"
    && !/^(null|n\/a|-)$/i.test(result)
  );
  const failed = activeState === "failed" || failedByResult;
  const parts = [];
  if (result) parts.push("Result=" + result);
  if (execMainCode) parts.push("ExecMainCode=" + execMainCode);
  if (execMainStatus !== "") parts.push("status=" + execMainStatus);
  if (nRestarts > 0) parts.push("NRestarts=" + nRestarts);
  if (exitTs) parts.push("exited " + exitTs);
  return {
    result,
    execMainCode,
    execMainStatus,
    nRestarts,
    execMainExitTimestamp: exitTs,
    failed,
    summary: parts.join(", ")
  };
}

/**
 * Empty last-exit bag for n/a / bus-error returns.
 */
function emptySystemdUnitLastExit() {
  return {
    result: "",
    execMainCode: "",
    execMainStatus: "",
    nRestarts: 0,
    execMainExitTimestamp: "",
    failed: false,
    summary: ""
  };
}

/**
 * Normalize systemd --user ydotoold unit probe for Settings chips / agent notes.
 * Pure helper — inject probe results (no Electron / no dbus required in tests).
 * When ActiveState=failed (or Result≠success), includes last-exit + optional journal snippet.
 * @param {{
 *   systemctl?: boolean,
 *   busOk?: boolean,
 *   unit?: string,
 *   loadState?: string,
 *   activeState?: string,
 *   subState?: string,
 *   unitFileState?: string,
 *   result?: string,
 *   execMainCode?: string,
 *   execMainStatus?: string|number,
 *   nRestarts?: string|number,
 *   execMainExitTimestamp?: string,
 *   journal?: string,
 *   journalLines?: string[],
 *   error?: string
 * }} [probes]
 */
function summarizeYdotooldSystemdUnit(probes = {}) {
  const systemctl = !!probes.systemctl;
  const unit = String(probes.unit || "").trim();
  const loadState = String(probes.loadState || "").trim().toLowerCase();
  const activeState = String(probes.activeState || "").trim().toLowerCase();
  const subState = String(probes.subState || "").trim().toLowerCase();
  const unitFileState = String(probes.unitFileState || "").trim().toLowerCase();
  const error = String(probes.error || "").trim();
  const busOk = probes.busOk !== false && !error;
  const lastExit = summarizeSystemdUnitLastExit({
    result: probes.result,
    execMainCode: probes.execMainCode,
    execMainStatus: probes.execMainStatus,
    nRestarts: probes.nRestarts,
    execMainExitTimestamp: probes.execMainExitTimestamp,
    activeState
  });
  const journalFromLines = Array.isArray(probes.journalLines)
    ? probes.journalLines.map((l) => String(l || "").trim()).filter(Boolean)
    : null;
  const journalSnip = journalFromLines
    ? sanitizeSystemdJournalSnippet(journalFromLines.join("\n"))
    : sanitizeSystemdJournalSnippet(probes.journal);
  const journalLines = journalSnip.lines;
  const journalText = journalSnip.text;

  if (!systemctl) {
    return {
      applicable: false,
      ok: false,
      systemctl: false,
      busOk: false,
      unit: "",
      loadState: "",
      activeState: "",
      subState: "",
      unitFileState: "",
      enabled: false,
      active: false,
      failed: false,
      notFound: false,
      lastExit: emptySystemdUnitLastExit(),
      journalLines: [],
      journalText: "",
      error: error || "systemctl-missing",
      label: "systemd n/a",
      summary: "systemd --user n/a (no systemctl)",
      hint: ""
    };
  }

  if (!busOk) {
    const err = error || "no-bus";
    return {
      applicable: true,
      ok: false,
      systemctl: true,
      busOk: false,
      unit: unit || "",
      loadState: "",
      activeState: "",
      subState: "",
      unitFileState: "",
      enabled: false,
      active: false,
      failed: false,
      notFound: false,
      lastExit: emptySystemdUnitLastExit(),
      journalLines: [],
      journalText: "",
      error: err,
      label: "systemd bus?",
      summary: "systemd --user bus unavailable (" + err + ")",
      hint:
        "User systemd session bus unavailable — run ydotoold manually, or ensure a logind user session is active " +
        "(systemctl --user status)."
    };
  }

  const notFound = !unit || loadState === "not-found" || loadState === "notfound";
  const active = activeState === "active";
  const failed = !notFound && (activeState === "failed" || lastExit.failed);
  const enabled = /^(enabled|enabled-runtime|static|linked|linked-runtime|alias)$/.test(unitFileState);
  const ok = active;

  let label = "systemd";
  if (notFound) label = "systemd unit?";
  else if (failed) label = "systemd: failed";
  else if (active) label = "systemd: " + (subState || "active");
  else label = "systemd: " + (activeState || "inactive");

  let summary = "";
  let hint = "";
  const shortUnit = (unit || YDOTOOLD_SYSTEMD_UNIT_CANDIDATES[0]).replace(/\.service$/i, "") || "ydotoold";
  if (notFound) {
    summary = "systemd --user unit not installed (tried "
      + YDOTOOLD_SYSTEMD_UNIT_CANDIDATES.join(" / ") + ")";
    hint =
      "Install a package that ships ydotoold.service, or run ydotoold in the background manually "
      + "(socket probe still works without systemd).";
  } else if (failed) {
    summary = "systemd --user " + unit + " failed"
      + (lastExit.summary ? (" (" + lastExit.summary + ")") : "");
    if (journalText) summary += "; journal: " + journalText;
    hint =
      "Inspect with: systemctl --user status " + shortUnit
      + " && journalctl --user -u " + shortUnit + " -n 30 --no-pager. "
      + "Restart with: systemctl --user restart " + shortUnit + ".";
  } else if (active) {
    summary = "systemd --user " + unit + " active"
      + (subState ? (" (" + subState + ")") : "")
      + (enabled ? ", enabled" : (unitFileState ? (", " + unitFileState) : ""));
  } else {
    summary = "systemd --user " + unit + " " + (activeState || "inactive")
      + (unitFileState ? (" (" + unitFileState + ")") : "");
    if (lastExit.summary && lastExit.result && lastExit.result !== "success") {
      summary += "; last exit: " + lastExit.summary;
    }
    hint = "Start with: systemctl --user enable --now " + shortUnit + ".";
  }

  return {
    applicable: true,
    ok,
    systemctl: true,
    busOk: true,
    unit: unit || (notFound ? YDOTOOLD_SYSTEMD_UNIT_CANDIDATES[0] : ""),
    loadState,
    activeState,
    subState,
    unitFileState,
    enabled,
    active,
    failed,
    notFound,
    lastExit,
    journalLines,
    journalText,
    error: "",
    label,
    summary,
    hint
  };
}

/**
 * Resolve systemd probe input for summarizeYdotoolStack (prebuilt or raw fields).
 * @param {object} probes
 */
function resolveYdotooldSystemdFromProbes(probes = {}) {
  if (probes && probes.systemd && typeof probes.systemd === "object" && "ok" in probes.systemd) {
    return probes.systemd;
  }
  if (
    probes &&
    (probes.systemdSystemctl != null
      || probes.systemdUnit
      || probes.systemdLoadState
      || probes.systemdActiveState
      || probes.systemdError
      || probes.systemdBusOk != null
      || probes.systemdResult
      || probes.systemdJournal
      || probes.systemdJournalLines)
  ) {
    return summarizeYdotooldSystemdUnit({
      systemctl: probes.systemdSystemctl,
      busOk: probes.systemdBusOk,
      unit: probes.systemdUnit,
      loadState: probes.systemdLoadState,
      activeState: probes.systemdActiveState,
      subState: probes.systemdSubState,
      unitFileState: probes.systemdUnitFileState,
      result: probes.systemdResult,
      execMainCode: probes.systemdExecMainCode,
      execMainStatus: probes.systemdExecMainStatus,
      nRestarts: probes.systemdNRestarts,
      execMainExitTimestamp: probes.systemdExecMainExitTimestamp,
      journal: probes.systemdJournal,
      journalLines: probes.systemdJournalLines,
      error: probes.systemdError
    });
  }
  return summarizeYdotooldSystemdUnit({ systemctl: false, error: "unprobed" });
}

/**
 * Normalize ydotool / ydotoold / uinput / input-group / systemd probes into a Settings-ready stack status.
 * Pure helper — inject probe results so it stays unit-testable without Electron.
 * @param {{
 *   linux?: boolean,
 *   ydotool?: boolean,
 *   ydotoold?: boolean,
 *   socket?: boolean,
 *   socketPath?: string,
 *   uinputDevice?: boolean,
 *   uinputAccessible?: boolean,
 *   inInputGroup?: boolean,
 *   systemd?: object,
 *   systemdSystemctl?: boolean,
 *   systemdBusOk?: boolean,
 *   systemdUnit?: string,
 *   systemdLoadState?: string,
 *   systemdActiveState?: string,
 *   systemdSubState?: string,
 *   systemdUnitFileState?: string,
 *   systemdError?: string
 * }} [probes]
 */
function summarizeYdotoolStack(probes = {}) {
  const linux = !!probes.linux;
  if (!linux) {
    return {
      applicable: false,
      ready: "n/a",
      ydotoolOk: false,
      ydotooldOk: false,
      socketOk: false,
      socketPath: "",
      uinputDevice: false,
      uinputAccessible: false,
      inInputGroup: false,
      systemd: summarizeYdotooldSystemdUnit({ systemctl: false, error: "not-linux" }),
      missing: [],
      summary: "ydotool stack N/A (Linux only)",
      hint: "",
      chips: []
    };
  }

  const ydotoolOk = !!probes.ydotool;
  const ydotooldOk = !!probes.ydotoold;
  const socketOk = !!probes.socket;
  const socketPath = String(probes.socketPath || "").trim();
  const uinputDevice = !!probes.uinputDevice;
  const uinputAccessible = !!probes.uinputAccessible;
  const inInputGroup = !!probes.inInputGroup;
  const systemd = resolveYdotooldSystemdFromProbes(probes);

  const missing = [];
  if (!ydotoolOk) missing.push("ydotool");
  if (!ydotooldOk && !socketOk) missing.push("ydotoold");
  if (!socketOk) missing.push("socket");
  if (!uinputAccessible) {
    if (!uinputDevice) missing.push("uinput");
    else if (!inInputGroup) missing.push("input-group");
    else missing.push("uinput-access");
  }
  // systemd is diagnostic; only flag when daemon is not otherwise live.
  if (!socketOk && systemd && systemd.applicable && systemd.busOk) {
    if (systemd.notFound) missing.push("systemd-unit");
    else if (systemd.failed) missing.push("systemd-failed");
    else if (!systemd.active) missing.push("systemd");
  }

  // Client can talk when ydotool + live socket exist (daemon already holds uinput).
  const clientReady = ydotoolOk && socketOk;
  let ready = "ok";
  if (clientReady) {
    ready = "ok";
  } else if (ydotoolOk || ydotooldOk || socketOk || uinputDevice || inInputGroup
    || (systemd && systemd.systemctl && (systemd.active || systemd.busOk === false || systemd.notFound))) {
    ready = "partial";
  } else {
    ready = "missing";
  }

  const socketLabel = socketOk
    ? ("socket: " + (socketPath ? socketPath.replace(/^.*\//, "…/") : "up"))
    : "ydotoold socket";

  const chips = [
    { id: "ydotool", label: "ydotool", ok: ydotoolOk },
    { id: "ydotoold", label: "ydotoold", ok: ydotooldOk || socketOk },
    { id: "socket", label: socketLabel, ok: socketOk },
    { id: "systemd", label: (systemd && systemd.label) || "systemd", ok: !!(systemd && systemd.ok) },
    { id: "uinput", label: uinputAccessible ? "uinput RW" : (uinputDevice ? "uinput (no access)" : "uinput"), ok: uinputAccessible },
    { id: "input-group", label: "input group", ok: inInputGroup }
  ];

  let summary = "";
  if (ready === "ok") {
    summary = "ydotool stack ready (client + ydotoold socket"
      + (uinputAccessible ? " + uinput" : "")
      + ")";
    if (systemd && systemd.ok) {
      summary += "; systemd active";
    } else if (systemd && systemd.failed) {
      summary += "; systemd unit failed (socket still live"
        + (systemd.lastExit && systemd.lastExit.summary
          ? ("; " + systemd.lastExit.summary)
          : "")
        + ")";
    } else if (systemd && systemd.applicable && systemd.busOk && !systemd.notFound && !systemd.active) {
      summary += "; systemd unit " + (systemd.activeState || "inactive") + " (socket still live)";
    }
  } else if (ready === "partial") {
    summary = "ydotool stack incomplete — missing " + missing.join(", ");
    if (systemd && systemd.failed && systemd.lastExit && systemd.lastExit.summary) {
      summary += "; " + systemd.lastExit.summary;
    }
  } else {
    summary = "ydotool stack missing (install ydotool, start ydotoold, grant uinput/input group)";
  }

  const hintParts = [];
  if (!ydotoolOk) {
    hintParts.push("Install ydotool (apt/dnf/pacman install ydotool).");
  }
  if (!socketOk) {
    if (systemd && systemd.failed && systemd.hint) {
      hintParts.push(systemd.hint);
      if (systemd.journalText) hintParts.push("Journal: " + systemd.journalText + ".");
      else if (systemd.summary) hintParts.push(systemd.summary + ".");
    } else if (systemd && systemd.hint) {
      hintParts.push(systemd.hint);
      if (systemd && systemd.summary && systemd.busOk) {
        hintParts.push(systemd.summary + ".");
      }
    } else {
      hintParts.push(
        "Start ydotoold (systemctl --user enable --now ydotoold, or run ydotoold). " +
        "Set YDOTOOL_SOCKET=$XDG_RUNTIME_DIR/.ydotool_socket if the daemon uses the runtime dir."
      );
      if (systemd && systemd.summary && systemd.busOk) {
        hintParts.push(systemd.summary + ".");
      }
    }
  } else if (systemd && systemd.failed) {
    hintParts.push(systemd.summary + (systemd.hint ? (" — " + systemd.hint) : ""));
  } else if (systemd && systemd.applicable && systemd.busOk && !systemd.ok && systemd.hint) {
    // Socket live but unit not active — keep a soft lifecycle note.
    hintParts.push(systemd.summary + (systemd.hint ? (" — " + systemd.hint) : ""));
  }
  if (!uinputAccessible) {
    if (!uinputDevice) {
      hintParts.push("Load uinput (modprobe uinput) so /dev/uinput exists.");
    } else if (!inInputGroup) {
      hintParts.push(
        "Add your user to the input group (usermod -aG input $USER) and install a udev rule " +
        "(KERNEL==\"uinput\", GROUP=\"input\", MODE=\"0660\"), then re-login."
      );
    } else {
      hintParts.push(
        "uinput exists but is not writable — check udev MODE/GROUP for /dev/uinput and re-login after group changes."
      );
    }
  }
  if (ready === "ok" && !uinputAccessible) {
    hintParts.push(
      "Socket is up (daemon running). If clicks/types fail later, verify /dev/uinput permissions for the ydotoold user."
    );
  }

  return {
    applicable: true,
    ready,
    ydotoolOk,
    ydotooldOk,
    socketOk,
    socketPath,
    uinputDevice,
    uinputAccessible,
    inInputGroup,
    systemd,
    missing,
    summary,
    hint: hintParts.filter(Boolean).join(" "),
    chips
  };
}

/**
 * One-line note for Settings / agent prompts from a ydotool stack summary.
 * @param {ReturnType<typeof summarizeYdotoolStack>|null|undefined} stack
 */
function formatYdotoolStackNote(stack) {
  if (!stack || !stack.applicable) return "";
  const base = String(stack.summary || "").trim();
  const extra = String(stack.hint || "").trim();
  if (!base) return extra;
  if (!extra || readyLooksOk(stack.ready)) return base;
  return base + ". " + extra;
}

/**
 * Whether a ydotool stack probe shows a live ydotoold socket.
 * @param {ReturnType<typeof summarizeYdotoolStack>|null|undefined} stack
 * @returns {boolean}
 */
function ydotoolStackSocketReady(stack) {
  return !!(stack && stack.applicable && stack.socketOk);
}

/**
 * Clamp a user/agent socket-wait budget (ms) for Settings / desktopAction.
 * Invalid / missing → default (unless `fallback` is provided).
 * @param {unknown} raw
 * @param {number|null|undefined} [fallback]
 * @returns {number}
 */
function normalizeYdotoolSocketWaitBudgetMs(raw, fallback = YDOTOOL_SOCKET_WAIT_DEFAULT_MS) {
  let n = Number(raw);
  if (!Number.isFinite(n)) {
    const fb = Number(fallback);
    n = Number.isFinite(fb) ? fb : YDOTOOL_SOCKET_WAIT_DEFAULT_MS;
  }
  return Math.max(
    YDOTOOL_SOCKET_WAIT_MIN_MS,
    Math.min(YDOTOOL_SOCKET_WAIT_MAX_MS, Math.floor(n))
  );
}

/**
 * Human label for the Settings slider / envInfo (e.g. "4.0s", "0s (skip wait)").
 * @param {unknown} rawMs
 * @returns {string}
 */
function formatYdotoolSocketWaitBudgetLabel(rawMs) {
  const ms = normalizeYdotoolSocketWaitBudgetMs(rawMs, 0);
  if (ms <= 0) return "0s (skip wait)";
  const sec = ms / 1000;
  const text = Number.isInteger(sec) ? String(sec) : sec.toFixed(1);
  return text + "s";
}

/**
 * Pick timeoutMs / socketWaitMs / waitMs / ydotoolSocketWaitMs from action opts.
 * Returns undefined when the caller did not supply a budget (use default).
 * @param {object|null|undefined} opts
 * @returns {number|undefined}
 */
function pickYdotoolSocketWaitTimeoutMs(opts) {
  const o = opts || {};
  const raw = o.timeoutMs != null
    ? o.timeoutMs
    : (o.socketWaitMs != null
      ? o.socketWaitMs
      : (o.waitMs != null
        ? o.waitMs
        : (o.ydotoolSocketWaitMs != null ? o.ydotoolSocketWaitMs : undefined)));
  if (raw === undefined || raw === null || raw === "") return undefined;
  return normalizeYdotoolSocketWaitBudgetMs(raw);
}

/**
 * Clamp a user/agent socket-wait poll interval (ms) for Settings / desktopAction.
 * Invalid / missing → default (unless `fallback` is provided).
 * @param {unknown} raw
 * @param {number|null|undefined} [fallback]
 * @returns {number}
 */
function normalizeYdotoolSocketWaitIntervalMs(raw, fallback = YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS) {
  let n = Number(raw);
  if (!Number.isFinite(n)) {
    const fb = Number(fallback);
    n = Number.isFinite(fb) ? fb : YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS;
  }
  return Math.max(
    YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS,
    Math.min(YDOTOOL_SOCKET_WAIT_INTERVAL_MAX_MS, Math.floor(n))
  );
}

/**
 * Human label for the Settings interval slider (e.g. "250ms", "1s").
 * @param {unknown} rawMs
 * @returns {string}
 */
function formatYdotoolSocketWaitIntervalLabel(rawMs) {
  const ms = normalizeYdotoolSocketWaitIntervalMs(rawMs);
  if (ms >= 1000 && ms % 1000 === 0) return String(ms / 1000) + "s";
  if (ms >= 1000) {
    const sec = ms / 1000;
    return (Number.isInteger(sec) ? String(sec) : sec.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")) + "s";
  }
  return String(ms) + "ms";
}

/**
 * Pick intervalMs / pollIntervalMs / socketWaitIntervalMs / ydotoolSocketWaitIntervalMs
 * from action opts. Returns undefined when the caller did not supply an interval.
 * @param {object|null|undefined} opts
 * @returns {number|undefined}
 */
function pickYdotoolSocketWaitIntervalMs(opts) {
  const o = opts || {};
  const raw = o.intervalMs != null
    ? o.intervalMs
    : (o.pollIntervalMs != null
      ? o.pollIntervalMs
      : (o.socketWaitIntervalMs != null
        ? o.socketWaitIntervalMs
        : (o.ydotoolSocketWaitIntervalMs != null ? o.ydotoolSocketWaitIntervalMs : undefined)));
  if (raw === undefined || raw === null || raw === "") return undefined;
  return normalizeYdotoolSocketWaitIntervalMs(raw);
}

/**
 * Clamp a user/agent socket-wait maxAttempts for Settings / desktopAction.
 * 0 = auto (derive from budget ÷ interval). Invalid / missing → default (0).
 * @param {unknown} raw
 * @param {number|null|undefined} [fallback]
 * @returns {number}
 */
function normalizeYdotoolSocketWaitMaxAttempts(raw, fallback = YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT) {
  let n = Number(raw);
  if (!Number.isFinite(n)) {
    const fb = Number(fallback);
    n = Number.isFinite(fb) ? fb : YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT;
  }
  return Math.max(
    YDOTOOL_SOCKET_WAIT_ATTEMPTS_MIN,
    Math.min(YDOTOOL_SOCKET_WAIT_MAX_ATTEMPTS, Math.floor(n))
  );
}

/**
 * Human label for the Settings maxAttempts slider (e.g. "auto", "20 attempts").
 * @param {unknown} raw
 * @returns {string}
 */
function formatYdotoolSocketWaitMaxAttemptsLabel(raw) {
  const n = normalizeYdotoolSocketWaitMaxAttempts(raw);
  if (n <= 0) return "auto";
  return n === 1 ? "1 attempt" : (String(n) + " attempts");
}

/**
 * Pick maxAttempts / socketWaitMaxAttempts / ydotoolSocketWaitMaxAttempts
 * from action opts. Returns undefined when the caller did not supply a cap
 * (use auto from budget ÷ interval). Explicit 0 also means auto.
 * @param {object|null|undefined} opts
 * @returns {number|undefined}
 */
function pickYdotoolSocketWaitMaxAttempts(opts) {
  const o = opts || {};
  const raw = o.maxAttempts != null
    ? o.maxAttempts
    : (o.socketWaitMaxAttempts != null
      ? o.socketWaitMaxAttempts
      : (o.ydotoolSocketWaitMaxAttempts != null ? o.ydotoolSocketWaitMaxAttempts : undefined));
  if (raw === undefined || raw === null || raw === "") return undefined;
  return normalizeYdotoolSocketWaitMaxAttempts(raw);
}

/**
 * True when opts already pick a socket-wait budget (explicit wins over Settings default).
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitYdotoolSocketWaitBudget(opts) {
  return pickYdotoolSocketWaitTimeoutMs(opts) !== undefined;
}

/**
 * True when opts already pick a socket-wait poll interval.
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitYdotoolSocketWaitInterval(opts) {
  return pickYdotoolSocketWaitIntervalMs(opts) !== undefined;
}

/**
 * True when opts already pick a socket-wait maxAttempts (incl. explicit 0 = auto).
 * @param {Record<string, unknown>|null|undefined} opts
 */
function hasExplicitYdotoolSocketWaitMaxAttempts(opts) {
  return pickYdotoolSocketWaitMaxAttempts(opts) !== undefined;
}

/**
 * Normalize a Settings / MCP sync payload for socket-wait budget + interval + maxAttempts.
 * Accepts a number (budget only) or an object with ydotoolSocketWait* / timeoutMs / intervalMs / maxAttempts aliases.
 * @param {unknown} raw
 * @returns {{ydotoolSocketWaitMs:number,ydotoolSocketWaitIntervalMs:number,ydotoolSocketWaitMaxAttempts:number}}
 */
function normalizeYdotoolSocketWaitPreference(raw) {
  if (typeof raw === "number" || typeof raw === "string") {
    return {
      ydotoolSocketWaitMs: normalizeYdotoolSocketWaitBudgetMs(raw),
      ydotoolSocketWaitIntervalMs: normalizeYdotoolSocketWaitIntervalMs(
        YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS
      ),
      ydotoolSocketWaitMaxAttempts: normalizeYdotoolSocketWaitMaxAttempts(
        YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT
      )
    };
  }
  const o = raw && typeof raw === "object" ? raw : {};
  const budgetRaw = o.ydotoolSocketWaitMs != null
    ? o.ydotoolSocketWaitMs
    : (o.timeoutMs != null
      ? o.timeoutMs
      : (o.socketWaitMs != null
        ? o.socketWaitMs
        : (o.waitMs != null
          ? o.waitMs
          : (o.budgetMs != null ? o.budgetMs : undefined))));
  const intervalRaw = o.ydotoolSocketWaitIntervalMs != null
    ? o.ydotoolSocketWaitIntervalMs
    : (o.intervalMs != null
      ? o.intervalMs
      : (o.pollIntervalMs != null
        ? o.pollIntervalMs
        : (o.socketWaitIntervalMs != null ? o.socketWaitIntervalMs : undefined)));
  const attemptsRaw = o.ydotoolSocketWaitMaxAttempts != null
    ? o.ydotoolSocketWaitMaxAttempts
    : (o.maxAttempts != null
      ? o.maxAttempts
      : (o.socketWaitMaxAttempts != null ? o.socketWaitMaxAttempts : undefined));
  return {
    ydotoolSocketWaitMs: normalizeYdotoolSocketWaitBudgetMs(
      budgetRaw,
      YDOTOOL_SOCKET_WAIT_DEFAULT_MS
    ),
    ydotoolSocketWaitIntervalMs: normalizeYdotoolSocketWaitIntervalMs(
      intervalRaw,
      YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS
    ),
    ydotoolSocketWaitMaxAttempts: normalizeYdotoolSocketWaitMaxAttempts(
      attemptsRaw,
      YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT
    )
  };
}

/**
 * Human one-line label for Settings / envInfo (e.g. "4s / 250ms / auto").
 * @param {unknown} raw
 * @returns {string}
 */
function formatYdotoolSocketWaitPreferenceLabel(raw) {
  const pref = normalizeYdotoolSocketWaitPreference(raw);
  return (
    formatYdotoolSocketWaitBudgetLabel(pref.ydotoolSocketWaitMs)
    + " / "
    + formatYdotoolSocketWaitIntervalLabel(pref.ydotoolSocketWaitIntervalMs)
    + " / "
    + formatYdotoolSocketWaitMaxAttemptsLabel(pref.ydotoolSocketWaitMaxAttempts)
  );
}

/**
 * Apply persisted Settings socket-wait defaults when restartYdotoold / enableYdotoold
 * omit budget / interval / maxAttempts aliases. Explicit action opts always win.
 * Returns a shallow copy.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {unknown} preference
 * @returns {Record<string, unknown>}
 */
function applyYdotoolSocketWaitDefaults(opts, preference) {
  const o = Object.assign({}, opts || {});
  const pref = normalizeYdotoolSocketWaitPreference(preference);
  if (!hasExplicitYdotoolSocketWaitBudget(o)) {
    o.socketWaitMs = pref.ydotoolSocketWaitMs;
  }
  if (!hasExplicitYdotoolSocketWaitInterval(o)) {
    o.intervalMs = pref.ydotoolSocketWaitIntervalMs;
  }
  if (!hasExplicitYdotoolSocketWaitMaxAttempts(o)) {
    o.maxAttempts = pref.ydotoolSocketWaitMaxAttempts;
  }
  return o;
}

/**
 * Normalize + summarize a Settings / MCP sync of live socket-wait preferences.
 * Used by main-process IPC so MCP desktop_action restart/enable share agent defaults.
 * @param {unknown} raw
 * @returns {{
 *   ok:true,
 *   ydotoolSocketWaitMs:number,
 *   ydotoolSocketWaitIntervalMs:number,
 *   ydotoolSocketWaitMaxAttempts:number,
 *   ydotoolSocketWaitDefaultMs:number,
 *   ydotoolSocketWaitIntervalDefaultMs:number,
 *   ydotoolSocketWaitAttemptsDefault:number,
 *   budgetLabel:string,
 *   intervalLabel:string,
 *   maxAttemptsLabel:string,
 *   label:string
 * }}
 */
function summarizeYdotoolSocketWaitPreference(raw) {
  const pref = normalizeYdotoolSocketWaitPreference(raw);
  return {
    ok: true,
    ydotoolSocketWaitMs: pref.ydotoolSocketWaitMs,
    ydotoolSocketWaitIntervalMs: pref.ydotoolSocketWaitIntervalMs,
    ydotoolSocketWaitMaxAttempts: pref.ydotoolSocketWaitMaxAttempts,
    ydotoolSocketWaitDefaultMs: YDOTOOL_SOCKET_WAIT_DEFAULT_MS,
    ydotoolSocketWaitIntervalDefaultMs: YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS,
    ydotoolSocketWaitAttemptsDefault: YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT,
    budgetLabel: formatYdotoolSocketWaitBudgetLabel(pref.ydotoolSocketWaitMs),
    intervalLabel: formatYdotoolSocketWaitIntervalLabel(pref.ydotoolSocketWaitIntervalMs),
    maxAttemptsLabel: formatYdotoolSocketWaitMaxAttemptsLabel(pref.ydotoolSocketWaitMaxAttempts),
    label: formatYdotoolSocketWaitPreferenceLabel(pref)
  };
}

/**
 * Build wait options from a Settings/agent budget (+ optional overrides).
 * Budget 0 → wait:false (probe once, skip retry loop).
 * When `extra` omits intervalMs / maxAttempts, also picks those aliases from `extra`.
 * @param {unknown} budgetMs
 * @param {{
 *   intervalMs?: number,
 *   pollIntervalMs?: number,
 *   socketWaitIntervalMs?: number,
 *   ydotoolSocketWaitIntervalMs?: number,
 *   maxAttempts?: number,
 *   socketWaitMaxAttempts?: number,
 *   ydotoolSocketWaitMaxAttempts?: number,
 *   wait?: boolean
 * }|null|undefined} [extra]
 */
function resolveYdotoolSocketWaitOptsFromBudget(budgetMs, extra = {}) {
  const timeoutMs = normalizeYdotoolSocketWaitBudgetMs(
    budgetMs,
    YDOTOOL_SOCKET_WAIT_DEFAULT_MS
  );
  const o = Object.assign({}, extra || {});
  const pickedInterval = pickYdotoolSocketWaitIntervalMs(o);
  if (pickedInterval != null) o.intervalMs = pickedInterval;
  const pickedAttempts = pickYdotoolSocketWaitMaxAttempts(o);
  // Only forward an explicit override (≥1). 0 / undefined → auto in resolve.
  if (pickedAttempts != null && pickedAttempts >= 1) o.maxAttempts = pickedAttempts;
  else delete o.maxAttempts;
  if (timeoutMs <= 0) {
    o.wait = false;
    o.timeoutMs = 0;
  } else {
    o.timeoutMs = timeoutMs;
    if (o.wait == null) o.wait = true;
  }
  return resolveYdotoolSocketWaitOptions(o);
}

/**
 * Clamp post-restart / post-enable socket wait options.
 * @param {{
 *   timeoutMs?: number,
 *   intervalMs?: number,
 *   maxAttempts?: number,
 *   wait?: boolean
 * }|null|undefined} [opts]
 */
function resolveYdotoolSocketWaitOptions(opts = {}) {
  const o = opts || {};
  const wait = o.wait !== false;
  let timeoutMs = Number(o.timeoutMs);
  let timeoutExplicit = false;
  if (!Number.isFinite(timeoutMs)) {
    timeoutMs = YDOTOOL_SOCKET_WAIT_DEFAULT_MS;
    timeoutExplicit = false;
  } else {
    timeoutExplicit = true;
    timeoutMs = Math.max(
      YDOTOOL_SOCKET_WAIT_MIN_MS,
      Math.min(YDOTOOL_SOCKET_WAIT_MAX_MS, Math.floor(timeoutMs))
    );
  }
  let intervalMs = Number(o.intervalMs);
  let intervalExplicit = false;
  if (!Number.isFinite(intervalMs)) {
    intervalMs = YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS;
    intervalExplicit = false;
  } else {
    intervalExplicit = true;
    intervalMs = Math.max(
      YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS,
      Math.min(YDOTOOL_SOCKET_WAIT_INTERVAL_MAX_MS, Math.floor(intervalMs))
    );
  }
  let maxAttempts = Number(o.maxAttempts);
  let maxAttemptsExplicit = false;
  if (!Number.isFinite(maxAttempts) || maxAttempts < 1) {
    maxAttempts = timeoutMs <= 0
      ? 1
      : Math.min(
        YDOTOOL_SOCKET_WAIT_MAX_ATTEMPTS,
        Math.max(1, Math.floor(timeoutMs / intervalMs) + 1)
      );
    maxAttemptsExplicit = false;
  } else {
    maxAttempts = Math.max(1, Math.min(YDOTOOL_SOCKET_WAIT_MAX_ATTEMPTS, Math.floor(maxAttempts)));
    maxAttemptsExplicit = true;
  }
  return {
    wait,
    timeoutMs,
    timeoutExplicit,
    intervalMs,
    intervalExplicit,
    maxAttempts,
    maxAttemptsExplicit
  };
}

/**
 * Append "; budget Ns" when the caller set a non-default socket-wait budget override.
 * Default 4000ms (even if explicitly passed) stays silent so Settings/agent lines
 * only mention intentional non-default budgets.
 * @param {string} summary
 * @param {number} timeoutMs
 * @param {boolean} timeoutExplicit
 * @returns {string}
 */
function appendYdotoolSocketWaitBudgetNote(summary, timeoutMs, timeoutExplicit) {
  const base = String(summary || "").trim();
  if (!base) return "";
  if (!timeoutExplicit) return base;
  const n = Math.floor(Number(timeoutMs));
  if (!Number.isFinite(n) || n < YDOTOOL_SOCKET_WAIT_MIN_MS) return base;
  if (n === YDOTOOL_SOCKET_WAIT_DEFAULT_MS) return base;
  if (/;\s*budget\s+[\d.]+s\b/i.test(base)) return base;
  const label = formatYdotoolSocketWaitBudgetLabel(n).replace(/\s*\(skip wait\)\s*$/i, "");
  return base + "; budget " + label;
}

/**
 * Append "; poll Nms" when the caller set a non-default poll-interval override.
 * Default 250ms (even if explicitly passed) stays silent so Settings/agent lines
 * only mention intentional non-default intervals.
 * @param {string} summary
 * @param {number} intervalMs
 * @param {boolean} intervalExplicit
 * @returns {string}
 */
function appendYdotoolSocketWaitIntervalNote(summary, intervalMs, intervalExplicit) {
  const base = String(summary || "").trim();
  if (!base) return "";
  if (!intervalExplicit) return base;
  const n = Math.max(0, Math.floor(Number(intervalMs) || 0));
  if (n < YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS) return base;
  if (n === YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS) return base;
  if (/;\s*poll\s+[\d.]+m?s\b/i.test(base)) return base;
  return base + "; poll " + formatYdotoolSocketWaitIntervalLabel(n);
}

/**
 * Append "; max N attempts" when the caller set an explicit maxAttempts override.
 * Auto-derived caps stay silent so Settings/agent lines only mention intentional overrides.
 * @param {string} summary
 * @param {number} maxAttempts
 * @param {boolean} maxAttemptsExplicit
 * @returns {string}
 */
function appendYdotoolSocketWaitMaxAttemptsNote(summary, maxAttempts, maxAttemptsExplicit) {
  const base = String(summary || "").trim();
  if (!base) return "";
  if (!maxAttemptsExplicit) return base;
  const n = Math.max(0, Math.floor(Number(maxAttempts) || 0));
  if (n < 1) return base;
  if (/;\s*max\s+\d+\s+attempts?\b/i.test(base)) return base;
  return base + "; max " + n + " attempt" + (n === 1 ? "" : "s");
}

/**
 * Normalize a post-restart / post-enable socket wait outcome for IPC / Settings / agent.
 * Pure helper — no timers / no Electron.
 * When `timeoutExplicit` is true and budget ≠ default, summaries append "; budget Ns".
 * When `intervalExplicit` is true and interval ≠ default, summaries append "; poll Nms".
 * When `maxAttemptsExplicit` is true, summaries append "; max N attempts".
 * Note order: budget → poll → maxAttempts.
 * @param {{
 *   waited?: boolean,
 *   ready?: boolean,
 *   attempts?: number,
 *   elapsedMs?: number,
 *   timedOut?: boolean,
 *   canceled?: boolean,
 *   socketPath?: string,
 *   timeoutMs?: number,
 *   timeoutExplicit?: boolean,
 *   intervalMs?: number,
 *   intervalExplicit?: boolean,
 *   maxAttempts?: number,
 *   maxAttemptsExplicit?: boolean,
 *   skipped?: boolean,
 *   reason?: string
 * }} [meta]
 */
function summarizeYdotoolSocketWait(meta = {}) {
  const m = meta || {};
  const waited = !!m.waited;
  const ready = !!m.ready;
  const skipped = !!m.skipped;
  const canceled = !!m.canceled;
  const attempts = Math.max(0, Math.floor(Number(m.attempts) || 0));
  let elapsedMs = Number(m.elapsedMs);
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) elapsedMs = 0;
  elapsedMs = Math.floor(elapsedMs);
  const socketPath = String(m.socketPath || "").trim();
  const timeoutMs = Number.isFinite(Number(m.timeoutMs))
    ? Math.max(0, Math.floor(Number(m.timeoutMs)))
    : YDOTOOL_SOCKET_WAIT_DEFAULT_MS;
  // Surface only intentional non-default budget overrides (default 4000ms stays silent).
  const timeoutExplicit = !!m.timeoutExplicit
    && timeoutMs !== YDOTOOL_SOCKET_WAIT_DEFAULT_MS;
  const intervalMs = Number.isFinite(Number(m.intervalMs))
    ? Math.max(0, Math.floor(Number(m.intervalMs)))
    : YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS;
  // Surface only intentional non-default poll overrides (default 250ms stays silent).
  const intervalExplicit = !!m.intervalExplicit
    && intervalMs >= YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS
    && intervalMs !== YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS;
  let maxAttempts = Number(m.maxAttempts);
  if (!Number.isFinite(maxAttempts) || maxAttempts < 0) maxAttempts = 0;
  maxAttempts = Math.floor(maxAttempts);
  const maxAttemptsExplicit = !!m.maxAttemptsExplicit && maxAttempts >= 1;
  const reason = String(m.reason || "").trim();
  const timedOut = m.timedOut != null
    ? !!m.timedOut
    : (!!waited && !ready && !canceled && !skipped && attempts > 0);

  let summary = "";
  let hint = "";
  if (skipped) {
    summary = "socket wait skipped"
      + (reason ? (" (" + reason + ")") : "");
    hint = reason || "Socket wait was not run.";
  } else if (canceled) {
    summary = "socket wait canceled after " + elapsedMs + "ms"
      + (attempts ? (" / " + attempts + " probe" + (attempts === 1 ? "" : "s")) : "");
    hint = "Stop canceled the ydotoold socket wait before the socket appeared.";
  } else if (ready && (!waited || attempts <= 1) && elapsedMs < Math.max(50, intervalMs)) {
    summary = "socket ready immediately"
      + (socketPath ? (" at " + socketPath.replace(/^.*\//, "…/")) : "");
    hint = "";
  } else if (ready) {
    summary = "socket ready after " + elapsedMs + "ms"
      + (attempts ? (" (" + attempts + " probe" + (attempts === 1 ? "" : "s") + ")") : "")
      + (socketPath ? ("; " + socketPath.replace(/^.*\//, "…/")) : "");
    hint = "";
  } else if (timedOut || waited) {
    summary = "socket not ready after " + elapsedMs + "ms"
      + (attempts ? (" (" + attempts + " probe" + (attempts === 1 ? "" : "s") + ")") : "");
    hint =
      "ydotoold socket still missing after waiting up to " + timeoutMs + "ms"
      + " — check systemctl --user status ydotoold and journalctl --user -u ydotoold -n 30 --no-pager.";
  } else {
    summary = "socket wait not started";
    hint = "";
  }

  if (!skipped) {
    summary = appendYdotoolSocketWaitBudgetNote(summary, timeoutMs, !!m.timeoutExplicit);
    summary = appendYdotoolSocketWaitIntervalNote(summary, intervalMs, !!m.intervalExplicit);
    summary = appendYdotoolSocketWaitMaxAttemptsNote(summary, maxAttempts, maxAttemptsExplicit);
  }

  return {
    waited,
    ready,
    skipped,
    canceled,
    timedOut: !!(timedOut && !ready && !canceled && !skipped),
    attempts,
    elapsedMs,
    timeoutMs,
    timeoutExplicit,
    intervalMs,
    intervalExplicit,
    maxAttempts,
    maxAttemptsExplicit,
    socketPath,
    reason,
    summary,
    hint
  };
}

/**
 * One-line note for restart/enable hints from a socket-wait summary.
 * @param {ReturnType<typeof summarizeYdotoolSocketWait>|null|undefined} wait
 * @returns {string}
 */
function formatYdotoolSocketWaitNote(wait) {
  if (!wait || typeof wait !== "object") return "";
  if (wait.skipped) return "";
  const base = String(wait.summary || "").trim();
  if (!base) return "";
  if (wait.ready) return base;
  const extra = String(wait.hint || "").trim();
  return extra ? (base + ". " + extra) : base;
}

/**
 * Poll a stack probe until the ydotoold socket is live or the wait budget expires.
 * Pure control-flow helper — inject probeFn (+ optional sleep / now / isCanceled) for tests.
 * @param {() => (object|Promise<object|null|undefined>)} probeFn
 * @param {{
 *   timeoutMs?: number,
 *   intervalMs?: number,
 *   maxAttempts?: number,
 *   wait?: boolean,
 *   sleep?: (ms:number) => (void|Promise<void>),
 *   now?: () => number,
 *   isCanceled?: () => boolean
 * }|null|undefined} [opts]
 * @returns {Promise<{
 *   stack: object|null,
 *   socketWait: ReturnType<typeof summarizeYdotoolSocketWait>
 * }>}
 */
async function waitForYdotoolSocketReady(probeFn, opts = {}) {
  const resolved = resolveYdotoolSocketWaitOptions(opts || {});
  const sleepFn = typeof (opts && opts.sleep) === "function"
    ? opts.sleep
    : (ms) => new Promise((r) => setTimeout(r, ms));
  const nowFn = typeof (opts && opts.now) === "function" ? opts.now : () => Date.now();
  const isCanceled = typeof (opts && opts.isCanceled) === "function"
    ? opts.isCanceled
    : () => false;
  const waitMeta = {
    timeoutMs: resolved.timeoutMs,
    timeoutExplicit: !!resolved.timeoutExplicit,
    intervalMs: resolved.intervalMs,
    intervalExplicit: !!resolved.intervalExplicit,
    maxAttempts: resolved.maxAttempts,
    maxAttemptsExplicit: !!resolved.maxAttemptsExplicit
  };

  if (!resolved.wait) {
    let stack = null;
    try {
      stack = await Promise.resolve(typeof probeFn === "function" ? probeFn() : null);
    } catch (_) {
      stack = null;
    }
    return {
      stack,
      socketWait: summarizeYdotoolSocketWait(Object.assign({}, waitMeta, {
        waited: false,
        ready: ydotoolStackSocketReady(stack),
        attempts: typeof probeFn === "function" ? 1 : 0,
        elapsedMs: 0,
        timedOut: false,
        skipped: true,
        reason: "wait-disabled",
        socketPath: stack && stack.socketPath ? stack.socketPath : ""
      }))
    };
  }

  const started = nowFn();
  let stack = null;
  let attempts = 0;

  while (attempts < resolved.maxAttempts) {
    if (isCanceled()) {
      return {
        stack,
        socketWait: summarizeYdotoolSocketWait(Object.assign({}, waitMeta, {
          waited: attempts > 0,
          ready: false,
          attempts,
          elapsedMs: Math.max(0, nowFn() - started),
          timedOut: false,
          canceled: true,
          socketPath: stack && stack.socketPath ? stack.socketPath : ""
        }))
      };
    }

    attempts += 1;
    try {
      stack = await Promise.resolve(probeFn());
    } catch (_) {
      stack = null;
    }
    if (ydotoolStackSocketReady(stack)) {
      return {
        stack,
        socketWait: summarizeYdotoolSocketWait(Object.assign({}, waitMeta, {
          waited: attempts > 1 || (nowFn() - started) >= Math.max(50, resolved.intervalMs),
          ready: true,
          attempts,
          elapsedMs: Math.max(0, nowFn() - started),
          timedOut: false,
          socketPath: stack.socketPath || ""
        }))
      };
    }
    if (isCanceled()) {
      return {
        stack,
        socketWait: summarizeYdotoolSocketWait(Object.assign({}, waitMeta, {
          waited: true,
          ready: false,
          attempts,
          elapsedMs: Math.max(0, nowFn() - started),
          timedOut: false,
          canceled: true,
          socketPath: stack && stack.socketPath ? stack.socketPath : ""
        }))
      };
    }

    const elapsed = Math.max(0, nowFn() - started);
    const budgetLeft = resolved.timeoutMs - elapsed;
    if (attempts >= resolved.maxAttempts || budgetLeft <= 0) break;
    const sleepMs = Math.min(resolved.intervalMs, budgetLeft);
    if (sleepMs > 0) await sleepFn(sleepMs);
  }

  return {
    stack,
    socketWait: summarizeYdotoolSocketWait(Object.assign({}, waitMeta, {
      waited: true,
      ready: false,
      attempts,
      elapsedMs: Math.max(0, nowFn() - started),
      timedOut: true,
      socketPath: stack && stack.socketPath ? stack.socketPath : ""
    }))
  };
}

/**
 * Whether Settings / agent may offer a systemd --user restart for ydotoold.
 * Requires systemctl + session bus + a known installed unit (not not-found).
 * @param {ReturnType<typeof summarizeYdotooldSystemdUnit>|null|undefined} systemd
 * @returns {boolean}
 */
function canRestartYdotooldSystemdUnit(systemd) {
  if (!systemd || typeof systemd !== "object") return false;
  if (!systemd.systemctl || systemd.busOk === false) return false;
  if (systemd.notFound) return false;
  const raw = String(systemd.unit || "").trim();
  if (!raw) return false;
  return !!resolveYdotooldSystemdRestartUnit(raw);
}

/**
 * Whether Settings / agent may offer `systemctl --user enable --now` for ydotoold.
 * Same base gates as restart, plus the unit is inactive and/or not enabled.
 * @param {ReturnType<typeof summarizeYdotooldSystemdUnit>|null|undefined} systemd
 * @returns {boolean}
 */
function canEnableNowYdotooldSystemdUnit(systemd) {
  if (!canRestartYdotooldSystemdUnit(systemd)) return false;
  if (systemd.active && systemd.enabled) return false;
  return true;
}

/**
 * Resolve a safe systemd unit name for ydotoold restart (candidates only).
 * Accepts a unit string, short name ("ydotoold"), or a systemd probe object.
 * @param {string|{unit?:string}|null|undefined} unitOrProbe
 * @returns {string} full unit name or ""
 */
function resolveYdotooldSystemdRestartUnit(unitOrProbe) {
  let raw = "";
  if (unitOrProbe && typeof unitOrProbe === "object") {
    raw = String(unitOrProbe.unit || "").trim();
  } else {
    raw = String(unitOrProbe || "").trim();
  }
  if (!raw) return YDOTOOLD_SYSTEMD_UNIT_CANDIDATES[0] || "";
  const lower = raw.toLowerCase();
  const withService = /\.service$/i.test(lower) ? lower : (lower + ".service");
  for (const cand of YDOTOOLD_SYSTEMD_UNIT_CANDIDATES) {
    if (cand.toLowerCase() === withService || cand.toLowerCase() === lower) return cand;
  }
  return "";
}

/**
 * Build `systemctl --user restart <unit>` argv / shell command for a whitelisted unit.
 * @param {string|{unit?:string}|null|undefined} unitOrProbe
 * @returns {{
 *   ok:boolean, unit:string, shortUnit:string, args:string[], command:string, error:string, hint:string
 * }}
 */
function buildYdotooldSystemdRestartCommand(unitOrProbe) {
  const unit = resolveYdotooldSystemdRestartUnit(unitOrProbe);
  if (!unit) {
    return {
      ok: false,
      unit: "",
      shortUnit: "",
      args: [],
      command: "",
      error: "YDOTOOLD_UNIT_UNKNOWN",
      hint:
        "Restart only supports " + YDOTOOLD_SYSTEMD_UNIT_CANDIDATES.join(" / ")
        + ". Pass the probed unit from envInfo.ydotoolStack.systemd.unit."
    };
  }
  const shortUnit = unit.replace(/\.service$/i, "") || "ydotoold";
  const args = ["--user", "restart", unit];
  return {
    ok: true,
    unit,
    shortUnit,
    args,
    command: "systemctl --user restart " + unit,
    error: "",
    hint: ""
  };
}

/**
 * Normalize ydotoold systemd restart outcomes for IPC / Settings / agent.
 * Pure helper — inject exec + probe results (no Electron / no dbus).
 * @param {{
 *   code?: number,
 *   stdout?: string,
 *   stderr?: string,
 *   canceled?: boolean,
 *   timedOut?: boolean,
 *   error?: string
 * }} [execResult]
 * @param {{
 *   platform?: string,
 *   linux?: boolean,
 *   confirm?: boolean,
 *   systemctl?: boolean,
 *   unit?: string,
 *   ydotoolStack?: object|null,
 *   socketWait?: object|null
 * }} [meta]
 */
function summarizeYdotooldSystemdRestartResult(execResult = {}, meta = {}) {
  const platform = String(meta.platform || "").trim().toLowerCase();
  const linux = meta.linux != null
    ? !!meta.linux
    : (platform === "linux" || platform === "android");
  const unitBuilt = buildYdotooldSystemdRestartCommand(meta.unit);
  const unit = unitBuilt.unit || resolveYdotooldSystemdRestartUnit(meta.unit) || "";
  const shortUnit = unitBuilt.shortUnit || (unit ? unit.replace(/\.service$/i, "") : "ydotoold");
  const socketWait = meta.socketWait && typeof meta.socketWait === "object"
    ? summarizeYdotoolSocketWait(meta.socketWait)
    : null;
  const base = {
    ok: false,
    type: "restartYdotoold",
    action: "restartYdotoold",
    unit,
    shortUnit,
    command: unitBuilt.command || "",
    code: Number.isFinite(Number(execResult.code)) ? Number(execResult.code) : 0,
    stdout: String(execResult.stdout || "").slice(0, 2000),
    stderr: String(execResult.stderr || "").slice(0, 2000),
    canceled: !!execResult.canceled,
    timedOut: !!execResult.timedOut,
    ydotoolStack: meta.ydotoolStack || null,
    socketWait,
    error: "",
    hint: ""
  };

  if (!linux) {
    return Object.assign(base, {
      error: "YDOTOOLD_RESTART_UNSUPPORTED",
      hint: "systemctl --user restart ydotoold is Linux-only (Wayland/uinput stack)."
    });
  }
  if (!meta.confirm) {
    return Object.assign(base, {
      error: "CONFIRM_REQUIRED",
      hint:
        "Restarting ydotoold requires an explicit confirm (Settings button or desktopAction confirm:true) "
        + "and Full Access."
    });
  }
  if (meta.systemctl === false) {
    return Object.assign(base, {
      error: "SYSTEMCTL_MISSING",
      hint: "systemctl not found — start ydotoold manually, or install systemd --user support."
    });
  }
  if (!unitBuilt.ok || !unit) {
    return Object.assign(base, {
      error: unitBuilt.error || "YDOTOOLD_UNIT_UNKNOWN",
      hint: unitBuilt.hint
        || ("No ydotoold systemd unit to restart (tried " + YDOTOOLD_SYSTEMD_UNIT_CANDIDATES.join(" / ") + ").")
    });
  }
  if (execResult.canceled) {
    return Object.assign(base, {
      error: "CANCELED",
      hint: "ydotoold restart was canceled before systemctl finished."
    });
  }
  if (execResult.timedOut) {
    return Object.assign(base, {
      error: "TIMEOUT",
      code: base.code || 124,
      hint: "systemctl --user restart " + shortUnit + " timed out — check systemctl --user status " + shortUnit + "."
    });
  }
  const explicitErr = String(execResult.error || "").trim();
  if (explicitErr && !/^(0|success)$/i.test(explicitErr)) {
    return Object.assign(base, {
      error: explicitErr,
      hint:
        "Restart failed — inspect with systemctl --user status " + shortUnit
        + " && journalctl --user -u " + shortUnit + " -n 30 --no-pager."
    });
  }
  const code = base.code;
  if (code && code !== 0) {
    const errLine = String(execResult.stderr || execResult.stdout || "").trim().split(/\r?\n/).filter(Boolean)[0] || "";
    return Object.assign(base, {
      error: errLine ? ("RESTART_FAILED: " + errLine) : ("RESTART_FAILED: exit " + code),
      hint:
        "systemctl --user restart " + shortUnit + " exited " + code
        + ". Check uinput permissions and: journalctl --user -u " + shortUnit + " -n 30 --no-pager."
    });
  }
  const stack = meta.ydotoolStack;
  const stackNote = stack && stack.summary ? (" Stack: " + stack.summary) : "";
  const waitNote = formatYdotoolSocketWaitNote(socketWait);
  const waitSuffix = waitNote ? (" Socket: " + waitNote + ".") : "";
  return Object.assign(base, {
    ok: true,
    error: "",
    hint: "Restarted systemd --user " + unit + "." + waitSuffix + stackNote
  });
}

/**
 * Build `systemctl --user enable --now <unit>` argv / shell command for a whitelisted unit.
 * @param {string|{unit?:string}|null|undefined} unitOrProbe
 * @returns {{
 *   ok:boolean, unit:string, shortUnit:string, args:string[], command:string, error:string, hint:string
 * }}
 */
function buildYdotooldSystemdEnableNowCommand(unitOrProbe) {
  const unit = resolveYdotooldSystemdRestartUnit(unitOrProbe);
  if (!unit) {
    return {
      ok: false,
      unit: "",
      shortUnit: "",
      args: [],
      command: "",
      error: "YDOTOOLD_UNIT_UNKNOWN",
      hint:
        "Enable --now only supports " + YDOTOOLD_SYSTEMD_UNIT_CANDIDATES.join(" / ")
        + ". Pass the probed unit from envInfo.ydotoolStack.systemd.unit."
    };
  }
  const shortUnit = unit.replace(/\.service$/i, "") || "ydotoold";
  const args = ["--user", "enable", "--now", unit];
  return {
    ok: true,
    unit,
    shortUnit,
    args,
    command: "systemctl --user enable --now " + unit,
    error: "",
    hint: ""
  };
}

/**
 * Normalize ydotoold systemd enable --now outcomes for IPC / Settings / agent.
 * Pure helper — inject exec + probe results (no Electron / no dbus).
 * @param {{
 *   code?: number,
 *   stdout?: string,
 *   stderr?: string,
 *   canceled?: boolean,
 *   timedOut?: boolean,
 *   error?: string
 * }} [execResult]
 * @param {{
 *   platform?: string,
 *   linux?: boolean,
 *   confirm?: boolean,
 *   systemctl?: boolean,
 *   unit?: string,
 *   ydotoolStack?: object|null,
 *   socketWait?: object|null
 * }} [meta]
 */
function summarizeYdotooldSystemdEnableNowResult(execResult = {}, meta = {}) {
  const platform = String(meta.platform || "").trim().toLowerCase();
  const linux = meta.linux != null
    ? !!meta.linux
    : (platform === "linux" || platform === "android");
  const unitBuilt = buildYdotooldSystemdEnableNowCommand(meta.unit);
  const unit = unitBuilt.unit || resolveYdotooldSystemdRestartUnit(meta.unit) || "";
  const shortUnit = unitBuilt.shortUnit || (unit ? unit.replace(/\.service$/i, "") : "ydotoold");
  const socketWait = meta.socketWait && typeof meta.socketWait === "object"
    ? summarizeYdotoolSocketWait(meta.socketWait)
    : null;
  const base = {
    ok: false,
    type: "enableYdotoold",
    action: "enableYdotoold",
    unit,
    shortUnit,
    command: unitBuilt.command || "",
    code: Number.isFinite(Number(execResult.code)) ? Number(execResult.code) : 0,
    stdout: String(execResult.stdout || "").slice(0, 2000),
    stderr: String(execResult.stderr || "").slice(0, 2000),
    canceled: !!execResult.canceled,
    timedOut: !!execResult.timedOut,
    ydotoolStack: meta.ydotoolStack || null,
    socketWait,
    error: "",
    hint: ""
  };

  if (!linux) {
    return Object.assign(base, {
      error: "YDOTOOLD_ENABLE_UNSUPPORTED",
      hint: "systemctl --user enable --now ydotoold is Linux-only (Wayland/uinput stack)."
    });
  }
  if (!meta.confirm) {
    return Object.assign(base, {
      error: "CONFIRM_REQUIRED",
      hint:
        "Enabling ydotoold requires an explicit confirm (Settings button or desktopAction confirm:true) "
        + "and Full Access."
    });
  }
  if (meta.systemctl === false) {
    return Object.assign(base, {
      error: "SYSTEMCTL_MISSING",
      hint: "systemctl not found — start ydotoold manually, or install systemd --user support."
    });
  }
  if (!unitBuilt.ok || !unit) {
    return Object.assign(base, {
      error: unitBuilt.error || "YDOTOOLD_UNIT_UNKNOWN",
      hint: unitBuilt.hint
        || ("No ydotoold systemd unit to enable (tried " + YDOTOOLD_SYSTEMD_UNIT_CANDIDATES.join(" / ") + ").")
    });
  }
  if (execResult.canceled) {
    return Object.assign(base, {
      error: "CANCELED",
      hint: "ydotoold enable --now was canceled before systemctl finished."
    });
  }
  if (execResult.timedOut) {
    return Object.assign(base, {
      error: "TIMEOUT",
      code: base.code || 124,
      hint: "systemctl --user enable --now " + shortUnit + " timed out — check systemctl --user status " + shortUnit + "."
    });
  }
  const explicitErr = String(execResult.error || "").trim();
  if (explicitErr && !/^(0|success)$/i.test(explicitErr)) {
    return Object.assign(base, {
      error: explicitErr,
      hint:
        "Enable --now failed — inspect with systemctl --user status " + shortUnit
        + " && journalctl --user -u " + shortUnit + " -n 30 --no-pager."
    });
  }
  const code = base.code;
  if (code && code !== 0) {
    const errLine = String(execResult.stderr || execResult.stdout || "").trim().split(/\r?\n/).filter(Boolean)[0] || "";
    return Object.assign(base, {
      error: errLine ? ("ENABLE_FAILED: " + errLine) : ("ENABLE_FAILED: exit " + code),
      hint:
        "systemctl --user enable --now " + shortUnit + " exited " + code
        + ". Check uinput permissions and: journalctl --user -u " + shortUnit + " -n 30 --no-pager."
    });
  }
  const stack = meta.ydotoolStack;
  const stackNote = stack && stack.summary ? (" Stack: " + stack.summary) : "";
  const waitNote = formatYdotoolSocketWaitNote(socketWait);
  const waitSuffix = waitNote ? (" Socket: " + waitNote + ".") : "";
  return Object.assign(base, {
    ok: true,
    error: "",
    hint: "Enabled and started systemd --user " + unit + "." + waitSuffix + stackNote
  });
}

/**
 * Hint for Linux coordinate UI via xdotool (X11 / XWayland) + Wayland wtype/ydotool fallbacks.
 */
function linuxDesktopUiHint() {
  return (
    "Linux mouse/keyboard desktopAction: prefer xdotool on X11/XWayland (DISPLAY) for moveMouse/click/typeText/hotkey. " +
    "On pure Wayland, typeText/hotkey use wtype (virtual keyboard, preferred) or ydotool (uinput; ydotoold); " +
    "moveMouse/click can use ydotool absolute mousemove + click (uinput permissions / ydotoold required). " +
    "Install xdotool and/or wtype/ydotool (apt/dnf/pacman). " +
    "Check envInfo.ydotoolStack (socket / systemd --user unit / uinput / input-group ready=ok|partial|missing) when ydotool fails; " +
    "when the unit is failed, ydotoolStack.systemd includes last-exit (Result/ExecMainStatus) + a short journalctl snippet. " +
    "Settings can restart ydotoold via systemctl --user restart (Full Access + confirm); agent: desktopAction restartYdotoold with confirm:true. " +
    "When the unit is inactive or not enabled, Settings can enable --now (Full Access + confirm); agent: desktopAction enableYdotoold with confirm:true. " +
    "After restart/enable, ORACLE waits briefly and re-probes for the ydotoold socket before declaring the stack ready. " +
    "clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx remain Windows UIA + macOS AX only."
  );
}

/**
 * @param {unknown} action
 * @returns {boolean}
 */
function isLinuxDesktopKeyboardAction(action) {
  const a = String(action || "").trim();
  return a === "typeText" || a === "hotkey";
}

/**
 * @param {unknown} action
 * @returns {boolean}
 */
function isLinuxDesktopMouseAction(action) {
  const a = String(action || "").trim().toLowerCase();
  return (
    a === "movemouse" ||
    a === "mousemove" ||
    a === "move" ||
    a === "click" ||
    a === "mouseclick" ||
    a === "doubleclick" ||
    a === "dblclick" ||
    a === "double" ||
    a === "rightclick" ||
    a === "contextclick" ||
    a === "middleclick" ||
    a === "midclick" ||
    a === "backclick" ||
    a === "x1click" ||
    a === "browserback" ||
    a === "sideclick" ||
    a === "forwardclick" ||
    a === "fwdclick" ||
    a === "x2click" ||
    a === "browserforward" ||
    a === "extraclick" ||
    a === "touchclick" ||
    a === "penclick" ||
    a === "stylusclick" ||
    a === "fingerclick" ||
    isDesktopMouseScrollAction(a) ||
    isDesktopMouseDragAction(a)
  );
}

/**
 * Whether a Wayland session/socket is available for wtype.
 * @param {{wayland?:boolean,waylandDisplay?:string}|null|undefined} display
 */
function linuxDesktopUiHasWayland(display) {
  const d = display || {};
  return !!(d.wayland || String(d.waylandDisplay || "").trim());
}

/**
 * Map a parsed hotkey key token to an xdotool keysym.
 * @param {unknown} key
 * @returns {string|null}
 */
function mapLinuxXdotoolKeyName(key) {
  const raw = String(key == null ? "" : key).trim();
  if (!raw) return null;
  const mapped = LINUX_XDOTOOL_KEY_NAMES[raw.toUpperCase()];
  if (mapped) return mapped;
  if (/^f\d{1,2}$/i.test(raw)) return raw.toUpperCase();
  if (raw.length === 1) return raw.toLowerCase();
  return null;
}

/**
 * Whether DISPLAY/X11 is available for xdotool (includes XWayland when DISPLAY is set).
 * @param {{x11?:boolean,display?:string,wayland?:boolean}|null|undefined} display
 */
function linuxDesktopUiHasDisplay(display) {
  const d = display || {};
  return !!(d.x11 || String(d.display || "").trim());
}

/**
 * Resolve whether Linux desktop UI can run.
 * Prefers xdotool when DISPLAY is set; falls back to wtype then ydotool for typeText/hotkey
 * on pure Wayland (or when xdotool is missing). Mouse can use ydotool absolute mousemove+click
 * when xdotool/DISPLAY is unavailable (uinput / ydotoold).
 * @param {{
 *   display?:ReturnType<typeof detectDisplayServer>,
 *   hasXdotool?:boolean,
 *   hasWtype?:boolean,
 *   hasYdotool?:boolean,
 *   action?:string,
 *   env?:NodeJS.ProcessEnv,
 *   platform?:string
 * }|null|undefined} [opts]
 */
function resolveLinuxDesktopUiSupport(opts = {}) {
  const o = opts || {};
  const display =
    o.display || detectDisplayServer(o.env || process.env, o.platform || "linux");
  const hasXdotool = !!o.hasXdotool;
  const hasWtype = !!o.hasWtype;
  const hasYdotool = !!o.hasYdotool;
  const hasDisplay = linuxDesktopUiHasDisplay(display);
  const hasWayland = linuxDesktopUiHasWayland(display);
  const action = String(o.action || "").trim();
  const mouseAction = isLinuxDesktopMouseAction(action);
  const keyboardAction = isLinuxDesktopKeyboardAction(action);
  const base = {
    wayland: !!display.wayland,
    x11: !!display.x11,
    display: display.display || "",
    waylandDisplay: display.waylandDisplay || "",
    hasXdotool,
    hasWtype,
    hasYdotool
  };

  if (hasDisplay && hasXdotool) {
    return Object.assign({ ok: true, code: 0, engine: "xdotool", keyboardOnly: false }, base);
  }

  // Mouse via ydotool when xdotool+DISPLAY unavailable (pure Wayland or missing xdotool).
  if (mouseAction && hasYdotool) {
    return Object.assign(
      {
        ok: true,
        code: 0,
        engine: "ydotool",
        keyboardOnly: false
      },
      base
    );
  }

  const canUseWtype = hasWtype && (hasWayland || !hasDisplay);
  const canUseYdotool = hasYdotool;

  // Probe / no action: prefer ydotool when available so envInfo reports full mouse+keyboard.
  if (!action && canUseYdotool) {
    return Object.assign(
      {
        ok: true,
        code: 0,
        engine: "ydotool",
        keyboardOnly: false
      },
      base
    );
  }

  // Keyboard path (wtype preferred for typing, then ydotool).
  if (!mouseAction && (keyboardAction || !action) && (canUseWtype || canUseYdotool)) {
    const engine = canUseWtype ? "wtype" : "ydotool";
    return Object.assign(
      {
        ok: true,
        code: 0,
        engine,
        keyboardOnly: engine !== "ydotool"
      },
      base
    );
  }

  if (mouseAction) {
    return Object.assign(
      {
        ok: false,
        code: hasDisplay ? "XDOTOOL_MISSING" : "LINUX_UI_NO_DISPLAY",
        error: hasDisplay
          ? "XDOTOOL_MISSING: install xdotool for X11/XWayland mouse, or ydotool (+ ydotoold) for Wayland/uinput mouse."
          : "LINUX_UI_NO_DISPLAY: moveMouse/click need xdotool + DISPLAY (X11/XWayland) or ydotool (+ ydotoold) on pure Wayland. " +
            "typeText/hotkey can use wtype or ydotool.",
        hint: linuxDesktopUiHint(),
        engine: hasYdotool ? "ydotool" : "xdotool",
        keyboardOnly: false
      },
      base
    );
  }

  if (!hasDisplay) {
    return Object.assign(
      {
        ok: false,
        code: "LINUX_UI_NO_DISPLAY",
        error:
          "LINUX_UI_NO_DISPLAY: no DISPLAY/X11 for xdotool. For typeText/hotkey on pure Wayland install wtype (preferred) or ydotool (+ ydotoold). " +
          "For moveMouse/click install ydotool (+ ydotoold) or use X11/XWayland + xdotool.",
        hint: linuxDesktopUiHint(),
        engine: "none",
        keyboardOnly: true
      },
      base
    );
  }

  // DISPLAY present but tools missing — keyboard may still use wtype/ydotool above.
  if (keyboardAction || !action) {
    return Object.assign(
      {
        ok: false,
        code: "LINUX_KB_MISSING",
        error:
          "LINUX_KB_MISSING: install xdotool for X11/XWayland, or wtype/ydotool for Wayland typeText/hotkey " +
          "(apt install xdotool wtype / ydotool).",
        hint: linuxDesktopUiHint(),
        engine: "none",
        keyboardOnly: true
      },
      base
    );
  }

  return Object.assign(
    {
      ok: false,
      code: "XDOTOOL_MISSING",
      error:
        "XDOTOOL_MISSING: install xdotool (apt install xdotool / dnf install xdotool / pacman -S xdotool) " +
        "or ydotool (+ ydotoold) for mouse without X11.",
      hint: linuxDesktopUiHint(),
      engine: "xdotool",
      keyboardOnly: false
    },
    base
  );
}

/**
 * Build xdotool mousemove / click shell command (button + click count).
 * @param {"moveMouse"|"click"|string} action
 * @param {unknown} x
 * @param {unknown} y
 * @param {string} [bin]
 * @param {{button?:unknown,clicks?:unknown}} [opts]
 */
function buildLinuxXdotoolMouseCommand(action, x, y, bin = "xdotool", opts = {}) {
  let tool = "xdotool";
  let clickOpts = opts || {};
  if (bin && typeof bin === "object") {
    clickOpts = bin;
  } else {
    tool = String(bin || "xdotool").trim() || "xdotool";
  }
  const xi = Math.max(0, Math.round(Number(x) || 0));
  const yi = Math.max(0, Math.round(Number(y) || 0));
  const resolved = resolveDesktopMouseClickOptions(action, clickOpts);
  let cmd = tool + " mousemove --sync " + xi + " " + yi;
  if (resolved.ok && resolved.type === "click") {
    const btn = linuxXdotoolBtnNumber(resolved.button);
    const n = resolved.clicks || 1;
    if (n > 1) cmd += " click --repeat " + n + " --delay 80 " + btn;
    else cmd += " click " + btn;
  }
  return cmd;
}

/**
 * Build ydotool absolute mousemove / multi-button click shell command.
 * Requires ydotoold + uinput permissions.
 * @param {"moveMouse"|"click"|string} action
 * @param {unknown} x
 * @param {unknown} y
 * @param {string} [bin]
 * @param {{button?:unknown,clicks?:unknown}} [opts]
 */
function buildLinuxYdotoolMouseCommand(action, x, y, bin = "ydotool", opts = {}) {
  let tool = "ydotool";
  let clickOpts = opts || {};
  if (bin && typeof bin === "object") {
    clickOpts = bin;
  } else {
    tool = String(bin || "ydotool").trim() || "ydotool";
  }
  const xi = Math.max(0, Math.round(Number(x) || 0));
  const yi = Math.max(0, Math.round(Number(y) || 0));
  const resolved = resolveDesktopMouseClickOptions(action, clickOpts);
  let cmd = tool + " mousemove --absolute -x " + xi + " -y " + yi;
  if (resolved.ok && resolved.type === "click") {
    const code = linuxYdotoolBtnCode(resolved.button);
    const n = resolved.clicks || 1;
    const codes = [];
    for (let i = 0; i < n; i += 1) codes.push(code);
    if (n > 1) cmd += " && " + tool + " click --next-delay 80 " + codes.join(" ");
    else cmd += " && " + tool + " click " + code;
  }
  return cmd;
}

/**
 * Build moveMouse/click/scroll/drag command for the selected Linux engine.
 * @param {"moveMouse"|"click"|"scroll"|"drag"|string} action
 * @param {unknown} x
 * @param {unknown} y
 * @param {"xdotool"|"ydotool"} engine
 * @param {string} [bin]
 * @param {{button?:unknown,clicks?:unknown,dx?:unknown,dy?:unknown,moveCursor?:boolean,toX?:unknown,toY?:unknown,steps?:unknown}} [opts]
 */
function buildLinuxDesktopMouseCommand(action, x, y, engine = "xdotool", bin, opts = {}) {
  const eng = String(engine || "xdotool").trim() || "xdotool";
  const tool = String(bin || eng).trim() || eng;
  const clickOpts = opts || {};
  if (isDesktopMouseScrollAction(action)) {
    const dx = clickOpts.dx != null ? clickOpts.dx : 0;
    const dy = clickOpts.dy != null ? clickOpts.dy : 0;
    const scrollOpts = { moveCursor: !!clickOpts.moveCursor };
    if (eng === "ydotool") {
      return {
        command: buildLinuxYdotoolScrollCommand(x, y, dx, dy, tool, scrollOpts),
        engine: "ydotool"
      };
    }
    return {
      command: buildLinuxXdotoolScrollCommand(x, y, dx, dy, tool, scrollOpts),
      engine: "xdotool"
    };
  }
  if (isDesktopMouseDragAction(action)) {
    const toX = clickOpts.toX != null ? clickOpts.toX : clickOpts.endX != null ? clickOpts.endX : clickOpts.x2;
    const toY = clickOpts.toY != null ? clickOpts.toY : clickOpts.endY != null ? clickOpts.endY : clickOpts.y2;
    const dragOpts = { button: clickOpts.button, steps: clickOpts.steps };
    if (eng === "ydotool") {
      return {
        command: buildLinuxYdotoolDragCommand(x, y, toX, toY, tool, dragOpts),
        engine: "ydotool"
      };
    }
    return {
      command: buildLinuxXdotoolDragCommand(x, y, toX, toY, tool, dragOpts),
      engine: "xdotool"
    };
  }
  if (eng === "ydotool") {
    return { command: buildLinuxYdotoolMouseCommand(action, x, y, tool, clickOpts), engine: "ydotool" };
  }
  return { command: buildLinuxXdotoolMouseCommand(action, x, y, tool, clickOpts), engine: "xdotool" };
}

/**
 * Build xdotool type (+ Return for newlines) shell command. Caps at 4000 chars.
 * @param {unknown} text
 * @param {string} [bin]
 * @param {unknown} [delayMs] per-key delay (factory 12ms)
 */
function buildLinuxXdotoolTypeCommand(text, bin = "xdotool", delayMs) {
  const tool = String(bin || "xdotool").trim() || "xdotool";
  const delay = normalizeDesktopTypeTextDelay(
    delayMs == null || delayMs === "" ? DESKTOP_TYPE_TEXT_DELAY_DEFAULT : delayMs
  );
  const t = String(text == null ? "" : text).slice(0, 4000);
  const parts = t.split(/\r\n|\n|\r/);
  const cmds = [];
  for (let i = 0; i < parts.length; i += 1) {
    if (parts[i]) {
      cmds.push(
        tool + " type --clearmodifiers --delay " + delay + " -- " + JSON.stringify(parts[i])
      );
    }
    if (i < parts.length - 1) {
      cmds.push(tool + " key --clearmodifiers Return");
    }
  }
  if (!cmds.length) {
    return tool + " type --clearmodifiers --delay " + delay + " -- " + JSON.stringify("");
  }
  return cmds.join(" && ");
}

/**
 * Build xdotool key chord from Windows/mac-style hotkey strings.
 * holdMs 0 → `key` tap. holdMs > 0 → keydown → sleep → keyup.
 * times > 1 → repeat the full press with an inter-press gap between taps.
 * @param {unknown} keys
 * @param {string} [bin]
 * @param {unknown} [holdMs]
 * @param {unknown} [times]
 * @param {unknown} [gapMs]
 * @returns {{command:string,parsed:object,hold:number,times:number,gap:number}|{error:string,parsed?:object,command:string,hold?:number,times?:number,gap?:number}}
 */
function buildLinuxXdotoolHotkeyCommand(keys, bin = "xdotool", holdMs, times, gapMs) {
  const tool = String(bin || "xdotool").trim() || "xdotool";
  const parsed = parseDesktopHotkeyKeys(keys);
  if (parsed.error) {
    return {
      error: parsed.error,
      parsed,
      command: "",
      hold: 0,
      times: 1,
      gap: DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT
    };
  }
  const hold = normalizeDesktopHotkeyHoldMs(
    holdMs == null || holdMs === "" ? DESKTOP_HOTKEY_HOLD_MS_DEFAULT : holdMs
  );
  const pressTimes = normalizeDesktopHotkeyTimes(
    times == null || times === "" ? DESKTOP_HOTKEY_TIMES_DEFAULT : times
  );
  const gap = normalizeDesktopHotkeyTimesGapMs(
    gapMs == null || gapMs === "" ? DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT : gapMs
  );
  const chord = [];
  if (parsed.modifiers.control) chord.push("ctrl");
  if (parsed.modifiers.option) chord.push("alt");
  if (parsed.modifiers.shift) chord.push("shift");
  if (parsed.modifiers.command) chord.push("super");
  const keyName = mapLinuxXdotoolKeyName(parsed.key);
  if (!keyName) return { error: "BAD_KEYS", parsed, command: "", hold, times: pressTimes, gap };
  chord.push(keyName);
  const chordStr = chord.join("+");
  let once;
  if (hold <= 0) {
    once = tool + " key --clearmodifiers " + chordStr;
  } else {
    const sec = formatDesktopHotkeyHoldSleepSeconds(hold);
    once =
      tool +
      " keydown --clearmodifiers " +
      chordStr +
      " && sleep " +
      sec +
      " && " +
      tool +
      " keyup --clearmodifiers " +
      chordStr;
  }
  return {
    command: expandShellCommandTimes(once, pressTimes, gap),
    parsed,
    hold: hold <= 0 ? 0 : hold,
    times: pressTimes,
    gap
  };
}

/**
 * Map a parsed hotkey key token to a wtype key name.
 * @param {unknown} key
 * @returns {string|null}
 */
function mapLinuxWtypeKeyName(key) {
  const raw = String(key == null ? "" : key).trim();
  if (!raw) return null;
  const mapped = LINUX_WTYPE_KEY_NAMES[raw.toUpperCase()];
  if (mapped) return mapped;
  if (/^f\d{1,2}$/i.test(raw)) return raw.toUpperCase();
  if (raw.length === 1) return raw.toLowerCase();
  return null;
}

/**
 * Map a parsed hotkey key token to a Linux keycode for ydotool.
 * @param {unknown} key
 * @returns {number|null}
 */
function mapLinuxYdotoolKeyCode(key) {
  const raw = String(key == null ? "" : key).trim();
  if (!raw) return null;
  const special = LINUX_YDOTOOL_KEY_CODES[raw.toUpperCase()];
  if (special != null) return special;
  if (/^f\d{1,2}$/i.test(raw)) {
    const n = Number(raw.slice(1));
    if (n >= 1 && n <= 10) return 58 + n; // F1=59
    if (n === 11) return 87;
    if (n === 12) return 88;
    return null;
  }
  if (raw.length === 1) {
    const code = LINUX_YDOTOOL_LETTER_CODES[raw.toLowerCase()];
    return code != null ? code : null;
  }
  return null;
}

/**
 * Build wtype type (+ Return for newlines) shell command. Caps at 4000 chars.
 * @param {unknown} text
 * @param {string} [bin]
 * @param {unknown} [delayMs] per-key delay via wtype -d (factory 12ms)
 */
function buildLinuxWtypeTypeCommand(text, bin = "wtype", delayMs) {
  const tool = String(bin || "wtype").trim() || "wtype";
  const delay = normalizeDesktopTypeTextDelay(
    delayMs == null || delayMs === "" ? DESKTOP_TYPE_TEXT_DELAY_DEFAULT : delayMs
  );
  const delayFlag = delay > 0 ? "-d " + delay + " " : "";
  const t = String(text == null ? "" : text).slice(0, 4000);
  const parts = t.split(/\r\n|\n|\r/);
  const cmds = [];
  for (let i = 0; i < parts.length; i += 1) {
    if (parts[i]) {
      cmds.push(tool + " " + delayFlag + "-- " + JSON.stringify(parts[i]));
    }
    if (i < parts.length - 1) {
      cmds.push(tool + " -k Return");
    }
  }
  if (!cmds.length) {
    return tool + " " + delayFlag + "-- " + JSON.stringify("");
  }
  return cmds.join(" && ");
}

/**
 * Build wtype hotkey (-M/-m modifiers + -k key).
 * holdMs 0 → `-k` tap. holdMs > 0 → `-P` press → sleep → `-p` release.
 * times > 1 → repeat the full press with an inter-press gap between taps.
 * @param {unknown} keys
 * @param {string} [bin]
 * @param {unknown} [holdMs]
 * @param {unknown} [times]
 * @param {unknown} [gapMs]
 * @returns {{command:string,parsed:object,hold:number,times:number,gap:number}|{error:string,parsed?:object,command:string,hold?:number,times?:number,gap?:number}}
 */
function buildLinuxWtypeHotkeyCommand(keys, bin = "wtype", holdMs, times, gapMs) {
  const tool = String(bin || "wtype").trim() || "wtype";
  const parsed = parseDesktopHotkeyKeys(keys);
  if (parsed.error) {
    return {
      error: parsed.error,
      parsed,
      command: "",
      hold: 0,
      times: 1,
      gap: DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT
    };
  }
  const hold = normalizeDesktopHotkeyHoldMs(
    holdMs == null || holdMs === "" ? DESKTOP_HOTKEY_HOLD_MS_DEFAULT : holdMs
  );
  const pressTimes = normalizeDesktopHotkeyTimes(
    times == null || times === "" ? DESKTOP_HOTKEY_TIMES_DEFAULT : times
  );
  const gap = normalizeDesktopHotkeyTimesGapMs(
    gapMs == null || gapMs === "" ? DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT : gapMs
  );
  const keyName = mapLinuxWtypeKeyName(parsed.key);
  if (!keyName) return { error: "BAD_KEYS", parsed, command: "", hold, times: pressTimes, gap };
  const mods = [];
  if (parsed.modifiers.control) mods.push("ctrl");
  if (parsed.modifiers.option) mods.push("alt");
  if (parsed.modifiers.shift) mods.push("shift");
  if (parsed.modifiers.command) mods.push("logo");
  let once;
  if (hold <= 0) {
    const parts = [];
    for (let i = 0; i < mods.length; i += 1) parts.push("-M " + mods[i]);
    parts.push("-k " + keyName);
    for (let i = mods.length - 1; i >= 0; i -= 1) parts.push("-m " + mods[i]);
    once = tool + " " + parts.join(" ");
  } else {
    const down = [];
    for (let i = 0; i < mods.length; i += 1) down.push("-M " + mods[i]);
    down.push("-P " + keyName);
    const up = ["-p " + keyName];
    for (let i = mods.length - 1; i >= 0; i -= 1) up.push("-m " + mods[i]);
    const sec = formatDesktopHotkeyHoldSleepSeconds(hold);
    once = tool + " " + down.join(" ") + " && sleep " + sec + " && " + tool + " " + up.join(" ");
  }
  return {
    command: expandShellCommandTimes(once, pressTimes, gap),
    parsed,
    hold: hold <= 0 ? 0 : hold,
    times: pressTimes,
    gap
  };
}

/**
 * Build ydotool type (+ Return keycodes for newlines) shell command. Caps at 4000 chars.
 * @param {unknown} text
 * @param {string} [bin]
 * @param {unknown} [delayMs] per-key delay via --key-delay (factory 12ms)
 */
function buildLinuxYdotoolTypeCommand(text, bin = "ydotool", delayMs) {
  const tool = String(bin || "ydotool").trim() || "ydotool";
  const delay = normalizeDesktopTypeTextDelay(
    delayMs == null || delayMs === "" ? DESKTOP_TYPE_TEXT_DELAY_DEFAULT : delayMs
  );
  const delayFlag = "--key-delay " + delay + " ";
  const t = String(text == null ? "" : text).slice(0, 4000);
  const parts = t.split(/\r\n|\n|\r/);
  const cmds = [];
  for (let i = 0; i < parts.length; i += 1) {
    if (parts[i]) {
      cmds.push(tool + " type " + delayFlag + "-- " + JSON.stringify(parts[i]));
    }
    if (i < parts.length - 1) {
      cmds.push(tool + " key 28:1 28:0");
    }
  }
  if (!cmds.length) {
    return tool + " type " + delayFlag + "-- " + JSON.stringify("");
  }
  return cmds.join(" && ");
}

/**
 * Build ydotool hotkey as keycode:1 / keycode:0 sequence.
 * holdMs 0 → single key chord. holdMs > 0 → downs → sleep → ups.
 * times > 1 → repeat the full press with an inter-press gap between taps.
 * @param {unknown} keys
 * @param {string} [bin]
 * @param {unknown} [holdMs]
 * @param {unknown} [times]
 * @param {unknown} [gapMs]
 * @returns {{command:string,parsed:object,hold:number,times:number,gap:number}|{error:string,parsed?:object,command:string,hold?:number,times?:number,gap?:number}}
 */
function buildLinuxYdotoolHotkeyCommand(keys, bin = "ydotool", holdMs, times, gapMs) {
  const tool = String(bin || "ydotool").trim() || "ydotool";
  const parsed = parseDesktopHotkeyKeys(keys);
  if (parsed.error) {
    return {
      error: parsed.error,
      parsed,
      command: "",
      hold: 0,
      times: 1,
      gap: DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT
    };
  }
  const hold = normalizeDesktopHotkeyHoldMs(
    holdMs == null || holdMs === "" ? DESKTOP_HOTKEY_HOLD_MS_DEFAULT : holdMs
  );
  const pressTimes = normalizeDesktopHotkeyTimes(
    times == null || times === "" ? DESKTOP_HOTKEY_TIMES_DEFAULT : times
  );
  const gap = normalizeDesktopHotkeyTimesGapMs(
    gapMs == null || gapMs === "" ? DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT : gapMs
  );
  const keyCode = mapLinuxYdotoolKeyCode(parsed.key);
  if (keyCode == null) return { error: "BAD_KEYS", parsed, command: "", hold, times: pressTimes, gap };
  const modCodes = [];
  if (parsed.modifiers.control) modCodes.push(29); // KEY_LEFTCTRL
  if (parsed.modifiers.option) modCodes.push(56); // KEY_LEFTALT
  if (parsed.modifiers.shift) modCodes.push(42); // KEY_LEFTSHIFT
  if (parsed.modifiers.command) modCodes.push(125); // KEY_LEFTMETA
  const downs = [];
  for (let i = 0; i < modCodes.length; i += 1) downs.push(modCodes[i] + ":1");
  downs.push(keyCode + ":1");
  const ups = [keyCode + ":0"];
  for (let i = modCodes.length - 1; i >= 0; i -= 1) ups.push(modCodes[i] + ":0");
  let once;
  if (hold <= 0) {
    once = tool + " key " + downs.concat(ups).join(" ");
  } else {
    const sec = formatDesktopHotkeyHoldSleepSeconds(hold);
    once =
      tool +
      " key " +
      downs.join(" ") +
      " && sleep " +
      sec +
      " && " +
      tool +
      " key " +
      ups.join(" ");
  }
  return {
    command: expandShellCommandTimes(once, pressTimes, gap),
    parsed,
    hold: hold <= 0 ? 0 : hold,
    times: pressTimes,
    gap
  };
}

/**
 * Build type/hotkey command for the selected Linux engine.
 * @param {"typeText"|"hotkey"} action
 * @param {{text?:unknown,keys?:unknown,hold?:unknown,holdMs?:unknown}} opts
 * @param {"xdotool"|"wtype"|"ydotool"} engine
 * @param {string} [bin]
 */
function buildLinuxDesktopKeyboardCommand(action, opts = {}, engine = "xdotool", bin) {
  const eng = String(engine || "xdotool").trim() || "xdotool";
  const tool = String(bin || eng).trim() || eng;
  if (action === "typeText") {
    const text = opts && opts.text;
    const delay = resolveDesktopTypeTextDelay(opts);
    if (eng === "wtype") {
      return { command: buildLinuxWtypeTypeCommand(text, tool, delay), engine: eng, delay };
    }
    if (eng === "ydotool") {
      return { command: buildLinuxYdotoolTypeCommand(text, tool, delay), engine: eng, delay };
    }
    return { command: buildLinuxXdotoolTypeCommand(text, tool, delay), engine: "xdotool", delay };
  }
  if (action === "hotkey") {
    const keys = opts && opts.keys;
    const hold = resolveDesktopHotkeyHoldMs(opts);
    const times = resolveDesktopHotkeyTimes(opts);
    const gap = resolveDesktopHotkeyTimesGapMs(opts);
    let built;
    if (eng === "wtype") built = buildLinuxWtypeHotkeyCommand(keys, tool, hold, times, gap);
    else if (eng === "ydotool") built = buildLinuxYdotoolHotkeyCommand(keys, tool, hold, times, gap);
    else built = buildLinuxXdotoolHotkeyCommand(keys, tool, hold, times, gap);
    return Object.assign(
      { engine: eng === "wtype" || eng === "ydotool" ? eng : "xdotool", hold, times, gap },
      built
    );
  }
  return { error: "BAD_ACTION", command: "", engine: eng };
}

/**
 * @param {unknown} message
 */
function isLinuxXdotoolMissingMessage(message) {
  const m = String(message || "");
  return /xdotool.*(not found|No such file)|ENOENT|command not found/i.test(m);
}

/**
 * @param {unknown} message
 */
function isLinuxWtypeMissingMessage(message) {
  const m = String(message || "");
  return /\bwtype\b.*(not found|No such file)|ENOENT|command not found/i.test(m);
}

/**
 * @param {unknown} message
 */
function isLinuxYdotoolMissingMessage(message) {
  const m = String(message || "");
  return /\bydotool\b.*(not found|No such file)|ENOENT|command not found|ydotoold|cannot connect/i.test(m);
}

/**
 * Shape trackedExec result for Linux desktop UI actions (xdotool / wtype / ydotool).
 * @param {{code?:number,stdout?:string,stderr?:string,timedOut?:boolean,canceled?:boolean}|null|undefined} result
 * @param {Record<string, unknown>} [meta]
 */
function summarizeLinuxDesktopUiResult(result, meta = {}) {
  const r = result || {};
  const engine = String((meta && meta.engine) || "xdotool");
  const base = Object.assign({ engine }, meta || {});
  if (r.canceled) {
    return Object.assign(base, {
      ok: false,
      canceled: true,
      timedOut: false,
      code: "CANCELED",
      error: "CANCELED: Linux desktop UI aborted"
    });
  }
  if (r.timedOut || r.code === 124) {
    return Object.assign(base, {
      ok: false,
      canceled: false,
      timedOut: true,
      code: "TIMEOUT",
      error: "TIMEOUT: Linux desktop UI timed out"
    });
  }
  const errText = String(r.stderr || r.stdout || "").trim();
  if (r.code && r.code !== 0) {
    if (
      engine === "xdotool" &&
      (isLinuxXdotoolMissingMessage(errText) || isLinuxXdotoolMissingMessage(r.stderr))
    ) {
      return Object.assign(base, {
        ok: false,
        code: "XDOTOOL_MISSING",
        error:
          "XDOTOOL_MISSING: install xdotool (apt install xdotool / dnf install xdotool / pacman -S xdotool)." +
          (errText ? " | detail: " + errText.slice(0, 400) : ""),
        hint: linuxDesktopUiHint(),
        stderr: String(r.stderr || "").slice(0, 2000)
      });
    }
    if (
      engine === "wtype" &&
      (isLinuxWtypeMissingMessage(errText) || isLinuxWtypeMissingMessage(r.stderr))
    ) {
      return Object.assign(base, {
        ok: false,
        code: "WTYPE_MISSING",
        error:
          "WTYPE_MISSING: install wtype for Wayland typing (apt install wtype / pacman -S wtype)." +
          (errText ? " | detail: " + errText.slice(0, 400) : ""),
        hint: linuxDesktopUiHint(),
        stderr: String(r.stderr || "").slice(0, 2000)
      });
    }
    if (
      engine === "ydotool" &&
      (isLinuxYdotoolMissingMessage(errText) || isLinuxYdotoolMissingMessage(r.stderr))
    ) {
      const stackNote = formatYdotoolStackNote(meta && meta.ydotoolStack);
      return Object.assign(base, {
        ok: false,
        code: "YDOTOOL_MISSING",
        error:
          "YDOTOOL_MISSING: install ydotool and start ydotoold (uinput permissions required)." +
          (errText ? " | detail: " + errText.slice(0, 400) : "") +
          (stackNote ? " | stack: " + stackNote.slice(0, 240) : ""),
        hint: linuxDesktopUiHint(),
        stderr: String(r.stderr || "").slice(0, 2000),
        ydotoolStack: (meta && meta.ydotoolStack) || null
      });
    }
    return Object.assign(base, {
      ok: false,
      code: "LINUX_UI_FAILED",
      error: errText || "LINUX_UI_FAILED: " + engine + " exited " + r.code,
      stderr: String(r.stderr || "").slice(0, 2000)
    });
  }
  return Object.assign(base, { ok: true, code: 0 });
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
      hint:
        "Mouse/keyboard desktopAction uses SendKeys + UI Automation. clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx target controls by role+title (UIA Value/Toggle/SelectionItem). menuAx walks MenuBar paths via ExpandCollapse. No Accessibility TCC pane.",
      settingsUrl: "",
      canOpenSettings: false,
      platform: display.platform
    };
  }
  if (display.platform === "linux" || display.platform === "android") {
    return {
      kind: "linux-desktop-ui",
      title: "Linux desktop UI (xdotool / wtype / ydotool)",
      hint: linuxDesktopUiHint(),
      settingsUrl: "",
      canOpenSettings: false,
      platform: display.platform
    };
  }
  return {
    kind: "none",
    title: "Accessibility permissions",
    hint:
      "Mouse/keyboard desktopAction: Windows (UIA + SendKeys), macOS (Accessibility + AX), Linux (xdotool on X11/XWayland; wtype/ydotool on pure Wayland — ydotool also moveMouse/click). clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx are Windows UIA + macOS AX only.",
    settingsUrl: "",
    canOpenSettings: false,
    platform: display.platform
  };
}

/**
 * Shape DESKTOP_UI_UNSUPPORTED for platforms without mouse/keyboard automation.
 * Darwin stub keeps Accessibility URL if osascript path is unavailable.
 * Linux normally uses xdotool; this remains a last-resort unsupported shape.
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
      hint: "Grant Accessibility via openAccessibilitySettings, relaunch, then retry moveMouse/click/clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx(path)/typeText/hotkey."
    };
  }
  if (plat === "linux" || plat === "android") {
    return {
      ok: false,
      error:
        "DESKTOP_UI_UNSUPPORTED: Linux mouse needs xdotool + DISPLAY (X11/XWayland) or ydotool (+ ydotoold); typeText/hotkey can use wtype/ydotool on Wayland. " +
        linuxDesktopUiHint(),
      code: "DESKTOP_UI_UNSUPPORTED",
      hint: linuxDesktopUiHint()
    };
  }
  return {
    ok: false,
    error:
      "DESKTOP_UI_UNSUPPORTED: mouse/keyboard automation is Windows/macOS/Linux(xdotool|wtype|ydotool). Windows UIA + macOS AX: clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx nested path. Use openPath, openUrl, wait, or screenshot on " +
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
 * Resolve which display a screenshot should capture.
 * Reuses mouse display targeting (displayId / displayIndex / displayName / primary /
 * internal / external / rotation). When not targeted, defaults to the primary (or first) display.
 * @param {Record<string, unknown>|null|undefined} opts
 * @param {{ok?:boolean,displays?:Array<object>}|null|undefined} bounds
 * @returns {{ok:true,targeted:boolean,display:object|null,displayIndex:number|null,displayLabel:string,displayId:unknown,primary:boolean}|{ok:false,code:string,error:string,targeted:boolean,display:null,displayIndex:null,displayLabel:string,displayId:null,primary:boolean}}
 */
function resolveScreenshotDisplayTarget(opts, bounds) {
  const resolved = resolveDesktopMouseDisplayTarget(opts, bounds);
  if (!resolved.ok) {
    return {
      ok: false,
      code: resolved.code || "UNKNOWN_DISPLAY",
      error: resolved.error || "UNKNOWN_DISPLAY",
      targeted: true,
      display: null,
      displayIndex: null,
      displayLabel: "",
      displayId: null,
      primary: false
    };
  }
  const list =
    bounds && bounds.ok !== false && Array.isArray(bounds.displays) ? bounds.displays : [];
  if (resolved.targeted && resolved.display) {
    const d = resolved.display;
    // Prefer raw monitor name/label for screenshot notes (not mouse "display …" prefix).
    const rawLabel = normalizeDesktopDisplayName(d) || d.label || d.name || "";
    return {
      ok: true,
      targeted: true,
      display: d,
      displayIndex: resolved.displayIndex != null ? resolved.displayIndex : null,
      displayLabel: rawLabel,
      displayId: d.id != null ? d.id : null,
      primary: !!d.primary
    };
  }
  let idx = list.findIndex((d) => d && d.primary);
  if (idx < 0) idx = list.length ? 0 : -1;
  const display = idx >= 0 ? list[idx] : null;
  return {
    ok: true,
    targeted: false,
    display,
    displayIndex: idx >= 0 ? idx : null,
    displayLabel: display ? (display.label || display.name || "") : "",
    displayId: display && display.id != null ? display.id : null,
    primary: display ? !!display.primary : true
  };
}

/**
 * Thumbnail size (device pixels) for Electron desktopCapturer from a display rect.
 * @param {{width?:number,height?:number,scaleFactor?:number}|null|undefined} display
 * @param {{width?:number,height?:number}|null|undefined} [fallback]
 * @returns {{width:number,height:number}}
 */
function screenshotDisplayThumbnailSize(display, fallback) {
  const d = display || {};
  const fb = fallback || {};
  const scale = normalizeDesktopDisplayScaleFactor(d.scaleFactor, 1);
  const w = Number(d.width);
  const h = Number(d.height);
  const fw = Number(fb.width);
  const fh = Number(fb.height);
  const width = Math.max(1, Math.round((Number.isFinite(w) && w > 0 ? w : Number.isFinite(fw) && fw > 0 ? fw : 1280) * scale));
  const height = Math.max(1, Math.round((Number.isFinite(h) && h > 0 ? h : Number.isFinite(fh) && fh > 0 ? fh : 720) * scale));
  return { width, height };
}

/**
 * Pick a desktopCapturer screen source for the resolved screenshot display target.
 * Prefers display_id match, then name/label, then index, then primary heuristics.
 * @param {Array<{id?:unknown,display_id?:unknown,name?:string,thumbnail?:unknown}>|null|undefined} sources
 * @param {{displayId?:unknown,displayIndex?:number|null,displayLabel?:string,targeted?:boolean,primary?:boolean}|null|undefined} displayTarget
 * @returns {{ok:true,source:object,matchedBy:string}|{ok:false,code:string,error:string,source:null,matchedBy:string}}
 */
function pickDesktopCapturerSourceForDisplay(sources, displayTarget) {
  const list = Array.isArray(sources) ? sources : [];
  if (!list.length) {
    return {
      ok: false,
      code: "NO_SCREEN_SOURCE",
      error: "NO_SCREEN_SOURCE: desktopCapturer returned no screen sources",
      source: null,
      matchedBy: ""
    };
  }
  const target = displayTarget || {};
  const wantId = target.displayId != null && String(target.displayId).trim() !== ""
    ? String(target.displayId).trim()
    : "";
  if (wantId) {
    const byId = list.find((s) => String(s && s.display_id != null ? s.display_id : "") === wantId);
    if (byId) return { ok: true, source: byId, matchedBy: "display_id" };
  }
  const label = String(target.displayLabel || "").trim().toLowerCase();
  if (label) {
    const byName = list.find((s) => {
      const name = String((s && s.name) || "").toLowerCase();
      return name && (name === label || name.includes(label) || label.includes(name));
    });
    if (byName) return { ok: true, source: byName, matchedBy: "name" };
  }
  if (target.targeted && Number.isFinite(Number(target.displayIndex))) {
    const idx = Math.max(0, Math.floor(Number(target.displayIndex)));
    if (list[idx]) return { ok: true, source: list[idx], matchedBy: "index" };
  }
  if (!target.targeted || target.primary) {
    const primaryish =
      list.find((s) => /screen|display|monitor|entire/i.test(String((s && s.name) || ""))) || list[0];
    if (primaryish) return { ok: true, source: primaryish, matchedBy: target.targeted ? "primary-heuristic" : "default" };
  }
  return { ok: true, source: list[0], matchedBy: "fallback" };
}

/**
 * Geometry helpers for CLI screenshot tools that can crop to a display rect.
 * @param {{x?:number,y?:number,width?:number,height?:number}|null|undefined} display
 * @returns {{ok:true,x:number,y:number,width:number,height:number,geometry:string,scrotRegion:string,output:string}|{ok:false}}
 */
function screenshotDisplayCaptureRegion(display) {
  const d = display || {};
  const x = Math.round(Number(d.x));
  const y = Math.round(Number(d.y));
  const w = Math.round(Number(d.width));
  const h = Math.round(Number(d.height));
  if (![x, y, w, h].every((n) => Number.isFinite(n)) || w < 1 || h < 1) {
    return { ok: false };
  }
  const output = normalizeDesktopDisplayName(d) || String(d.label || d.name || "").trim();
  return {
    ok: true,
    x,
    y,
    width: w,
    height: h,
    geometry: w + "x" + h + "+" + x + "+" + y,
    scrotRegion: x + "," + y + "," + w + "," + h,
    output
  };
}

/**
 * Metadata to attach on successful/failed screenshot results for agent lines.
 * @param {{ok?:boolean,targeted?:boolean,displayId?:unknown,displayIndex?:number|null,displayLabel?:string,primary?:boolean}|null|undefined} target
 * @returns {{displayId?:unknown,displayIndex?:number|null,displayLabel?:string,displayTargeted?:boolean,displayPrimary?:boolean}}
 */
function pickScreenshotDisplayMeta(target) {
  if (!target || target.ok === false) return {};
  const meta = {
    displayTargeted: !!target.targeted,
    displayPrimary: !!target.primary
  };
  if (target.displayId != null) meta.displayId = target.displayId;
  if (target.displayIndex != null && Number.isFinite(Number(target.displayIndex))) {
    meta.displayIndex = Number(target.displayIndex);
  }
  if (target.displayLabel) meta.displayLabel = String(target.displayLabel);
  return meta;
}

/**
 * Short agent/toast note for which display was captured (e.g. " @HDMI-1", " #1", " primary").
 * @param {{displayLabel?:string,displayIndex?:number|null,displayPrimary?:boolean,displayTargeted?:boolean}|null|undefined} meta
 * @returns {string}
 */
function formatScreenshotDisplayNote(meta) {
  const m = meta || {};
  const label = String(m.displayLabel || "").trim();
  if (label) return " @" + label;
  if (m.displayIndex != null && Number.isFinite(Number(m.displayIndex))) {
    return " #" + Number(m.displayIndex);
  }
  if (m.displayTargeted && m.displayPrimary) return " primary";
  return "";
}

/**
 * Build PowerShell that captures one display rect (or primary screen when no region).
 * @param {string} outPath
 * @param {{x?:number,y?:number,width?:number,height?:number}|null|undefined} [display]
 * @returns {string}
 */
function buildWindowsScreenshotPowerShell(outPath, display) {
  const safe = String(outPath || "").replace(/'/g, "''");
  const region = screenshotDisplayCaptureRegion(display);
  const boundsExpr = region.ok
    ? "New-Object System.Drawing.Rectangle " +
      region.x +
      "," +
      region.y +
      "," +
      region.width +
      "," +
      region.height
    : "[System.Windows.Forms.Screen]::PrimaryScreen.Bounds";
  return [
    "Add-Type -AssemblyName System.Windows.Forms,System.Drawing",
    "$b=" + boundsExpr,
    "$bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height",
    "$g=[System.Drawing.Graphics]::FromImage($bmp)",
    "$g.CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size)",
    "$bmp.Save('" + safe + "',[System.Drawing.Imaging.ImageFormat]::Png)",
    "$g.Dispose();$bmp.Dispose()",
    "Write-Output OK"
  ].join(";");
}

/**
 * Build execFile bin/args for macOS screencapture writing PNG to outPath.
 * Optional displayIndex (0-based) maps to screencapture -D (1-based).
 * @param {string} outPath
 * @param {string} [bin]
 * @param {{displayIndex?:number|null,macosDisplay?:number|string}|null|undefined} [opts]
 * @returns {{bin:string,args:string[],tool:string}|null}
 */
function buildMacosScreenshotArgs(outPath, bin = "screencapture", opts = null) {
  const out = String(outPath || "");
  if (!out) return null;
  const args = ["-x", "-t", "png"];
  const o = opts || {};
  if (o.macosDisplay != null && String(o.macosDisplay).trim() !== "") {
    const n = Number(o.macosDisplay);
    if (Number.isFinite(n) && n >= 1) args.push("-D", String(Math.floor(n)));
  } else if (o.displayIndex != null && Number.isFinite(Number(o.displayIndex))) {
    const idx = Math.max(0, Math.floor(Number(o.displayIndex)));
    args.push("-D", String(idx + 1));
  }
  args.push(out);
  return {
    tool: "screencapture",
    bin: String(bin || "screencapture"),
    // -x: no shutter sound; -t png: force PNG; optional -D display; path last
    args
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
 * Optional opts.display / opts.output / opts.geometry target one monitor when the tool supports it:
 * grim `-o`, maim `-g`, import `-crop`, scrot `-a`. Other tools ignore region (full capture).
 * @param {string} tool
 * @param {string} outPath
 * @param {{display?:object,output?:string,geometry?:string,scrotRegion?:string}|null|undefined} [opts]
 * @returns {{bin:string,args:string[],tool:string}|null}
 */
function buildLinuxScreenshotArgs(tool, outPath, opts = null) {
  const out = String(outPath || "");
  if (!out) return null;
  const o = opts || {};
  const region = o.display ? screenshotDisplayCaptureRegion(o.display) : { ok: false };
  const output =
    o.output != null && String(o.output).trim() !== ""
      ? String(o.output).trim()
      : region.ok
        ? region.output
        : "";
  const geometry =
    o.geometry != null && String(o.geometry).trim() !== ""
      ? String(o.geometry).trim()
      : region.ok
        ? region.geometry
        : "";
  const scrotRegion =
    o.scrotRegion != null && String(o.scrotRegion).trim() !== ""
      ? String(o.scrotRegion).trim()
      : region.ok
        ? region.scrotRegion
        : "";
  // grim -o wants a Wayland output name (eDP-1 / HDMI-A-1), not Electron's marketing label.
  const grimOutput =
    output && /^[A-Za-z]+-[A-Za-z0-9-]+$/.test(output) ? output : "";
  switch (String(tool || "")) {
    case "grim":
      if (grimOutput) return { tool: "grim", bin: "grim", args: ["-o", grimOutput, out] };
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
      // ImageMagick X11 root window grab; optional -crop WxH+X+Y for one monitor
      if (geometry) {
        return { tool: "import", bin: "import", args: ["-window", "root", "-crop", geometry, out] };
      }
      return { tool: "import", bin: "import", args: ["-window", "root", out] };
    case "scrot":
      // Classic X11 scrot; optional -a x,y,w,h for one monitor
      if (scrotRegion) return { tool: "scrot", bin: "scrot", args: ["-a", scrotRegion, out] };
      return { tool: "scrot", bin: "scrot", args: [out] };
    case "maim":
      // X11 maim; optional -g geometry for one monitor
      if (geometry) return { tool: "maim", bin: "maim", args: ["-g", geometry, out] };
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
  MACOS_AX_ROLE_ALIASES,
  MACOS_AX_VALUE_MAX,
  MACOS_AX_MENU_PATH_MAX,
  MACOS_AX_MENU_PATH_MIN,
  applescriptStringLiteral,
  buildMacosOsascriptCommand,
  buildMacosMouseJxaScript,
  buildMacosTypeTextScript,
  parseDesktopHotkeyKeys,
  buildMacosHotkeyScript,
  normalizeMacosAxRole,
  normalizeMacosAxMode,
  sanitizeMacosAxTitle,
  sanitizeMacosAxValue,
  parseMacosAxToggleState,
  formatMacosAxMenuPath,
  normalizeMacosAxMenuPath,
  normalizeMacosAxMatchMode,
  resolveMacosAxNamedFilter,
  resolveMacosAxEnabledFilter,
  resolveMacosAxVisibleFilter,
  formatMacosAxQueryLabel,
  resolveMacosAxQuery,
  buildMacosAxScript,
  parseMacosAxScriptOutput,
  classifyMacosAxFailure,
  describeMacosAxFailure,
  summarizeMacosAxResult,
  WINDOWS_UIA_FROM_AX_ROLE,
  WINDOWS_UIA_MODES,
  powershellStringLiteral,
  resolveWindowsUiaControlType,
  isWindowsUiaModeSupported,
  resolveWindowsUiaQuery,
  windowsUiaScriptHelpers,
  buildWindowsUiaMenuScript,
  buildWindowsUiaScript,
  buildWindowsUiaPowerShellCommand,
  summarizeWindowsUiaResult,
  isMacosAccessibilityDeniedMessage,
  describeMacosAccessibilityDenied,
  summarizeMacosDesktopUiResult,
  LINUX_XDOTOOL_KEY_NAMES,
  LINUX_WTYPE_KEY_NAMES,
  LINUX_YDOTOOL_KEY_CODES,
  LINUX_YDOTOOL_LETTER_CODES,
  LINUX_YDOTOOL_BTN_LEFT_CLICK,
  LINUX_YDOTOOL_BTN_RIGHT_CLICK,
  LINUX_YDOTOOL_BTN_MIDDLE_CLICK,
  LINUX_YDOTOOL_BTN_BACK_CLICK,
  LINUX_YDOTOOL_BTN_FORWARD_CLICK,
  DESKTOP_MOUSE_CLICK_COUNT_MAX,
  DESKTOP_MOUSE_CLICK_COUNT_DEFAULT,
  DESKTOP_MOUSE_SCROLL_DELTA_MAX,
  DESKTOP_MOUSE_SCROLL_DEFAULT,
  DESKTOP_MOUSE_SCROLL_WHEEL_DELTA,
  DESKTOP_MOUSE_DRAG_STEPS_MAX,
  DESKTOP_MOUSE_DRAG_STEPS_DEFAULT,
  normalizeDesktopMouseCoord,
  resolveDesktopMouseScreenClampMode,
  normalizeDesktopRect,
  normalizeDesktopDisplayWorkArea,
  resolveDesktopMouseClampRegion,
  DESKTOP_MOUSE_CLAMP_REGION_DEFAULT,
  hasExplicitDesktopMouseClampRegion,
  normalizeDesktopMouseClampRegionPreference,
  formatDesktopMouseClampRegionLabel,
  applyDesktopMouseClampRegionDefault,
  summarizeDesktopMouseClampRegionPreference,
  DESKTOP_MOUSE_SCREEN_CLAMP_DEFAULT,
  hasExplicitDesktopMouseScreenClamp,
  normalizeDesktopMouseScreenClampPreference,
  formatDesktopMouseScreenClampLabel,
  applyDesktopMouseScreenClampDefault,
  summarizeDesktopMouseScreenClampPreference,
  DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT,
  hasExplicitDesktopMouseDisplayTarget,
  normalizeDesktopMouseDisplayTargetPreference,
  formatDesktopMouseDisplayTargetLabel,
  desktopMouseDisplayTargetFromChip,
  desktopMouseDisplayTargetPreferenceMatches,
  applyDesktopMouseDisplayTargetDefault,
  summarizeDesktopMouseDisplayTargetPreference,
  DESKTOP_MOUSE_BUTTON_DEFAULT,
  hasExplicitDesktopMouseButton,
  desktopMouseActionImpliesButton,
  normalizeDesktopMouseButtonPreference,
  formatDesktopMouseButtonLabel,
  applyDesktopMouseButtonDefault,
  summarizeDesktopMouseButtonPreference,
  hasExplicitDesktopMouseClickCount,
  desktopMouseActionImpliesClickCount,
  normalizeDesktopMouseClickCountPreference,
  formatDesktopMouseClickCountLabel,
  applyDesktopMouseClickCountDefault,
  summarizeDesktopMouseClickCountPreference,
  hasExplicitDesktopMouseScrollAmount,
  normalizeDesktopMouseScrollAmountPreference,
  formatDesktopMouseScrollAmountLabel,
  applyDesktopMouseScrollAmountDefault,
  summarizeDesktopMouseScrollAmountPreference,
  hasExplicitDesktopMouseDragSteps,
  normalizeDesktopMouseDragStepsPreference,
  formatDesktopMouseDragStepsLabel,
  applyDesktopMouseDragStepsDefault,
  summarizeDesktopMouseDragStepsPreference,
  DESKTOP_TYPE_TEXT_DELAY_MAX,
  DESKTOP_TYPE_TEXT_DELAY_DEFAULT,
  isDesktopTypeTextAction,
  hasExplicitDesktopTypeTextDelay,
  normalizeDesktopTypeTextDelay,
  normalizeDesktopTypeTextDelayPreference,
  formatDesktopTypeTextDelayLabel,
  resolveDesktopTypeTextDelay,
  applyDesktopTypeTextDelayDefault,
  summarizeDesktopTypeTextDelayPreference,
  DESKTOP_HOTKEY_HOLD_MS_MAX,
  DESKTOP_HOTKEY_HOLD_MS_DEFAULT,
  isDesktopHotkeyAction,
  hasExplicitDesktopHotkeyHold,
  normalizeDesktopHotkeyHoldMs,
  normalizeDesktopHotkeyHoldPreference,
  formatDesktopHotkeyHoldLabel,
  resolveDesktopHotkeyHoldMs,
  applyDesktopHotkeyHoldDefault,
  summarizeDesktopHotkeyHoldPreference,
  formatDesktopHotkeyHoldSleepSeconds,
  DESKTOP_HOTKEY_TIMES_MAX,
  DESKTOP_HOTKEY_TIMES_DEFAULT,
  DESKTOP_HOTKEY_TIMES_GAP_MS,
  DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT,
  DESKTOP_HOTKEY_TIMES_GAP_MS_MAX,
  hasExplicitDesktopHotkeyTimes,
  normalizeDesktopHotkeyTimes,
  normalizeDesktopHotkeyTimesPreference,
  formatDesktopHotkeyTimesLabel,
  resolveDesktopHotkeyTimes,
  applyDesktopHotkeyTimesDefault,
  summarizeDesktopHotkeyTimesPreference,
  hasExplicitDesktopHotkeyTimesGap,
  normalizeDesktopHotkeyTimesGapMs,
  normalizeDesktopHotkeyTimesGapPreference,
  formatDesktopHotkeyTimesGapLabel,
  resolveDesktopHotkeyTimesGapMs,
  applyDesktopHotkeyTimesGapDefault,
  summarizeDesktopHotkeyTimesGapPreference,
  DESKTOP_HOTKEY_SEQUENCE_MAX,
  DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT,
  DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_MAX,
  normalizeDesktopHotkeySequenceStepGapMs,
  normalizeDesktopHotkeySequenceStepGapPreference,
  formatDesktopHotkeySequenceStepGapLabel,
  hasExplicitDesktopHotkeySequenceStepGap,
  resolveDesktopHotkeySequenceStepGapMs,
  applyDesktopHotkeySequenceStepGapDefault,
  summarizeDesktopHotkeySequenceStepGapPreference,
  splitDesktopHotkeyKeysString,
  hasDesktopHotkeySequence,
  resolveDesktopHotkeyThenTypeText,
  normalizeDesktopHotkeySequenceStep,
  formatDesktopHotkeySequenceLabel,
  normalizeDesktopHotkeySequence,
  joinShellCommandsWithGap,
  joinPowerShellCommandsWithGap,
  buildLinuxDesktopHotkeySequenceCommand,
  buildWindowsHotkeySequencePowerShell,
  buildMacosHotkeySequenceCommand,
  expandShellCommandTimes,
  expandPowerShellCommandTimes,
  MACOS_LETTER_KEYCODES,
  resolveMacosHotkeyKeyCode,
  WINDOWS_VK_CODES,
  mapWindowsVkCode,
  escapeWindowsSendKeysText,
  buildWindowsTypeTextPowerShell,
  buildWindowsHotkeyPowerShell,
  summarizeDesktopRectUnion,
  pickDesktopMouseClampBounds,
  formatDesktopScreenBoundsSummary,
  normalizeDesktopDisplayName,
  normalizeDesktopDisplayScaleFactor,
  formatDesktopDisplayScaleSuffix,
  normalizeDesktopDisplayRotation,
  formatDesktopDisplayRotationSuffix,
  normalizeDesktopDisplayInternal,
  formatDesktopDisplayInternalLabel,
  matchDesktopDisplayByInternal,
  matchDesktopDisplayByRotation,
  formatDesktopDisplayChip,
  buildDesktopDisplayChips,
  formatDesktopDisplaysDetailSummary,
  formatDesktopDisplayKnownList,
  matchDesktopDisplayByName,
  resolveDesktopMouseInternalWant,
  resolveDesktopMouseRotationWant,
  summarizeDesktopScreenBounds,
  clampDesktopMousePoint,
  applyDesktopMouseScreenClamp,
  formatDesktopMouseDisplayLabel,
  desktopMouseDisplayBounds,
  resolveDesktopMouseDisplayTarget,
  resolveDesktopMouseDisplayRelative,
  offsetDesktopMousePointToDisplay,
  applyDesktopMouseDisplayOffset,
  resolveDesktopMouseActionCoords,
  pickDesktopMouseCoordMeta,
  formatDesktopMouseDisplayOkSuffix,
  formatDesktopMouseWorkAreaOkSuffix,
  normalizeDesktopMouseButton,
  normalizeDesktopMouseClickCount,
  resolveDesktopMouseClickOptions,
  normalizeDesktopMouseScrollDelta,
  isDesktopMouseScrollAction,
  resolveDesktopMouseScrollOptions,
  formatDesktopMouseScrollDelta,
  buildWindowsMouseScrollPowerShell,
  buildMacosMouseScrollJxaScript,
  buildLinuxXdotoolScrollCommand,
  buildLinuxYdotoolScrollCommand,
  isDesktopMouseDragAction,
  normalizeDesktopMouseDragSteps,
  resolveDesktopMouseDragOptions,
  formatDesktopMouseDragDelta,
  desktopMouseDragWaypoints,
  buildWindowsMouseDragPowerShell,
  buildMacosMouseDragJxaScript,
  buildLinuxXdotoolDragCommand,
  buildLinuxYdotoolDragCommand,
  linuxXdotoolBtnNumber,
  linuxYdotoolBtnCode,
  linuxYdotoolBtnDownCode,
  linuxYdotoolBtnUpCode,
  windowsMouseButtonFlags,
  buildWindowsMousePowerShell,
  YDOTOOLD_SYSTEMD_UNIT_CANDIDATES,
  YDOTOOL_SOCKET_WAIT_DEFAULT_MS,
  YDOTOOL_SOCKET_WAIT_MAX_MS,
  YDOTOOL_SOCKET_WAIT_MIN_MS,
  YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS,
  YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS,
  YDOTOOL_SOCKET_WAIT_INTERVAL_MAX_MS,
  YDOTOOL_SOCKET_WAIT_MAX_ATTEMPTS,
  YDOTOOL_SOCKET_WAIT_ATTEMPTS_MIN,
  YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT,
  listYdotoolSocketCandidates,
  parseSystemctlShowOutput,
  sanitizeSystemdJournalSnippet,
  summarizeSystemdUnitLastExit,
  summarizeYdotooldSystemdUnit,
  summarizeYdotoolStack,
  formatYdotoolStackNote,
  ydotoolStackSocketReady,
  normalizeYdotoolSocketWaitBudgetMs,
  formatYdotoolSocketWaitBudgetLabel,
  pickYdotoolSocketWaitTimeoutMs,
  normalizeYdotoolSocketWaitIntervalMs,
  formatYdotoolSocketWaitIntervalLabel,
  pickYdotoolSocketWaitIntervalMs,
  normalizeYdotoolSocketWaitMaxAttempts,
  formatYdotoolSocketWaitMaxAttemptsLabel,
  pickYdotoolSocketWaitMaxAttempts,
  hasExplicitYdotoolSocketWaitBudget,
  hasExplicitYdotoolSocketWaitInterval,
  hasExplicitYdotoolSocketWaitMaxAttempts,
  normalizeYdotoolSocketWaitPreference,
  formatYdotoolSocketWaitPreferenceLabel,
  applyYdotoolSocketWaitDefaults,
  summarizeYdotoolSocketWaitPreference,
  resolveYdotoolSocketWaitOptsFromBudget,
  resolveYdotoolSocketWaitOptions,
  appendYdotoolSocketWaitBudgetNote,
  appendYdotoolSocketWaitIntervalNote,
  appendYdotoolSocketWaitMaxAttemptsNote,
  summarizeYdotoolSocketWait,
  formatYdotoolSocketWaitNote,
  waitForYdotoolSocketReady,
  canRestartYdotooldSystemdUnit,
  canEnableNowYdotooldSystemdUnit,
  resolveYdotooldSystemdRestartUnit,
  buildYdotooldSystemdRestartCommand,
  summarizeYdotooldSystemdRestartResult,
  buildYdotooldSystemdEnableNowCommand,
  summarizeYdotooldSystemdEnableNowResult,
  linuxDesktopUiHint,
  isLinuxDesktopKeyboardAction,
  isLinuxDesktopMouseAction,
  mapLinuxXdotoolKeyName,
  mapLinuxWtypeKeyName,
  mapLinuxYdotoolKeyCode,
  linuxDesktopUiHasDisplay,
  linuxDesktopUiHasWayland,
  resolveLinuxDesktopUiSupport,
  buildLinuxXdotoolMouseCommand,
  buildLinuxYdotoolMouseCommand,
  buildLinuxDesktopMouseCommand,
  buildLinuxXdotoolTypeCommand,
  buildLinuxXdotoolHotkeyCommand,
  buildLinuxWtypeTypeCommand,
  buildLinuxWtypeHotkeyCommand,
  buildLinuxYdotoolTypeCommand,
  buildLinuxYdotoolHotkeyCommand,
  buildLinuxDesktopKeyboardCommand,
  isLinuxXdotoolMissingMessage,
  isLinuxWtypeMissingMessage,
  isLinuxYdotoolMissingMessage,
  summarizeLinuxDesktopUiResult,
  isSafeDesktopExternalUrl,
  describeScreenshotPermissionGuidance,
  describeAccessibilityPermissionGuidance,
  describeDesktopUiUnsupported,
  LINUX_SCREENSHOT_CLI_ORDER_WAYLAND,
  LINUX_SCREENSHOT_CLI_ORDER_X11,
  pickLinuxScreenshotCli,
  buildLinuxScreenshotArgs,
  buildMacosScreenshotArgs,
  resolveScreenshotDisplayTarget,
  screenshotDisplayThumbnailSize,
  pickDesktopCapturerSourceForDisplay,
  screenshotDisplayCaptureRegion,
  pickScreenshotDisplayMeta,
  formatScreenshotDisplayNote,
  buildWindowsScreenshotPowerShell,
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
