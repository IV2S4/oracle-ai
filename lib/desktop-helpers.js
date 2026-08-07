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

/** Deep-link into macOS Privacy → Screen Recording (works on modern System Settings). */
const MACOS_SCREEN_RECORDING_SETTINGS_URL =
  "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture";

function macosScreenRecordingSettingsUrl() {
  return MACOS_SCREEN_RECORDING_SETTINGS_URL;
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

/**
 * Allow http(s) plus the macOS Screen Recording privacy deep-link only.
 * Rejects arbitrary custom schemes to keep shell.openExternal safe.
 * @param {string} url
 */
function isSafeDesktopExternalUrl(url) {
  const u = String(url || "").trim();
  if (!u) return false;
  if (/^https?:\/\//i.test(u)) return true;
  const lower = u.toLowerCase();
  if (lower === MACOS_SCREEN_RECORDING_SETTINGS_URL.toLowerCase()) return true;
  // Accept Privacy_ScreenCapture pane under either preference.security or Settings extension ids
  if (
    /^x-apple\.systempreferences:/i.test(u) &&
    /privacy_screencapture/i.test(u) &&
    !/[\s"'<>]/.test(u)
  ) {
    return true;
  }
  return false;
}

/**
 * Platform-aware screenshot permission guidance for Settings / envInfo / agent.
 * @param {NodeJS.ProcessEnv} [env]
 * @param {NodeJS.Platform|string} [platform]
 * @returns {{kind:string,title:string,hint:string,settingsUrl:string,canOpenSettings:boolean,platform:string,sessionType:string}}
 */
function describeScreenshotPermissionGuidance(env = process.env, platform = process.platform) {
  const display = detectDisplayServer(env, platform);
  if (display.platform === "darwin") {
    return {
      kind: "macos-screen-recording",
      title: "macOS Screen Recording",
      hint: macosScreenshotHint(),
      settingsUrl: macosScreenRecordingSettingsUrl(),
      canOpenSettings: true,
      platform: display.platform,
      sessionType: display.sessionType
    };
  }
  if (display.wayland) {
    return {
      kind: "wayland-portal",
      title: "Linux Wayland screen share",
      hint: waylandScreenshotHint(),
      settingsUrl: "",
      canOpenSettings: false,
      platform: display.platform,
      sessionType: display.sessionType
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
    sessionType: display.sessionType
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
 */
function enrichScreenshotError(code, detail, env = process.env, platform = process.platform) {
  const display = detectDisplayServer(env, platform);
  const parts = [String(code || "SCREENSHOT_FAILED")];
  if (detail) parts.push(String(detail));
  parts.push("session=" + (display.sessionType || "unknown"));
  if (display.wayland) {
    parts.push("WAYLAND_SCREEN_CAPTURE: " + waylandScreenshotHint());
  } else if (display.platform === "darwin") {
    parts.push("MACOS_SCREEN_CAPTURE: " + macosScreenshotHint());
  } else if (display.platform === "linux" && !display.x11 && !display.wayland) {
    parts.push("HINT: could not detect X11/Wayland (check DISPLAY / WAYLAND_DISPLAY / XDG_SESSION_TYPE).");
  }
  const err = new Error(parts.join(" | "));
  err.code = String(code || "SCREENSHOT_FAILED");
  err.displayServer = display;
  return err;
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
  detectDisplayServer,
  waylandScreenshotHint,
  macosScreenshotHint,
  MACOS_SCREEN_RECORDING_SETTINGS_URL,
  macosScreenRecordingSettingsUrl,
  isSafeDesktopExternalUrl,
  describeScreenshotPermissionGuidance,
  LINUX_SCREENSHOT_CLI_ORDER_WAYLAND,
  LINUX_SCREENSHOT_CLI_ORDER_X11,
  pickLinuxScreenshotCli,
  buildLinuxScreenshotArgs,
  buildMacosScreenshotArgs,
  pngFileLooksCaptureWorthy,
  enrichScreenshotError,
  bitmapBufferLooksBlank,
  thumbnailLooksBlank
};
