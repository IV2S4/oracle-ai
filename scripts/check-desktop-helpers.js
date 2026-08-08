#!/usr/bin/env node
/**
 * Unit smoke tests for lib/desktop-helpers.js (no Electron).
 */
const assert = require("assert");
const {
  summarizeExecError,
  UNZIP_TIMEOUT_MS,
  UNZIP_TIMEOUT_MAX_MS,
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
  applescriptStringLiteral,
  buildMacosOsascriptCommand,
  buildMacosMouseJxaScript,
  buildMacosTypeTextScript,
  parseDesktopHotkeyKeys,
  buildMacosHotkeyScript,
  normalizeMacosAxRole,
  normalizeMacosAxMode,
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
  MACOS_AX_VALUE_MAX,
  MACOS_AX_MENU_PATH_MAX,
  MACOS_AX_MENU_PATH_MIN,
  WINDOWS_UIA_FROM_AX_ROLE,
  WINDOWS_UIA_MODES,
  powershellStringLiteral,
  resolveWindowsUiaControlType,
  isWindowsUiaModeSupported,
  resolveWindowsUiaQuery,
  buildWindowsUiaScript,
  buildWindowsUiaMenuScript,
  buildWindowsUiaPowerShellCommand,
  summarizeWindowsUiaResult,
  isMacosAccessibilityDeniedMessage,
  describeMacosAccessibilityDenied,
  summarizeMacosDesktopUiResult,
  LINUX_XDOTOOL_KEY_NAMES,
  LINUX_WTYPE_KEY_NAMES,
  LINUX_YDOTOOL_KEY_CODES,
  LINUX_YDOTOOL_BTN_LEFT_CLICK,
  LINUX_YDOTOOL_BTN_RIGHT_CLICK,
  LINUX_YDOTOOL_BTN_MIDDLE_CLICK,
  LINUX_YDOTOOL_BTN_BACK_CLICK,
  LINUX_YDOTOOL_BTN_FORWARD_CLICK,
  DESKTOP_MOUSE_CLICK_COUNT_MAX,
  DESKTOP_MOUSE_SCROLL_DELTA_MAX,
  DESKTOP_MOUSE_SCROLL_DEFAULT,
  DESKTOP_MOUSE_SCROLL_WHEEL_DELTA,
  DESKTOP_MOUSE_DRAG_STEPS_MAX,
  DESKTOP_MOUSE_DRAG_STEPS_DEFAULT,
  normalizeDesktopMouseCoord,
  resolveDesktopMouseScreenClampMode,
  formatDesktopScreenBoundsSummary,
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
  DESKTOP_MOUSE_CLICK_COUNT_DEFAULT,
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
  resolveMacosHotkeyKeyCode,
  mapWindowsVkCode,
  escapeWindowsSendKeysText,
  buildWindowsTypeTextPowerShell,
  buildWindowsHotkeyPowerShell,
  summarizeDesktopRectUnion,
  pickDesktopMouseClampBounds,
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
} = require("../lib/desktop-helpers.js");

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

check("summarizeExecError success has code 0", () => {
  const r = summarizeExecError(null, "hello", "");
  assert.strictEqual(r.code, 0);
  assert.strictEqual(r.stdout, "hello");
  assert.strictEqual(r.timedOut, false);
  assert.strictEqual(r.canceled, false);
});

check("summarizeExecError numeric exit code", () => {
  const err = new Error("Command failed");
  err.code = 7;
  const r = summarizeExecError(err, "", "boom");
  assert.strictEqual(r.code, 7);
  assert.strictEqual(r.stderr, "boom");
  assert.strictEqual(r.timedOut, false);
});

check("summarizeExecError timeout with null code becomes 124", () => {
  const err = new Error("Command failed: timed out");
  err.code = null;
  err.killed = true;
  const r = summarizeExecError(err, "partial", "");
  assert.strictEqual(r.code, 124);
  assert.strictEqual(r.timedOut, true);
  assert.match(r.stderr, /TIMEOUT:/);
  assert.match(r.stderr, /tiempo limite/i);
});

check("summarizeExecError ETIMEDOUT message", () => {
  const err = new Error("ETIMEDOUT");
  err.code = "ETIMEDOUT";
  const r = summarizeExecError(err, "", "still running");
  assert.strictEqual(r.code, 124);
  assert.strictEqual(r.timedOut, true);
  assert.match(r.stderr, /TIMEOUT:/);
  assert.match(r.stderr, /still running/);
});

check("summarizeExecError non-timeout string code becomes 1", () => {
  const err = new Error("spawn foo ENOENT");
  err.code = "ENOENT";
  const r = summarizeExecError(err, "", "");
  assert.strictEqual(r.code, 1);
  assert.strictEqual(r.timedOut, false);
  assert.match(r.stderr, /ENOENT/);
});

check("summarizeExecError truncates stdout/stderr", () => {
  const r = summarizeExecError(null, "x".repeat(50), "y".repeat(50), { stdout: 10, stderr: 8 });
  assert.strictEqual(r.stdout.length, 10);
  assert.strictEqual(r.stderr.length, 8);
});

check("clampUnzipTimeoutMs defaults and clamps", () => {
  assert.strictEqual(clampUnzipTimeoutMs(undefined), UNZIP_TIMEOUT_MS);
  assert.strictEqual(clampUnzipTimeoutMs(0), UNZIP_TIMEOUT_MS);
  assert.strictEqual(clampUnzipTimeoutMs(-5), UNZIP_TIMEOUT_MS);
  assert.strictEqual(clampUnzipTimeoutMs(500), 1000);
  assert.strictEqual(clampUnzipTimeoutMs(UNZIP_TIMEOUT_MAX_MS + 9999), UNZIP_TIMEOUT_MAX_MS);
  assert.strictEqual(clampUnzipTimeoutMs(45000), 45000);
});

check("buildUnzipCommand win32 Expand-Archive escapes quotes", () => {
  const cmd = buildUnzipCommand("C:\\tmp\\a'b.zip", "C:\\tmp\\out", "win32");
  assert.match(cmd, /Expand-Archive/);
  assert.match(cmd, /a''b\.zip/);
  assert.match(cmd, /DestinationPath/);
});

check("buildUnzipCommand unix uses JSON.stringify paths", () => {
  const cmd = buildUnzipCommand("/tmp/a b.zip", "/tmp/out dir", "linux");
  assert.match(cmd, /^unzip -o /);
  assert.ok(cmd.includes(JSON.stringify("/tmp/a b.zip")));
  assert.ok(cmd.includes(JSON.stringify("/tmp/out dir")));
});

check("summarizeUnzipResult success / fail / cancel / timeout", () => {
  const ok = summarizeUnzipResult({ code: 0, stdout: "inflating", stderr: "" }, { path: "out" });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.code, 0);
  assert.strictEqual(ok.path, "out");
  assert.strictEqual(ok.canceled, false);
  assert.strictEqual(ok.timedOut, false);
  assert.strictEqual(ok.error, "");

  const fail = summarizeUnzipResult({ code: 9, stdout: "", stderr: "cannot find zipfile" }, { path: "out" });
  assert.strictEqual(fail.ok, false);
  assert.strictEqual(fail.code, 9);
  assert.match(fail.error, /cannot find zipfile/);

  const canceled = summarizeUnzipResult({
    code: 130,
    stdout: "",
    stderr: "CANCELED: comando abortado por el usuario",
    canceled: true,
    timedOut: true
  }, { path: "out" });
  assert.strictEqual(canceled.ok, false);
  assert.strictEqual(canceled.code, "CANCELED");
  assert.strictEqual(canceled.canceled, true);
  assert.strictEqual(canceled.timedOut, false);
  assert.match(canceled.error, /CANCELED:/);

  const timed = summarizeUnzipResult({
    code: 124,
    stdout: "",
    stderr: "TIMEOUT: comando cancelado por tiempo limite",
    canceled: false,
    timedOut: true
  }, { path: "out" });
  assert.strictEqual(timed.ok, false);
  assert.strictEqual(timed.code, "TIMEOUT");
  assert.strictEqual(timed.timedOut, true);
  assert.strictEqual(timed.error, "TIMEOUT");
});

check("detectDisplayServer win32 / darwin", () => {
  const win = detectDisplayServer({}, "win32");
  assert.strictEqual(win.sessionType, "windows");
  assert.strictEqual(win.wayland, false);
  const mac = detectDisplayServer({}, "darwin");
  assert.strictEqual(mac.sessionType, "aqua");
  assert.strictEqual(mac.x11, false);
});

check("detectDisplayServer wayland via session", () => {
  const d = detectDisplayServer({
    XDG_SESSION_TYPE: "wayland",
    WAYLAND_DISPLAY: "wayland-0",
    DISPLAY: ":0"
  }, "linux");
  assert.strictEqual(d.wayland, true);
  assert.strictEqual(d.sessionType, "wayland");
  assert.strictEqual(d.x11, false);
});

check("detectDisplayServer x11 session", () => {
  const d = detectDisplayServer({
    XDG_SESSION_TYPE: "x11",
    DISPLAY: ":1",
    WAYLAND_DISPLAY: ""
  }, "linux");
  assert.strictEqual(d.x11, true);
  assert.strictEqual(d.wayland, false);
  assert.strictEqual(d.sessionType, "x11");
});

check("detectDisplayServer wayland via WAYLAND_DISPLAY when session empty", () => {
  const d = detectDisplayServer({
    WAYLAND_DISPLAY: "wayland-1",
    DISPLAY: ""
  }, "linux");
  assert.strictEqual(d.wayland, true);
  assert.strictEqual(d.sessionType, "wayland");
});

check("enrichScreenshotError adds WAYLAND_SCREEN_CAPTURE on wayland", () => {
  const err = enrichScreenshotError(
    "BLANK_SCREEN_THUMBNAIL",
    "empty",
    { XDG_SESSION_TYPE: "wayland", WAYLAND_DISPLAY: "wayland-0" },
    "linux"
  );
  assert.strictEqual(err.code, "BLANK_SCREEN_THUMBNAIL");
  assert.match(err.message, /WAYLAND_SCREEN_CAPTURE/);
  assert.match(err.message, /xdg-desktop-portal/i);
  assert.strictEqual(err.displayServer.wayland, true);
  assert.match(waylandScreenshotHint(), /PipeWire/);
});

check("enrichScreenshotError unknown linux session hint", () => {
  const err = enrichScreenshotError("NO_SCREEN_SOURCE", "none", {}, "linux");
  assert.match(err.message, /could not detect X11\/Wayland/i);
  assert.strictEqual(err.displayServer.sessionType, "unknown");
});

check("enrichScreenshotError adds MACOS_SCREEN_CAPTURE on darwin", () => {
  const err = enrichScreenshotError(
    "BLANK_SCREEN_THUMBNAIL",
    "empty",
    {},
    "darwin"
  );
  assert.strictEqual(err.code, "BLANK_SCREEN_THUMBNAIL");
  assert.match(err.message, /MACOS_SCREEN_CAPTURE/);
  assert.match(err.message, /Screen Recording/i);
  assert.strictEqual(err.displayServer.sessionType, "aqua");
  assert.match(macosScreenshotHint(), /screencapture/i);
});

check("buildMacosScreenshotArgs uses silent PNG dump", () => {
  assert.deepStrictEqual(buildMacosScreenshotArgs("/tmp/mac.png"), {
    tool: "screencapture",
    bin: "screencapture",
    args: ["-x", "-t", "png", "/tmp/mac.png"]
  });
  assert.deepStrictEqual(buildMacosScreenshotArgs("/tmp/mac2.png", "/usr/sbin/screencapture"), {
    tool: "screencapture",
    bin: "/usr/sbin/screencapture",
    args: ["-x", "-t", "png", "/tmp/mac2.png"]
  });
  assert.strictEqual(buildMacosScreenshotArgs(""), null);
});

check("bitmapBufferLooksBlank detects black vs lit pixels", () => {
  const black = Buffer.alloc(64, 0);
  assert.strictEqual(bitmapBufferLooksBlank(black), true);
  assert.strictEqual(bitmapBufferLooksBlank(null), true);

  const lit = Buffer.alloc(256, 0);
  for (let i = 0; i < 8; i++) {
    const o = i * 16;
    lit[o] = 40;
    lit[o + 1] = 40;
    lit[o + 2] = 40;
    lit[o + 3] = 255;
  }
  assert.strictEqual(bitmapBufferLooksBlank(lit), false);
});

check("thumbnailLooksBlank duck-typed nativeImage", () => {
  assert.strictEqual(thumbnailLooksBlank(null), true);
  assert.strictEqual(thumbnailLooksBlank({
    isEmpty: () => true,
    getSize: () => ({ width: 100, height: 100 }),
    toBitmap: () => Buffer.alloc(0)
  }), true);
  assert.strictEqual(thumbnailLooksBlank({
    isEmpty: () => false,
    getSize: () => ({ width: 1, height: 1 }),
    toBitmap: () => Buffer.alloc(16, 255)
  }), true);

  const lit = Buffer.alloc(256, 0);
  for (let i = 0; i < 8; i++) {
    const o = i * 16;
    lit[o] = 50;
    lit[o + 1] = 50;
    lit[o + 2] = 50;
    lit[o + 3] = 255;
  }
  assert.strictEqual(thumbnailLooksBlank({
    isEmpty: () => false,
    getSize: () => ({ width: 8, height: 8 }),
    toBitmap: () => lit
  }), false);
});

check("pickLinuxScreenshotCli prefers grim on Wayland", () => {
  assert.strictEqual(pickLinuxScreenshotCli({
    grim: true,
    "gnome-screenshot": true,
    spectacle: true,
    flameshot: true,
    import: true,
    scrot: true,
    maim: true
  }, { wayland: true }), "grim");
  assert.strictEqual(pickLinuxScreenshotCli({
    "gnome-screenshot": true,
    spectacle: true,
    flameshot: true,
    import: true
  }, { wayland: true }), "gnome-screenshot");
  assert.strictEqual(pickLinuxScreenshotCli({
    spectacle: true,
    flameshot: true,
    import: true,
    scrot: true
  }, { wayland: true }), "spectacle");
  assert.strictEqual(pickLinuxScreenshotCli({
    flameshot: true,
    import: true,
    scrot: true,
    maim: true
  }, { wayland: true }), "flameshot");
  assert.strictEqual(pickLinuxScreenshotCli({
    import: true,
    scrot: true,
    maim: true
  }, { wayland: true }), "import");
  assert.strictEqual(pickLinuxScreenshotCli({ scrot: true, maim: true }, { wayland: true }), "scrot");
  assert.strictEqual(pickLinuxScreenshotCli({ maim: true }, { wayland: true }), "maim");
  assert.strictEqual(pickLinuxScreenshotCli({}, { wayland: true }), null);
});

check("pickLinuxScreenshotCli prefers gnome-screenshot on X11", () => {
  assert.strictEqual(pickLinuxScreenshotCli({
    grim: true,
    "gnome-screenshot": true,
    spectacle: true,
    flameshot: true,
    import: true,
    scrot: true,
    maim: true
  }, { wayland: false, x11: true }), "gnome-screenshot");
  assert.strictEqual(pickLinuxScreenshotCli({
    grim: true,
    import: true,
    maim: true,
    spectacle: true,
    flameshot: true,
    scrot: true
  }, { wayland: false, x11: true }), "import");
  assert.strictEqual(pickLinuxScreenshotCli({
    grim: true,
    maim: true,
    spectacle: true,
    flameshot: true,
    scrot: true
  }, { wayland: false, x11: true }), "maim");
  assert.strictEqual(pickLinuxScreenshotCli({
    grim: true,
    spectacle: true,
    flameshot: true,
    scrot: true
  }, { wayland: false, x11: true }), "spectacle");
  assert.strictEqual(pickLinuxScreenshotCli({
    grim: true,
    flameshot: true,
    scrot: true
  }, { wayland: false, x11: true }), "flameshot");
  assert.strictEqual(pickLinuxScreenshotCli({
    grim: true,
    scrot: true
  }, { wayland: false, x11: true }), "scrot");
  assert.strictEqual(pickLinuxScreenshotCli({
    grim: true
  }, { wayland: false, x11: true }), "grim");
});

check("buildLinuxScreenshotArgs for grim/gnome/spectacle/flameshot/import/scrot/maim", () => {
  assert.deepStrictEqual(buildLinuxScreenshotArgs("grim", "/tmp/a.png"), {
    tool: "grim", bin: "grim", args: ["/tmp/a.png"]
  });
  assert.deepStrictEqual(buildLinuxScreenshotArgs("gnome-screenshot", "/tmp/b.png"), {
    tool: "gnome-screenshot", bin: "gnome-screenshot", args: ["-f", "/tmp/b.png"]
  });
  assert.deepStrictEqual(buildLinuxScreenshotArgs("spectacle", "/tmp/s.png"), {
    tool: "spectacle", bin: "spectacle", args: ["-b", "-n", "-o", "/tmp/s.png"]
  });
  assert.deepStrictEqual(buildLinuxScreenshotArgs("flameshot", "/tmp/f.png"), {
    tool: "flameshot", bin: "flameshot", args: ["full", "-p", "/tmp/f.png"]
  });
  assert.deepStrictEqual(buildLinuxScreenshotArgs("import", "/tmp/c.png"), {
    tool: "import", bin: "import", args: ["-window", "root", "/tmp/c.png"]
  });
  assert.deepStrictEqual(buildLinuxScreenshotArgs("scrot", "/tmp/d.png"), {
    tool: "scrot", bin: "scrot", args: ["/tmp/d.png"]
  });
  assert.deepStrictEqual(buildLinuxScreenshotArgs("maim", "/tmp/m.png"), {
    tool: "maim", bin: "maim", args: ["/tmp/m.png"]
  });
  assert.strictEqual(buildLinuxScreenshotArgs("grim", ""), null);
  assert.strictEqual(buildLinuxScreenshotArgs("nope", "/tmp/x.png"), null);
});

check("per-display screenshot targeting helpers", () => {
  const bounds = summarizeDesktopScreenBounds([
    { id: 11, bounds: { x: 0, y: 0, width: 1920, height: 1080 }, scaleFactor: 1, primary: true, label: "eDP-1" },
    { id: 22, bounds: { x: 1920, y: 0, width: 2560, height: 1440 }, scaleFactor: 1.25, label: "HDMI-A-1", internal: false }
  ], { primaryId: 11 });
  assert.strictEqual(bounds.ok, true);
  const primary = resolveScreenshotDisplayTarget({}, bounds);
  assert.strictEqual(primary.ok, true);
  assert.strictEqual(primary.targeted, false);
  assert.strictEqual(primary.displayId, 11);
  assert.strictEqual(primary.primary, true);
  const byIndex = resolveScreenshotDisplayTarget({ displayIndex: 1 }, bounds);
  assert.strictEqual(byIndex.ok, true);
  assert.strictEqual(byIndex.targeted, true);
  assert.strictEqual(byIndex.displayId, 22);
  assert.match(byIndex.displayLabel, /HDMI/i);
  const byName = resolveScreenshotDisplayTarget({ displayName: "hdmi-a-1" }, bounds);
  assert.strictEqual(byName.ok, true);
  assert.strictEqual(byName.displayId, 22);
  const missing = resolveScreenshotDisplayTarget({ displayId: 999 }, bounds);
  assert.strictEqual(missing.ok, false);
  assert.strictEqual(missing.code, "UNKNOWN_DISPLAY");
  const thumb = screenshotDisplayThumbnailSize(byIndex.display);
  assert.strictEqual(thumb.width, Math.round(2560 * 1.25));
  assert.strictEqual(thumb.height, Math.round(1440 * 1.25));
  const region = screenshotDisplayCaptureRegion(byIndex.display);
  assert.strictEqual(region.ok, true);
  assert.strictEqual(region.geometry, "2560x1440+1920+0");
  assert.strictEqual(region.scrotRegion, "1920,0,2560,1440");
  const sources = [
    { id: "s0", display_id: "11", name: "Screen 1" },
    { id: "s1", display_id: "22", name: "HDMI-A-1" }
  ];
  const picked = pickDesktopCapturerSourceForDisplay(sources, byIndex);
  assert.strictEqual(picked.ok, true);
  assert.strictEqual(picked.source.display_id, "22");
  assert.strictEqual(picked.matchedBy, "display_id");
  const meta = pickScreenshotDisplayMeta(byIndex);
  assert.strictEqual(meta.displayTargeted, true);
  assert.strictEqual(formatScreenshotDisplayNote(meta), " @HDMI-A-1");
  assert.deepStrictEqual(buildMacosScreenshotArgs("/tmp/m.png", "screencapture", { displayIndex: 1 }), {
    tool: "screencapture",
    bin: "screencapture",
    args: ["-x", "-t", "png", "-D", "2", "/tmp/m.png"]
  });
  assert.deepStrictEqual(buildLinuxScreenshotArgs("grim", "/tmp/g.png", { display: byIndex.display }), {
    tool: "grim",
    bin: "grim",
    args: ["-o", "HDMI-A-1", "/tmp/g.png"]
  });
  // Electron marketing labels must not become grim -o args.
  assert.deepStrictEqual(
    buildLinuxScreenshotArgs("grim", "/tmp/g2.png", {
      display: { x: 0, y: 0, width: 100, height: 100, label: "Built-in Retina Display" }
    }),
    { tool: "grim", bin: "grim", args: ["/tmp/g2.png"] }
  );
  assert.deepStrictEqual(buildLinuxScreenshotArgs("maim", "/tmp/m2.png", { display: byIndex.display }), {
    tool: "maim",
    bin: "maim",
    args: ["-g", "2560x1440+1920+0", "/tmp/m2.png"]
  });
  assert.deepStrictEqual(buildLinuxScreenshotArgs("import", "/tmp/i.png", { display: byIndex.display }), {
    tool: "import",
    bin: "import",
    args: ["-window", "root", "-crop", "2560x1440+1920+0", "/tmp/i.png"]
  });
  assert.deepStrictEqual(buildLinuxScreenshotArgs("scrot", "/tmp/s2.png", { display: byIndex.display }), {
    tool: "scrot",
    bin: "scrot",
    args: ["-a", "1920,0,2560,1440", "/tmp/s2.png"]
  });
  const ps = buildWindowsScreenshotPowerShell("C:\\tmp\\a.png", byIndex.display);
  assert.match(ps, /New-Object System\.Drawing\.Rectangle 1920,0,2560,1440/);
  const psPrimary = buildWindowsScreenshotPowerShell("C:\\tmp\\b.png", null);
  assert.match(psPrimary, /PrimaryScreen\.Bounds/);
});

check("pngFileLooksCaptureWorthy size heuristic", () => {
  assert.strictEqual(pngFileLooksCaptureWorthy(0), false);
  assert.strictEqual(pngFileLooksCaptureWorthy(120), false);
  assert.strictEqual(pngFileLooksCaptureWorthy(800), true);
  assert.strictEqual(pngFileLooksCaptureWorthy(2048, 1000), true);
  assert.strictEqual(pngFileLooksCaptureWorthy(null), false);
});

check("waylandScreenshotHint mentions grim/flameshot/maim CLI fallback", () => {
  assert.match(waylandScreenshotHint(), /grim/i);
  assert.match(waylandScreenshotHint(), /spectacle/i);
  assert.match(waylandScreenshotHint(), /scrot/i);
  assert.match(waylandScreenshotHint(), /flameshot/i);
  assert.match(waylandScreenshotHint(), /maim/i);
});

check("macosScreenshotHint mentions Screen Recording + screencapture", () => {
  assert.match(macosScreenshotHint(), /Screen Recording/i);
  assert.match(macosScreenshotHint(), /screencapture/i);
  assert.match(macosScreenshotHint(), /Privacy & Security/i);
  assert.match(macosScreenshotHint(), /Privacy_ScreenCapture/);
});

check("macosScreenRecordingSettingsUrl is x-apple privacy deep-link", () => {
  assert.strictEqual(
    macosScreenRecordingSettingsUrl(),
    "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture"
  );
  assert.strictEqual(MACOS_SCREEN_RECORDING_SETTINGS_URL, macosScreenRecordingSettingsUrl());
});

check("isSafeDesktopExternalUrl allows http(s) and Screen Recording / Accessibility deep-links only", () => {
  assert.strictEqual(isSafeDesktopExternalUrl("https://example.com/a"), true);
  assert.strictEqual(isSafeDesktopExternalUrl("http://127.0.0.1:3000"), true);
  assert.strictEqual(isSafeDesktopExternalUrl(MACOS_SCREEN_RECORDING_SETTINGS_URL), true);
  assert.strictEqual(isSafeDesktopExternalUrl(MACOS_ACCESSIBILITY_SETTINGS_URL), true);
  assert.strictEqual(
    isSafeDesktopExternalUrl("x-apple.systempreferences:com.apple.Settings.extension?Privacy_ScreenCapture"),
    true
  );
  assert.strictEqual(
    isSafeDesktopExternalUrl("x-apple.systempreferences:com.apple.Settings.extension?Privacy_Accessibility"),
    true
  );
  assert.strictEqual(isSafeDesktopExternalUrl("file:///etc/passwd"), false);
  assert.strictEqual(isSafeDesktopExternalUrl("javascript:alert(1)"), false);
  assert.strictEqual(isSafeDesktopExternalUrl("x-apple.systempreferences:com.apple.preference.security"), false);
  assert.strictEqual(isSafeDesktopExternalUrl(""), false);
});

check("macosAccessibilitySettingsUrl is x-apple privacy deep-link", () => {
  assert.strictEqual(
    macosAccessibilitySettingsUrl(),
    "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"
  );
  assert.strictEqual(MACOS_ACCESSIBILITY_SETTINGS_URL, macosAccessibilitySettingsUrl());
  assert.match(macosAccessibilityHint(), /Accessibility/i);
  assert.match(macosAccessibilityHint(), /Privacy_Accessibility/);
  assert.match(macosAccessibilityHint(), /osascript|CGEvent|System Events/i);
});

check("describeAccessibilityPermissionGuidance darwin opens Accessibility", () => {
  const g = describeAccessibilityPermissionGuidance({}, "darwin");
  assert.strictEqual(g.kind, "macos-accessibility");
  assert.strictEqual(g.canOpenSettings, true);
  assert.strictEqual(g.settingsUrl, MACOS_ACCESSIBILITY_SETTINGS_URL);
  assert.match(g.hint, /Accessibility/i);
});

check("describeAccessibilityPermissionGuidance win32 has no deep-link", () => {
  const g = describeAccessibilityPermissionGuidance({}, "win32");
  assert.strictEqual(g.kind, "windows-ui");
  assert.strictEqual(g.canOpenSettings, false);
  assert.strictEqual(g.settingsUrl, "");
  assert.match(g.hint, /clickAx\/listAx\/focusAx\/setValueAx\/toggleAx\/selectAx|UI Automation/i);
  assert.match(g.hint, /menuAx|ExpandCollapse/i);
});

check("describeDesktopUiUnsupported darwin keeps Accessibility URL; linux mentions xdotool/wtype", () => {
  const d = describeDesktopUiUnsupported("darwin");
  assert.strictEqual(d.ok, false);
  assert.strictEqual(d.code, "DESKTOP_UI_UNSUPPORTED");
  assert.match(d.error, /DESKTOP_UI_UNSUPPORTED/);
  assert.match(d.error, /Accessibility/i);
  assert.strictEqual(d.accessibilitySettingsUrl, MACOS_ACCESSIBILITY_SETTINGS_URL);
  assert.match(d.hint, /openAccessibilitySettings/);
  const linux = describeDesktopUiUnsupported("linux");
  assert.strictEqual(linux.ok, false);
  assert.strictEqual(linux.code, "DESKTOP_UI_UNSUPPORTED");
  assert.match(linux.error, /xdotool/i);
  assert.match(linux.error, /wtype|ydotool/i);
  assert.match(linux.error, /DISPLAY|X11|XWayland/i);
  assert.match(linux.hint, /wtype|ydotool/i);
  assert.strictEqual(linux.accessibilitySettingsUrl, undefined);
});

check("describeAccessibilityPermissionGuidance linux is desktop-ui", () => {
  const g = describeAccessibilityPermissionGuidance({ DISPLAY: ":0" }, "linux");
  assert.strictEqual(g.kind, "linux-desktop-ui");
  assert.strictEqual(g.canOpenSettings, false);
  assert.match(g.hint, /xdotool/i);
  assert.match(g.hint, /wtype|ydotool/i);
  assert.match(g.hint, /moveMouse|click|typeText|hotkey/i);
  assert.match(linuxDesktopUiHint(), /X11|XWayland/i);
  assert.match(linuxDesktopUiHint(), /ydotool/i);
  assert.match(linuxDesktopUiHint(), /moveMouse\/click/i);
});

check("resolveLinuxDesktopUiSupport prefers xdotool; Wayland keyboard/mouse via wtype/ydotool", () => {
  const noDisp = resolveLinuxDesktopUiSupport({
    display: { platform: "linux", x11: false, wayland: true, display: "", waylandDisplay: "wayland-0" },
    hasXdotool: true
  });
  assert.strictEqual(noDisp.ok, false);
  assert.strictEqual(noDisp.code, "LINUX_UI_NO_DISPLAY");
  const missing = resolveLinuxDesktopUiSupport({
    display: { platform: "linux", x11: true, wayland: false, display: ":0" },
    hasXdotool: false,
    action: "click"
  });
  assert.strictEqual(missing.ok, false);
  assert.strictEqual(missing.code, "XDOTOOL_MISSING");
  const ok = resolveLinuxDesktopUiSupport({
    display: { platform: "linux", x11: true, wayland: false, display: ":0" },
    hasXdotool: true
  });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.engine, "xdotool");
  const wtypeOk = resolveLinuxDesktopUiSupport({
    display: { platform: "linux", x11: false, wayland: true, display: "", waylandDisplay: "wayland-0" },
    hasXdotool: false,
    hasWtype: true,
    action: "typeText"
  });
  assert.strictEqual(wtypeOk.ok, true);
  assert.strictEqual(wtypeOk.engine, "wtype");
  assert.strictEqual(wtypeOk.keyboardOnly, true);
  const ydoOk = resolveLinuxDesktopUiSupport({
    display: { platform: "linux", x11: false, wayland: true, display: "", waylandDisplay: "wayland-0" },
    hasYdotool: true,
    action: "hotkey"
  });
  assert.strictEqual(ydoOk.ok, true);
  assert.strictEqual(ydoOk.engine, "ydotool");
  assert.strictEqual(ydoOk.keyboardOnly, false);
  const mouseWaylandNoTool = resolveLinuxDesktopUiSupport({
    display: { platform: "linux", x11: false, wayland: true, display: "", waylandDisplay: "wayland-0" },
    hasWtype: true,
    action: "moveMouse"
  });
  assert.strictEqual(mouseWaylandNoTool.ok, false);
  assert.strictEqual(mouseWaylandNoTool.code, "LINUX_UI_NO_DISPLAY");
  const mouseWaylandYdo = resolveLinuxDesktopUiSupport({
    display: { platform: "linux", x11: false, wayland: true, display: "", waylandDisplay: "wayland-0" },
    hasWtype: true,
    hasYdotool: true,
    action: "moveMouse"
  });
  assert.strictEqual(mouseWaylandYdo.ok, true);
  assert.strictEqual(mouseWaylandYdo.engine, "ydotool");
  assert.strictEqual(mouseWaylandYdo.keyboardOnly, false);
  const mouseNoDispYdo = resolveLinuxDesktopUiSupport({
    display: { platform: "linux", x11: true, wayland: false, display: ":0" },
    hasXdotool: false,
    hasYdotool: true,
    action: "click"
  });
  assert.strictEqual(mouseNoDispYdo.ok, true);
  assert.strictEqual(mouseNoDispYdo.engine, "ydotool");
  const probeYdo = resolveLinuxDesktopUiSupport({
    display: { platform: "linux", x11: false, wayland: true, display: "", waylandDisplay: "wayland-0" },
    hasWtype: true,
    hasYdotool: true
  });
  assert.strictEqual(probeYdo.ok, true);
  assert.strictEqual(probeYdo.engine, "ydotool");
  assert.strictEqual(probeYdo.keyboardOnly, false);
  assert.strictEqual(isLinuxDesktopKeyboardAction("typeText"), true);
  assert.strictEqual(isLinuxDesktopMouseAction("click"), true);
  assert.strictEqual(linuxDesktopUiHasDisplay({ display: ":1" }), true);
  assert.strictEqual(linuxDesktopUiHasDisplay({ x11: false, display: "" }), false);
  assert.strictEqual(linuxDesktopUiHasWayland({ waylandDisplay: "wayland-1" }), true);
});

check("resolveDesktopMouseClickOptions button/clicks/aliases", () => {
  assert.strictEqual(normalizeDesktopMouseButton("rmb"), "right");
  assert.strictEqual(normalizeDesktopMouseButton(2), "middle");
  assert.strictEqual(normalizeDesktopMouseButton("nope"), null);
  assert.strictEqual(normalizeDesktopMouseButton("touch"), "left");
  assert.strictEqual(normalizeDesktopMouseButton("pen"), "left");
  assert.strictEqual(normalizeDesktopMouseButton("stylus"), "left");
  assert.strictEqual(normalizeDesktopMouseButton("eraser"), "right");
  assert.strictEqual(normalizeDesktopMouseButton("barrel"), "right");
  assert.strictEqual(normalizeDesktopMouseButton("x1"), "back");
  assert.strictEqual(normalizeDesktopMouseButton("x2"), "forward");
  assert.strictEqual(normalizeDesktopMouseButton("side"), "back");
  assert.strictEqual(normalizeDesktopMouseButton(4), "back");
  assert.strictEqual(normalizeDesktopMouseButton(5), "forward");
  assert.strictEqual(normalizeDesktopMouseClickCount(9), DESKTOP_MOUSE_CLICK_COUNT_MAX);
  assert.strictEqual(normalizeDesktopMouseClickCount(0), 1);
  const dbl = resolveDesktopMouseClickOptions("doubleClick", { x: 1, y: 2 });
  assert.strictEqual(dbl.ok, true);
  assert.strictEqual(dbl.type, "click");
  assert.strictEqual(dbl.button, "left");
  assert.strictEqual(dbl.clicks, 2);
  assert.strictEqual(dbl.clicksExplicit, true);
  const right = resolveDesktopMouseClickOptions("rightClick", {});
  assert.strictEqual(right.button, "right");
  assert.strictEqual(right.clicks, 1);
  const mid = resolveDesktopMouseClickOptions("click", { button: "middle", clicks: 2 });
  assert.strictEqual(mid.button, "middle");
  assert.strictEqual(mid.clicks, 2);
  const back = resolveDesktopMouseClickOptions("backClick", {});
  assert.strictEqual(back.ok, true);
  assert.strictEqual(back.button, "back");
  const fwd = resolveDesktopMouseClickOptions("forwardClick", { clicks: 2 });
  assert.strictEqual(fwd.button, "forward");
  assert.strictEqual(fwd.clicks, 2);
  const pen = resolveDesktopMouseClickOptions("penClick", {});
  assert.strictEqual(pen.button, "left");
  const touch = resolveDesktopMouseClickOptions("click", { button: "touch" });
  assert.strictEqual(touch.button, "left");
  const bad = resolveDesktopMouseClickOptions("click", { button: "banana" });
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.code, "BAD_MOUSE_BUTTON");
  const move = resolveDesktopMouseClickOptions("moveMouse", { button: "right", clicks: 2 });
  assert.strictEqual(move.type, "moveMouse");
  assert.strictEqual(move.clicks, 0);
  assert.strictEqual(linuxXdotoolBtnNumber("right"), 3);
  assert.strictEqual(linuxXdotoolBtnNumber("back"), 8);
  assert.strictEqual(linuxXdotoolBtnNumber("forward"), 9);
  assert.strictEqual(linuxYdotoolBtnCode("right"), LINUX_YDOTOOL_BTN_RIGHT_CLICK);
  assert.strictEqual(linuxYdotoolBtnCode("middle"), LINUX_YDOTOOL_BTN_MIDDLE_CLICK);
  assert.strictEqual(linuxYdotoolBtnCode("back"), LINUX_YDOTOOL_BTN_BACK_CLICK);
  assert.strictEqual(linuxYdotoolBtnCode("forward"), LINUX_YDOTOOL_BTN_FORWARD_CLICK);
  assert.strictEqual(linuxYdotoolBtnDownCode("back"), "0x43");
  assert.strictEqual(linuxYdotoolBtnUpCode("forward"), "0x84");
  assert.deepStrictEqual(windowsMouseButtonFlags("right"), { down: 0x0008, up: 0x0010, data: 0 });
  assert.deepStrictEqual(windowsMouseButtonFlags("middle"), { down: 0x0020, up: 0x0040, data: 0 });
  assert.deepStrictEqual(windowsMouseButtonFlags("back"), { down: 0x0080, up: 0x0100, data: 0x0001 });
  assert.deepStrictEqual(windowsMouseButtonFlags("forward"), { down: 0x0080, up: 0x0100, data: 0x0002 });
  const psRight = buildWindowsMousePowerShell("click", 5, 6, { button: "right" });
  assert.match(psRight, /SetCursorPos\(5,6\)/);
  assert.match(psRight, /mouse_event\(8,/);
  assert.match(psRight, /mouse_event\(16,/);
  const psBack = buildWindowsMousePowerShell("backClick", 5, 6, {});
  assert.match(psBack, /mouse_event\(128,0,0,1,/);
  assert.match(psBack, /mouse_event\(256,0,0,1,/);
  const psFwd = buildWindowsMousePowerShell("click", 1, 2, { button: "forward" });
  assert.match(psFwd, /mouse_event\(128,0,0,2,/);
  assert.match(psFwd, /mouse_event\(256,0,0,2,/);
  const psDbl = buildWindowsMousePowerShell("doubleClick", 1, 2, {});
  assert.strictEqual((psDbl.match(/mouse_event\(2,/g) || []).length, 2);
  const jxaBack = buildMacosMouseJxaScript("backClick", 10, 20, {});
  assert.match(jxaBack, /kCGEventOtherMouseDown/);
  assert.match(jxaBack, /, 3\);/);
  const jxaFwd = buildMacosMouseJxaScript("click", 10, 20, { button: "forward" });
  assert.match(jxaFwd, /, 4\);/);
  const xdBack = buildLinuxXdotoolMouseCommand("backClick", 3, 4, "xdotool", {});
  assert.match(xdBack, /click 8/);
  const ydFwd = buildLinuxYdotoolMouseCommand("forwardClick", 3, 4, "ydotool", {});
  assert.match(ydFwd, /click 0xC4/);
  const dragBack = buildWindowsMouseDragPowerShell(1, 2, 11, 12, { button: "back", steps: 1 });
  assert.match(dragBack, /mouse_event\(128,0,0,1,/);
  assert.match(dragBack, /mouse_event\(256,0,0,1,/);
  assert.strictEqual(isLinuxDesktopMouseAction("doubleClick"), true);
  assert.strictEqual(isLinuxDesktopMouseAction("rightClick"), true);
  assert.strictEqual(isLinuxDesktopMouseAction("middleClick"), true);
  assert.strictEqual(isLinuxDesktopMouseAction("backClick"), true);
  assert.strictEqual(isLinuxDesktopMouseAction("forwardClick"), true);
  assert.strictEqual(isLinuxDesktopMouseAction("touchClick"), true);
  assert.strictEqual(isLinuxDesktopMouseAction("penClick"), true);
});

check("resolveDesktopMouseScrollOptions dx/dy/direction + builders", () => {
  assert.strictEqual(isDesktopMouseScrollAction("scroll"), true);
  assert.strictEqual(isDesktopMouseScrollAction("mouseWheel"), true);
  assert.strictEqual(isDesktopMouseScrollAction("click"), false);
  assert.strictEqual(isLinuxDesktopMouseAction("scroll"), true);
  assert.strictEqual(normalizeDesktopMouseScrollDelta(99), DESKTOP_MOUSE_SCROLL_DELTA_MAX);
  assert.strictEqual(normalizeDesktopMouseScrollDelta(-3), -3);
  assert.strictEqual(formatDesktopMouseScrollDelta(3), "+3");
  assert.strictEqual(formatDesktopMouseScrollDelta(-2), "-2");
  const def = resolveDesktopMouseScrollOptions("scroll", {});
  assert.strictEqual(def.ok, true);
  assert.strictEqual(def.dy, DESKTOP_MOUSE_SCROLL_DEFAULT);
  assert.strictEqual(def.dx, 0);
  assert.strictEqual(def.moveCursor, false);
  const up = resolveDesktopMouseScrollOptions("wheel", { direction: "up", amount: 5 });
  assert.strictEqual(up.dy, -5);
  assert.strictEqual(up.dx, 0);
  const right = resolveDesktopMouseScrollOptions("scroll", { direction: "right", notches: 2 });
  assert.strictEqual(right.dx, 2);
  assert.strictEqual(right.dy, 0);
  const both = resolveDesktopMouseScrollOptions("scroll", { dx: 1, dy: -4, x: 10, y: 20 });
  assert.strictEqual(both.dx, 1);
  assert.strictEqual(both.dy, -4);
  assert.strictEqual(both.moveCursor, true);
  assert.strictEqual(both.x, 10);
  assert.strictEqual(both.y, 20);
  const badDir = resolveDesktopMouseScrollOptions("scroll", { direction: "diagonal" });
  assert.strictEqual(badDir.ok, false);
  assert.strictEqual(badDir.code, "BAD_MOUSE_SCROLL");
  const zero = resolveDesktopMouseScrollOptions("scroll", { dx: 0, dy: 0 });
  assert.strictEqual(zero.ok, false);
  assert.strictEqual(zero.code, "BAD_MOUSE_SCROLL");
  const ps = buildWindowsMouseScrollPowerShell(8, 9, 0, 3, { moveCursor: true });
  assert.match(ps, /SetCursorPos\(8,9\)/);
  assert.match(ps, /mouse_event\(0x0800,/);
  assert.match(ps, /\[uint32\]-360/);
  const psH = buildWindowsMouseScrollPowerShell(0, 0, 2, 0, { moveCursor: false });
  assert.doesNotMatch(psH, /::SetCursorPos\(/);
  assert.match(psH, /mouse_event\(0x1000,/);
  assert.match(psH, /\[uint32\]240/);
  const jxa = buildMacosMouseScrollJxaScript(1, 2, 0, 3, { moveCursor: true });
  assert.match(jxa, /CGEventCreateScrollWheelEvent/);
  assert.match(jxa, /kCGScrollEventUnitLine, 2, -3, 0/);
  assert.match(jxa, /CGEventCreateMouseEvent/);
  const xdDown = buildLinuxXdotoolScrollCommand(10, 20, 0, 3, "xdotool", { moveCursor: true });
  assert.strictEqual(xdDown, "xdotool mousemove --sync 10 20 click --repeat 3 --delay 40 5");
  const xdUp = buildLinuxXdotoolScrollCommand(0, 0, 0, -1, "xdotool", { moveCursor: false });
  assert.strictEqual(xdUp, "xdotool click 4");
  const xdRight = buildLinuxXdotoolScrollCommand(0, 0, 2, 0, "xdotool", {});
  assert.strictEqual(xdRight, "xdotool click --repeat 2 --delay 40 7");
  const yd = buildLinuxYdotoolScrollCommand(100, 200, 0, 3, "ydotool", { moveCursor: true });
  assert.strictEqual(yd, "ydotool mousemove --absolute -x 100 -y 200 && ydotool mousemove -w -- 0 -3");
  const ydLeft = buildLinuxYdotoolScrollCommand(0, 0, -2, 0, "ydotool", {});
  assert.strictEqual(ydLeft, "ydotool mousemove -w -- -2 0");
  const routed = buildLinuxDesktopMouseCommand("scroll", 5, 6, "xdotool", "xdotool", {
    dx: 0,
    dy: 1,
    moveCursor: true
  });
  assert.strictEqual(routed.engine, "xdotool");
  assert.strictEqual(routed.command, "xdotool mousemove --sync 5 6 click 5");
  const routedY = buildLinuxDesktopMouseCommand("scroll", 0, 0, "ydotool", "ydotool", { dx: 1, dy: -1 });
  assert.strictEqual(routedY.command, "ydotool mousemove -w -- 1 1");
});

check("resolveDesktopMouseDragOptions + builders", () => {
  assert.strictEqual(isDesktopMouseDragAction("drag"), true);
  assert.strictEqual(isDesktopMouseDragAction("dragTo"), true);
  assert.strictEqual(isDesktopMouseDragAction("mouseDrag"), true);
  assert.strictEqual(isDesktopMouseDragAction("clickDrag"), true);
  assert.strictEqual(isDesktopMouseDragAction("scroll"), false);
  assert.strictEqual(isLinuxDesktopMouseAction("drag"), true);
  assert.strictEqual(normalizeDesktopMouseDragSteps(99), DESKTOP_MOUSE_DRAG_STEPS_MAX);
  assert.strictEqual(normalizeDesktopMouseDragSteps(0), DESKTOP_MOUSE_DRAG_STEPS_DEFAULT);
  assert.strictEqual(linuxYdotoolBtnDownCode("left"), "0x40");
  assert.strictEqual(linuxYdotoolBtnUpCode("right"), "0x81");
  assert.strictEqual(linuxYdotoolBtnDownCode("middle"), "0x42");
  const abs = resolveDesktopMouseDragOptions("drag", { x: 10, y: 20, toX: 110, toY: 40 });
  assert.strictEqual(abs.ok, true);
  assert.strictEqual(abs.type, "drag");
  assert.strictEqual(abs.x, 10);
  assert.strictEqual(abs.y, 20);
  assert.strictEqual(abs.toX, 110);
  assert.strictEqual(abs.toY, 40);
  assert.strictEqual(abs.button, "left");
  assert.strictEqual(abs.steps, DESKTOP_MOUSE_DRAG_STEPS_DEFAULT);
  const rel = resolveDesktopMouseDragOptions("dragTo", { fromX: 5, fromY: 6, dx: 10, dy: -2, button: "right", steps: 3 });
  assert.strictEqual(rel.ok, true);
  assert.strictEqual(rel.x, 5);
  assert.strictEqual(rel.y, 6);
  assert.strictEqual(rel.toX, 15);
  assert.strictEqual(rel.toY, 4);
  assert.strictEqual(rel.button, "right");
  assert.strictEqual(rel.steps, 3);
  const nested = resolveDesktopMouseDragOptions("mouseDrag", { from: { x: 1, y: 2 }, to: { x: 3, y: 4 } });
  assert.strictEqual(nested.ok, true);
  assert.strictEqual(nested.toX, 3);
  assert.strictEqual(nested.toY, 4);
  const bad = resolveDesktopMouseDragOptions("drag", { x: 1, y: 2 });
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.code, "BAD_MOUSE_DRAG");
  const badBtn = resolveDesktopMouseDragOptions("drag", { x: 1, y: 2, toX: 3, toY: 4, button: "banana" });
  assert.strictEqual(badBtn.ok, false);
  assert.strictEqual(badBtn.code, "BAD_MOUSE_BUTTON");
  const sideDrag = resolveDesktopMouseDragOptions("drag", { x: 1, y: 2, toX: 3, toY: 4, button: "side" });
  assert.strictEqual(sideDrag.ok, true);
  assert.strictEqual(sideDrag.button, "back");
  assert.strictEqual(formatDesktopMouseDragDelta({ x: 1, y: 2, toX: 3, toY: 4 }), "@1,2→3,4");
  assert.strictEqual(formatDesktopMouseDragDelta({ x: 1, y: 2, toX: 3, toY: 4, button: "right" }), "@1,2→3,4 right");
  assert.strictEqual(formatDesktopMouseDragDelta({ x: 1, y: 2, toX: 3, toY: 4, button: "back" }), "@1,2→3,4 back");
  const pts = desktopMouseDragWaypoints(0, 0, 100, 0, 3);
  assert.strictEqual(pts.length, 3);
  assert.strictEqual(pts[0].x, 25);
  assert.strictEqual(pts[1].x, 50);
  assert.strictEqual(pts[2].x, 75);
  const ps = buildWindowsMouseDragPowerShell(1, 2, 11, 12, { button: "left", steps: 2 });
  assert.match(ps, /SetCursorPos\(1,2\)/);
  assert.match(ps, /mouse_event\(2,/); // left down
  assert.match(ps, /SetCursorPos\(11,12\)/);
  assert.match(ps, /mouse_event\(4,/); // left up
  const jxa = buildMacosMouseDragJxaScript(1, 2, 11, 12, { button: "right", steps: 1 });
  assert.match(jxa, /kCGEventRightMouseDown/);
  assert.match(jxa, /kCGEventRightMouseDragged/);
  assert.match(jxa, /kCGEventRightMouseUp/);
  const xd = buildLinuxXdotoolDragCommand(10, 20, 30, 40, "xdotool", { steps: 1 });
  assert.match(xd, /^xdotool mousemove --sync 10 20 mousedown 1 /);
  assert.match(xd, /mousemove --sync 30 40 mouseup 1$/);
  assert.match(xd, /mousemove --sync 20 30/); // midpoint for 1 step
  const yd = buildLinuxYdotoolDragCommand(10, 20, 30, 40, "ydotool", { button: "middle", steps: 1 });
  assert.match(yd, /ydotool mousemove --absolute -x 10 -y 20 && ydotool click 0x42/);
  assert.match(yd, /ydotool click 0x82$/);
  const routed = buildLinuxDesktopMouseCommand("drag", 5, 6, "xdotool", "xdotool", {
    toX: 15,
    toY: 16,
    steps: 1
  });
  assert.strictEqual(routed.engine, "xdotool");
  assert.match(routed.command, /mousedown 1/);
  const routedY = buildLinuxDesktopMouseCommand("dragTo", 1, 2, "ydotool", "ydotool", {
    toX: 3,
    toY: 4,
    button: "left",
    steps: 1
  });
  assert.strictEqual(routedY.engine, "ydotool");
  assert.match(routedY.command, /click 0x40/);
  assert.match(routedY.command, /click 0x80$/);
  // Multi-monitor: negative from/to + relative dx left of primary.
  const neg = resolveDesktopMouseDragOptions("drag", { x: -100, y: 50, toX: -20, toY: 60 });
  assert.strictEqual(neg.ok, true);
  assert.strictEqual(neg.x, -100);
  assert.strictEqual(neg.toX, -20);
  const relLeft = resolveDesktopMouseDragOptions("dragTo", { fromX: -10, fromY: 5, dx: -30, dy: 0 });
  assert.strictEqual(relLeft.ok, true);
  assert.strictEqual(relLeft.toX, -40);
  assert.strictEqual(relLeft.toY, 5);
});

check("multi-monitor screen bounds clamp / reject / off", () => {
  assert.strictEqual(normalizeDesktopMouseCoord(-12.4), -12);
  assert.strictEqual(resolveDesktopMouseScreenClampMode({}), "clamp");
  assert.strictEqual(resolveDesktopMouseScreenClampMode({ screenClamp: "reject" }), "reject");
  assert.strictEqual(resolveDesktopMouseScreenClampMode({ screenClamp: false }), "off");
  assert.strictEqual(resolveDesktopMouseScreenClampMode({ clamp: "off" }), "off");
  const empty = summarizeDesktopScreenBounds([]);
  assert.strictEqual(empty.ok, false);
  assert.strictEqual(empty.code, "NO_DISPLAYS");
  const bounds = summarizeDesktopScreenBounds(
    [
      { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 } },
      { id: 2, bounds: { x: -1920, y: 100, width: 1920, height: 1080 } }
    ],
    { primaryId: 1 }
  );
  assert.strictEqual(bounds.ok, true);
  assert.strictEqual(bounds.minX, -1920);
  assert.strictEqual(bounds.minY, 0);
  assert.strictEqual(bounds.maxX, 1919);
  assert.strictEqual(bounds.maxY, 1179);
  assert.strictEqual(bounds.displayCount, 2);
  assert.strictEqual(bounds.width, 3840);
  assert.match(bounds.summary, /2 displays/);
  assert.match(formatDesktopScreenBoundsSummary(bounds), /3840×1180/);
  const leftMon = clampDesktopMousePoint(-100, 150, bounds);
  assert.strictEqual(leftMon.ok, true);
  assert.strictEqual(leftMon.x, -100);
  assert.strictEqual(leftMon.clamped, false);
  const far = clampDesktopMousePoint(-5000, 50, bounds);
  assert.strictEqual(far.ok, true);
  assert.strictEqual(far.x, -1920);
  assert.strictEqual(far.clamped, true);
  const rej = clampDesktopMousePoint(-5000, 50, bounds, { mode: "reject" });
  assert.strictEqual(rej.ok, false);
  assert.strictEqual(rej.code, "OUT_OF_SCREEN");
  const off = clampDesktopMousePoint(-5000, 50, bounds, { mode: "off" });
  assert.strictEqual(off.ok, true);
  assert.strictEqual(off.x, -5000);
  assert.strictEqual(off.outOfBounds, true);
  const legacy = clampDesktopMousePoint(-5, 10, null, { mode: "clamp" });
  assert.strictEqual(legacy.x, 0);
  assert.strictEqual(legacy.clamped, true);
  const dragClamp = applyDesktopMouseScreenClamp(
    { x: -5000, y: 10, toX: 5000, toY: 2000 },
    bounds,
    { screenClamp: "clamp" }
  );
  assert.strictEqual(dragClamp.ok, true);
  assert.strictEqual(dragClamp.x, -1920);
  assert.strictEqual(dragClamp.toX, 1919);
  assert.strictEqual(dragClamp.toY, 1179);
  assert.strictEqual(dragClamp.clamped, true);
  const dragReject = applyDesktopMouseScreenClamp(
    { x: -5000, y: 10, toX: 100, toY: 100 },
    bounds,
    { screenClamp: "reject" }
  );
  assert.strictEqual(dragReject.ok, false);
  assert.strictEqual(dragReject.code, "OUT_OF_SCREEN");
  const scrollNeg = resolveDesktopMouseScrollOptions("scroll", { dy: 2, x: -50, y: 20 });
  assert.strictEqual(scrollNeg.ok, true);
  assert.strictEqual(scrollNeg.x, -50);
  assert.strictEqual(scrollNeg.moveCursor, true);
});

check("per-display mouse targeting / origin offset", () => {
  const bounds = summarizeDesktopScreenBounds(
    [
      { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 } },
      { id: 2, bounds: { x: -1920, y: 100, width: 1920, height: 1080 } }
    ],
    { primaryId: 1 }
  );
  assert.strictEqual(bounds.ok, true);
  assert.strictEqual(resolveDesktopMouseDisplayRelative({}), true);
  assert.strictEqual(resolveDesktopMouseDisplayRelative({ coordSpace: "absolute" }), false);
  assert.strictEqual(resolveDesktopMouseDisplayRelative({ relative: false }), false);
  const none = resolveDesktopMouseDisplayTarget({}, bounds);
  assert.strictEqual(none.ok, true);
  assert.strictEqual(none.targeted, false);
  const primary = resolveDesktopMouseDisplayTarget({ display: "primary" }, bounds);
  assert.strictEqual(primary.ok, true);
  assert.strictEqual(primary.display.id, 1);
  assert.match(primary.displayLabel, /primary/);
  const byId = resolveDesktopMouseDisplayTarget({ displayId: 2 }, bounds);
  assert.strictEqual(byId.ok, true);
  assert.strictEqual(byId.display.x, -1920);
  assert.strictEqual(byId.displayIndex, 1);
  const byIndex = resolveDesktopMouseDisplayTarget({ displayIndex: 1 }, bounds);
  assert.strictEqual(byIndex.ok, true);
  assert.strictEqual(byIndex.display.id, 2);
  const missing = resolveDesktopMouseDisplayTarget({ displayId: 99 }, bounds);
  assert.strictEqual(missing.ok, false);
  assert.strictEqual(missing.code, "UNKNOWN_DISPLAY");
  const badIdx = resolveDesktopMouseDisplayTarget({ displayIndex: 5 }, bounds);
  assert.strictEqual(badIdx.ok, false);
  assert.strictEqual(badIdx.code, "UNKNOWN_DISPLAY");
  assert.strictEqual(formatDesktopMouseDisplayLabel({ id: 2 }, 1), "display #2");
  assert.strictEqual(formatDesktopMouseDisplayLabel({ primary: true, id: 1 }, 0), "display primary");
  const scoped = desktopMouseDisplayBounds(byId.display, 1);
  assert.strictEqual(scoped.minX, -1920);
  assert.strictEqual(scoped.maxX, -1);
  const off = offsetDesktopMousePointToDisplay(100, 50, byId.display);
  assert.strictEqual(off.x, -1820);
  assert.strictEqual(off.y, 150);
  assert.strictEqual(off.relativeX, 100);
  const applied = applyDesktopMouseDisplayOffset({ x: 10, y: 20 }, bounds, { displayId: 2 });
  assert.strictEqual(applied.ok, true);
  assert.strictEqual(applied.offsetApplied, true);
  assert.strictEqual(applied.x, -1910);
  assert.strictEqual(applied.y, 120);
  assert.strictEqual(applied.relativeX, 10);
  const abs = applyDesktopMouseDisplayOffset({ x: -1800, y: 120 }, bounds, {
    displayId: 2,
    coordSpace: "absolute"
  });
  assert.strictEqual(abs.ok, true);
  assert.strictEqual(abs.offsetApplied, false);
  assert.strictEqual(abs.x, -1800);
  assert.strictEqual(abs.displayLabel, "display #2");
  const noop = applyDesktopMouseDisplayOffset({ x: 5, y: 6, toX: 7, toY: 8 }, bounds, {});
  assert.strictEqual(noop.offsetApplied, false);
  assert.strictEqual(noop.x, 5);
  assert.strictEqual(noop.toX, 7);
  const resolved = resolveDesktopMouseActionCoords({ x: 100, y: 200 }, bounds, { displayId: 2 });
  assert.strictEqual(resolved.ok, true);
  assert.strictEqual(resolved.x, -1820);
  assert.strictEqual(resolved.y, 300);
  assert.strictEqual(resolved.offsetApplied, true);
  assert.strictEqual(resolved.displayId, 2);
  assert.match(resolved.displayLabel, /#2/);
  // Clamp relative overflow to selected display bounds.
  const clampedDisp = resolveDesktopMouseActionCoords({ x: 5000, y: 10 }, bounds, { displayId: 2 });
  assert.strictEqual(clampedDisp.ok, true);
  assert.strictEqual(clampedDisp.x, -1); // display maxX
  assert.strictEqual(clampedDisp.clamped, true);
  const rejectDisp = resolveDesktopMouseActionCoords({ x: 5000, y: 10 }, bounds, {
    displayId: 2,
    screenClamp: "reject"
  });
  assert.strictEqual(rejectDisp.ok, false);
  assert.strictEqual(rejectDisp.code, "OUT_OF_SCREEN");
  const unknown = resolveDesktopMouseActionCoords({ x: 1, y: 2 }, bounds, { displayId: "nope" });
  assert.strictEqual(unknown.ok, false);
  assert.strictEqual(unknown.code, "UNKNOWN_DISPLAY");
  const dragOff = resolveDesktopMouseActionCoords(
    { x: 0, y: 0, toX: 50, toY: 60 },
    bounds,
    { display: "primary" }
  );
  assert.strictEqual(dragOff.ok, true);
  assert.strictEqual(dragOff.x, 0);
  assert.strictEqual(dragOff.toX, 50);
  assert.strictEqual(dragOff.relativeToX, 50);
  assert.strictEqual(formatDesktopMouseDisplayOkSuffix(dragOff), " [display primary relative]");
  const meta = pickDesktopMouseCoordMeta(resolved, { success: true });
  assert.strictEqual(meta.displayId, 2);
  assert.strictEqual(meta.offsetApplied, true);
  assert.strictEqual(meta.relativeX, 100);
  assert.ok(meta.displayOrigin && meta.displayOrigin.x === -1920);
});

check("Settings clampRegion preference / apply default", () => {
  assert.strictEqual(DESKTOP_MOUSE_CLAMP_REGION_DEFAULT, "bounds");
  assert.strictEqual(normalizeDesktopMouseClampRegionPreference(undefined), "bounds");
  assert.strictEqual(normalizeDesktopMouseClampRegionPreference("workArea"), "workArea");
  assert.strictEqual(normalizeDesktopMouseClampRegionPreference("usable"), "workArea");
  assert.strictEqual(normalizeDesktopMouseClampRegionPreference("full"), "bounds");
  assert.strictEqual(normalizeDesktopMouseClampRegionPreference(true), "workArea");
  assert.strictEqual(formatDesktopMouseClampRegionLabel("workArea"), "workArea (usable)");
  assert.strictEqual(formatDesktopMouseClampRegionLabel("bounds"), "full bounds");
  assert.strictEqual(hasExplicitDesktopMouseClampRegion({}), false);
  assert.strictEqual(hasExplicitDesktopMouseClampRegion({ clampRegion: "workArea" }), true);
  assert.strictEqual(hasExplicitDesktopMouseClampRegion({ useWorkArea: false }), true);
  assert.strictEqual(hasExplicitDesktopMouseClampRegion({ region: "" }), false);
  const appliedWa = applyDesktopMouseClampRegionDefault({ action: "click", x: 1, y: 2 }, "workArea");
  assert.strictEqual(appliedWa.clampRegion, "workArea");
  assert.strictEqual(appliedWa.action, "click");
  const appliedKeep = applyDesktopMouseClampRegionDefault(
    { action: "click", clampRegion: "bounds" },
    "workArea"
  );
  assert.strictEqual(appliedKeep.clampRegion, "bounds");
  const appliedBool = applyDesktopMouseClampRegionDefault({ useWorkArea: true }, "bounds");
  assert.strictEqual(appliedBool.useWorkArea, true);
  assert.strictEqual(appliedBool.clampRegion, undefined);
  const appliedDefault = applyDesktopMouseClampRegionDefault({}, "bounds");
  assert.strictEqual(appliedDefault.clampRegion, "bounds");
  assert.strictEqual(resolveDesktopMouseClampRegion(appliedWa), "workArea");
  assert.strictEqual(resolveDesktopMouseClampRegion(appliedKeep), "bounds");
  const sumWa = summarizeDesktopMouseClampRegionPreference("usable");
  assert.strictEqual(sumWa.ok, true);
  assert.strictEqual(sumWa.desktopMouseClampRegion, "workArea");
  assert.strictEqual(sumWa.desktopMouseClampRegionDefault, "bounds");
  assert.strictEqual(sumWa.label, "workArea (usable)");
  const sumBounds = summarizeDesktopMouseClampRegionPreference("full");
  assert.strictEqual(sumBounds.desktopMouseClampRegion, "bounds");
  assert.strictEqual(sumBounds.label, "full bounds");
  // MCP/main apply path: preference workArea fills omitted clampRegion
  const mcpApplied = applyDesktopMouseClampRegionDefault({ action: "moveMouse", x: 10, y: 20 }, sumWa.desktopMouseClampRegion);
  assert.strictEqual(mcpApplied.clampRegion, "workArea");
  // Explicit MCP opt still wins over synced preference
  const mcpExplicit = applyDesktopMouseClampRegionDefault(
    { action: "click", clampRegion: "bounds" },
    sumWa.desktopMouseClampRegion
  );
  assert.strictEqual(mcpExplicit.clampRegion, "bounds");
});

check("Settings screenClamp preference / apply default", () => {
  assert.strictEqual(DESKTOP_MOUSE_SCREEN_CLAMP_DEFAULT, "clamp");
  assert.strictEqual(normalizeDesktopMouseScreenClampPreference(undefined), "clamp");
  assert.strictEqual(normalizeDesktopMouseScreenClampPreference("reject"), "reject");
  assert.strictEqual(normalizeDesktopMouseScreenClampPreference("strict"), "reject");
  assert.strictEqual(normalizeDesktopMouseScreenClampPreference(false), "off");
  assert.strictEqual(normalizeDesktopMouseScreenClampPreference("off"), "off");
  assert.strictEqual(normalizeDesktopMouseScreenClampPreference(true), "clamp");
  assert.strictEqual(formatDesktopMouseScreenClampLabel("reject"), "reject (strict)");
  assert.strictEqual(formatDesktopMouseScreenClampLabel("off"), "off (no clamp)");
  assert.strictEqual(formatDesktopMouseScreenClampLabel("clamp"), "clamp (snap)");
  assert.strictEqual(hasExplicitDesktopMouseScreenClamp({}), false);
  assert.strictEqual(hasExplicitDesktopMouseScreenClamp({ screenClamp: "reject" }), true);
  assert.strictEqual(hasExplicitDesktopMouseScreenClamp({ clamp: false }), true);
  assert.strictEqual(hasExplicitDesktopMouseScreenClamp({ clampScreen: "" }), false);
  const appliedReject = applyDesktopMouseScreenClampDefault({ action: "click", x: 1, y: 2 }, "reject");
  assert.strictEqual(appliedReject.screenClamp, "reject");
  assert.strictEqual(appliedReject.action, "click");
  const appliedKeep = applyDesktopMouseScreenClampDefault(
    { action: "click", screenClamp: "off" },
    "reject"
  );
  assert.strictEqual(appliedKeep.screenClamp, "off");
  const appliedBool = applyDesktopMouseScreenClampDefault({ clamp: false }, "clamp");
  assert.strictEqual(appliedBool.clamp, false);
  assert.strictEqual(appliedBool.screenClamp, undefined);
  const appliedDefault = applyDesktopMouseScreenClampDefault({}, "clamp");
  assert.strictEqual(appliedDefault.screenClamp, "clamp");
  assert.strictEqual(resolveDesktopMouseScreenClampMode(appliedReject), "reject");
  assert.strictEqual(resolveDesktopMouseScreenClampMode(appliedKeep), "off");
  const sumReject = summarizeDesktopMouseScreenClampPreference("strict");
  assert.strictEqual(sumReject.ok, true);
  assert.strictEqual(sumReject.desktopMouseScreenClamp, "reject");
  assert.strictEqual(sumReject.desktopMouseScreenClampDefault, "clamp");
  assert.strictEqual(sumReject.label, "reject (strict)");
  const sumOff = summarizeDesktopMouseScreenClampPreference("disabled");
  assert.strictEqual(sumOff.desktopMouseScreenClamp, "off");
  assert.strictEqual(sumOff.label, "off (no clamp)");
  // MCP/main apply path: preference reject fills omitted screenClamp
  const mcpApplied = applyDesktopMouseScreenClampDefault(
    { action: "moveMouse", x: 10, y: 20 },
    sumReject.desktopMouseScreenClamp
  );
  assert.strictEqual(mcpApplied.screenClamp, "reject");
  // Explicit MCP opt still wins over synced preference
  const mcpExplicit = applyDesktopMouseScreenClampDefault(
    { action: "click", screenClamp: "clamp" },
    sumReject.desktopMouseScreenClamp
  );
  assert.strictEqual(mcpExplicit.screenClamp, "clamp");
  // Combined with clampRegion default: both apply independently
  let combo = applyDesktopMouseClampRegionDefault({ action: "click", x: 5, y: 6 }, "workArea");
  combo = applyDesktopMouseScreenClampDefault(combo, "reject");
  assert.strictEqual(combo.clampRegion, "workArea");
  assert.strictEqual(combo.screenClamp, "reject");
});

check("Settings display target preference / apply default", () => {
  assert.strictEqual(DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT, "none");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference(undefined), "none");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference(""), "none");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference("virtual"), "none");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference("off"), "none");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference(false), "none");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference("primary"), "primary");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference("main"), "primary");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference(true), "primary");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference(1), "index:1");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference("index:2"), "index:2");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference("displayIndex 3"), "index:3");
  assert.strictEqual(normalizeDesktopMouseDisplayTargetPreference("HDMI-1"), "HDMI-1");
  assert.strictEqual(formatDesktopMouseDisplayTargetLabel("none"), "virtual (no target)");
  assert.strictEqual(formatDesktopMouseDisplayTargetLabel("primary"), "primary");
  assert.strictEqual(formatDesktopMouseDisplayTargetLabel("index:1"), "index 1");
  assert.strictEqual(formatDesktopMouseDisplayTargetLabel("HDMI-1"), "HDMI-1");
  assert.strictEqual(hasExplicitDesktopMouseDisplayTarget({}), false);
  assert.strictEqual(hasExplicitDesktopMouseDisplayTarget({ displayId: "primary" }), true);
  assert.strictEqual(hasExplicitDesktopMouseDisplayTarget({ displayIndex: 0 }), true);
  assert.strictEqual(hasExplicitDesktopMouseDisplayTarget({ display: "" }), false);
  assert.strictEqual(hasExplicitDesktopMouseDisplayTarget({ displayName: "HDMI-1" }), true);
  const appliedNone = applyDesktopMouseDisplayTargetDefault({ action: "click", x: 1, y: 2 }, "none");
  assert.strictEqual(appliedNone.display, undefined);
  assert.strictEqual(appliedNone.displayIndex, undefined);
  const appliedPrimary = applyDesktopMouseDisplayTargetDefault({ action: "click", x: 1, y: 2 }, "primary");
  assert.strictEqual(appliedPrimary.display, "primary");
  const appliedIndex = applyDesktopMouseDisplayTargetDefault({ action: "moveMouse", x: 10, y: 20 }, "index:1");
  assert.strictEqual(appliedIndex.displayIndex, 1);
  assert.strictEqual(appliedIndex.display, undefined);
  const appliedName = applyDesktopMouseDisplayTargetDefault({ action: "click" }, "HDMI-1");
  assert.strictEqual(appliedName.display, "HDMI-1");
  const appliedKeep = applyDesktopMouseDisplayTargetDefault(
    { action: "click", displayId: "2" },
    "primary"
  );
  assert.strictEqual(appliedKeep.displayId, "2");
  assert.strictEqual(appliedKeep.display, undefined);
  const chipPrimary = { id: 0, primary: true, label: "#0 Built-in", name: "Built-in", displayIndex: 0 };
  const chipExt = { id: 1, primary: false, label: "#1 HDMI-1", name: "HDMI-1", displayIndex: 1 };
  assert.strictEqual(desktopMouseDisplayTargetFromChip(chipPrimary), "primary");
  assert.strictEqual(desktopMouseDisplayTargetFromChip(chipExt), "1");
  assert.strictEqual(desktopMouseDisplayTargetPreferenceMatches("primary", chipPrimary), true);
  assert.strictEqual(desktopMouseDisplayTargetPreferenceMatches("primary", chipExt), false);
  assert.strictEqual(desktopMouseDisplayTargetPreferenceMatches("1", chipExt), true);
  assert.strictEqual(desktopMouseDisplayTargetPreferenceMatches("index:1", chipExt), true);
  assert.strictEqual(desktopMouseDisplayTargetPreferenceMatches("HDMI-1", chipExt), true);
  assert.strictEqual(desktopMouseDisplayTargetPreferenceMatches("none", chipPrimary), false);
  const sumPrimary = summarizeDesktopMouseDisplayTargetPreference("main");
  assert.strictEqual(sumPrimary.ok, true);
  assert.strictEqual(sumPrimary.desktopMouseDisplayTarget, "primary");
  assert.strictEqual(sumPrimary.desktopMouseDisplayTargetDefault, "none");
  assert.strictEqual(sumPrimary.label, "primary");
  const sumNone = summarizeDesktopMouseDisplayTargetPreference("virtual");
  assert.strictEqual(sumNone.desktopMouseDisplayTarget, "none");
  assert.strictEqual(sumNone.label, "virtual (no target)");
  // MCP/main apply path: preference primary fills omitted display*
  const mcpApplied = applyDesktopMouseDisplayTargetDefault(
    { action: "moveMouse", x: 10, y: 20 },
    sumPrimary.desktopMouseDisplayTarget
  );
  assert.strictEqual(mcpApplied.display, "primary");
  // Explicit MCP opt still wins over synced preference
  const mcpExplicit = applyDesktopMouseDisplayTargetDefault(
    { action: "click", displayIndex: 0 },
    sumPrimary.desktopMouseDisplayTarget
  );
  assert.strictEqual(mcpExplicit.displayIndex, 0);
  assert.strictEqual(mcpExplicit.display, undefined);
  // Combined with clampRegion + screenClamp defaults
  let combo = applyDesktopMouseClampRegionDefault({ action: "click", x: 5, y: 6 }, "workArea");
  combo = applyDesktopMouseScreenClampDefault(combo, "reject");
  combo = applyDesktopMouseDisplayTargetDefault(combo, "primary");
  assert.strictEqual(combo.clampRegion, "workArea");
  assert.strictEqual(combo.screenClamp, "reject");
  assert.strictEqual(combo.display, "primary");
  // Resolve primary against bounds after apply
  const bounds = summarizeDesktopScreenBounds(
    [
      { id: 10, x: 0, y: 0, width: 100, height: 100, primary: true, label: "Built-in", name: "Built-in" },
      { id: 11, x: 100, y: 0, width: 100, height: 100, primary: false, label: "HDMI-1", name: "HDMI-1" }
    ],
    { primaryId: 10 }
  );
  const resolved = resolveDesktopMouseDisplayTarget(mcpApplied, bounds);
  assert.strictEqual(resolved.ok, true);
  assert.strictEqual(resolved.targeted, true);
  assert.strictEqual(resolved.display && resolved.display.primary, true);
});

check("persisted Settings mouse button default helpers", () => {
  assert.strictEqual(DESKTOP_MOUSE_BUTTON_DEFAULT, "left");
  assert.strictEqual(normalizeDesktopMouseButtonPreference(undefined), "left");
  assert.strictEqual(normalizeDesktopMouseButtonPreference(""), "left");
  assert.strictEqual(normalizeDesktopMouseButtonPreference("right"), "right");
  assert.strictEqual(normalizeDesktopMouseButtonPreference("rmb"), "right");
  assert.strictEqual(normalizeDesktopMouseButtonPreference("middle"), "middle");
  assert.strictEqual(normalizeDesktopMouseButtonPreference("x1"), "back");
  assert.strictEqual(normalizeDesktopMouseButtonPreference("x2"), "forward");
  assert.strictEqual(normalizeDesktopMouseButtonPreference("banana"), "left");
  assert.strictEqual(formatDesktopMouseButtonLabel("left"), "left (primary)");
  assert.strictEqual(formatDesktopMouseButtonLabel("right"), "right (secondary)");
  assert.strictEqual(formatDesktopMouseButtonLabel("middle"), "middle (wheel)");
  assert.strictEqual(formatDesktopMouseButtonLabel("back"), "back (X1)");
  assert.strictEqual(formatDesktopMouseButtonLabel("forward"), "forward (X2)");
  assert.strictEqual(hasExplicitDesktopMouseButton({}), false);
  assert.strictEqual(hasExplicitDesktopMouseButton({ button: "right" }), true);
  assert.strictEqual(hasExplicitDesktopMouseButton({ mouseButton: "left" }), true);
  assert.strictEqual(hasExplicitDesktopMouseButton({ btn: "" }), false);
  assert.strictEqual(desktopMouseActionImpliesButton("rightClick"), true);
  assert.strictEqual(desktopMouseActionImpliesButton("middleClick"), true);
  assert.strictEqual(desktopMouseActionImpliesButton("backClick"), true);
  assert.strictEqual(desktopMouseActionImpliesButton("forwardClick"), true);
  assert.strictEqual(desktopMouseActionImpliesButton("touchClick"), true);
  assert.strictEqual(desktopMouseActionImpliesButton("penClick"), true);
  assert.strictEqual(desktopMouseActionImpliesButton("click"), false);
  assert.strictEqual(desktopMouseActionImpliesButton("doubleClick"), false);
  assert.strictEqual(desktopMouseActionImpliesButton("drag"), false);
  const appliedRight = applyDesktopMouseButtonDefault({ action: "click", x: 1, y: 2 }, "right");
  assert.strictEqual(appliedRight.button, "right");
  const appliedKeep = applyDesktopMouseButtonDefault(
    { action: "click", button: "middle", x: 1, y: 2 },
    "right"
  );
  assert.strictEqual(appliedKeep.button, "middle");
  const appliedAlias = applyDesktopMouseButtonDefault({ action: "rightClick", x: 1, y: 2 }, "back");
  assert.strictEqual(appliedAlias.button, undefined);
  const appliedDrag = applyDesktopMouseButtonDefault({ action: "drag", x: 1, y: 2, toX: 3, toY: 4 }, "forward");
  assert.strictEqual(appliedDrag.button, "forward");
  const appliedType = applyDesktopMouseButtonDefault({ x: 1, y: 2 }, "right", "click");
  assert.strictEqual(appliedType.button, "right");
  const appliedTypeAlias = applyDesktopMouseButtonDefault({ x: 1, y: 2 }, "right", "middleClick");
  assert.strictEqual(appliedTypeAlias.button, undefined);
  const sumRight = summarizeDesktopMouseButtonPreference("rmb");
  assert.strictEqual(sumRight.ok, true);
  assert.strictEqual(sumRight.desktopMouseButton, "right");
  assert.strictEqual(sumRight.desktopMouseButtonDefault, "left");
  assert.strictEqual(sumRight.label, "right (secondary)");
  const sumBad = summarizeDesktopMouseButtonPreference("nope");
  assert.strictEqual(sumBad.desktopMouseButton, "left");
  // MCP/main apply path: preference fills omitted button
  const mcpApplied = applyDesktopMouseButtonDefault(
    { action: "click", x: 10, y: 20 },
    sumRight.desktopMouseButton
  );
  assert.strictEqual(mcpApplied.button, "right");
  // Explicit MCP opt still wins
  const mcpExplicit = applyDesktopMouseButtonDefault(
    { action: "click", button: "left" },
    sumRight.desktopMouseButton
  );
  assert.strictEqual(mcpExplicit.button, "left");
  // Combined with other preference applies
  let combo = applyDesktopMouseClampRegionDefault({ action: "click", x: 5, y: 6 }, "workArea");
  combo = applyDesktopMouseScreenClampDefault(combo, "reject");
  combo = applyDesktopMouseDisplayTargetDefault(combo, "primary");
  combo = applyDesktopMouseButtonDefault(combo, "middle");
  assert.strictEqual(combo.clampRegion, "workArea");
  assert.strictEqual(combo.screenClamp, "reject");
  assert.strictEqual(combo.display, "primary");
  assert.strictEqual(combo.button, "middle");
  // resolveDesktopMouseClickOptions respects applied preference
  const resolved = resolveDesktopMouseClickOptions("click", mcpApplied);
  assert.strictEqual(resolved.ok, true);
  assert.strictEqual(resolved.button, "right");
  assert.strictEqual(resolved.buttonExplicit, true);
  // rightClick still wins over Settings preference when applied via type arg
  const rightResolved = resolveDesktopMouseClickOptions(
    "rightClick",
    applyDesktopMouseButtonDefault({ x: 1, y: 2 }, "middle", "rightClick")
  );
  assert.strictEqual(rightResolved.ok, true);
  assert.strictEqual(rightResolved.button, "right");
});

check("persisted Settings mouse click-count default helpers", () => {
  assert.strictEqual(DESKTOP_MOUSE_CLICK_COUNT_DEFAULT, 1);
  assert.strictEqual(normalizeDesktopMouseClickCountPreference(undefined), 1);
  assert.strictEqual(normalizeDesktopMouseClickCountPreference(""), 1);
  assert.strictEqual(normalizeDesktopMouseClickCountPreference(2), 2);
  assert.strictEqual(normalizeDesktopMouseClickCountPreference("3"), 3);
  assert.strictEqual(normalizeDesktopMouseClickCountPreference(9), 3);
  assert.strictEqual(normalizeDesktopMouseClickCountPreference(0), 1);
  assert.strictEqual(normalizeDesktopMouseClickCountPreference("banana"), 1);
  assert.strictEqual(formatDesktopMouseClickCountLabel(1), "1 (single)");
  assert.strictEqual(formatDesktopMouseClickCountLabel(2), "2 (double)");
  assert.strictEqual(formatDesktopMouseClickCountLabel(3), "3 (triple)");
  assert.strictEqual(hasExplicitDesktopMouseClickCount({}), false);
  assert.strictEqual(hasExplicitDesktopMouseClickCount({ clicks: 2 }), true);
  assert.strictEqual(hasExplicitDesktopMouseClickCount({ count: 1 }), true);
  assert.strictEqual(hasExplicitDesktopMouseClickCount({ repeat: 3 }), true);
  assert.strictEqual(hasExplicitDesktopMouseClickCount({ clickCount: 2 }), true);
  assert.strictEqual(hasExplicitDesktopMouseClickCount({ clicks: "" }), false);
  assert.strictEqual(desktopMouseActionImpliesClickCount("doubleClick"), true);
  assert.strictEqual(desktopMouseActionImpliesClickCount("dblClick"), true);
  assert.strictEqual(desktopMouseActionImpliesClickCount("double"), true);
  assert.strictEqual(desktopMouseActionImpliesClickCount("click"), false);
  assert.strictEqual(desktopMouseActionImpliesClickCount("rightClick"), false);
  assert.strictEqual(desktopMouseActionImpliesClickCount("drag"), false);
  const appliedDouble = applyDesktopMouseClickCountDefault({ action: "click", x: 1, y: 2 }, 2);
  assert.strictEqual(appliedDouble.clicks, 2);
  const appliedKeep = applyDesktopMouseClickCountDefault(
    { action: "click", clicks: 1, x: 1, y: 2 },
    3
  );
  assert.strictEqual(appliedKeep.clicks, 1);
  const appliedAlias = applyDesktopMouseClickCountDefault({ action: "doubleClick", x: 1, y: 2 }, 3);
  assert.strictEqual(appliedAlias.clicks, undefined);
  const appliedType = applyDesktopMouseClickCountDefault({ x: 1, y: 2 }, 3, "click");
  assert.strictEqual(appliedType.clicks, 3);
  const appliedTypeAlias = applyDesktopMouseClickCountDefault({ x: 1, y: 2 }, 3, "doubleClick");
  assert.strictEqual(appliedTypeAlias.clicks, undefined);
  const sum2 = summarizeDesktopMouseClickCountPreference("2");
  assert.strictEqual(sum2.ok, true);
  assert.strictEqual(sum2.desktopMouseClickCount, 2);
  assert.strictEqual(sum2.desktopMouseClickCountDefault, 1);
  assert.strictEqual(sum2.label, "2 (double)");
  const sumBad = summarizeDesktopMouseClickCountPreference("nope");
  assert.strictEqual(sumBad.desktopMouseClickCount, 1);
  // MCP/main apply path: preference fills omitted clicks
  const mcpApplied = applyDesktopMouseClickCountDefault(
    { action: "click", x: 10, y: 20 },
    sum2.desktopMouseClickCount
  );
  assert.strictEqual(mcpApplied.clicks, 2);
  // Explicit MCP opt still wins
  const mcpExplicit = applyDesktopMouseClickCountDefault(
    { action: "click", clicks: 1 },
    sum2.desktopMouseClickCount
  );
  assert.strictEqual(mcpExplicit.clicks, 1);
  // Combined with button preference apply
  let combo = applyDesktopMouseButtonDefault({ action: "click", x: 5, y: 6 }, "right");
  combo = applyDesktopMouseClickCountDefault(combo, 3);
  assert.strictEqual(combo.button, "right");
  assert.strictEqual(combo.clicks, 3);
  // resolveDesktopMouseClickOptions respects applied preference
  const resolved = resolveDesktopMouseClickOptions("click", mcpApplied);
  assert.strictEqual(resolved.ok, true);
  assert.strictEqual(resolved.clicks, 2);
  assert.strictEqual(resolved.clicksExplicit, true);
  // doubleClick still wins over Settings preference when applied via type arg
  const dblResolved = resolveDesktopMouseClickOptions(
    "doubleClick",
    applyDesktopMouseClickCountDefault({ x: 1, y: 2 }, 3, "doubleClick")
  );
  assert.strictEqual(dblResolved.ok, true);
  assert.strictEqual(dblResolved.clicks, 2);
});

check("persisted Settings mouse scroll-amount default helpers", () => {
  assert.strictEqual(DESKTOP_MOUSE_SCROLL_DEFAULT, 3);
  assert.strictEqual(normalizeDesktopMouseScrollAmountPreference(undefined), 3);
  assert.strictEqual(normalizeDesktopMouseScrollAmountPreference(""), 3);
  assert.strictEqual(normalizeDesktopMouseScrollAmountPreference(1), 1);
  assert.strictEqual(normalizeDesktopMouseScrollAmountPreference("5"), 5);
  assert.strictEqual(normalizeDesktopMouseScrollAmountPreference(10), 10);
  assert.strictEqual(normalizeDesktopMouseScrollAmountPreference(99), DESKTOP_MOUSE_SCROLL_DELTA_MAX);
  assert.strictEqual(normalizeDesktopMouseScrollAmountPreference(0), 3);
  assert.strictEqual(normalizeDesktopMouseScrollAmountPreference("banana"), 3);
  assert.strictEqual(formatDesktopMouseScrollAmountLabel(1), "1 notch");
  assert.strictEqual(formatDesktopMouseScrollAmountLabel(3), "3 notches");
  assert.strictEqual(formatDesktopMouseScrollAmountLabel(5), "5 notches");
  assert.strictEqual(hasExplicitDesktopMouseScrollAmount({}), false);
  assert.strictEqual(hasExplicitDesktopMouseScrollAmount({ amount: 5 }), true);
  assert.strictEqual(hasExplicitDesktopMouseScrollAmount({ notches: 2 }), true);
  assert.strictEqual(hasExplicitDesktopMouseScrollAmount({ ticks: 1 }), true);
  assert.strictEqual(hasExplicitDesktopMouseScrollAmount({ count: 4 }), true);
  assert.strictEqual(hasExplicitDesktopMouseScrollAmount({ dy: 3 }), true);
  assert.strictEqual(hasExplicitDesktopMouseScrollAmount({ dx: 1 }), true);
  assert.strictEqual(hasExplicitDesktopMouseScrollAmount({ deltaY: -2 }), true);
  assert.strictEqual(hasExplicitDesktopMouseScrollAmount({ amount: "" }), false);
  assert.strictEqual(hasExplicitDesktopMouseScrollAmount({ direction: "up" }), false);
  const appliedAmt = applyDesktopMouseScrollAmountDefault({ action: "scroll", direction: "up" }, 5);
  assert.strictEqual(appliedAmt.amount, 5);
  const appliedKeep = applyDesktopMouseScrollAmountDefault(
    { action: "scroll", amount: 2, direction: "down" },
    10
  );
  assert.strictEqual(appliedKeep.amount, 2);
  const appliedDy = applyDesktopMouseScrollAmountDefault({ action: "scroll", dy: 4 }, 10);
  assert.strictEqual(appliedDy.amount, undefined);
  const appliedClick = applyDesktopMouseScrollAmountDefault({ action: "click", x: 1, y: 2 }, 10);
  assert.strictEqual(appliedClick.amount, undefined);
  const appliedType = applyDesktopMouseScrollAmountDefault({ direction: "left" }, 5, "scroll");
  assert.strictEqual(appliedType.amount, 5);
  const appliedTypeNon = applyDesktopMouseScrollAmountDefault({ x: 1, y: 2 }, 5, "click");
  assert.strictEqual(appliedTypeNon.amount, undefined);
  const sum5 = summarizeDesktopMouseScrollAmountPreference("5");
  assert.strictEqual(sum5.ok, true);
  assert.strictEqual(sum5.desktopMouseScrollAmount, 5);
  assert.strictEqual(sum5.desktopMouseScrollAmountDefault, 3);
  assert.strictEqual(sum5.label, "5 notches");
  const sumBad = summarizeDesktopMouseScrollAmountPreference("nope");
  assert.strictEqual(sumBad.desktopMouseScrollAmount, 3);
  // MCP/main apply path: preference fills omitted amount on direction scroll
  const mcpApplied = applyDesktopMouseScrollAmountDefault(
    { action: "scroll", direction: "down" },
    sum5.desktopMouseScrollAmount
  );
  assert.strictEqual(mcpApplied.amount, 5);
  const resolved = resolveDesktopMouseScrollOptions("scroll", mcpApplied);
  assert.strictEqual(resolved.ok, true);
  assert.strictEqual(resolved.dy, 5);
  // Bare scroll uses Settings amount as down notches
  const bare = resolveDesktopMouseScrollOptions(
    "scroll",
    applyDesktopMouseScrollAmountDefault({ action: "scroll" }, 10)
  );
  assert.strictEqual(bare.ok, true);
  assert.strictEqual(bare.dy, 10);
  // Explicit dy still wins
  const mcpExplicit = applyDesktopMouseScrollAmountDefault(
    { action: "scroll", dy: 2 },
    sum5.desktopMouseScrollAmount
  );
  assert.strictEqual(mcpExplicit.amount, undefined);
  const explicitResolved = resolveDesktopMouseScrollOptions("scroll", mcpExplicit);
  assert.strictEqual(explicitResolved.ok, true);
  assert.strictEqual(explicitResolved.dy, 2);
});

check("persisted Settings mouse drag-steps default helpers", () => {
  assert.strictEqual(DESKTOP_MOUSE_DRAG_STEPS_DEFAULT, 10);
  assert.strictEqual(DESKTOP_MOUSE_DRAG_STEPS_MAX, 40);
  assert.strictEqual(normalizeDesktopMouseDragStepsPreference(undefined), 10);
  assert.strictEqual(normalizeDesktopMouseDragStepsPreference(""), 10);
  assert.strictEqual(normalizeDesktopMouseDragStepsPreference(5), 5);
  assert.strictEqual(normalizeDesktopMouseDragStepsPreference("20"), 20);
  assert.strictEqual(normalizeDesktopMouseDragStepsPreference(40), 40);
  assert.strictEqual(normalizeDesktopMouseDragStepsPreference(99), DESKTOP_MOUSE_DRAG_STEPS_MAX);
  assert.strictEqual(normalizeDesktopMouseDragStepsPreference(0), 10);
  assert.strictEqual(normalizeDesktopMouseDragStepsPreference("banana"), 10);
  assert.strictEqual(formatDesktopMouseDragStepsLabel(1), "1 step");
  assert.strictEqual(formatDesktopMouseDragStepsLabel(10), "10 steps");
  assert.strictEqual(formatDesktopMouseDragStepsLabel(20), "20 steps");
  assert.strictEqual(hasExplicitDesktopMouseDragSteps({}), false);
  assert.strictEqual(hasExplicitDesktopMouseDragSteps({ steps: 5 }), true);
  assert.strictEqual(hasExplicitDesktopMouseDragSteps({ stepCount: 8 }), true);
  assert.strictEqual(hasExplicitDesktopMouseDragSteps({ segments: 12 }), true);
  assert.strictEqual(hasExplicitDesktopMouseDragSteps({ steps: "" }), false);
  assert.strictEqual(hasExplicitDesktopMouseDragSteps({ x: 1, y: 2, toX: 3, toY: 4 }), false);
  const appliedSteps = applyDesktopMouseDragStepsDefault(
    { action: "drag", x: 1, y: 2, toX: 3, toY: 4 },
    20
  );
  assert.strictEqual(appliedSteps.steps, 20);
  const appliedKeep = applyDesktopMouseDragStepsDefault(
    { action: "drag", x: 1, y: 2, toX: 3, toY: 4, steps: 7 },
    20
  );
  assert.strictEqual(appliedKeep.steps, 7);
  const appliedSeg = applyDesktopMouseDragStepsDefault(
    { action: "dragTo", x: 1, y: 2, toX: 3, toY: 4, segments: 15 },
    20
  );
  assert.strictEqual(appliedSeg.steps, undefined);
  assert.strictEqual(appliedSeg.segments, 15);
  const appliedClick = applyDesktopMouseDragStepsDefault({ action: "click", x: 1, y: 2 }, 20);
  assert.strictEqual(appliedClick.steps, undefined);
  const appliedType = applyDesktopMouseDragStepsDefault(
    { x: 1, y: 2, toX: 3, toY: 4 },
    5,
    "drag"
  );
  assert.strictEqual(appliedType.steps, 5);
  const appliedTypeNon = applyDesktopMouseDragStepsDefault({ x: 1, y: 2 }, 5, "click");
  assert.strictEqual(appliedTypeNon.steps, undefined);
  const sum20 = summarizeDesktopMouseDragStepsPreference("20");
  assert.strictEqual(sum20.ok, true);
  assert.strictEqual(sum20.desktopMouseDragSteps, 20);
  assert.strictEqual(sum20.desktopMouseDragStepsDefault, 10);
  assert.strictEqual(sum20.label, "20 steps");
  const sumBad = summarizeDesktopMouseDragStepsPreference("nope");
  assert.strictEqual(sumBad.desktopMouseDragSteps, 10);
  // MCP/main apply path: preference fills omitted steps on drag
  const mcpApplied = applyDesktopMouseDragStepsDefault(
    { action: "drag", x: 10, y: 20, toX: 40, toY: 50 },
    sum20.desktopMouseDragSteps
  );
  assert.strictEqual(mcpApplied.steps, 20);
  const resolved = resolveDesktopMouseDragOptions("drag", mcpApplied);
  assert.strictEqual(resolved.ok, true);
  assert.strictEqual(resolved.steps, 20);
  // Bare drag uses Settings steps
  const bare = resolveDesktopMouseDragOptions(
    "drag",
    applyDesktopMouseDragStepsDefault({ action: "drag", x: 1, y: 2, dx: 10, dy: 0 }, 5)
  );
  assert.strictEqual(bare.ok, true);
  assert.strictEqual(bare.steps, 5);
  // Explicit steps still win
  const mcpExplicit = applyDesktopMouseDragStepsDefault(
    { action: "drag", x: 1, y: 2, toX: 3, toY: 4, steps: 8 },
    sum20.desktopMouseDragSteps
  );
  assert.strictEqual(mcpExplicit.steps, 8);
  const explicitResolved = resolveDesktopMouseDragOptions("drag", mcpExplicit);
  assert.strictEqual(explicitResolved.ok, true);
  assert.strictEqual(explicitResolved.steps, 8);
});

check("persisted Settings typeText delay default helpers", () => {
  assert.strictEqual(DESKTOP_TYPE_TEXT_DELAY_DEFAULT, 12);
  assert.strictEqual(DESKTOP_TYPE_TEXT_DELAY_MAX, 500);
  assert.strictEqual(normalizeDesktopTypeTextDelayPreference(undefined), 12);
  assert.strictEqual(normalizeDesktopTypeTextDelayPreference(""), 12);
  assert.strictEqual(normalizeDesktopTypeTextDelayPreference(0), 0);
  assert.strictEqual(normalizeDesktopTypeTextDelayPreference(50), 50);
  assert.strictEqual(normalizeDesktopTypeTextDelayPreference("100"), 100);
  assert.strictEqual(normalizeDesktopTypeTextDelayPreference(500), 500);
  assert.strictEqual(normalizeDesktopTypeTextDelayPreference(999), DESKTOP_TYPE_TEXT_DELAY_MAX);
  assert.strictEqual(normalizeDesktopTypeTextDelayPreference(-1), 12);
  assert.strictEqual(normalizeDesktopTypeTextDelayPreference("banana"), 12);
  assert.strictEqual(formatDesktopTypeTextDelayLabel(0), "0ms (fast)");
  assert.strictEqual(formatDesktopTypeTextDelayLabel(12), "12ms");
  assert.strictEqual(formatDesktopTypeTextDelayLabel(100), "100ms");
  assert.strictEqual(isDesktopTypeTextAction("typeText"), true);
  assert.strictEqual(isDesktopTypeTextAction("TYPE"), true);
  assert.strictEqual(isDesktopTypeTextAction("click"), false);
  assert.strictEqual(hasExplicitDesktopTypeTextDelay({}), false);
  assert.strictEqual(hasExplicitDesktopTypeTextDelay({ delay: 0 }), true);
  assert.strictEqual(hasExplicitDesktopTypeTextDelay({ keyDelay: 50 }), true);
  assert.strictEqual(hasExplicitDesktopTypeTextDelay({ delayMs: 100 }), true);
  assert.strictEqual(hasExplicitDesktopTypeTextDelay({ typeDelay: 20 }), true);
  assert.strictEqual(hasExplicitDesktopTypeTextDelay({ perKeyDelay: 30 }), true);
  assert.strictEqual(hasExplicitDesktopTypeTextDelay({ delay: "" }), false);
  assert.strictEqual(hasExplicitDesktopTypeTextDelay({ text: "hi" }), false);
  const applied = applyDesktopTypeTextDelayDefault({ action: "typeText", text: "hi" }, 50);
  assert.strictEqual(applied.delay, 50);
  const keep = applyDesktopTypeTextDelayDefault({ action: "typeText", text: "hi", delay: 0 }, 50);
  assert.strictEqual(keep.delay, 0);
  const keepKey = applyDesktopTypeTextDelayDefault(
    { action: "typeText", text: "hi", keyDelay: 80 },
    50
  );
  assert.strictEqual(keepKey.delay, undefined);
  assert.strictEqual(keepKey.keyDelay, 80);
  const clickLeft = applyDesktopTypeTextDelayDefault({ action: "click", x: 1, y: 2 }, 50);
  assert.strictEqual(clickLeft.delay, undefined);
  const viaArg = applyDesktopTypeTextDelayDefault({ text: "x" }, 25, "typeText");
  assert.strictEqual(viaArg.delay, 25);
  const sum50 = summarizeDesktopTypeTextDelayPreference("50");
  assert.strictEqual(sum50.ok, true);
  assert.strictEqual(sum50.desktopTypeTextDelay, 50);
  assert.strictEqual(sum50.desktopTypeTextDelayDefault, 12);
  assert.strictEqual(sum50.label, "50ms");
  const sumBad = summarizeDesktopTypeTextDelayPreference("nope");
  assert.strictEqual(sumBad.desktopTypeTextDelay, 12);
  assert.strictEqual(resolveDesktopTypeTextDelay({ delay: 40 }), 40);
  assert.strictEqual(resolveDesktopTypeTextDelay({ keyDelay: 60 }), 60);
  assert.strictEqual(resolveDesktopTypeTextDelay({}), 12);
  const routed = buildLinuxDesktopKeyboardCommand(
    "typeText",
    { text: "z", delay: 33 },
    "xdotool"
  );
  assert.match(routed.command, /--delay 33/);
  assert.strictEqual(routed.delay, 33);
  const winFast = buildWindowsTypeTextPowerShell("a+b", 0);
  assert.match(winFast, /SendWait\('a\{\+\}b'\)/);
  assert.doesNotMatch(winFast, /Start-Sleep/);
  const winSlow = buildWindowsTypeTextPowerShell("ab", 50);
  assert.match(winSlow, /SendWait\('a'\)/);
  assert.match(winSlow, /Start-Sleep -Milliseconds 50/);
  assert.match(winSlow, /SendWait\('b'\)/);
  assert.strictEqual(escapeWindowsSendKeysText("a+b"), "a{+}b");
});


check("persisted Settings hotkey times / multi-tap helpers", () => {
  assert.strictEqual(DESKTOP_HOTKEY_TIMES_DEFAULT, 1);
  assert.strictEqual(DESKTOP_HOTKEY_TIMES_MAX, 10);
  assert.strictEqual(DESKTOP_HOTKEY_TIMES_GAP_MS, 50);
  assert.strictEqual(normalizeDesktopHotkeyTimesPreference(undefined), 1);
  assert.strictEqual(normalizeDesktopHotkeyTimesPreference(""), 1);
  assert.strictEqual(normalizeDesktopHotkeyTimesPreference(1), 1);
  assert.strictEqual(normalizeDesktopHotkeyTimesPreference(3), 3);
  assert.strictEqual(normalizeDesktopHotkeyTimesPreference("5"), 5);
  assert.strictEqual(normalizeDesktopHotkeyTimesPreference(10), 10);
  assert.strictEqual(normalizeDesktopHotkeyTimesPreference(99), DESKTOP_HOTKEY_TIMES_MAX);
  assert.strictEqual(normalizeDesktopHotkeyTimesPreference(0), 1);
  assert.strictEqual(normalizeDesktopHotkeyTimesPreference(-1), 1);
  assert.strictEqual(normalizeDesktopHotkeyTimesPreference("banana"), 1);
  assert.strictEqual(formatDesktopHotkeyTimesLabel(1), "1× (single)");
  assert.strictEqual(formatDesktopHotkeyTimesLabel(3), "3×");
  assert.strictEqual(hasExplicitDesktopHotkeyTimes({}), false);
  assert.strictEqual(hasExplicitDesktopHotkeyTimes({ times: 1 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeyTimes({ repeat: 2 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeyTimes({ presses: 3 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeyTimes({ taps: 2 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeyTimes({ times: "" }), false);
  const applied = applyDesktopHotkeyTimesDefault({ action: "hotkey", keys: "^z" }, 2);
  assert.strictEqual(applied.times, 2);
  const keep = applyDesktopHotkeyTimesDefault({ action: "hotkey", keys: "^z", times: 1 }, 3);
  assert.strictEqual(keep.times, 1);
  const clickLeft = applyDesktopHotkeyTimesDefault({ action: "click", x: 1, y: 2 }, 3);
  assert.strictEqual(clickLeft.times, undefined);
  const viaArg = applyDesktopHotkeyTimesDefault({ keys: "^z" }, 4, "hotkey");
  assert.strictEqual(viaArg.times, 4);
  const sum = summarizeDesktopHotkeyTimesPreference("5");
  assert.strictEqual(sum.ok, true);
  assert.strictEqual(sum.desktopHotkeyTimes, 5);
  assert.strictEqual(sum.desktopHotkeyTimesDefault, 1);
  assert.strictEqual(resolveDesktopHotkeyTimes({ times: 3 }), 3);
  assert.strictEqual(resolveDesktopHotkeyTimes({ repeat: 2 }), 2);
  assert.strictEqual(resolveDesktopHotkeyTimes({}), 1);
  assert.strictEqual(expandShellCommandTimes("xdotool key a", 1), "xdotool key a");
  assert.match(expandShellCommandTimes("xdotool key a", 3), /xdotool key a && sleep 0\.05 && xdotool key a && sleep 0\.05 && xdotool key a/);
  assert.match(expandPowerShellCommandTimes("SendWait('a')", 2), /SendWait\('a'\);Start-Sleep -Milliseconds 50;SendWait\('a'\)/);
  const winTap2 = buildWindowsHotkeyPowerShell("^z", 0, 2);
  assert.strictEqual(winTap2.times, 2);
  assert.match(winTap2.command, /SendKeys/);
  assert.match(winTap2.command, /Start-Sleep -Milliseconds 50/);
  const winHold2 = buildWindowsHotkeyPowerShell("ctrl+z", 100, 2);
  assert.strictEqual(winHold2.times, 2);
  assert.match(winHold2.command, /keybd_event/);
  const macTap2 = buildMacosHotkeyScript("^z", 0, 2);
  assert.strictEqual(macTap2.times, 2);
  assert.strictEqual(macTap2.language, "AppleScript");
  assert.match(macTap2.script, /delay 0\.05/);
  const macHold2 = buildMacosHotkeyScript("ctrl+z", 200, 2);
  assert.strictEqual(macHold2.times, 2);
  assert.strictEqual(macHold2.language, "JavaScript");
  assert.match(macHold2.script, /delay\(0\.05\)/);
  const xd2 = buildLinuxXdotoolHotkeyCommand("^z", "xdotool", 0, 2);
  assert.strictEqual(xd2.times, 2);
  assert.match(xd2.command, /xdotool key --clearmodifiers/);
  assert.match(xd2.command, /sleep 0\.05/);
  const wt2 = buildLinuxWtypeHotkeyCommand("^z", "wtype", 0, 2);
  assert.strictEqual(wt2.times, 2);
  assert.match(wt2.command, /sleep 0\.05/);
  const yd2 = buildLinuxYdotoolHotkeyCommand("^z", "ydotool", 0, 2);
  assert.strictEqual(yd2.times, 2);
  assert.match(yd2.command, /sleep 0\.05/);
  const routed = buildLinuxDesktopKeyboardCommand("hotkey", { keys: "^z", times: 3 }, "xdotool");
  assert.strictEqual(routed.times, 3);
});

check("persisted Settings hotkey multi-tap gap helpers", () => {
  assert.strictEqual(DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT, 50);
  assert.strictEqual(DESKTOP_HOTKEY_TIMES_GAP_MS_MAX, 2000);
  assert.strictEqual(DESKTOP_HOTKEY_TIMES_GAP_MS, DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT);
  assert.strictEqual(normalizeDesktopHotkeyTimesGapPreference(undefined), 50);
  assert.strictEqual(normalizeDesktopHotkeyTimesGapPreference(""), 50);
  assert.strictEqual(normalizeDesktopHotkeyTimesGapPreference(0), 0);
  assert.strictEqual(normalizeDesktopHotkeyTimesGapPreference(100), 100);
  assert.strictEqual(normalizeDesktopHotkeyTimesGapPreference("200"), 200);
  assert.strictEqual(normalizeDesktopHotkeyTimesGapPreference(5000), DESKTOP_HOTKEY_TIMES_GAP_MS_MAX);
  assert.strictEqual(normalizeDesktopHotkeyTimesGapPreference(-1), 50);
  assert.strictEqual(normalizeDesktopHotkeyTimesGapPreference("banana"), 50);
  assert.strictEqual(formatDesktopHotkeyTimesGapLabel(0), "0ms (back-to-back)");
  assert.strictEqual(formatDesktopHotkeyTimesGapLabel(50), "50ms gap");
  assert.strictEqual(hasExplicitDesktopHotkeyTimesGap({}), false);
  assert.strictEqual(hasExplicitDesktopHotkeyTimesGap({ gap: 0 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeyTimesGap({ gapMs: 100 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeyTimesGap({ timesGap: 200 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeyTimesGap({ tapGap: 50 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeyTimesGap({ gap: "" }), false);
  const applied = applyDesktopHotkeyTimesGapDefault({ action: "hotkey", keys: "^z" }, 100);
  assert.strictEqual(applied.gap, 100);
  const keep = applyDesktopHotkeyTimesGapDefault({ action: "hotkey", keys: "^z", gap: 0 }, 200);
  assert.strictEqual(keep.gap, 0);
  const clickLeft = applyDesktopHotkeyTimesGapDefault({ action: "click", x: 1, y: 2 }, 100);
  assert.strictEqual(clickLeft.gap, undefined);
  const viaArg = applyDesktopHotkeyTimesGapDefault({ keys: "^z" }, 200, "hotkey");
  assert.strictEqual(viaArg.gap, 200);
  const sum = summarizeDesktopHotkeyTimesGapPreference("100");
  assert.strictEqual(sum.ok, true);
  assert.strictEqual(sum.desktopHotkeyTimesGapMs, 100);
  assert.strictEqual(sum.desktopHotkeyTimesGapMsDefault, 50);
  assert.strictEqual(resolveDesktopHotkeyTimesGapMs({ gap: 0 }), 0);
  assert.strictEqual(resolveDesktopHotkeyTimesGapMs({ gapMs: 200 }), 200);
  assert.strictEqual(resolveDesktopHotkeyTimesGapMs({}), 50);
  assert.match(expandShellCommandTimes("xdotool key a", 3, 100), /sleep 0\.1/);
  assert.strictEqual(expandShellCommandTimes("xdotool key a", 2, 0), "xdotool key a && xdotool key a");
  assert.match(expandPowerShellCommandTimes("SendWait('a')", 2, 200), /Start-Sleep -Milliseconds 200/);
  const winGap = buildWindowsHotkeyPowerShell("^z", 0, 2, 100);
  assert.strictEqual(winGap.gap, 100);
  assert.match(winGap.command, /Start-Sleep -Milliseconds 100/);
  const winZero = buildWindowsHotkeyPowerShell("^z", 0, 2, 0);
  assert.strictEqual(winZero.gap, 0);
  assert.doesNotMatch(winZero.command, /Start-Sleep -Milliseconds/);
  const macGap = buildMacosHotkeyScript("^z", 0, 2, 100);
  assert.strictEqual(macGap.gap, 100);
  assert.match(macGap.script, /delay 0\.1/);
  const macZero = buildMacosHotkeyScript("^z", 0, 2, 0);
  assert.strictEqual(macZero.gap, 0);
  assert.doesNotMatch(macZero.script, /delay /);
  const xdGap = buildLinuxXdotoolHotkeyCommand("^z", "xdotool", 0, 2, 200);
  assert.strictEqual(xdGap.gap, 200);
  assert.match(xdGap.command, /sleep 0\.2/);
  const wtGap = buildLinuxWtypeHotkeyCommand("^z", "wtype", 0, 2, 100);
  assert.strictEqual(wtGap.gap, 100);
  assert.match(wtGap.command, /sleep 0\.1/);
  const ydGap = buildLinuxYdotoolHotkeyCommand("^z", "ydotool", 0, 2, 100);
  assert.strictEqual(ydGap.gap, 100);
  assert.match(ydGap.command, /sleep 0\.1/);
  const routedGap = buildLinuxDesktopKeyboardCommand("hotkey", { keys: "^z", times: 2, gap: 200 }, "xdotool");
  assert.strictEqual(routedGap.gap, 200);
  assert.match(routedGap.command, /sleep 0\.2/);
});

check("hotkey chord sequence / chord-then-type helpers", () => {
  assert.strictEqual(DESKTOP_HOTKEY_SEQUENCE_MAX, 12);
  assert.strictEqual(DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_DEFAULT, 50);
  assert.strictEqual(DESKTOP_HOTKEY_SEQUENCE_STEP_GAP_MS_MAX, 2000);
  assert.strictEqual(normalizeDesktopHotkeySequenceStepGapMs(undefined), 50);
  assert.strictEqual(normalizeDesktopHotkeySequenceStepGapMs(0), 0);
  assert.strictEqual(normalizeDesktopHotkeySequenceStepGapMs(100), 100);
  assert.strictEqual(normalizeDesktopHotkeySequenceStepGapMs(9999), 2000);
  assert.strictEqual(hasExplicitDesktopHotkeySequenceStepGap({}), false);
  assert.strictEqual(hasExplicitDesktopHotkeySequenceStepGap({ stepGap: 0 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeySequenceStepGap({ betweenMs: 100 }), true);
  assert.strictEqual(resolveDesktopHotkeySequenceStepGapMs({ stepGap: 200 }), 200);
  assert.strictEqual(resolveDesktopHotkeySequenceStepGapMs({}), 50);
  assert.strictEqual(normalizeDesktopHotkeySequenceStepGapPreference(undefined), 50);
  assert.strictEqual(normalizeDesktopHotkeySequenceStepGapPreference(0), 0);
  assert.strictEqual(normalizeDesktopHotkeySequenceStepGapPreference("100"), 100);
  assert.strictEqual(normalizeDesktopHotkeySequenceStepGapPreference(9999), 2000);
  assert.strictEqual(formatDesktopHotkeySequenceStepGapLabel(0), "0ms (back-to-back)");
  assert.strictEqual(formatDesktopHotkeySequenceStepGapLabel(50), "50ms step gap");
  const appliedSeqGap = applyDesktopHotkeySequenceStepGapDefault({ action: "hotkey", keys: ["^a", "^c"] }, 100);
  assert.strictEqual(appliedSeqGap.stepGap, 100);
  const keepSeqGap = applyDesktopHotkeySequenceStepGapDefault({ action: "hotkey", keys: ["^a", "^c"], stepGap: 0 }, 200);
  assert.strictEqual(keepSeqGap.stepGap, 0);
  const clickNoSeqGap = applyDesktopHotkeySequenceStepGapDefault({ action: "click", x: 1, y: 2 }, 100);
  assert.strictEqual(clickNoSeqGap.stepGap, undefined);
  const viaArgSeqGap = applyDesktopHotkeySequenceStepGapDefault({ keys: ["^a", "^c"] }, 200, "hotkey");
  assert.strictEqual(viaArgSeqGap.stepGap, 200);
  const sumSeqGap = summarizeDesktopHotkeySequenceStepGapPreference("100");
  assert.strictEqual(sumSeqGap.ok, true);
  assert.strictEqual(sumSeqGap.desktopHotkeySequenceStepGapMs, 100);
  assert.strictEqual(sumSeqGap.desktopHotkeySequenceStepGapMsDefault, 50);
  const appliedThenResolve = applyDesktopHotkeySequenceStepGapDefault({ action: "hotkey", keys: ["^a", "^c"] }, 200);
  assert.strictEqual(resolveDesktopHotkeySequenceStepGapMs(appliedThenResolve), 200);
  assert.deepStrictEqual(splitDesktopHotkeyKeysString("^a → ^c"), ["^a", "^c"]);
  assert.deepStrictEqual(splitDesktopHotkeyKeysString("ctrl+a -> ctrl+c"), ["ctrl+a", "ctrl+c"]);
  assert.deepStrictEqual(splitDesktopHotkeyKeysString("^a then ^c"), ["^a", "^c"]);
  assert.deepStrictEqual(splitDesktopHotkeyKeysString("^s"), ["^s"]);
  assert.strictEqual(hasDesktopHotkeySequence({ keys: "^s" }), false);
  assert.strictEqual(hasDesktopHotkeySequence({ keys: ["^a", "^c"] }), true);
  assert.strictEqual(hasDesktopHotkeySequence({ keys: "^a → ^c" }), true);
  assert.strictEqual(hasDesktopHotkeySequence({ keys: "^l", text: "hi" }), true);
  assert.strictEqual(hasDesktopHotkeySequence({ sequence: ["^a", "^c"] }), true);
  assert.strictEqual(resolveDesktopHotkeyThenTypeText({ thenType: "url" }), "url");
  assert.strictEqual(resolveDesktopHotkeyThenTypeText({ keys: "^l" }), "");
  const single = normalizeDesktopHotkeySequence({ keys: "^s" });
  assert.strictEqual(single.ok, true);
  assert.strictEqual(single.needsSequence, false);
  assert.strictEqual(single.steps.length, 1);
  assert.strictEqual(single.steps[0].keys, "^s");
  const arr = normalizeDesktopHotkeySequence({ keys: ["^a", "^c"], stepGap: 100 });
  assert.strictEqual(arr.ok, true);
  assert.strictEqual(arr.needsSequence, true);
  assert.strictEqual(arr.steps.length, 2);
  assert.strictEqual(arr.stepGap, 100);
  assert.strictEqual(arr.label, "^a → ^c");
  const arrow = normalizeDesktopHotkeySequence({ keys: "^a → ^c" });
  assert.strictEqual(arrow.ok, true);
  assert.strictEqual(arrow.steps.length, 2);
  const thenType = normalizeDesktopHotkeySequence({ keys: "^l", text: "https://x.test", thenEnter: true });
  assert.strictEqual(thenType.ok, true);
  assert.strictEqual(thenType.steps.length, 3);
  assert.strictEqual(thenType.steps[1].kind, "typeText");
  assert.strictEqual(thenType.steps[1].text, "https://x.test");
  assert.strictEqual(thenType.steps[2].keys, "{ENTER}");
  assert.match(thenType.label, /type\(14\)/);
  const seqObj = normalizeDesktopHotkeySequence({
    sequence: [{ keys: "^a" }, { keys: "^c" }, { text: "paste" }],
    between: 0
  });
  assert.strictEqual(seqObj.ok, true);
  assert.strictEqual(seqObj.stepGap, 0);
  assert.strictEqual(seqObj.steps.length, 3);
  assert.strictEqual(seqObj.hasTypeText, true);
  const noChord = normalizeDesktopHotkeySequence({ text: "orphan" });
  assert.strictEqual(noChord.ok, false);
  assert.strictEqual(noChord.code, "NO_KEYS");
  const bad = normalizeDesktopHotkeySequence({ keys: ["^^^"] });
  assert.strictEqual(bad.ok, false);
  assert.ok(bad.code === "BAD_KEYS" || bad.error);
  const joined = joinShellCommandsWithGap(["xdotool key a", "xdotool key b"], 100);
  assert.match(joined, /xdotool key a && sleep 0\.1 && xdotool key b/);
  assert.strictEqual(joinShellCommandsWithGap(["only"], 100), "only");
  assert.strictEqual(joinShellCommandsWithGap(["a", "b"], 0), "a && b");
  const psJoin = joinPowerShellCommandsWithGap(["SendWait('a')", "SendWait('b')"], 50);
  assert.match(psJoin, /SendWait\('a'\);Start-Sleep -Milliseconds 50;SendWait\('b'\)/);
  const linuxSeq = buildLinuxDesktopHotkeySequenceCommand(
    { keys: ["^a", "^c"], stepGap: 100 },
    "xdotool"
  );
  assert.ok(!linuxSeq.error);
  assert.match(linuxSeq.command, /xdotool key --clearmodifiers/);
  assert.match(linuxSeq.command, /sleep 0\.1/);
  assert.strictEqual(linuxSeq.label, "^a → ^c");
  const linuxThen = buildLinuxDesktopHotkeySequenceCommand(
    { keys: "^l", text: "ab", stepGap: 0 },
    "xdotool"
  );
  assert.ok(!linuxThen.error);
  assert.match(linuxThen.command, /type --clearmodifiers/);
  assert.doesNotMatch(linuxThen.command, /sleep /);
  const winSeq = buildWindowsHotkeySequencePowerShell({ keys: ["^a", "^c"], stepGap: 50 });
  assert.ok(!winSeq.error);
  assert.match(winSeq.command, /SendKeys/);
  assert.match(winSeq.command, /Start-Sleep -Milliseconds 50/);
  const winThen = buildWindowsHotkeySequencePowerShell({ keys: "^l", thenType: "hi", thenEnter: true });
  assert.ok(!winThen.error);
  assert.match(winThen.command, /SendWait/);
  assert.match(winThen.label, /type\(2\)/);
  const macSeq = buildMacosHotkeySequenceCommand({ keys: "^a → ^c", stepGap: 100 });
  assert.ok(!macSeq.error);
  assert.match(macSeq.command, /osascript/);
  assert.match(macSeq.command, /sleep 0\.1/);
  const macThen = buildMacosHotkeySequenceCommand({ keys: "^l", text: "z" });
  assert.ok(!macThen.error);
  assert.match(macThen.command, /osascript/);
  assert.strictEqual(formatDesktopHotkeySequenceLabel([{ kind: "hotkey", keys: "^a" }, { kind: "typeText", text: "xy" }]), "^a → type(2)");
  const step = normalizeDesktopHotkeySequenceStep({ keys: "ctrl+s", hold: 100 });
  assert.strictEqual(step.kind, "hotkey");
  assert.strictEqual(step.hold, 100);
});

check("persisted Settings hotkey hold default helpers", () => {
  assert.strictEqual(DESKTOP_HOTKEY_HOLD_MS_DEFAULT, 0);
  assert.strictEqual(DESKTOP_HOTKEY_HOLD_MS_MAX, 5000);
  assert.strictEqual(normalizeDesktopHotkeyHoldPreference(undefined), 0);
  assert.strictEqual(normalizeDesktopHotkeyHoldPreference(""), 0);
  assert.strictEqual(normalizeDesktopHotkeyHoldPreference(0), 0);
  assert.strictEqual(normalizeDesktopHotkeyHoldPreference(250), 250);
  assert.strictEqual(normalizeDesktopHotkeyHoldPreference("1000"), 1000);
  assert.strictEqual(normalizeDesktopHotkeyHoldPreference(5000), 5000);
  assert.strictEqual(normalizeDesktopHotkeyHoldPreference(99999), DESKTOP_HOTKEY_HOLD_MS_MAX);
  assert.strictEqual(normalizeDesktopHotkeyHoldPreference(-1), 0);
  assert.strictEqual(normalizeDesktopHotkeyHoldPreference("banana"), 0);
  assert.strictEqual(formatDesktopHotkeyHoldLabel(0), "0ms (tap)");
  assert.strictEqual(formatDesktopHotkeyHoldLabel(250), "250ms hold");
  assert.strictEqual(formatDesktopHotkeyHoldSleepSeconds(500), "0.5");
  assert.strictEqual(formatDesktopHotkeyHoldSleepSeconds(250), "0.25");
  assert.strictEqual(hasExplicitDesktopHotkeyHold({}), false);
  assert.strictEqual(hasExplicitDesktopHotkeyHold({ hold: 0 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeyHold({ holdMs: 50 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeyHold({ duration: 100 }), true);
  assert.strictEqual(hasExplicitDesktopHotkeyHold({ hold: "" }), false);
  assert.strictEqual(isDesktopHotkeyAction("hotkey"), true);
  assert.strictEqual(isDesktopHotkeyAction("typeText"), false);
  const applied = applyDesktopHotkeyHoldDefault({ action: "hotkey", keys: "^s" }, 250);
  assert.strictEqual(applied.hold, 250);
  const keep = applyDesktopHotkeyHoldDefault({ action: "hotkey", keys: "^s", hold: 0 }, 250);
  assert.strictEqual(keep.hold, 0);
  const clickLeft = applyDesktopHotkeyHoldDefault({ action: "click", x: 1, y: 2 }, 250);
  assert.strictEqual(clickLeft.hold, undefined);
  const viaArg = applyDesktopHotkeyHoldDefault({ keys: "^s" }, 100, "hotkey");
  assert.strictEqual(viaArg.hold, 100);
  const sum = summarizeDesktopHotkeyHoldPreference("500");
  assert.strictEqual(sum.ok, true);
  assert.strictEqual(sum.desktopHotkeyHoldMs, 500);
  assert.strictEqual(sum.desktopHotkeyHoldMsDefault, 0);
  assert.strictEqual(resolveDesktopHotkeyHoldMs({ hold: 400 }), 400);
  assert.strictEqual(resolveDesktopHotkeyHoldMs({ holdMs: 600 }), 600);
  assert.strictEqual(resolveDesktopHotkeyHoldMs({}), 0);
  assert.strictEqual(resolveMacosHotkeyKeyCode("s"), 1);
  assert.strictEqual(resolveMacosHotkeyKeyCode("ENTER"), 36);
  assert.strictEqual(mapWindowsVkCode("s"), 0x53);
  assert.strictEqual(mapWindowsVkCode("ENTER"), 0x0d);
  const winTap = buildWindowsHotkeyPowerShell("^s", 0);
  assert.match(winTap.command, /SendKeys\]::SendWait/);
  assert.strictEqual(winTap.hold, 0);
  const winHold = buildWindowsHotkeyPowerShell("ctrl+s", 300);
  assert.match(winHold.command, /keybd_event/);
  assert.match(winHold.command, /Start-Sleep -Milliseconds 300/);
  assert.strictEqual(winHold.hold, 300);
  const macHold = buildMacosHotkeyScript("ctrl+s", 200);
  assert.strictEqual(macHold.language, "JavaScript");
  assert.match(macHold.script, /CGEventCreateKeyboardEvent/);
  assert.match(macHold.script, /delay\(0\.2\)/);
  assert.strictEqual(macHold.hold, 200);
  const macTap = buildMacosHotkeyScript("^s", 0);
  assert.strictEqual(macTap.language, "AppleScript");
  assert.match(macTap.script, /keystroke/);
});

check("workArea clamp region / usable bounds targeting", () => {
  assert.strictEqual(resolveDesktopMouseClampRegion({}), "bounds");
  assert.strictEqual(resolveDesktopMouseClampRegion({ clampRegion: "workArea" }), "workArea");
  assert.strictEqual(resolveDesktopMouseClampRegion({ useWorkArea: true }), "workArea");
  assert.strictEqual(resolveDesktopMouseClampRegion({ region: "usable" }), "workArea");
  assert.strictEqual(resolveDesktopMouseClampRegion({ clampRegion: "full" }), "bounds");
  assert.deepStrictEqual(normalizeDesktopRect({ x: 10.2, y: -5.8, width: 100.1, height: 50.9 }), {
    x: 10,
    y: -6,
    width: 100,
    height: 51
  });
  assert.strictEqual(normalizeDesktopRect({ x: 0, y: 0, width: 0, height: 10 }), null);
  const wa = normalizeDesktopDisplayWorkArea(
    { workArea: { x: 0, y: 0, width: 1920, height: 1040 } },
    { x: 0, y: 0, width: 1920, height: 1080 }
  );
  assert.deepStrictEqual(wa, { x: 0, y: 0, width: 1920, height: 1040 });
  const fallbackWa = normalizeDesktopDisplayWorkArea({}, { x: 0, y: 0, width: 800, height: 600 });
  assert.deepStrictEqual(fallbackWa, { x: 0, y: 0, width: 800, height: 600 });
  const bounds = summarizeDesktopScreenBounds(
    [
      {
        id: 1,
        label: "Built-in",
        scaleFactor: 2,
        bounds: { x: 0, y: 0, width: 1512, height: 982 },
        workArea: { x: 0, y: 0, width: 1512, height: 940 }
      },
      {
        id: 2,
        name: "HDMI-1",
        scaleFactor: 1,
        bounds: { x: -1920, y: 0, width: 1920, height: 1080 },
        workArea: { x: -1920, y: 0, width: 1920, height: 1040 }
      }
    ],
    { primaryId: 1 }
  );
  assert.strictEqual(bounds.ok, true);
  assert.ok(bounds.workArea && bounds.workArea.ok);
  assert.strictEqual(bounds.workArea.minX, -1920);
  assert.strictEqual(bounds.workArea.minY, 0);
  assert.strictEqual(bounds.workArea.maxY, 1039);
  assert.strictEqual(bounds.displays[0].workArea.height, 940);
  assert.match(bounds.chips[0].label, /work 1512×940/);
  assert.match(bounds.detailSummary, /work 1512×940/);
  assert.match(bounds.workArea.summary, /workArea/);
  const picked = pickDesktopMouseClampBounds(bounds, { clampRegion: "workArea" });
  assert.strictEqual(picked.region, "workArea");
  assert.strictEqual(picked.bounds.maxY, 1039);
  const fullPick = pickDesktopMouseClampBounds(bounds, {});
  assert.strictEqual(fullPick.region, "bounds");
  assert.strictEqual(fullPick.bounds.maxY, 1079);
  // Virtual-desktop workArea clamp: bottom taskbar strip is outside usable area.
  const clampedWa = resolveDesktopMouseActionCoords({ x: 100, y: 1070 }, bounds, {
    clampRegion: "workArea"
  });
  assert.strictEqual(clampedWa.ok, true);
  assert.strictEqual(clampedWa.y, 1039);
  assert.strictEqual(clampedWa.clamped, true);
  assert.strictEqual(clampedWa.clampRegion, "workArea");
  assert.strictEqual(formatDesktopMouseWorkAreaOkSuffix(clampedWa), " (workArea)");
  const rejectWa = resolveDesktopMouseActionCoords({ x: 100, y: 1070 }, bounds, {
    clampRegion: "workArea",
    screenClamp: "reject"
  });
  assert.strictEqual(rejectWa.ok, false);
  assert.strictEqual(rejectWa.code, "OUT_OF_SCREEN");
  assert.match(rejectWa.error, /work area/i);
  // Display-targeted relative coords use workArea origin (dock inset on Y).
  const docked = summarizeDesktopScreenBounds(
    [
      {
        id: 1,
        label: "Built-in",
        bounds: { x: 0, y: 0, width: 1512, height: 982 },
        workArea: { x: 0, y: 25, width: 1512, height: 915 }
      }
    ],
    { primaryId: 1 }
  );
  const relWa = resolveDesktopMouseActionCoords({ x: 10, y: 20 }, docked, {
    display: "primary",
    useWorkArea: true
  });
  assert.strictEqual(relWa.ok, true);
  assert.strictEqual(relWa.x, 10);
  assert.strictEqual(relWa.y, 45); // 25 workArea origin + 20 relative
  assert.strictEqual(relWa.offsetApplied, true);
  assert.strictEqual(relWa.clampRegion, "workArea");
  assert.strictEqual(relWa.displayOrigin.y, 25);
  assert.match(formatDesktopMouseDisplayOkSuffix(relWa), /workArea/);
  assert.strictEqual(formatDesktopMouseWorkAreaOkSuffix(relWa), "");
  const scoped = desktopMouseDisplayBounds(docked.displays[0], 0, { clampRegion: "workArea" });
  assert.strictEqual(scoped.minY, 25);
  assert.strictEqual(scoped.maxY, 25 + 915 - 1);
  assert.strictEqual(scoped.region, "workArea");
  // Overflow relative Y clamps to workArea bottom, not full display bottom.
  const overflow = resolveDesktopMouseActionCoords({ x: 0, y: 5000 }, docked, {
    display: "primary",
    clampRegion: "workArea"
  });
  assert.strictEqual(overflow.ok, true);
  assert.strictEqual(overflow.y, 25 + 915 - 1);
  assert.strictEqual(overflow.clamped, true);
  const meta = pickDesktopMouseCoordMeta(relWa, { success: true });
  assert.strictEqual(meta.clampRegion, "workArea");
  // Without workArea request, behavior stays full bounds.
  const fullRel = resolveDesktopMouseActionCoords({ x: 10, y: 20 }, docked, { display: "primary" });
  assert.strictEqual(fullRel.y, 20);
  assert.strictEqual(fullRel.clampRegion, "bounds");
  assert.strictEqual(fullRel.displayOrigin.y, 0);
});

check("display name + scaleFactor helpers / Settings chips", () => {
  assert.strictEqual(normalizeDesktopDisplayName({ label: "Built-in Retina Display" }), "Built-in Retina Display");
  assert.strictEqual(normalizeDesktopDisplayName({ name: "HDMI-1" }), "HDMI-1");
  assert.strictEqual(normalizeDesktopDisplayName({ label: "2" }), "");
  assert.strictEqual(normalizeDesktopDisplayScaleFactor(2), 2);
  assert.strictEqual(normalizeDesktopDisplayScaleFactor(1.5), 1.5);
  assert.strictEqual(normalizeDesktopDisplayScaleFactor(0), 1);
  assert.strictEqual(formatDesktopDisplayScaleSuffix(2), "@2x");
  assert.strictEqual(formatDesktopDisplayScaleSuffix(1.25), "@1.25x");
  const bounds = summarizeDesktopScreenBounds(
    [
      {
        id: 1,
        label: "Built-in Retina Display",
        scaleFactor: 2,
        bounds: { x: 0, y: 0, width: 1512, height: 982 }
      },
      {
        id: 2,
        name: "HDMI-1",
        scaleFactor: 1,
        bounds: { x: -1920, y: 0, width: 1920, height: 1080 }
      }
    ],
    { primaryId: 1 }
  );
  assert.strictEqual(bounds.ok, true);
  assert.strictEqual(bounds.displays[0].label, "Built-in Retina Display");
  assert.strictEqual(bounds.displays[0].scaleFactor, 2);
  assert.strictEqual(bounds.displays[1].name, "HDMI-1");
  assert.ok(bounds.chips.length === 2);
  assert.match(bounds.chips[0].label, /Built-in Retina Display/);
  assert.match(bounds.chips[0].label, /@2x/);
  assert.match(bounds.chips[0].label, /primary/);
  assert.match(bounds.detailSummary, /HDMI-1/);
  assert.match(bounds.detailSummary, /@2x/);
  assert.strictEqual(formatDesktopMouseDisplayLabel(bounds.displays[1], 1), "display HDMI-1");
  assert.strictEqual(formatDesktopMouseDisplayLabel(bounds.displays[0], 0), "display primary");
  const byName = resolveDesktopMouseDisplayTarget({ display: "hdmi-1" }, bounds);
  assert.strictEqual(byName.ok, true);
  assert.strictEqual(byName.display.id, 2);
  assert.strictEqual(byName.displayLabel, "display HDMI-1");
  const byPartial = resolveDesktopMouseDisplayTarget({ displayName: "Retina" }, bounds);
  assert.strictEqual(byPartial.ok, true);
  assert.strictEqual(byPartial.display.id, 1);
  const amb = matchDesktopDisplayByName("display", [
    { label: "Display A" },
    { label: "Display B" }
  ]);
  assert.strictEqual(amb.ok, false);
  assert.strictEqual(amb.ambiguous, true);
  const known = formatDesktopDisplayKnownList(bounds.displays);
  assert.match(known, /1:Built-in Retina Display/);
  assert.match(known, /2:HDMI-1/);
  const resolved = resolveDesktopMouseActionCoords({ x: 10, y: 20 }, bounds, { display: "HDMI-1" });
  assert.strictEqual(resolved.ok, true);
  assert.strictEqual(resolved.x, -1910);
  assert.strictEqual(resolved.displayName, "HDMI-1");
  assert.strictEqual(resolved.scaleFactor, 1);
  assert.strictEqual(formatDesktopMouseDisplayOkSuffix(resolved), " [display HDMI-1 relative]");
  const retina = resolveDesktopMouseActionCoords({ x: 5, y: 6 }, bounds, { display: "primary" });
  assert.strictEqual(retina.scaleFactor, 2);
  assert.strictEqual(formatDesktopMouseDisplayOkSuffix(retina), " [display primary relative @2x]");
  const meta = pickDesktopMouseCoordMeta(resolved, { success: true });
  assert.strictEqual(meta.displayName, "HDMI-1");
  assert.strictEqual(meta.scaleFactor, 1);
  const chips = buildDesktopDisplayChips(bounds);
  assert.strictEqual(chips[1].name, "HDMI-1");
  assert.strictEqual(formatDesktopDisplayChip(bounds.displays[0], 0).scaleFactor, 2);
  assert.match(formatDesktopDisplaysDetailSummary(bounds), /2 displays/);
  const missing = resolveDesktopMouseDisplayTarget({ display: "nope-monitor" }, bounds);
  assert.strictEqual(missing.ok, false);
  assert.match(missing.error, /HDMI-1/);
});

check("display rotation + internal flags / exotic targeting", () => {
  assert.strictEqual(normalizeDesktopDisplayRotation(90), 90);
  assert.strictEqual(normalizeDesktopDisplayRotation("rot180"), 180);
  assert.strictEqual(normalizeDesktopDisplayRotation("270deg"), 270);
  assert.strictEqual(normalizeDesktopDisplayRotation("nope", null), null);
  assert.strictEqual(formatDesktopDisplayRotationSuffix(0), "");
  assert.strictEqual(formatDesktopDisplayRotationSuffix(90), "rot90");
  assert.strictEqual(normalizeDesktopDisplayInternal(true), true);
  assert.strictEqual(normalizeDesktopDisplayInternal("external"), false);
  assert.strictEqual(normalizeDesktopDisplayInternal("built-in"), true);
  assert.strictEqual(normalizeDesktopDisplayInternal("maybe"), null);
  assert.strictEqual(formatDesktopDisplayInternalLabel(true), "internal");
  assert.strictEqual(formatDesktopDisplayInternalLabel(false), "external");
  assert.strictEqual(resolveDesktopMouseInternalWant({ internal: true }), true);
  assert.strictEqual(resolveDesktopMouseInternalWant({ external: true }), false);
  assert.strictEqual(resolveDesktopMouseInternalWant({ builtin: true }), true);
  assert.strictEqual(resolveDesktopMouseRotationWant({ rotation: "rot90" }), 90);
  assert.strictEqual(resolveDesktopMouseRotationWant({}), null);
  assert.strictEqual(hasExplicitDesktopMouseDisplayTarget({ internal: true }), true);
  assert.strictEqual(hasExplicitDesktopMouseDisplayTarget({ rotation: 90 }), true);
  assert.strictEqual(hasExplicitDesktopMouseDisplayTarget({ x: 1 }), false);
  const bounds = summarizeDesktopScreenBounds(
    [
      {
        id: 1,
        label: "Built-in Retina Display",
        scaleFactor: 2,
        rotation: 0,
        internal: true,
        bounds: { x: 0, y: 0, width: 1512, height: 982 }
      },
      {
        id: 2,
        name: "HDMI-1",
        scaleFactor: 1,
        rotation: 90,
        internal: false,
        bounds: { x: -1080, y: 0, width: 1080, height: 1920 }
      }
    ],
    { primaryId: 1 }
  );
  assert.strictEqual(bounds.ok, true);
  assert.strictEqual(bounds.displays[0].internal, true);
  assert.strictEqual(bounds.displays[0].rotation, 0);
  assert.strictEqual(bounds.displays[1].internal, false);
  assert.strictEqual(bounds.displays[1].rotation, 90);
  assert.match(bounds.chips[0].label, /internal/);
  assert.doesNotMatch(bounds.chips[0].label, /rot/);
  assert.match(bounds.chips[1].label, /external/);
  assert.match(bounds.chips[1].label, /rot90/);
  assert.match(bounds.detailSummary, /internal/);
  assert.match(bounds.detailSummary, /rot90/);
  const known = formatDesktopDisplayKnownList(bounds.displays);
  assert.match(known, /internal/);
  assert.match(known, /rot90/);
  const byInternal = resolveDesktopMouseDisplayTarget({ display: "internal" }, bounds);
  assert.strictEqual(byInternal.ok, true);
  assert.strictEqual(byInternal.display.id, 1);
  const byExternal = resolveDesktopMouseDisplayTarget({ external: true }, bounds);
  assert.strictEqual(byExternal.ok, true);
  assert.strictEqual(byExternal.display.id, 2);
  const byRot = resolveDesktopMouseDisplayTarget({ display: "rot90" }, bounds);
  assert.strictEqual(byRot.ok, true);
  assert.strictEqual(byRot.display.id, 2);
  const byRotOpt = resolveDesktopMouseDisplayTarget({ rotation: 90 }, bounds);
  assert.strictEqual(byRotOpt.ok, true);
  assert.strictEqual(byRotOpt.display.id, 2);
  const ambInternal = matchDesktopDisplayByInternal(true, [
    { id: 1, internal: true },
    { id: 2, internal: true }
  ]);
  assert.strictEqual(ambInternal.ok, false);
  assert.strictEqual(ambInternal.ambiguous, true);
  const resolved = resolveDesktopMouseActionCoords({ x: 10, y: 20 }, bounds, { display: "external" });
  assert.strictEqual(resolved.ok, true);
  assert.strictEqual(resolved.x, -1070);
  assert.strictEqual(resolved.internal, false);
  assert.strictEqual(resolved.rotation, 90);
  assert.strictEqual(
    formatDesktopMouseDisplayOkSuffix(resolved),
    " [display HDMI-1 relative external rot90]"
  );
  const meta = pickDesktopMouseCoordMeta(resolved, { success: true });
  assert.strictEqual(meta.internal, false);
  assert.strictEqual(meta.rotation, 90);
  const applied = applyDesktopMouseDisplayTargetDefault({ action: "click", x: 1, y: 2 }, "internal");
  assert.strictEqual(applied.display, "internal");
  const missingRot = resolveDesktopMouseDisplayTarget({ rotation: 180 }, bounds);
  assert.strictEqual(missingRot.ok, false);
  assert.match(missingRot.error, /rot180/);
});

check("buildLinuxXdotool mouse/type/hotkey commands", () => {
  assert.strictEqual(buildLinuxXdotoolMouseCommand("moveMouse", 10, 20), "xdotool mousemove --sync 10 20");
  assert.strictEqual(buildLinuxXdotoolMouseCommand("click", 10, 20), "xdotool mousemove --sync 10 20 click 1");
  assert.strictEqual(
    buildLinuxXdotoolMouseCommand("click", 10, 20, "xdotool", { button: "right" }),
    "xdotool mousemove --sync 10 20 click 3"
  );
  assert.strictEqual(
    buildLinuxXdotoolMouseCommand("doubleClick", 10, 20),
    "xdotool mousemove --sync 10 20 click --repeat 2 --delay 80 1"
  );
  assert.strictEqual(
    buildLinuxXdotoolMouseCommand("click", 10, 20, "xdotool", { button: "middle", clicks: 2 }),
    "xdotool mousemove --sync 10 20 click --repeat 2 --delay 80 2"
  );
  const typed = buildLinuxXdotoolTypeCommand("hi\nthere");
  assert.match(typed, /xdotool type --clearmodifiers --delay 12 -- "hi"/);
  assert.match(typed, /xdotool key --clearmodifiers Return/);
  assert.match(typed, /"there"/);
  const typedSlow = buildLinuxXdotoolTypeCommand("hi", "xdotool", 50);
  assert.match(typedSlow, /--delay 50 -- "hi"/);
  const typedFast = buildLinuxXdotoolTypeCommand("hi", "xdotool", 0);
  assert.match(typedFast, /--delay 0 -- "hi"/);
  const hk = buildLinuxXdotoolHotkeyCommand("ctrl+s");
  assert.strictEqual(hk.error, undefined);
  assert.strictEqual(hk.command, "xdotool key --clearmodifiers ctrl+s");
  assert.strictEqual(hk.hold, 0);
  const hkHold = buildLinuxXdotoolHotkeyCommand("ctrl+s", "xdotool", 500);
  assert.match(hkHold.command, /keydown --clearmodifiers ctrl\+s && sleep 0\.5 && xdotool keyup --clearmodifiers ctrl\+s/);
  assert.strictEqual(hkHold.hold, 500);
  const cmdS = buildLinuxXdotoolHotkeyCommand("cmd+shift+s");
  assert.strictEqual(cmdS.command, "xdotool key --clearmodifiers shift+super+s");
  const enter = buildLinuxXdotoolHotkeyCommand("{ENTER}");
  assert.strictEqual(enter.command, "xdotool key --clearmodifiers Return");
  assert.strictEqual(mapLinuxXdotoolKeyName("ESC"), "Escape");
  assert.strictEqual(LINUX_XDOTOOL_KEY_NAMES.TAB, "Tab");
  assert.strictEqual(buildLinuxXdotoolHotkeyCommand("").error, "NO_KEYS");
});

check("buildLinuxWtype/Ydotool type/hotkey/mouse commands", () => {
  const typed = buildLinuxWtypeTypeCommand("hi\nthere");
  assert.match(typed, /wtype -d 12 -- "hi"/);
  assert.match(typed, /wtype -k Return/);
  assert.match(typed, /"there"/);
  const typedFast = buildLinuxWtypeTypeCommand("hi", "wtype", 0);
  assert.match(typedFast, /^wtype -- "hi"$/);
  const typedSlow = buildLinuxWtypeTypeCommand("hi", "wtype", 100);
  assert.match(typedSlow, /wtype -d 100 -- "hi"/);
  const hk = buildLinuxWtypeHotkeyCommand("ctrl+s");
  assert.strictEqual(hk.error, undefined);
  assert.strictEqual(hk.command, "wtype -M ctrl -k s -m ctrl");
  const hkHold = buildLinuxWtypeHotkeyCommand("ctrl+s", "wtype", 250);
  assert.match(hkHold.command, /wtype -M ctrl -P s && sleep 0\.25 && wtype -p s -m ctrl/);
  assert.strictEqual(hkHold.hold, 250);
  const cmdS = buildLinuxWtypeHotkeyCommand("cmd+shift+s");
  assert.strictEqual(cmdS.command, "wtype -M shift -M logo -k s -m logo -m shift");
  assert.strictEqual(mapLinuxWtypeKeyName("ESC"), "Escape");
  assert.strictEqual(LINUX_WTYPE_KEY_NAMES.TAB, "Tab");
  const yTyped = buildLinuxYdotoolTypeCommand("a\nb");
  assert.match(yTyped, /ydotool type --key-delay 12 -- "a"/);
  assert.match(yTyped, /ydotool key 28:1 28:0/);
  const ySlow = buildLinuxYdotoolTypeCommand("a", "ydotool", 80);
  assert.match(ySlow, /--key-delay 80 -- "a"/);
  const yHk = buildLinuxYdotoolHotkeyCommand("ctrl+s");
  assert.strictEqual(yHk.command, "ydotool key 29:1 31:1 31:0 29:0");
  const yHold = buildLinuxYdotoolHotkeyCommand("ctrl+s", "ydotool", 100);
  assert.match(yHold.command, /ydotool key 29:1 31:1 && sleep 0\.1 && ydotool key 31:0 29:0/);
  assert.strictEqual(yHold.hold, 100);
  assert.strictEqual(mapLinuxYdotoolKeyCode("ENTER"), 28);
  assert.strictEqual(LINUX_YDOTOOL_KEY_CODES.TAB, 15);
  assert.strictEqual(LINUX_YDOTOOL_BTN_LEFT_CLICK, "0xC0");
  assert.strictEqual(LINUX_YDOTOOL_BTN_RIGHT_CLICK, "0xC1");
  assert.strictEqual(LINUX_YDOTOOL_BTN_MIDDLE_CLICK, "0xC2");
  assert.strictEqual(LINUX_YDOTOOL_BTN_BACK_CLICK, "0xC3");
  assert.strictEqual(LINUX_YDOTOOL_BTN_FORWARD_CLICK, "0xC4");
  assert.strictEqual(
    buildLinuxYdotoolMouseCommand("moveMouse", 100, 200),
    "ydotool mousemove --absolute -x 100 -y 200"
  );
  assert.strictEqual(
    buildLinuxYdotoolMouseCommand("click", 100, 200),
    "ydotool mousemove --absolute -x 100 -y 200 && ydotool click 0xC0"
  );
  assert.strictEqual(
    buildLinuxYdotoolMouseCommand("rightClick", 100, 200),
    "ydotool mousemove --absolute -x 100 -y 200 && ydotool click 0xC1"
  );
  assert.strictEqual(
    buildLinuxYdotoolMouseCommand("doubleClick", 100, 200),
    "ydotool mousemove --absolute -x 100 -y 200 && ydotool click --next-delay 80 0xC0 0xC0"
  );
  assert.strictEqual(
    buildLinuxYdotoolMouseCommand("click", 100, 200, "ydotool", { button: "middle", clicks: 2 }),
    "ydotool mousemove --absolute -x 100 -y 200 && ydotool click --next-delay 80 0xC2 0xC2"
  );
  const routedMouse = buildLinuxDesktopMouseCommand("click", 5, 6, "ydotool");
  assert.match(routedMouse.command, /ydotool mousemove --absolute -x 5 -y 6 && ydotool click 0xC0/);
  assert.strictEqual(routedMouse.engine, "ydotool");
  const routedRight = buildLinuxDesktopMouseCommand("rightClick", 5, 6, "ydotool");
  assert.match(routedRight.command, /ydotool click 0xC1/);
  const routedXd = buildLinuxDesktopMouseCommand("moveMouse", 1, 2, "xdotool");
  assert.strictEqual(routedXd.command, "xdotool mousemove --sync 1 2");
  const routed = buildLinuxDesktopKeyboardCommand("typeText", { text: "z" }, "wtype");
  assert.match(routed.command, /wtype -d 12 -- "z"/);
  assert.strictEqual(routed.engine, "wtype");
  assert.strictEqual(routed.delay, 12);
  const routedFast = buildLinuxDesktopKeyboardCommand("typeText", { text: "z", delay: 0 }, "wtype");
  assert.match(routedFast.command, /wtype -- "z"/);
  assert.strictEqual(routedFast.delay, 0);
});

check("summarizeLinuxDesktopUiResult cancel/timeout/missing/ok", () => {
  const canceled = summarizeLinuxDesktopUiResult({ canceled: true }, { type: "click" });
  assert.strictEqual(canceled.code, "CANCELED");
  assert.strictEqual(canceled.ok, false);
  const timed = summarizeLinuxDesktopUiResult({ timedOut: true, code: 124 }, { type: "typeText" });
  assert.strictEqual(timed.code, "TIMEOUT");
  assert.ok(isLinuxXdotoolMissingMessage("xdotool: command not found"));
  const missing = summarizeLinuxDesktopUiResult(
    { code: 127, stderr: "xdotool: command not found" },
    { type: "moveMouse", engine: "xdotool" }
  );
  assert.strictEqual(missing.code, "XDOTOOL_MISSING");
  assert.ok(isLinuxWtypeMissingMessage("wtype: command not found"));
  const wMissing = summarizeLinuxDesktopUiResult(
    { code: 127, stderr: "wtype: command not found" },
    { type: "typeText", engine: "wtype" }
  );
  assert.strictEqual(wMissing.code, "WTYPE_MISSING");
  assert.ok(isLinuxYdotoolMissingMessage("cannot connect to ydotoold"));
  const yMissing = summarizeLinuxDesktopUiResult(
    { code: 1, stderr: "cannot connect to ydotoold" },
    { type: "hotkey", engine: "ydotool" }
  );
  assert.strictEqual(yMissing.code, "YDOTOOL_MISSING");
  const yStack = summarizeYdotoolStack({
    linux: true,
    ydotool: true,
    ydotoold: true,
    socket: false,
    uinputDevice: true,
    uinputAccessible: false,
    inInputGroup: false
  });
  const yMissingStack = summarizeLinuxDesktopUiResult(
    { code: 1, stderr: "cannot connect to ydotoold" },
    { type: "hotkey", engine: "ydotool", ydotoolStack: yStack }
  );
  assert.strictEqual(yMissingStack.code, "YDOTOOL_MISSING");
  assert.match(yMissingStack.error, /stack:/i);
  assert.ok(yMissingStack.ydotoolStack);
  const ok = summarizeLinuxDesktopUiResult({ code: 0, stdout: "" }, { type: "hotkey", keys: "^s", engine: "xdotool" });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.engine, "xdotool");
});

check("listYdotoolSocketCandidates prefers YDOTOOL_SOCKET then runtime dir", () => {
  const list = listYdotoolSocketCandidates(
    { YDOTOOL_SOCKET: "/custom/sock", XDG_RUNTIME_DIR: "/run/user/1000" },
    1000
  );
  assert.strictEqual(list[0], "/custom/sock");
  assert.ok(list.includes("/run/user/1000/.ydotool_socket"));
  assert.ok(list.includes("/tmp/.ydotool_socket"));
  assert.ok(list.includes("/run/ydotool.sock"));
  const uidOnly = listYdotoolSocketCandidates({}, 42);
  assert.ok(uidOnly.includes("/run/user/42/.ydotool_socket"));
});

check("summarizeYdotoolStack n/a off Linux", () => {
  const s = summarizeYdotoolStack({ linux: false });
  assert.strictEqual(s.applicable, false);
  assert.strictEqual(s.ready, "n/a");
  assert.strictEqual(formatYdotoolStackNote(s), "");
  assert.ok(s.systemd);
  assert.strictEqual(s.systemd.applicable, false);
});

check("parseSystemctlShowOutput + summarizeYdotooldSystemdUnit", () => {
  assert.ok(YDOTOOLD_SYSTEMD_UNIT_CANDIDATES.includes("ydotoold.service"));
  const parsed = parseSystemctlShowOutput(
    "Id=ydotoold.service\nLoadState=loaded\nActiveState=active\nSubState=running\nUnitFileState=enabled\n"
      + "Result=success\nExecMainCode=exited\nExecMainStatus=0\nNRestarts=0\nExecMainExitTimestamp=n/a\n"
  );
  assert.strictEqual(parsed.Id, "ydotoold.service");
  assert.strictEqual(parsed.ActiveState, "active");
  assert.strictEqual(parsed.Result, "success");
  const active = summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: true,
    unit: parsed.Id,
    loadState: parsed.LoadState,
    activeState: parsed.ActiveState,
    subState: parsed.SubState,
    unitFileState: parsed.UnitFileState,
    result: parsed.Result,
    execMainCode: parsed.ExecMainCode,
    execMainStatus: parsed.ExecMainStatus
  });
  assert.strictEqual(active.ok, true);
  assert.strictEqual(active.active, true);
  assert.strictEqual(active.failed, false);
  assert.strictEqual(active.enabled, true);
  assert.match(active.label, /systemd: running/);
  const inactive = summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: true,
    unit: "ydotoold.service",
    loadState: "loaded",
    activeState: "inactive",
    subState: "dead",
    unitFileState: "disabled"
  });
  assert.strictEqual(inactive.ok, false);
  assert.match(inactive.hint, /systemctl --user enable --now ydotoold/);
  const noBus = summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: false,
    error: "no-bus"
  });
  assert.strictEqual(noBus.busOk, false);
  assert.match(noBus.label, /bus/i);
  const missingCtl = summarizeYdotooldSystemdUnit({ systemctl: false });
  assert.strictEqual(missingCtl.applicable, false);
  const notFound = summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: true,
    unit: "ydotoold.service",
    loadState: "not-found",
    activeState: "inactive",
    subState: "dead"
  });
  assert.strictEqual(notFound.notFound, true);
  assert.match(notFound.summary, /not installed/i);
});

check("sanitizeSystemdJournalSnippet + summarizeSystemdUnitLastExit + failed unit", () => {
  const snip = sanitizeSystemdJournalSnippet(
    "line1\n\n  ydotoold: cannot open /dev/uinput  \nfailed to bind socket\nextra\nmore\n",
    { maxLines: 2, maxChars: 80 }
  );
  assert.deepStrictEqual(snip.lines, ["extra", "more"]);
  assert.match(snip.text, /extra · more/);
  const last = summarizeSystemdUnitLastExit({
    result: "exit-code",
    execMainCode: "exited",
    execMainStatus: 1,
    nRestarts: 3,
    execMainExitTimestamp: "Fri 2026-08-08 03:55:01 UTC",
    activeState: "failed"
  });
  assert.strictEqual(last.failed, true);
  assert.match(last.summary, /Result=exit-code/);
  assert.match(last.summary, /status=1/);
  assert.match(last.summary, /NRestarts=3/);
  const epoch = summarizeSystemdUnitLastExit({
    result: "success",
    execMainExitTimestamp: "n/a",
    activeState: "active"
  });
  assert.strictEqual(epoch.failed, false);
  assert.strictEqual(epoch.execMainExitTimestamp, "");
  const failed = summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: true,
    unit: "ydotoold.service",
    loadState: "loaded",
    activeState: "failed",
    subState: "failed",
    unitFileState: "enabled",
    result: "exit-code",
    execMainCode: "exited",
    execMainStatus: 1,
    nRestarts: 2,
    execMainExitTimestamp: "Fri 2026-08-08 03:55:01 UTC",
    journal: "cannot open /dev/uinput\nsocket bind failed\n"
  });
  assert.strictEqual(failed.failed, true);
  assert.strictEqual(failed.ok, false);
  assert.match(failed.label, /failed/i);
  assert.match(failed.summary, /Result=exit-code/);
  assert.match(failed.summary, /journal:/i);
  assert.match(failed.journalText, /uinput|socket/i);
  assert.match(failed.hint, /journalctl --user -u ydotoold/);
  assert.match(failed.hint, /systemctl --user restart ydotoold/);
});

check("summarizeYdotoolStack surfaces systemd-failed + journal", () => {
  const s = summarizeYdotoolStack({
    linux: true,
    ydotool: true,
    ydotoold: true,
    socket: false,
    uinputDevice: true,
    uinputAccessible: false,
    inInputGroup: true,
    systemd: summarizeYdotooldSystemdUnit({
      systemctl: true,
      busOk: true,
      unit: "ydotoold.service",
      loadState: "loaded",
      activeState: "failed",
      subState: "failed",
      unitFileState: "enabled",
      result: "exit-code",
      execMainCode: "exited",
      execMainStatus: 1,
      journal: "Permission denied on /dev/uinput"
    })
  });
  assert.strictEqual(s.ready, "partial");
  assert.ok(s.missing.includes("systemd-failed"));
  assert.ok(s.missing.includes("socket"));
  assert.strictEqual(s.systemd.failed, true);
  assert.match(s.summary, /Result=exit-code|status=1/);
  assert.match(formatYdotoolStackNote(s), /journalctl|Permission denied|restart/i);
  const liveSocketFailedUnit = summarizeYdotoolStack({
    linux: true,
    ydotool: true,
    ydotoold: true,
    socket: true,
    socketPath: "/tmp/.ydotool_socket",
    uinputDevice: true,
    uinputAccessible: true,
    inInputGroup: true,
    systemdResult: "signal",
    systemdSystemctl: true,
    systemdBusOk: true,
    systemdUnit: "ydotoold.service",
    systemdLoadState: "loaded",
    systemdActiveState: "failed",
    systemdSubState: "failed",
    systemdUnitFileState: "enabled",
    systemdExecMainCode: "killed",
    systemdExecMainStatus: 9,
    systemdJournal: "ydotoold killed by SIGKILL"
  });
  assert.strictEqual(liveSocketFailedUnit.ready, "ok");
  assert.strictEqual(liveSocketFailedUnit.systemd.failed, true);
  assert.match(liveSocketFailedUnit.summary, /systemd unit failed/);
  assert.match(liveSocketFailedUnit.hint, /journal|restart|SIGKILL/i);
});

check("ydotoold systemd restart helpers (unit resolve + confirm + summarize)", () => {
  assert.strictEqual(resolveYdotooldSystemdRestartUnit("ydotoold"), "ydotoold.service");
  assert.strictEqual(resolveYdotooldSystemdRestartUnit("ydotool.service"), "ydotool.service");
  assert.strictEqual(resolveYdotooldSystemdRestartUnit({ unit: "ydotoold.service" }), "ydotoold.service");
  assert.strictEqual(resolveYdotooldSystemdRestartUnit("evil.service"), "");
  assert.strictEqual(resolveYdotooldSystemdRestartUnit(""), "ydotoold.service");

  const built = buildYdotooldSystemdRestartCommand("ydotoold");
  assert.strictEqual(built.ok, true);
  assert.deepStrictEqual(built.args, ["--user", "restart", "ydotoold.service"]);
  assert.match(built.command, /systemctl --user restart ydotoold\.service/);
  const badBuilt = buildYdotooldSystemdRestartCommand("not-a-unit.service");
  assert.strictEqual(badBuilt.ok, false);
  assert.strictEqual(badBuilt.error, "YDOTOOLD_UNIT_UNKNOWN");

  const active = summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: true,
    unit: "ydotoold.service",
    loadState: "loaded",
    activeState: "active",
    subState: "running",
    unitFileState: "enabled"
  });
  assert.strictEqual(canRestartYdotooldSystemdUnit(active), true);
  const notFound = summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: true,
    unit: "ydotoold.service",
    loadState: "not-found",
    activeState: "inactive",
    subState: "dead"
  });
  assert.strictEqual(canRestartYdotooldSystemdUnit(notFound), false);
  assert.strictEqual(canRestartYdotooldSystemdUnit({ systemctl: false }), false);
  assert.strictEqual(canRestartYdotooldSystemdUnit({ systemctl: true, busOk: false, error: "no-bus" }), false);

  const needConfirm = summarizeYdotooldSystemdRestartResult({ code: 0 }, {
    linux: true,
    confirm: false,
    unit: "ydotoold.service"
  });
  assert.strictEqual(needConfirm.ok, false);
  assert.strictEqual(needConfirm.error, "CONFIRM_REQUIRED");

  const unsupported = summarizeYdotooldSystemdRestartResult({ code: 0 }, {
    platform: "darwin",
    confirm: true,
    unit: "ydotoold.service"
  });
  assert.strictEqual(unsupported.ok, false);
  assert.strictEqual(unsupported.error, "YDOTOOLD_RESTART_UNSUPPORTED");

  const noCtl = summarizeYdotooldSystemdRestartResult({}, {
    linux: true,
    confirm: true,
    systemctl: false,
    unit: "ydotoold.service"
  });
  assert.strictEqual(noCtl.error, "SYSTEMCTL_MISSING");

  const ok = summarizeYdotooldSystemdRestartResult({ code: 0, stdout: "" }, {
    linux: true,
    confirm: true,
    systemctl: true,
    unit: "ydotoold.service",
    ydotoolStack: summarizeYdotoolStack({
      linux: true,
      ydotool: true,
      ydotoold: true,
      socket: true,
      socketPath: "/tmp/.ydotool_socket",
      uinputDevice: true,
      uinputAccessible: true,
      inInputGroup: true,
      systemd: active
    })
  });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.unit, "ydotoold.service");
  assert.match(ok.hint, /Restarted systemd --user ydotoold\.service/i);
  assert.match(ok.hint, /Stack:/i);

  const okWaited = summarizeYdotooldSystemdRestartResult({ code: 0, stdout: "" }, {
    linux: true,
    confirm: true,
    systemctl: true,
    unit: "ydotoold.service",
    ydotoolStack: summarizeYdotoolStack({
      linux: true,
      ydotool: true,
      ydotoold: true,
      socket: true,
      socketPath: "/tmp/.ydotool_socket",
      uinputDevice: true,
      uinputAccessible: true,
      inInputGroup: true,
      systemd: active
    }),
    socketWait: summarizeYdotoolSocketWait({
      waited: true,
      ready: true,
      attempts: 3,
      elapsedMs: 520,
      socketPath: "/tmp/.ydotool_socket",
      timeoutMs: 8000,
      timeoutExplicit: true,
      intervalMs: 500,
      intervalExplicit: true,
      maxAttempts: 12,
      maxAttemptsExplicit: true
    })
  });
  assert.strictEqual(okWaited.ok, true);
  assert.ok(okWaited.socketWait);
  assert.strictEqual(okWaited.socketWait.ready, true);
  assert.strictEqual(okWaited.socketWait.timeoutExplicit, true);
  assert.strictEqual(okWaited.socketWait.intervalExplicit, true);
  assert.strictEqual(okWaited.socketWait.maxAttemptsExplicit, true);
  assert.match(okWaited.hint, /Socket: socket ready after 520ms/i);
  assert.match(okWaited.hint, /budget 8s/i);
  assert.match(okWaited.hint, /poll 500ms/i);
  assert.match(okWaited.hint, /max 12 attempts/i);

  const okWaitTimeout = summarizeYdotooldSystemdRestartResult({ code: 0, stdout: "" }, {
    linux: true,
    confirm: true,
    systemctl: true,
    unit: "ydotoold.service",
    ydotoolStack: summarizeYdotoolStack({
      linux: true,
      ydotool: true,
      ydotoold: true,
      socket: false,
      systemd: active
    }),
    socketWait: summarizeYdotoolSocketWait({
      waited: true,
      ready: false,
      timedOut: true,
      attempts: 5,
      elapsedMs: 4000,
      timeoutMs: 4000,
      intervalMs: 250
    })
  });
  assert.strictEqual(okWaitTimeout.ok, true);
  assert.strictEqual(okWaitTimeout.socketWait.timedOut, true);
  assert.match(okWaitTimeout.hint, /socket not ready after 4000ms/i);

  const failedRestart = summarizeYdotooldSystemdRestartResult({
    code: 1,
    stderr: "Job for ydotoold.service failed"
  }, {
    linux: true,
    confirm: true,
    systemctl: true,
    unit: "ydotoold.service"
  });
  assert.strictEqual(failedRestart.ok, false);
  assert.match(failedRestart.error, /RESTART_FAILED|Job for ydotoold/i);
  assert.match(failedRestart.hint, /journalctl --user -u ydotoold/);

  const canceled = summarizeYdotooldSystemdRestartResult({ canceled: true, code: 130 }, {
    linux: true,
    confirm: true,
    systemctl: true,
    unit: "ydotool.service"
  });
  assert.strictEqual(canceled.error, "CANCELED");
  assert.strictEqual(canceled.unit, "ydotool.service");
});

check("ydotoold systemd enable --now helpers", () => {
  const enableBuilt = buildYdotooldSystemdEnableNowCommand("ydotoold");
  assert.strictEqual(enableBuilt.ok, true);
  assert.deepStrictEqual(enableBuilt.args, ["--user", "enable", "--now", "ydotoold.service"]);
  assert.match(enableBuilt.command, /systemctl --user enable --now ydotoold\.service/);
  const badEnable = buildYdotooldSystemdEnableNowCommand("not-a-unit.service");
  assert.strictEqual(badEnable.ok, false);
  assert.strictEqual(badEnable.error, "YDOTOOLD_UNIT_UNKNOWN");

  const activeEnabled = summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: true,
    unit: "ydotoold.service",
    loadState: "loaded",
    activeState: "active",
    subState: "running",
    unitFileState: "enabled"
  });
  assert.strictEqual(canEnableNowYdotooldSystemdUnit(activeEnabled), false);
  assert.strictEqual(canRestartYdotooldSystemdUnit(activeEnabled), true);

  const inactiveDisabled = summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: true,
    unit: "ydotoold.service",
    loadState: "loaded",
    activeState: "inactive",
    subState: "dead",
    unitFileState: "disabled"
  });
  assert.strictEqual(canEnableNowYdotooldSystemdUnit(inactiveDisabled), true);
  assert.strictEqual(canRestartYdotooldSystemdUnit(inactiveDisabled), true);
  assert.match(inactiveDisabled.hint, /systemctl --user enable --now ydotoold/);

  const activeDisabled = summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: true,
    unit: "ydotoold.service",
    loadState: "loaded",
    activeState: "active",
    subState: "running",
    unitFileState: "disabled"
  });
  assert.strictEqual(canEnableNowYdotooldSystemdUnit(activeDisabled), true);

  const inactiveEnabled = summarizeYdotooldSystemdUnit({
    systemctl: true,
    busOk: true,
    unit: "ydotool.service",
    loadState: "loaded",
    activeState: "inactive",
    subState: "dead",
    unitFileState: "enabled"
  });
  assert.strictEqual(canEnableNowYdotooldSystemdUnit(inactiveEnabled), true);

  assert.strictEqual(canEnableNowYdotooldSystemdUnit({ systemctl: false }), false);
  assert.strictEqual(canEnableNowYdotooldSystemdUnit({
    systemctl: true,
    busOk: true,
    notFound: true,
    unit: "ydotoold.service"
  }), false);

  const needConfirm = summarizeYdotooldSystemdEnableNowResult({ code: 0 }, {
    linux: true,
    confirm: false,
    unit: "ydotoold.service"
  });
  assert.strictEqual(needConfirm.ok, false);
  assert.strictEqual(needConfirm.error, "CONFIRM_REQUIRED");

  const unsupported = summarizeYdotooldSystemdEnableNowResult({ code: 0 }, {
    platform: "darwin",
    confirm: true,
    unit: "ydotoold.service"
  });
  assert.strictEqual(unsupported.ok, false);
  assert.strictEqual(unsupported.error, "YDOTOOLD_ENABLE_UNSUPPORTED");

  const noCtl = summarizeYdotooldSystemdEnableNowResult({}, {
    linux: true,
    confirm: true,
    systemctl: false,
    unit: "ydotoold.service"
  });
  assert.strictEqual(noCtl.error, "SYSTEMCTL_MISSING");

  const ok = summarizeYdotooldSystemdEnableNowResult({ code: 0, stdout: "Created symlink" }, {
    linux: true,
    confirm: true,
    systemctl: true,
    unit: "ydotoold.service",
    ydotoolStack: summarizeYdotoolStack({
      linux: true,
      ydotool: true,
      ydotoold: true,
      socket: true,
      socketPath: "/tmp/.ydotool_socket",
      uinputDevice: true,
      uinputAccessible: true,
      inInputGroup: true,
      systemd: activeEnabled
    })
  });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.action, "enableYdotoold");
  assert.strictEqual(ok.unit, "ydotoold.service");
  assert.match(ok.hint, /Enabled and started systemd --user ydotoold\.service/i);
  assert.match(ok.hint, /Stack:/i);

  const okWaited = summarizeYdotooldSystemdEnableNowResult({ code: 0, stdout: "Created symlink" }, {
    linux: true,
    confirm: true,
    systemctl: true,
    unit: "ydotoold.service",
    ydotoolStack: summarizeYdotoolStack({
      linux: true,
      ydotool: true,
      ydotoold: true,
      socket: true,
      socketPath: "/run/user/1000/.ydotool_socket",
      uinputDevice: true,
      uinputAccessible: true,
      inInputGroup: true,
      systemd: activeEnabled
    }),
    socketWait: summarizeYdotoolSocketWait({
      waited: true,
      ready: true,
      attempts: 2,
      elapsedMs: 260,
      socketPath: "/run/user/1000/.ydotool_socket"
    })
  });
  assert.strictEqual(okWaited.ok, true);
  assert.match(okWaited.hint, /Socket: socket ready after 260ms/i);

  const failedEnable = summarizeYdotooldSystemdEnableNowResult({
    code: 1,
    stderr: "Failed to enable unit: Access denied"
  }, {
    linux: true,
    confirm: true,
    systemctl: true,
    unit: "ydotoold.service"
  });
  assert.strictEqual(failedEnable.ok, false);
  assert.match(failedEnable.error, /ENABLE_FAILED|Access denied/i);
  assert.match(failedEnable.hint, /journalctl --user -u ydotoold/);

  const canceled = summarizeYdotooldSystemdEnableNowResult({ canceled: true, code: 130 }, {
    linux: true,
    confirm: true,
    systemctl: true,
    unit: "ydotool.service"
  });
  assert.strictEqual(canceled.error, "CANCELED");
  assert.strictEqual(canceled.unit, "ydotool.service");
});

check("ydotool socket wait budget normalize + pick + fromBudget", () => {
  assert.strictEqual(normalizeYdotoolSocketWaitBudgetMs(undefined), YDOTOOL_SOCKET_WAIT_DEFAULT_MS);
  assert.strictEqual(normalizeYdotoolSocketWaitBudgetMs("bogus"), YDOTOOL_SOCKET_WAIT_DEFAULT_MS);
  assert.strictEqual(normalizeYdotoolSocketWaitBudgetMs(-5), YDOTOOL_SOCKET_WAIT_MIN_MS);
  assert.strictEqual(normalizeYdotoolSocketWaitBudgetMs(999999), YDOTOOL_SOCKET_WAIT_MAX_MS);
  assert.strictEqual(normalizeYdotoolSocketWaitBudgetMs(2500), 2500);
  assert.strictEqual(formatYdotoolSocketWaitBudgetLabel(0), "0s (skip wait)");
  assert.strictEqual(formatYdotoolSocketWaitBudgetLabel(4000), "4s");
  assert.strictEqual(formatYdotoolSocketWaitBudgetLabel(1500), "1.5s");

  assert.strictEqual(pickYdotoolSocketWaitTimeoutMs({}), undefined);
  assert.strictEqual(pickYdotoolSocketWaitTimeoutMs({ timeoutMs: 8000 }), 8000);
  assert.strictEqual(pickYdotoolSocketWaitTimeoutMs({ socketWaitMs: 1000 }), 1000);
  assert.strictEqual(pickYdotoolSocketWaitTimeoutMs({ waitMs: 500 }), 500);
  assert.strictEqual(pickYdotoolSocketWaitTimeoutMs({ ydotoolSocketWaitMs: 12000 }), 12000);
  assert.strictEqual(pickYdotoolSocketWaitTimeoutMs({ timeoutMs: 999999 }), YDOTOOL_SOCKET_WAIT_MAX_MS);

  const fromDefault = resolveYdotoolSocketWaitOptsFromBudget(undefined);
  assert.strictEqual(fromDefault.wait, true);
  assert.strictEqual(fromDefault.timeoutMs, YDOTOOL_SOCKET_WAIT_DEFAULT_MS);
  assert.strictEqual(fromDefault.timeoutExplicit, true);

  const fromZero = resolveYdotoolSocketWaitOptsFromBudget(0);
  assert.strictEqual(fromZero.wait, false);
  assert.strictEqual(fromZero.timeoutMs, 0);
  assert.strictEqual(fromZero.timeoutExplicit, true);

  const fromCustom = resolveYdotoolSocketWaitOptsFromBudget(7500, { intervalMs: 500 });
  assert.strictEqual(fromCustom.wait, true);
  assert.strictEqual(fromCustom.timeoutMs, 7500);
  assert.strictEqual(fromCustom.timeoutExplicit, true);
  assert.strictEqual(fromCustom.intervalMs, 500);
  assert.strictEqual(fromCustom.intervalExplicit, true);

  const fromAlias = resolveYdotoolSocketWaitOptsFromBudget(4000, {
    pollIntervalMs: 1000
  });
  assert.strictEqual(fromAlias.intervalMs, 1000);
  assert.strictEqual(fromAlias.intervalExplicit, true);

  const fromDefaultInterval = resolveYdotoolSocketWaitOptsFromBudget(4000, {
    intervalMs: YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS
  });
  assert.strictEqual(fromDefaultInterval.intervalMs, YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS);
  assert.strictEqual(fromDefaultInterval.intervalExplicit, true);

  const fromAttemptsAuto = resolveYdotoolSocketWaitOptsFromBudget(4000, {
    intervalMs: 1000,
    maxAttempts: 0
  });
  assert.strictEqual(fromAttemptsAuto.maxAttempts, 5); // floor(4000/1000)+1

  const fromAttemptsOverride = resolveYdotoolSocketWaitOptsFromBudget(4000, {
    intervalMs: 1000,
    maxAttempts: 20
  });
  assert.strictEqual(fromAttemptsOverride.maxAttempts, 20);

  const fromAttemptsAlias = resolveYdotoolSocketWaitOptsFromBudget(4000, {
    intervalMs: 1000,
    socketWaitMaxAttempts: 12
  });
  assert.strictEqual(fromAttemptsAlias.maxAttempts, 12);
});

check("ydotool socket wait interval normalize + pick + label", () => {
  assert.strictEqual(
    normalizeYdotoolSocketWaitIntervalMs(undefined),
    YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS
  );
  assert.strictEqual(
    normalizeYdotoolSocketWaitIntervalMs("bogus"),
    YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS
  );
  assert.strictEqual(
    normalizeYdotoolSocketWaitIntervalMs(1),
    YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS
  );
  assert.strictEqual(
    normalizeYdotoolSocketWaitIntervalMs(999999),
    YDOTOOL_SOCKET_WAIT_INTERVAL_MAX_MS
  );
  assert.strictEqual(normalizeYdotoolSocketWaitIntervalMs(500), 500);
  assert.strictEqual(formatYdotoolSocketWaitIntervalLabel(250), "250ms");
  assert.strictEqual(formatYdotoolSocketWaitIntervalLabel(1000), "1s");
  assert.strictEqual(formatYdotoolSocketWaitIntervalLabel(1500), "1.5s");

  assert.strictEqual(pickYdotoolSocketWaitIntervalMs({}), undefined);
  assert.strictEqual(pickYdotoolSocketWaitIntervalMs({ intervalMs: 400 }), 400);
  assert.strictEqual(pickYdotoolSocketWaitIntervalMs({ pollIntervalMs: 800 }), 800);
  assert.strictEqual(pickYdotoolSocketWaitIntervalMs({ socketWaitIntervalMs: 1200 }), 1200);
  assert.strictEqual(
    pickYdotoolSocketWaitIntervalMs({ ydotoolSocketWaitIntervalMs: 1800 }),
    1800
  );
  assert.strictEqual(
    pickYdotoolSocketWaitIntervalMs({ intervalMs: 1 }),
    YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS
  );
});

check("ydotool socket wait maxAttempts normalize + pick + label", () => {
  assert.strictEqual(
    normalizeYdotoolSocketWaitMaxAttempts(undefined),
    YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT
  );
  assert.strictEqual(
    normalizeYdotoolSocketWaitMaxAttempts("bogus"),
    YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT
  );
  assert.strictEqual(normalizeYdotoolSocketWaitMaxAttempts(-3), YDOTOOL_SOCKET_WAIT_ATTEMPTS_MIN);
  assert.strictEqual(
    normalizeYdotoolSocketWaitMaxAttempts(999),
    YDOTOOL_SOCKET_WAIT_MAX_ATTEMPTS
  );
  assert.strictEqual(normalizeYdotoolSocketWaitMaxAttempts(0), 0);
  assert.strictEqual(normalizeYdotoolSocketWaitMaxAttempts(25), 25);
  assert.strictEqual(formatYdotoolSocketWaitMaxAttemptsLabel(0), "auto");
  assert.strictEqual(formatYdotoolSocketWaitMaxAttemptsLabel(1), "1 attempt");
  assert.strictEqual(formatYdotoolSocketWaitMaxAttemptsLabel(20), "20 attempts");

  assert.strictEqual(pickYdotoolSocketWaitMaxAttempts({}), undefined);
  assert.strictEqual(pickYdotoolSocketWaitMaxAttempts({ maxAttempts: 0 }), 0);
  assert.strictEqual(pickYdotoolSocketWaitMaxAttempts({ maxAttempts: 18 }), 18);
  assert.strictEqual(pickYdotoolSocketWaitMaxAttempts({ socketWaitMaxAttempts: 10 }), 10);
  assert.strictEqual(
    pickYdotoolSocketWaitMaxAttempts({ ydotoolSocketWaitMaxAttempts: 30 }),
    30
  );
  assert.strictEqual(
    pickYdotoolSocketWaitMaxAttempts({ maxAttempts: 999 }),
    YDOTOOL_SOCKET_WAIT_MAX_ATTEMPTS
  );
  assert.ok(YDOTOOL_SOCKET_WAIT_ATTEMPTS_MIN === 0);
  assert.ok(YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT === 0);
});

check("Settings ydotool socket-wait preference / apply defaults", () => {
  const factory = normalizeYdotoolSocketWaitPreference(undefined);
  assert.strictEqual(factory.ydotoolSocketWaitMs, YDOTOOL_SOCKET_WAIT_DEFAULT_MS);
  assert.strictEqual(factory.ydotoolSocketWaitIntervalMs, YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS);
  assert.strictEqual(factory.ydotoolSocketWaitMaxAttempts, YDOTOOL_SOCKET_WAIT_ATTEMPTS_DEFAULT);

  const fromNumber = normalizeYdotoolSocketWaitPreference(8000);
  assert.strictEqual(fromNumber.ydotoolSocketWaitMs, 8000);
  assert.strictEqual(fromNumber.ydotoolSocketWaitIntervalMs, YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS);

  const custom = normalizeYdotoolSocketWaitPreference({
    ydotoolSocketWaitMs: 8000,
    ydotoolSocketWaitIntervalMs: 500,
    ydotoolSocketWaitMaxAttempts: 12
  });
  assert.strictEqual(custom.ydotoolSocketWaitMs, 8000);
  assert.strictEqual(custom.ydotoolSocketWaitIntervalMs, 500);
  assert.strictEqual(custom.ydotoolSocketWaitMaxAttempts, 12);
  assert.strictEqual(
    formatYdotoolSocketWaitPreferenceLabel(custom),
    "8s / 500ms / 12 attempts"
  );

  assert.strictEqual(hasExplicitYdotoolSocketWaitBudget({}), false);
  assert.strictEqual(hasExplicitYdotoolSocketWaitBudget({ timeoutMs: 1000 }), true);
  assert.strictEqual(hasExplicitYdotoolSocketWaitInterval({}), false);
  assert.strictEqual(hasExplicitYdotoolSocketWaitInterval({ pollIntervalMs: 100 }), true);
  assert.strictEqual(hasExplicitYdotoolSocketWaitMaxAttempts({}), false);
  assert.strictEqual(hasExplicitYdotoolSocketWaitMaxAttempts({ maxAttempts: 0 }), true);

  const applied = applyYdotoolSocketWaitDefaults(
    { action: "restartYdotoold", confirm: true },
    custom
  );
  assert.strictEqual(applied.socketWaitMs, 8000);
  assert.strictEqual(applied.intervalMs, 500);
  assert.strictEqual(applied.maxAttempts, 12);
  assert.strictEqual(applied.confirm, true);

  const keepExplicit = applyYdotoolSocketWaitDefaults(
    { action: "enableYdotoold", confirm: true, timeoutMs: 2000, intervalMs: 100, maxAttempts: 5 },
    custom
  );
  assert.strictEqual(keepExplicit.timeoutMs, 2000);
  assert.strictEqual(keepExplicit.socketWaitMs, undefined);
  assert.strictEqual(keepExplicit.intervalMs, 100);
  assert.strictEqual(keepExplicit.maxAttempts, 5);

  const sum = summarizeYdotoolSocketWaitPreference({
    socketWaitMs: 6000,
    pollIntervalMs: 750,
    socketWaitMaxAttempts: 8
  });
  assert.strictEqual(sum.ok, true);
  assert.strictEqual(sum.ydotoolSocketWaitMs, 6000);
  assert.strictEqual(sum.ydotoolSocketWaitIntervalMs, 750);
  assert.strictEqual(sum.ydotoolSocketWaitMaxAttempts, 8);
  assert.strictEqual(sum.ydotoolSocketWaitDefaultMs, YDOTOOL_SOCKET_WAIT_DEFAULT_MS);
  assert.strictEqual(sum.budgetLabel, "6s");
  assert.strictEqual(sum.intervalLabel, "750ms");
  assert.strictEqual(sum.maxAttemptsLabel, "8 attempts");
  assert.strictEqual(sum.label, "6s / 750ms / 8 attempts");

  // MCP/main apply path: preference fills omitted socket-wait opts
  const mcpApplied = applyYdotoolSocketWaitDefaults(
    { action: "restartYdotoold", confirm: true },
    sum
  );
  assert.strictEqual(mcpApplied.socketWaitMs, 6000);
  assert.strictEqual(mcpApplied.intervalMs, 750);
  assert.strictEqual(mcpApplied.maxAttempts, 8);
  assert.strictEqual(pickYdotoolSocketWaitTimeoutMs(mcpApplied), 6000);
  assert.strictEqual(pickYdotoolSocketWaitIntervalMs(mcpApplied), 750);
  assert.strictEqual(pickYdotoolSocketWaitMaxAttempts(mcpApplied), 8);
});

check("ydotool socket wait options + summarize", () => {
  assert.ok(YDOTOOL_SOCKET_WAIT_DEFAULT_MS >= 1000);
  assert.ok(YDOTOOL_SOCKET_WAIT_MAX_MS >= YDOTOOL_SOCKET_WAIT_DEFAULT_MS);
  assert.ok(YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS >= 50);
  assert.ok(YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS >= 50);
  assert.ok(YDOTOOL_SOCKET_WAIT_INTERVAL_MAX_MS >= YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS);
  assert.ok(YDOTOOL_SOCKET_WAIT_MAX_ATTEMPTS >= 4);

  const defaults = resolveYdotoolSocketWaitOptions();
  assert.strictEqual(defaults.wait, true);
  assert.strictEqual(defaults.timeoutMs, YDOTOOL_SOCKET_WAIT_DEFAULT_MS);
  assert.strictEqual(defaults.timeoutExplicit, false);
  assert.strictEqual(defaults.intervalMs, YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS);
  assert.strictEqual(defaults.intervalExplicit, false);
  assert.ok(defaults.maxAttempts >= 2);
  assert.strictEqual(defaults.maxAttemptsExplicit, false);

  const clamped = resolveYdotoolSocketWaitOptions({
    timeoutMs: 999999,
    intervalMs: 1,
    maxAttempts: 999
  });
  assert.strictEqual(clamped.timeoutMs, YDOTOOL_SOCKET_WAIT_MAX_MS);
  assert.strictEqual(clamped.timeoutExplicit, true);
  assert.strictEqual(clamped.intervalMs, 50);
  assert.strictEqual(clamped.intervalExplicit, true);
  assert.strictEqual(clamped.maxAttempts, YDOTOOL_SOCKET_WAIT_MAX_ATTEMPTS);
  assert.strictEqual(clamped.maxAttemptsExplicit, true);

  const disabled = resolveYdotoolSocketWaitOptions({ wait: false, timeoutMs: 0 });
  assert.strictEqual(disabled.wait, false);
  assert.strictEqual(disabled.timeoutExplicit, true);
  assert.strictEqual(disabled.intervalExplicit, false);
  assert.strictEqual(disabled.maxAttemptsExplicit, false);

  assert.strictEqual(
    appendYdotoolSocketWaitBudgetNote("socket ready immediately", 8000, true),
    "socket ready immediately; budget 8s"
  );
  assert.strictEqual(
    appendYdotoolSocketWaitBudgetNote("socket ready immediately", 4000, true),
    "socket ready immediately"
  );
  assert.strictEqual(
    appendYdotoolSocketWaitBudgetNote("socket ready immediately", 8000, false),
    "socket ready immediately"
  );
  assert.strictEqual(
    appendYdotoolSocketWaitBudgetNote("socket ready; budget 2s", 2000, true),
    "socket ready; budget 2s"
  );
  assert.strictEqual(
    appendYdotoolSocketWaitBudgetNote("socket wait skipped", 0, true),
    "socket wait skipped; budget 0s"
  );

  assert.strictEqual(
    appendYdotoolSocketWaitIntervalNote("socket ready immediately", 500, true),
    "socket ready immediately; poll 500ms"
  );
  assert.strictEqual(
    appendYdotoolSocketWaitIntervalNote("socket ready immediately", 250, true),
    "socket ready immediately"
  );
  assert.strictEqual(
    appendYdotoolSocketWaitIntervalNote("socket ready immediately", 500, false),
    "socket ready immediately"
  );
  assert.strictEqual(
    appendYdotoolSocketWaitIntervalNote("socket ready; poll 1s", 1000, true),
    "socket ready; poll 1s"
  );
  assert.strictEqual(
    appendYdotoolSocketWaitMaxAttemptsNote("socket ready immediately", 20, true),
    "socket ready immediately; max 20 attempts"
  );
  assert.strictEqual(
    appendYdotoolSocketWaitMaxAttemptsNote("socket ready immediately", 20, false),
    "socket ready immediately"
  );
  assert.strictEqual(
    appendYdotoolSocketWaitMaxAttemptsNote("socket ready; max 5 attempts", 5, true),
    "socket ready; max 5 attempts"
  );

  const readyStack = summarizeYdotoolStack({
    linux: true,
    ydotool: true,
    socket: true,
    socketPath: "/tmp/.ydotool_socket"
  });
  assert.strictEqual(ydotoolStackSocketReady(readyStack), true);
  assert.strictEqual(ydotoolStackSocketReady(summarizeYdotoolStack({ linux: true, ydotool: true })), false);
  assert.strictEqual(ydotoolStackSocketReady(null), false);

  const immediate = summarizeYdotoolSocketWait({
    waited: false,
    ready: true,
    attempts: 1,
    elapsedMs: 0,
    socketPath: "/tmp/.ydotool_socket"
  });
  assert.strictEqual(immediate.ready, true);
  assert.strictEqual(immediate.timedOut, false);
  assert.strictEqual(immediate.timeoutExplicit, false);
  assert.strictEqual(immediate.intervalExplicit, false);
  assert.strictEqual(immediate.maxAttemptsExplicit, false);
  assert.match(immediate.summary, /ready immediately/i);
  assert.doesNotMatch(immediate.summary, /;\s*budget\s+/i);
  assert.doesNotMatch(immediate.summary, /;\s*poll\s+/i);
  assert.doesNotMatch(immediate.summary, /max\s+\d+\s+attempts?/i);
  assert.strictEqual(formatYdotoolSocketWaitNote(immediate), immediate.summary);

  const delayed = summarizeYdotoolSocketWait({
    waited: true,
    ready: true,
    attempts: 4,
    elapsedMs: 900,
    socketPath: "/run/user/1000/.ydotool_socket"
  });
  assert.match(delayed.summary, /ready after 900ms/i);
  assert.match(delayed.summary, /4 probes/i);

  const explicitBudget = summarizeYdotoolSocketWait({
    waited: true,
    ready: true,
    attempts: 2,
    elapsedMs: 400,
    timeoutMs: 8000,
    timeoutExplicit: true,
    socketPath: "/tmp/.ydotool_socket"
  });
  assert.strictEqual(explicitBudget.timeoutMs, 8000);
  assert.strictEqual(explicitBudget.timeoutExplicit, true);
  assert.match(explicitBudget.summary, /ready after 400ms/i);
  assert.match(explicitBudget.summary, /budget 8s/i);
  assert.doesNotMatch(explicitBudget.summary, /;\s*poll\s+/i);

  const defaultBudgetExplicit = summarizeYdotoolSocketWait({
    waited: true,
    ready: true,
    attempts: 2,
    elapsedMs: 400,
    timeoutMs: YDOTOOL_SOCKET_WAIT_DEFAULT_MS,
    timeoutExplicit: true
  });
  assert.strictEqual(defaultBudgetExplicit.timeoutExplicit, false);
  assert.doesNotMatch(defaultBudgetExplicit.summary, /;\s*budget\s+/i);

  const explicitInterval = summarizeYdotoolSocketWait({
    waited: true,
    ready: true,
    attempts: 2,
    elapsedMs: 400,
    intervalMs: 500,
    intervalExplicit: true,
    socketPath: "/tmp/.ydotool_socket"
  });
  assert.strictEqual(explicitInterval.intervalMs, 500);
  assert.strictEqual(explicitInterval.intervalExplicit, true);
  assert.match(explicitInterval.summary, /ready after 400ms/i);
  assert.match(explicitInterval.summary, /poll 500ms/i);
  assert.doesNotMatch(explicitInterval.summary, /max\s+\d+\s+attempts?/i);

  const defaultIntervalExplicit = summarizeYdotoolSocketWait({
    waited: true,
    ready: true,
    attempts: 2,
    elapsedMs: 400,
    intervalMs: YDOTOOL_SOCKET_WAIT_INTERVAL_DEFAULT_MS,
    intervalExplicit: true
  });
  assert.strictEqual(defaultIntervalExplicit.intervalExplicit, false);
  assert.doesNotMatch(defaultIntervalExplicit.summary, /;\s*poll\s+/i);

  const explicitCap = summarizeYdotoolSocketWait({
    waited: true,
    ready: true,
    attempts: 3,
    elapsedMs: 500,
    timeoutMs: 1500,
    timeoutExplicit: true,
    intervalMs: 1000,
    intervalExplicit: true,
    maxAttempts: 10,
    maxAttemptsExplicit: true,
    socketPath: "/tmp/.ydotool_socket"
  });
  assert.strictEqual(explicitCap.maxAttempts, 10);
  assert.strictEqual(explicitCap.maxAttemptsExplicit, true);
  assert.strictEqual(explicitCap.timeoutExplicit, true);
  assert.strictEqual(explicitCap.intervalExplicit, true);
  assert.match(explicitCap.summary, /ready after 500ms/i);
  assert.match(explicitCap.summary, /budget 1\.5s/i);
  assert.match(explicitCap.summary, /poll 1s/i);
  assert.match(explicitCap.summary, /max 10 attempts/i);
  assert.match(explicitCap.summary, /budget 1\.5s; poll 1s; max 10 attempts/i);
  assert.match(formatYdotoolSocketWaitNote(explicitCap), /budget 1\.5s/i);
  assert.match(formatYdotoolSocketWaitNote(explicitCap), /poll 1s/i);
  assert.match(formatYdotoolSocketWaitNote(explicitCap), /max 10 attempts/i);

  const timedOut = summarizeYdotoolSocketWait({
    waited: true,
    ready: false,
    timedOut: true,
    attempts: 8,
    elapsedMs: 2000,
    timeoutMs: 2000,
    timeoutExplicit: true,
    intervalMs: 100,
    intervalExplicit: true,
    maxAttempts: 8,
    maxAttemptsExplicit: true
  });
  assert.strictEqual(timedOut.timedOut, true);
  assert.strictEqual(timedOut.timeoutExplicit, true);
  assert.match(timedOut.summary, /not ready after 2000ms/i);
  assert.match(timedOut.summary, /budget 2s/i);
  assert.match(timedOut.summary, /poll 100ms/i);
  assert.match(timedOut.summary, /max 8 attempts/i);
  assert.match(formatYdotoolSocketWaitNote(timedOut), /journalctl --user -u ydotoold/i);
  assert.match(formatYdotoolSocketWaitNote(timedOut), /budget 2s/i);
  assert.match(formatYdotoolSocketWaitNote(timedOut), /poll 100ms/i);
  assert.match(formatYdotoolSocketWaitNote(timedOut), /max 8 attempts/i);

  const skipped = summarizeYdotoolSocketWait({
    skipped: true,
    reason: "wait-disabled",
    attempts: 1,
    ready: false,
    timeoutMs: 0,
    timeoutExplicit: true,
    intervalMs: 500,
    intervalExplicit: true,
    maxAttempts: 12,
    maxAttemptsExplicit: true
  });
  assert.strictEqual(skipped.skipped, true);
  assert.doesNotMatch(skipped.summary, /;\s*budget\s+/i);
  assert.doesNotMatch(skipped.summary, /;\s*poll\s+/i);
  assert.doesNotMatch(skipped.summary, /max\s+\d+\s+attempts?/i);
  assert.strictEqual(formatYdotoolSocketWaitNote(skipped), "");
});

check("summarizeYdotoolStack ready when client + socket", () => {
  const s = summarizeYdotoolStack({
    linux: true,
    ydotool: true,
    ydotoold: true,
    socket: true,
    socketPath: "/run/user/1000/.ydotool_socket",
    uinputDevice: true,
    uinputAccessible: true,
    inInputGroup: true,
    systemd: summarizeYdotooldSystemdUnit({
      systemctl: true,
      busOk: true,
      unit: "ydotoold.service",
      loadState: "loaded",
      activeState: "active",
      subState: "running",
      unitFileState: "enabled"
    })
  });
  assert.strictEqual(s.applicable, true);
  assert.strictEqual(s.ready, "ok");
  assert.strictEqual(s.chips.length, 6);
  assert.ok(s.chips.every((c) => c.ok));
  assert.ok(s.chips.some((c) => c.id === "systemd" && c.ok));
  assert.match(s.summary, /ready/i);
  assert.match(s.summary, /systemd active/i);
  assert.strictEqual(formatYdotoolStackNote(s), s.summary);
});

check("summarizeYdotoolStack ready with live socket even if systemd inactive", () => {
  const s = summarizeYdotoolStack({
    linux: true,
    ydotool: true,
    ydotoold: true,
    socket: true,
    socketPath: "/tmp/.ydotool_socket",
    uinputDevice: true,
    uinputAccessible: true,
    inInputGroup: true,
    systemdSystemctl: true,
    systemdBusOk: true,
    systemdUnit: "ydotoold.service",
    systemdLoadState: "loaded",
    systemdActiveState: "inactive",
    systemdSubState: "dead",
    systemdUnitFileState: "disabled"
  });
  assert.strictEqual(s.ready, "ok");
  assert.strictEqual(s.systemd.ok, false);
  assert.ok(!s.missing.includes("systemd"));
  assert.match(s.summary, /socket still live/i);
  const systemdChip = s.chips.find((c) => c.id === "systemd");
  assert.ok(systemdChip);
  assert.strictEqual(systemdChip.ok, false);
});

check("summarizeYdotoolStack partial missing socket / input-group", () => {
  const s = summarizeYdotoolStack({
    linux: true,
    ydotool: true,
    ydotoold: true,
    socket: false,
    uinputDevice: true,
    uinputAccessible: false,
    inInputGroup: false,
    systemdSystemctl: true,
    systemdBusOk: true,
    systemdUnit: "ydotoold.service",
    systemdLoadState: "loaded",
    systemdActiveState: "inactive",
    systemdSubState: "dead",
    systemdUnitFileState: "disabled"
  });
  assert.strictEqual(s.ready, "partial");
  assert.ok(s.missing.includes("socket"));
  assert.ok(s.missing.includes("input-group"));
  assert.ok(s.missing.includes("systemd"));
  assert.match(formatYdotoolStackNote(s), /input group|ydotoold|socket|systemctl/i);
});

check("summarizeYdotoolStack missing everything", () => {
  const s = summarizeYdotoolStack({ linux: true });
  assert.strictEqual(s.ready, "missing");
  assert.ok(s.missing.includes("ydotool"));
  assert.match(s.hint, /Install ydotool/i);
});

check("linuxDesktopUiHint mentions ydotoolStack and systemd", () => {
  assert.match(linuxDesktopUiHint(), /ydotoolStack/i);
  assert.match(linuxDesktopUiHint(), /systemd/i);
  assert.match(linuxDesktopUiHint(), /last-exit|journalctl/i);
  assert.match(linuxDesktopUiHint(), /waits briefly|re-probes|socket/i);
});

check("macosAccessibilityHint describes live mouse/keyboard automation", () => {
  assert.match(macosAccessibilityHint(), /Accessibility/i);
  assert.match(macosAccessibilityHint(), /Privacy_Accessibility/);
  assert.match(macosAccessibilityHint(), /moveMouse|click|typeText|hotkey|clickAx|listAx|focusAx|setValueAx|toggleAx|selectAx|menuAx/i);
  assert.doesNotMatch(macosAccessibilityHint(), /Windows-only/i);
});

check("normalizeMacosAxRole aliases and AX* passthrough", () => {
  assert.strictEqual(normalizeMacosAxRole("button").role, "AXButton");
  assert.strictEqual(normalizeMacosAxRole("textfield").role, "AXTextField");
  assert.strictEqual(normalizeMacosAxRole("textarea").role, "AXTextArea");
  assert.strictEqual(normalizeMacosAxRole("password").role, "AXSecureTextField");
  assert.strictEqual(normalizeMacosAxRole("checkbox").role, "AXCheckBox");
  assert.strictEqual(normalizeMacosAxRole("menuitem").role, "AXMenuItem");
  assert.strictEqual(normalizeMacosAxRole("AXLink").role, "AXLink");
  assert.strictEqual(normalizeMacosAxRole("").role, "");
  assert.strictEqual(normalizeMacosAxRole("not-a-role").error, "BAD_AX_ROLE");
});

check("normalizeMacosAxMode + sanitizeMacosAxValue + parseMacosAxToggleState", () => {
  assert.strictEqual(normalizeMacosAxMode("focusAx"), "focus");
  assert.strictEqual(normalizeMacosAxMode("setValueAx"), "setvalue");
  assert.strictEqual(normalizeMacosAxMode("fill"), "setvalue");
  assert.strictEqual(normalizeMacosAxMode("listAx"), "list");
  assert.strictEqual(normalizeMacosAxMode("toggleAx"), "toggle");
  assert.strictEqual(normalizeMacosAxMode("check"), "toggle");
  assert.strictEqual(normalizeMacosAxMode("selectAx"), "select");
  assert.strictEqual(normalizeMacosAxMode("menuAx"), "menu");
  assert.strictEqual(normalizeMacosAxMode("pickmenu"), "menu");
  assert.strictEqual(sanitizeMacosAxValue("a\u0000b\nc").includes("\u0000"), false);
  assert.strictEqual(sanitizeMacosAxValue("x".repeat(MACOS_AX_VALUE_MAX + 50)).length, MACOS_AX_VALUE_MAX);
  assert.strictEqual(parseMacosAxToggleState(undefined).state, null);
  assert.strictEqual(parseMacosAxToggleState("on").state, 1);
  assert.strictEqual(parseMacosAxToggleState(false).state, 0);
  assert.strictEqual(parseMacosAxToggleState("maybe").ok, false);
});

check("normalizeMacosAxMatchMode + named filter + query label", () => {
  assert.strictEqual(normalizeMacosAxMatchMode("exact"), "exact");
  assert.strictEqual(normalizeMacosAxMatchMode("equals"), "exact");
  assert.strictEqual(normalizeMacosAxMatchMode("startsWith"), "startsWith");
  assert.strictEqual(normalizeMacosAxMatchMode("prefix"), "startsWith");
  assert.strictEqual(normalizeMacosAxMatchMode("ends-with"), "endsWith");
  assert.strictEqual(normalizeMacosAxMatchMode("suffix"), "endsWith");
  assert.strictEqual(normalizeMacosAxMatchMode("contains"), "contains");
  assert.strictEqual(normalizeMacosAxMatchMode("nope"), "contains");
  assert.strictEqual(resolveMacosAxNamedFilter({ named: true }), true);
  assert.strictEqual(resolveMacosAxNamedFilter({ hasName: 1 }), true);
  assert.strictEqual(resolveMacosAxNamedFilter({}), false);
  assert.strictEqual(
    formatMacosAxQueryLabel({ role: "AXButton", title: "Save", match: "startsWith", named: true, process: "TextEdit", index: 2 }),
    'role=AXButton title="Save" match=startsWith named process=TextEdit index=2'
  );
});

check("resolveMacosAxEnabled/Visible filters + query label", () => {
  assert.strictEqual(resolveMacosAxEnabledFilter({}), null);
  assert.strictEqual(resolveMacosAxEnabledFilter({ enabledOnly: true }), true);
  assert.strictEqual(resolveMacosAxEnabledFilter({ disabledOnly: true }), false);
  assert.strictEqual(resolveMacosAxEnabledFilter({ isEnabled: false }), false);
  assert.strictEqual(resolveMacosAxEnabledFilter({ enabled: true }, "list"), true);
  assert.strictEqual(resolveMacosAxEnabledFilter({ enabled: true }, "toggle"), null);
  assert.strictEqual(resolveMacosAxEnabledFilter({ enabledOnly: true, enabled: false }, "toggle"), true);
  assert.strictEqual(resolveMacosAxVisibleFilter({}), null);
  assert.strictEqual(resolveMacosAxVisibleFilter({ visibleOnly: true }), true);
  assert.strictEqual(resolveMacosAxVisibleFilter({ hiddenOnly: true }), false);
  assert.strictEqual(resolveMacosAxVisibleFilter({ isVisible: 0 }), false);
  assert.strictEqual(resolveMacosAxVisibleFilter({ offscreenOnly: true }), false);
  assert.strictEqual(
    formatMacosAxQueryLabel({
      role: "AXButton",
      title: "Save",
      named: true,
      enabled: true,
      visible: true
    }),
    'role=AXButton title="Save" named enabled visible'
  );
  assert.strictEqual(
    formatMacosAxQueryLabel({ role: "AXButton", enabled: false, visible: false }),
    "role=AXButton disabled hidden"
  );
});

check("resolveMacosAxQuery requires role or title and accepts aliases", () => {
  const bad = resolveMacosAxQuery({});
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.code, "BAD_AX_QUERY");
  const browse = resolveMacosAxQuery({ action: "listAx", process: "TextEdit", named: true, limit: 10 });
  assert.strictEqual(browse.ok, true);
  assert.strictEqual(browse.mode, "list");
  assert.strictEqual(browse.role, "");
  assert.strictEqual(browse.title, "");
  assert.strictEqual(browse.named, true);
  assert.strictEqual(browse.enabled, null);
  assert.strictEqual(browse.visible, null);
  assert.strictEqual(browse.process, "TextEdit");
  const q = resolveMacosAxQuery({ action: "listAx", role: "button", name: "Save", process: "TextEdit", index: 1 });
  assert.strictEqual(q.ok, true);
  assert.strictEqual(q.mode, "list");
  assert.strictEqual(q.role, "AXButton");
  assert.strictEqual(q.title, "Save");
  assert.strictEqual(q.process, "TextEdit");
  assert.strictEqual(q.index, 1);
  assert.strictEqual(q.match, "contains");
  assert.strictEqual(q.named, false);
  const filtered = resolveMacosAxQuery({
    action: "listAx",
    role: "button",
    enabledOnly: true,
    visibleOnly: true,
    named: true
  });
  assert.strictEqual(filtered.ok, true);
  assert.strictEqual(filtered.enabled, true);
  assert.strictEqual(filtered.visible, true);
  const disabledHidden = resolveMacosAxQuery({
    action: "clickAx",
    title: "OK",
    disabledOnly: true,
    hiddenOnly: true
  });
  assert.strictEqual(disabledHidden.enabled, false);
  assert.strictEqual(disabledHidden.visible, false);
  const toggleEnabledAlias = resolveMacosAxQuery({
    action: "toggleAx",
    role: "checkbox",
    title: "Dark",
    enabled: true
  });
  assert.strictEqual(toggleEnabledAlias.toggleState, 1);
  assert.strictEqual(toggleEnabledAlias.enabled, null);
  const toggleEnabledOnly = resolveMacosAxQuery({
    action: "toggleAx",
    role: "checkbox",
    title: "Dark",
    enabledOnly: true,
    checked: false
  });
  assert.strictEqual(toggleEnabledOnly.toggleState, 0);
  assert.strictEqual(toggleEnabledOnly.enabled, true);
  const exact = resolveMacosAxQuery({ title: "OK", match: "exact" });
  assert.strictEqual(exact.ok, true);
  assert.strictEqual(exact.match, "exact");
  const prefix = resolveMacosAxQuery({ title: "Sav", match: "startsWith", named: true });
  assert.strictEqual(prefix.match, "startsWith");
  assert.strictEqual(prefix.named, true);
  const suffix = resolveMacosAxQuery({ title: "ve", matchMode: "endsWith" });
  assert.strictEqual(suffix.match, "endsWith");
  assert.strictEqual(resolveMacosAxQuery({ role: "nope", title: "x" }).code, "BAD_AX_ROLE");
  assert.strictEqual(resolveMacosAxQuery({ title: "x", index: -1 }).code, "BAD_AX_INDEX");
  const focus = resolveMacosAxQuery({ action: "focusAx", role: "textfield", title: "Name" });
  assert.strictEqual(focus.ok, true);
  assert.strictEqual(focus.mode, "focus");
  const missingVal = resolveMacosAxQuery({ action: "setValueAx", role: "textfield", title: "Name" });
  assert.strictEqual(missingVal.ok, false);
  assert.strictEqual(missingVal.code, "BAD_AX_VALUE");
  const setv = resolveMacosAxQuery({
    action: "setValueAx",
    role: "textfield",
    title: "Name",
    value: 'Hello "you"'
  });
  assert.strictEqual(setv.ok, true);
  assert.strictEqual(setv.mode, "setvalue");
  assert.strictEqual(setv.value, 'Hello "you"');
  const textAsValue = resolveMacosAxQuery({
    action: "setValueAx",
    role: "textarea",
    title: "Notes",
    text: "body"
  });
  assert.strictEqual(textAsValue.ok, true);
  assert.strictEqual(textAsValue.title, "Notes");
  assert.strictEqual(textAsValue.value, "body");
  const emptyClear = resolveMacosAxQuery({ action: "setValueAx", role: "textfield", title: "X", value: "" });
  assert.strictEqual(emptyClear.ok, true);
  assert.strictEqual(emptyClear.value, "");
  const toggleFlip = resolveMacosAxQuery({ action: "toggleAx", role: "checkbox", title: "Dark" });
  assert.strictEqual(toggleFlip.ok, true);
  assert.strictEqual(toggleFlip.mode, "toggle");
  assert.strictEqual(toggleFlip.toggleState, null);
  const toggleOn = resolveMacosAxQuery({ action: "toggleAx", role: "checkbox", title: "Dark", checked: true });
  assert.strictEqual(toggleOn.toggleState, 1);
  const select = resolveMacosAxQuery({ action: "selectAx", role: "menuitem", title: "Copy" });
  assert.strictEqual(select.ok, true);
  assert.strictEqual(select.mode, "select");
  const menuBad = resolveMacosAxQuery({ action: "menuAx", menu: "File" });
  assert.strictEqual(menuBad.ok, false);
  assert.strictEqual(menuBad.code, "BAD_AX_QUERY");
  const menu = resolveMacosAxQuery({
    action: "menuAx",
    menu: "File",
    item: "Save",
    submenu: "",
    process: "TextEdit"
  });
  assert.strictEqual(menu.ok, true);
  assert.strictEqual(menu.mode, "menu");
  assert.strictEqual(menu.menu, "File");
  assert.strictEqual(menu.item, "Save");
  assert.deepStrictEqual(menu.path, ["File", "Save"]);
  assert.strictEqual(menu.process, "TextEdit");
  const nested = resolveMacosAxQuery({
    action: "menuAx",
    path: ["File", "Export", "PDF"],
    process: "Preview"
  });
  assert.strictEqual(nested.ok, true);
  assert.deepStrictEqual(nested.path, ["File", "Export", "PDF"]);
  assert.strictEqual(nested.menu, "File");
  assert.strictEqual(nested.item, "PDF");
  assert.deepStrictEqual(nested.submenus, ["Export"]);
  assert.strictEqual(nested.pathLabel, "File → Export → PDF");
  const nestedStr = normalizeMacosAxMenuPath({ menuPath: "Edit > Find > Find and Replace…" });
  assert.strictEqual(nestedStr.ok, true);
  assert.deepStrictEqual(nestedStr.path, ["Edit", "Find", "Find and Replace…"]);
  const viaSubs = normalizeMacosAxMenuPath({
    menu: "File",
    submenus: ["Export As", "PDF"],
    item: "Best"
  });
  assert.strictEqual(viaSubs.ok, true);
  assert.deepStrictEqual(viaSubs.path, ["File", "Export As", "PDF", "Best"]);
  assert.strictEqual(viaSubs.submenus.length, 2);
  const tooDeep = normalizeMacosAxMenuPath({
    path: ["A", "B", "C", "D", "E", "F", "G"]
  });
  assert.strictEqual(tooDeep.ok, false);
  assert.ok(MACOS_AX_MENU_PATH_MAX >= MACOS_AX_MENU_PATH_MIN);
  assert.strictEqual(formatMacosAxMenuPath(["File", "Save"]), "File → Save");
});

check("buildMacosAxScript emits System Events AX search + click/list/focus/setvalue/toggle/select/menu protocol", () => {
  const click = buildMacosAxScript("click", {
    role: "AXButton",
    title: 'Save "now"',
    process: "",
    index: 0,
    match: "contains",
    limit: 20
  });
  assert.match(click, /System Events/);
  assert.match(click, /entire contents/);
  assert.match(click, /set axAction to "click"/);
  assert.match(click, /AX_CLICKED/);
  assert.match(click, /AX_HIT/);
  assert.match(click, /Save \\"now\\"/);
  const list = buildMacosAxScript("list", { role: "AXButton", title: "OK", limit: 5 });
  assert.match(list, /set axAction to "list"/);
  assert.match(list, /AX_DONE/);
  const prefix = buildMacosAxScript("list", {
    role: "AXButton",
    title: "Sav",
    match: "startsWith",
    named: true,
    limit: 8
  });
  assert.match(prefix, /set matchMode to "startsWith"/);
  assert.match(prefix, /set requireNamed to true/);
  assert.match(prefix, /starts with matchTitle/);
  assert.match(prefix, /requireNamed/);
  const suffix = buildMacosAxScript("click", { title: "Save", match: "endsWith" });
  assert.match(suffix, /set matchMode to "endsWith"/);
  assert.match(suffix, /ends with matchTitle/);
  const browse = buildMacosAxScript("list", { process: "TextEdit", named: true, limit: 12 });
  assert.match(browse, /set matchRole to ""/);
  assert.match(browse, /set matchTitle to ""/);
  assert.match(browse, /set requireNamed to true/);
  const filtered = buildMacosAxScript("list", {
    role: "AXButton",
    named: true,
    enabled: true,
    visible: true,
    limit: 10
  });
  assert.match(filtered, /set enabledFilter to 1/);
  assert.match(filtered, /set visibleFilter to 1/);
  assert.match(filtered, /enabled of e/);
  assert.match(filtered, /visible of e/);
  assert.match(filtered, /enFlag/);
  assert.match(filtered, /visFlag/);
  const disabledScript = buildMacosAxScript("click", {
    title: "OK",
    enabled: false,
    visible: false
  });
  assert.match(disabledScript, /set enabledFilter to 0/);
  assert.match(disabledScript, /set visibleFilter to 0/);
  const focus = buildMacosAxScript("focus", { role: "AXTextField", title: "Name" });
  assert.match(focus, /set axAction to "focus"/);
  assert.match(focus, /set focused of target to true/);
  assert.match(focus, /AX_FOCUSED/);
  assert.match(focus, /AX_FOCUS_FAILED/);
  const setv = buildMacosAxScript("setvalue", {
    role: "AXTextField",
    title: "Name",
    value: 'Ada "Lovelace"'
  });
  assert.match(setv, /set axAction to "setvalue"/);
  assert.match(setv, /set value of target to/);
  assert.match(setv, /AX_SET_VALUE/);
  assert.match(setv, /AX_SET_VALUE_FAILED/);
  assert.match(setv, /Ada \\"Lovelace\\"/);
  const toggle = buildMacosAxScript("toggle", {
    role: "AXCheckBox",
    title: "Dark Mode",
    toggleState: 1
  });
  assert.match(toggle, /set axAction to "toggle"/);
  assert.match(toggle, /set desiredToggle to 1/);
  assert.match(toggle, /AX_TOGGLED/);
  assert.match(toggle, /AX_TOGGLE_FAILED/);
  const select = buildMacosAxScript("select", { role: "AXMenuItem", title: "Copy" });
  assert.match(select, /set axAction to "select"/);
  assert.match(select, /select target/);
  assert.match(select, /AX_SELECTED/);
  assert.match(select, /AX_SELECT_FAILED/);
  const menu = buildMacosAxScript("menu", { menu: "File", item: "Save", submenu: "", process: "TextEdit" });
  assert.match(menu, /menu bar 1/);
  assert.match(menu, /click menu item/);
  assert.match(menu, /AX_MENU/);
  assert.match(menu, /AX_MENU_NOT_FOUND/);
  assert.match(menu, /TextEdit/);
  assert.match(menu, /click menu item "Save" of menu "File" of menu bar 1/);
  const nestedMenu = buildMacosAxScript("menu", {
    path: ["File", "Export", "PDF"],
    process: "Preview"
  });
  assert.match(
    nestedMenu,
    /click menu item "PDF" of menu "Export" of menu item "Export" of menu "File" of menu bar 1/
  );
  assert.match(nestedMenu, /set pathSegs to \{"File", "Export", "PDF"\}/);
  const deepMenu = buildMacosAxScript("menu", {
    menu: "File",
    submenus: ["Export As", "PDF"],
    item: "Best"
  });
  assert.match(
    deepMenu,
    /click menu item "Best" of menu "PDF" of menu item "PDF" of menu "Export As" of menu item "Export As" of menu "File" of menu bar 1/
  );
  const cmd = buildMacosOsascriptCommand(click, "AppleScript");
  assert.match(cmd, /^osascript -e /);
});

check("parseMacosAxScriptOutput + summarizeMacosAxResult", () => {
  const parsedFlags = parseMacosAxScriptOutput(
    "AX_HIT\t0\tAXButton\tSave\tSave button\t1\t1\nAX_HIT\t1\tAXButton\tCancel\t\t0\t0\nAX_DONE\t2\n"
  );
  assert.strictEqual(parsedFlags.hits[0].enabled, true);
  assert.strictEqual(parsedFlags.hits[0].visible, true);
  assert.strictEqual(parsedFlags.hits[1].enabled, false);
  assert.strictEqual(parsedFlags.hits[1].visible, false);
  const parsed = parseMacosAxScriptOutput(
    "AX_HIT\t0\tAXButton\tSave\tSave button\nAX_HIT\t1\tAXButton\tCancel\t\nAX_CLICKED\t0\tAXButton\tSave\nAX_DONE\t2\n"
  );
  assert.strictEqual(parsed.hits.length, 2);
  assert.strictEqual(parsed.clicked.name, "Save");
  assert.strictEqual(parsed.total, 2);
  assert.strictEqual(classifyMacosAxFailure('error "AX_NOT_FOUND"'), "AX_NOT_FOUND");
  assert.strictEqual(classifyMacosAxFailure('error "AX_FOCUS_FAILED"'), "AX_FOCUS_FAILED");
  assert.strictEqual(classifyMacosAxFailure('error "AX_SET_VALUE_FAILED"'), "AX_SET_VALUE_FAILED");
  assert.strictEqual(classifyMacosAxFailure('error "AX_TOGGLE_FAILED"'), "AX_TOGGLE_FAILED");
  assert.strictEqual(classifyMacosAxFailure('error "AX_SELECT_FAILED"'), "AX_SELECT_FAILED");
  assert.strictEqual(classifyMacosAxFailure('error "AX_MENU_NOT_FOUND"'), "AX_MENU_NOT_FOUND");
  assert.match(describeMacosAxFailure("AX_SET_VALUE_FAILED", "x"), /focusAx \+ typeText/);
  assert.match(describeMacosAxFailure("AX_MENU_NOT_FOUND", "x"), /path\/menu\/item|menu\/item/);
  const ok = summarizeMacosAxResult(
    { code: 0, stdout: "AX_HIT\t0\tAXButton\tOK\t\nAX_CLICKED\t0\tAXButton\tOK\nAX_DONE\t1\n", stderr: "" },
    { type: "clickAx", role: "AXButton", title: "OK" }
  );
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.clicked.role, "AXButton");
  assert.strictEqual(ok.total, 1);
  const focused = summarizeMacosAxResult(
    {
      code: 0,
      stdout: "AX_HIT\t0\tAXTextField\tName\t\nAX_FOCUSED\t0\tAXTextField\tName\nAX_DONE\t1\n",
      stderr: ""
    },
    { type: "focusAx", role: "AXTextField", title: "Name" }
  );
  assert.strictEqual(focused.ok, true);
  assert.strictEqual(focused.focused.name, "Name");
  const filled = summarizeMacosAxResult(
    {
      code: 0,
      stdout: "AX_HIT\t0\tAXTextField\tName\t\nAX_SET_VALUE\t0\tAXTextField\tName\thello\nAX_DONE\t1\n",
      stderr: ""
    },
    { type: "setValueAx", role: "AXTextField", title: "Name", value: "hello" }
  );
  assert.strictEqual(filled.ok, true);
  assert.strictEqual(filled.setValue.value, "hello");
  assert.strictEqual(filled.chars, 5);
  const toggled = summarizeMacosAxResult(
    {
      code: 0,
      stdout: "AX_HIT\t0\tAXCheckBox\tDark\t\nAX_TOGGLED\t0\tAXCheckBox\tDark\t1\nAX_DONE\t1\n",
      stderr: ""
    },
    { type: "toggleAx", role: "AXCheckBox", title: "Dark" }
  );
  assert.strictEqual(toggled.ok, true);
  assert.strictEqual(toggled.toggled.state, 1);
  assert.strictEqual(toggled.checked, true);
  const selected = summarizeMacosAxResult(
    {
      code: 0,
      stdout: "AX_HIT\t0\tAXMenuItem\tCopy\t\nAX_SELECTED\t0\tAXMenuItem\tCopy\nAX_DONE\t1\n",
      stderr: ""
    },
    { type: "selectAx", role: "AXMenuItem", title: "Copy" }
  );
  assert.strictEqual(selected.ok, true);
  assert.strictEqual(selected.selected.name, "Copy");
  const menuOk = summarizeMacosAxResult(
    { code: 0, stdout: "AX_MENU\tFile\tSave\t\nAX_DONE\t1\n", stderr: "" },
    { type: "menuAx", menu: "File", item: "Save" }
  );
  assert.strictEqual(menuOk.ok, true);
  assert.strictEqual(menuOk.menu.menu, "File");
  assert.strictEqual(menuOk.item, "Save");
  assert.deepStrictEqual(menuOk.path, ["File", "Save"]);
  const menuNestedOk = summarizeMacosAxResult(
    { code: 0, stdout: "AX_MENU\tFile\tExport\tPDF\nAX_DONE\t1\n", stderr: "" },
    { type: "menuAx", path: ["File", "Export", "PDF"] }
  );
  assert.strictEqual(menuNestedOk.ok, true);
  assert.deepStrictEqual(menuNestedOk.path, ["File", "Export", "PDF"]);
  assert.strictEqual(menuNestedOk.pathLabel, "File → Export → PDF");
  assert.deepStrictEqual(menuNestedOk.submenus, ["Export"]);
  assert.strictEqual(menuNestedOk.item, "PDF");
  const missing = summarizeMacosAxResult(
    { code: 1, stdout: "", stderr: "execution error: AX_NOT_FOUND (-2700)" },
    { type: "clickAx", role: "AXButton", title: "Save", match: "startsWith", process: "TextEdit" }
  );
  assert.strictEqual(missing.ok, false);
  assert.strictEqual(missing.code, "AX_NOT_FOUND");
  assert.match(missing.error, /role=AXButton/);
  assert.match(missing.error, /match=startsWith/);
  assert.match(missing.error, /listAx/);
  assert.match(missing.query, /role=AXButton/);
  const oob = summarizeMacosAxResult(
    {
      code: 1,
      stdout: "AX_HIT\t0\tAXButton\tSave\t\nAX_HIT\t1\tAXButton\tCancel\t\nAX_DONE\t2\n",
      stderr: "execution error: AX_INDEX_OOB (-2700)"
    },
    { type: "clickAx", role: "AXButton", title: "S", index: 5 }
  );
  assert.strictEqual(oob.ok, false);
  assert.strictEqual(oob.code, "AX_INDEX_OOB");
  assert.strictEqual(oob.total, 2);
  assert.strictEqual(oob.hits.length, 2);
  assert.match(oob.error, /total=2/);
  assert.match(oob.error, /index=5/);
  assert.strictEqual(
    describeMacosAxFailure("AX_NOT_FOUND", "x", { role: "AXButton", named: true }).includes("named"),
    true
  );
  assert.match(
    describeMacosAxFailure("AX_NOT_FOUND", "x", { role: "AXButton", enabled: true, visible: true }),
    /enabled/
  );
  assert.match(
    describeMacosAxFailure("AX_NOT_FOUND", "x", { role: "AXButton", enabled: true, visible: true }),
    /visible/
  );
  assert.match(describeMacosAxFailure("AX_NOT_FOUND", "x"), /enabledOnly\/disabledOnly/);
  const setFail = summarizeMacosAxResult(
    { code: 1, stdout: "", stderr: 'execution error: AX_SET_VALUE_FAILED (-2700)' },
    { type: "setValueAx" }
  );
  assert.strictEqual(setFail.ok, false);
  assert.strictEqual(setFail.code, "AX_SET_VALUE_FAILED");
  const menuFail = summarizeMacosAxResult(
    { code: 1, stdout: "", stderr: 'execution error: AX_MENU_NOT_FOUND (-2700)' },
    { type: "menuAx" }
  );
  assert.strictEqual(menuFail.ok, false);
  assert.strictEqual(menuFail.code, "AX_MENU_NOT_FOUND");
  const canceled = summarizeMacosAxResult({ canceled: true, code: 130 }, { type: "listAx" });
  assert.strictEqual(canceled.code, "CANCELED");
});

check("Windows UIA role map + query + script protocol for click/list/focus/setValue/toggle/select/menu", () => {
  assert.strictEqual(WINDOWS_UIA_FROM_AX_ROLE.AXButton, "Button");
  assert.strictEqual(WINDOWS_UIA_FROM_AX_ROLE.AXTextField, "Edit");
  assert.strictEqual(WINDOWS_UIA_FROM_AX_ROLE.AXCheckBox, "CheckBox");
  assert.ok(WINDOWS_UIA_MODES.includes("click"));
  assert.ok(WINDOWS_UIA_MODES.includes("list"));
  assert.ok(WINDOWS_UIA_MODES.includes("focus"));
  assert.ok(WINDOWS_UIA_MODES.includes("setvalue"));
  assert.ok(WINDOWS_UIA_MODES.includes("toggle"));
  assert.ok(WINDOWS_UIA_MODES.includes("select"));
  assert.ok(WINDOWS_UIA_MODES.includes("menu"));
  assert.strictEqual(powershellStringLiteral("a'b"), "'a''b'");
  assert.strictEqual(resolveWindowsUiaControlType("button").controlType, "Button");
  assert.strictEqual(resolveWindowsUiaControlType("AXTextField").controlType, "Edit");
  assert.strictEqual(resolveWindowsUiaControlType("Edit").controlType, "Edit");
  assert.strictEqual(resolveWindowsUiaControlType("ControlType.Hyperlink").controlType, "Hyperlink");
  assert.strictEqual(resolveWindowsUiaControlType("not-a-role").error, "BAD_AX_ROLE");
  assert.strictEqual(isWindowsUiaModeSupported("clickAx"), true);
  assert.strictEqual(isWindowsUiaModeSupported("listAx"), true);
  assert.strictEqual(isWindowsUiaModeSupported("focusAx"), true);
  assert.strictEqual(isWindowsUiaModeSupported("setValueAx"), true);
  assert.strictEqual(isWindowsUiaModeSupported("toggleAx"), true);
  assert.strictEqual(isWindowsUiaModeSupported("selectAx"), true);
  assert.strictEqual(isWindowsUiaModeSupported("menuAx"), true);
  const menuQ = resolveWindowsUiaQuery({
    action: "menuAx",
    path: ["File", "Export", "PDF"],
    process: "notepad"
  });
  assert.strictEqual(menuQ.ok, true);
  assert.strictEqual(menuQ.mode, "menu");
  assert.deepStrictEqual(menuQ.path, ["File", "Export", "PDF"]);
  assert.strictEqual(menuQ.menu, "File");
  assert.strictEqual(menuQ.item, "PDF");
  assert.strictEqual(menuQ.process, "notepad");
  const menuBad = resolveWindowsUiaQuery({ action: "menuAx", menu: "File" });
  assert.strictEqual(menuBad.ok, false);
  assert.strictEqual(menuBad.code, "BAD_AX_QUERY");
  const q = resolveWindowsUiaQuery({
    action: "clickAx",
    role: "button",
    title: "Save",
    process: "notepad.exe",
    index: 0,
    match: "exact"
  });
  assert.strictEqual(q.ok, true);
  assert.strictEqual(q.mode, "click");
  assert.strictEqual(q.controlType, "Button");
  assert.strictEqual(q.title, "Save");
  assert.strictEqual(q.process, "notepad.exe");
  assert.strictEqual(q.match, "exact");
  const listQ = resolveWindowsUiaQuery({ action: "listAx", role: "button", title: "OK", limit: 5 });
  assert.strictEqual(listQ.ok, true);
  assert.strictEqual(listQ.mode, "list");
  assert.strictEqual(listQ.controlType, "Button");
  const focusQ = resolveWindowsUiaQuery({ action: "focusAx", role: "textfield", name: "Name" });
  assert.strictEqual(focusQ.ok, true);
  assert.strictEqual(focusQ.mode, "focus");
  assert.strictEqual(focusQ.controlType, "Edit");
  const setQ = resolveWindowsUiaQuery({
    action: "setValueAx",
    role: "textfield",
    title: "Name",
    value: "hello'world"
  });
  assert.strictEqual(setQ.ok, true);
  assert.strictEqual(setQ.mode, "setvalue");
  assert.strictEqual(setQ.controlType, "Edit");
  assert.strictEqual(setQ.value, "hello'world");
  const missingVal = resolveWindowsUiaQuery({ action: "setValueAx", role: "textfield", title: "Name" });
  assert.strictEqual(missingVal.ok, false);
  assert.strictEqual(missingVal.code, "BAD_AX_VALUE");
  const toggleQ = resolveWindowsUiaQuery({
    action: "toggleAx",
    role: "checkbox",
    title: "Dark Mode",
    checked: true
  });
  assert.strictEqual(toggleQ.ok, true);
  assert.strictEqual(toggleQ.mode, "toggle");
  assert.strictEqual(toggleQ.controlType, "CheckBox");
  assert.strictEqual(toggleQ.toggleState, 1);
  const selectQ = resolveWindowsUiaQuery({ action: "selectAx", role: "menuitem", title: "Copy" });
  assert.strictEqual(selectQ.ok, true);
  assert.strictEqual(selectQ.mode, "select");
  assert.strictEqual(selectQ.controlType, "MenuItem");
  const bad = resolveWindowsUiaQuery({});
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.code, "BAD_AX_QUERY");
  const clickScript = buildWindowsUiaScript("click", q);
  assert.match(clickScript, /UIAutomationClient/);
  assert.match(clickScript, /Oracle-UiaEmit/);
  assert.match(clickScript, /Oracle-UiaClick/);
  assert.match(clickScript, /AX_CLICKED/);
  assert.match(clickScript, /AX_HIT/);
  assert.match(clickScript, /InvokePattern/);
  assert.match(clickScript, /\$wantType='Button'/);
  assert.match(clickScript, /ControlType\]::\$wantType/);
  assert.match(clickScript, /notepad/);
  const listScript = buildWindowsUiaScript("list", listQ);
  assert.match(listScript, /\$action='list'/);
  assert.match(listScript, /if\(\$action -eq 'list'\)\{Oracle-UiaEmit 'AX_DONE'/);
  const prefixQ = resolveWindowsUiaQuery({
    action: "listAx",
    role: "button",
    title: "Sav",
    match: "startsWith",
    named: true,
    limit: 8
  });
  assert.strictEqual(prefixQ.match, "startsWith");
  assert.strictEqual(prefixQ.named, true);
  const prefixScript = buildWindowsUiaScript("list", prefixQ);
  assert.match(prefixScript, /\$matchMode='startsWith'/);
  assert.match(prefixScript, /\$requireNamed=\$true/);
  assert.match(prefixScript, /Oracle-UiaTitleMatch/);
  assert.match(prefixScript, /StartsWith/);
  const suffixScript = buildWindowsUiaScript("click", resolveWindowsUiaQuery({
    action: "clickAx",
    title: "OK",
    match: "endsWith"
  }));
  assert.match(suffixScript, /\$matchMode='endsWith'/);
  assert.match(suffixScript, /EndsWith/);
  const browseQ = resolveWindowsUiaQuery({ action: "listAx", process: "notepad", named: true });
  assert.strictEqual(browseQ.ok, true);
  assert.strictEqual(browseQ.role, "");
  assert.strictEqual(browseQ.named, true);
  const browseScript = buildWindowsUiaScript("list", browseQ);
  assert.match(browseScript, /\$wantTitle=''/);
  assert.match(browseScript, /\$requireNamed=\$true/);
  const enVisQ = resolveWindowsUiaQuery({
    action: "listAx",
    role: "button",
    enabledOnly: true,
    visibleOnly: true,
    named: true
  });
  assert.strictEqual(enVisQ.enabled, true);
  assert.strictEqual(enVisQ.visible, true);
  const enVisScript = buildWindowsUiaScript("list", enVisQ);
  assert.match(enVisScript, /\$enabledFilter=1/);
  assert.match(enVisScript, /\$visibleFilter=1/);
  assert.match(enVisScript, /IsEnabled/);
  assert.match(enVisScript, /IsOffscreen/);
  assert.match(enVisScript, /\$h\.Enabled/);
  const disHidScript = buildWindowsUiaScript(
    "click",
    resolveWindowsUiaQuery({ action: "clickAx", title: "OK", disabledOnly: true, hiddenOnly: true })
  );
  assert.match(disHidScript, /\$enabledFilter=0/);
  assert.match(disHidScript, /\$visibleFilter=0/);
  const menuPrefix = buildWindowsUiaMenuScript({
    path: ["File", "Save"],
    match: "startsWith"
  });
  assert.match(menuPrefix, /\$matchMode='startsWith'/);
  assert.match(menuPrefix, /StartsWith/);
  const focusScript = buildWindowsUiaScript("focus", focusQ);
  assert.match(focusScript, /SetFocus/);
  assert.match(focusScript, /AX_FOCUSED/);
  const setScript = buildWindowsUiaScript("setvalue", setQ);
  assert.match(setScript, /ValuePattern/);
  assert.match(setScript, /AX_SET_VALUE/);
  assert.match(setScript, /\$setValue='hello''world'/);
  assert.match(setScript, /\$desiredToggle=-1/);
  const toggleScript = buildWindowsUiaScript("toggle", toggleQ);
  assert.match(toggleScript, /TogglePattern/);
  assert.match(toggleScript, /AX_TOGGLED/);
  assert.match(toggleScript, /\$desiredToggle=1/);
  const selectScript = buildWindowsUiaScript("select", selectQ);
  assert.match(selectScript, /SelectionItemPattern/);
  assert.match(selectScript, /AX_SELECTED/);
  const menuScript = buildWindowsUiaScript("menu", menuQ);
  assert.match(menuScript, /ExpandCollapsePattern/);
  assert.match(menuScript, /Oracle-UiaExpandMenu/);
  assert.match(menuScript, /Oracle-UiaFindMenuNamed/);
  assert.match(menuScript, /ControlType\]::MenuBar/);
  assert.match(menuScript, /AX_MENU/);
  assert.match(menuScript, /\$pathSegs=@\('File','Export','PDF'\)/);
  assert.match(menuScript, /notepad/);
  assert.match(menuScript, /Oracle-UiaMenuLabel/);
  const menuClassic = buildWindowsUiaScript("menu", {
    menu: "File",
    item: "Save",
    submenu: "Export"
  });
  assert.match(menuClassic, /\$pathSegs=@\('File','Export','Save'\)/);
  const cmd = buildWindowsUiaPowerShellCommand(clickScript);
  assert.match(cmd, /^powershell -NoProfile -ExecutionPolicy Bypass -Command /);
  assert.ok(cmd.includes("UIAutomationClient"));
  const ok = summarizeWindowsUiaResult(
    {
      code: 0,
      stdout: "AX_HIT\t0\tButton\tSave\t\nAX_CLICKED\t0\tButton\tSave\nAX_DONE\t1\n",
      stderr: ""
    },
    { type: "clickAx", controlType: "Button", title: "Save" }
  );
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.engine, "uia");
  assert.strictEqual(ok.clicked.role, "Button");
  assert.strictEqual(ok.clicked.name, "Save");
  const focused = summarizeWindowsUiaResult(
    {
      code: 0,
      stdout: "AX_HIT\t0\tEdit\tName\t\nAX_FOCUSED\t0\tEdit\tName\nAX_DONE\t1\n",
      stderr: ""
    },
    { type: "focusAx", controlType: "Edit", title: "Name" }
  );
  assert.strictEqual(focused.ok, true);
  assert.strictEqual(focused.focused.name, "Name");
  assert.strictEqual(focused.engine, "uia");
  const setOk = summarizeWindowsUiaResult(
    {
      code: 0,
      stdout: "AX_HIT\t0\tEdit\tName\t\nAX_SET_VALUE\t0\tEdit\tName\thello\nAX_DONE\t1\n",
      stderr: ""
    },
    { type: "setValueAx", controlType: "Edit", title: "Name" }
  );
  assert.strictEqual(setOk.ok, true);
  assert.strictEqual(setOk.engine, "uia");
  assert.strictEqual(setOk.setValue.value, "hello");
  assert.strictEqual(setOk.chars, 5);
  const toggleOk = summarizeWindowsUiaResult(
    {
      code: 0,
      stdout: "AX_HIT\t0\tCheckBox\tDark Mode\t\nAX_TOGGLED\t0\tCheckBox\tDark Mode\t1\nAX_DONE\t1\n",
      stderr: ""
    },
    { type: "toggleAx", controlType: "CheckBox", title: "Dark Mode" }
  );
  assert.strictEqual(toggleOk.ok, true);
  assert.strictEqual(toggleOk.engine, "uia");
  assert.strictEqual(toggleOk.toggled.state, 1);
  assert.strictEqual(toggleOk.checked, true);
  const selectOk = summarizeWindowsUiaResult(
    {
      code: 0,
      stdout: "AX_HIT\t0\tMenuItem\tCopy\t\nAX_SELECTED\t0\tMenuItem\tCopy\nAX_DONE\t1\n",
      stderr: ""
    },
    { type: "selectAx", controlType: "MenuItem", title: "Copy" }
  );
  assert.strictEqual(selectOk.ok, true);
  assert.strictEqual(selectOk.engine, "uia");
  assert.strictEqual(selectOk.selected.name, "Copy");
  const menuOk = summarizeWindowsUiaResult(
    {
      code: 0,
      stdout: "AX_MENU\tFile\tExport\tPDF\nAX_DONE\t1\n",
      stderr: ""
    },
    {
      type: "menuAx",
      menu: "File",
      item: "PDF",
      path: ["File", "Export", "PDF"],
      pathLabel: "File → Export → PDF"
    }
  );
  assert.strictEqual(menuOk.ok, true);
  assert.strictEqual(menuOk.engine, "uia");
  assert.strictEqual(menuOk.item, "PDF");
  assert.deepStrictEqual(menuOk.path, ["File", "Export", "PDF"]);
  assert.match(menuOk.pathLabel, /File.*Export.*PDF/);
  const menuFail = summarizeWindowsUiaResult(
    { code: 1, stdout: "AX_ERROR\tAX_MENU_NOT_FOUND\n", stderr: "" },
    { type: "menuAx" }
  );
  assert.strictEqual(menuFail.ok, false);
  assert.strictEqual(menuFail.code, "AX_MENU_NOT_FOUND");
  const setFail = summarizeWindowsUiaResult(
    { code: 1, stdout: "AX_ERROR\tAX_SET_VALUE_FAILED\n", stderr: "" },
    { type: "setValueAx" }
  );
  assert.strictEqual(setFail.ok, false);
  assert.strictEqual(setFail.code, "AX_SET_VALUE_FAILED");
  const listed = summarizeWindowsUiaResult(
    {
      code: 0,
      stdout: "AX_HIT\t0\tButton\tOK\t\nAX_HIT\t1\tButton\tCancel\t\nAX_DONE\t2\n",
      stderr: ""
    },
    { type: "listAx" }
  );
  assert.strictEqual(listed.ok, true);
  assert.strictEqual(listed.total, 2);
  assert.strictEqual(listed.hits.length, 2);
  const missing = summarizeWindowsUiaResult(
    { code: 1, stdout: "AX_ERROR\tAX_NOT_FOUND\n", stderr: "" },
    { type: "clickAx", role: "AXButton", title: "Save", match: "startsWith", named: true, process: "notepad" }
  );
  assert.strictEqual(missing.ok, false);
  assert.strictEqual(missing.code, "AX_NOT_FOUND");
  assert.match(missing.error, /role=AXButton/);
  assert.match(missing.error, /match=startsWith/);
  assert.match(missing.error, /named/);
  assert.match(missing.query, /process=notepad/);
  const oobUia = summarizeWindowsUiaResult(
    {
      code: 1,
      stdout: "AX_HIT\t0\tButton\tSave\t\nAX_HIT\t1\tButton\tCancel\t\nAX_ERROR\tAX_INDEX_OOB\n",
      stderr: ""
    },
    { type: "clickAx", role: "AXButton", title: "S", index: 9 }
  );
  assert.strictEqual(oobUia.code, "AX_INDEX_OOB");
  assert.strictEqual(oobUia.hits.length, 2);
  assert.match(oobUia.error, /index=9/);
  const canceled = summarizeWindowsUiaResult({ canceled: true, code: 130 }, { type: "listAx" });
  assert.strictEqual(canceled.code, "CANCELED");
  assert.match(canceled.error, /Windows UIA/);
  const timed = summarizeWindowsUiaResult({ timedOut: true, code: 124 }, { type: "focusAx" });
  assert.strictEqual(timed.code, "TIMEOUT");
});

check("buildMacosMouseJxaScript flips Y and can click", () => {
  const move = buildMacosMouseJxaScript("moveMouse", 100, 200);
  assert.match(move, /CGEventCreateMouseEvent/);
  assert.match(move, /displayH - y/);
  assert.match(move, /var x = 100/);
  assert.match(move, /var y = 200/);
  assert.doesNotMatch(move, /LeftMouseDown/);
  const click = buildMacosMouseJxaScript("click", 10, 20);
  assert.match(click, /LeftMouseDown/);
  assert.match(click, /LeftMouseUp/);
  assert.match(click, /kCGMouseEventClickState, 1/);
  const right = buildMacosMouseJxaScript("rightClick", 10, 20);
  assert.match(right, /RightMouseDown/);
  assert.match(right, /RightMouseUp/);
  assert.match(right, /kCGMouseButtonRight/);
  const dbl = buildMacosMouseJxaScript("doubleClick", 10, 20);
  assert.match(dbl, /kCGMouseEventClickState, 1/);
  assert.match(dbl, /kCGMouseEventClickState, 2/);
  assert.match(dbl, /down1/);
  assert.match(dbl, /down2/);
  const mid = buildMacosMouseJxaScript("click", 1, 2, { button: "middle", clicks: 2 });
  assert.match(mid, /OtherMouseDown/);
  assert.match(mid, /kCGMouseButtonCenter/);
  const cmd = buildMacosOsascriptCommand(click, "JavaScript");
  assert.match(cmd, /^osascript -l JavaScript -e /);
  assert.ok(cmd.includes("CGEventPost"));
  const scroll = buildMacosMouseScrollJxaScript(3, 4, 1, -2, { moveCursor: false });
  assert.match(scroll, /CGEventCreateScrollWheelEvent\(null, \$\.kCGScrollEventUnitLine, 2, 2, 1\)/);
  assert.doesNotMatch(scroll, /CGEventCreateMouseEvent/);
});

check("buildMacosTypeTextScript escapes and maps newlines", () => {
  const script = buildMacosTypeTextScript('hi "there"\nnext', 0);
  assert.match(script, /System Events/);
  assert.match(script, /keystroke "hi \\"there\\"/);
  assert.match(script, /key code 36/);
  assert.match(script, /keystroke "next"/);
  assert.doesNotMatch(script, /\bdelay\b/);
  assert.strictEqual(applescriptStringLiteral('a"b'), '"a\\"b"');
  const slow = buildMacosTypeTextScript("ab\nc", 50);
  assert.match(slow, /keystroke "a"/);
  assert.match(slow, /delay 0\.05/);
  assert.match(slow, /keystroke "b"/);
  assert.match(slow, /key code 36/);
  assert.match(slow, /keystroke "c"/);
});

check("parseDesktopHotkeyKeys SendKeys + cmd+ style", () => {
  const ctrlS = parseDesktopHotkeyKeys("^s");
  assert.strictEqual(ctrlS.error, undefined);
  assert.strictEqual(ctrlS.modifiers.control, true);
  assert.strictEqual(ctrlS.key, "s");
  const cmdShiftS = parseDesktopHotkeyKeys("cmd+shift+s");
  assert.strictEqual(cmdShiftS.modifiers.command, true);
  assert.strictEqual(cmdShiftS.modifiers.shift, true);
  assert.strictEqual(cmdShiftS.key, "s");
  const enter = parseDesktopHotkeyKeys("{ENTER}");
  assert.strictEqual(enter.key, "ENTER");
  assert.strictEqual(parseDesktopHotkeyKeys("").error, "NO_KEYS");
  const built = buildMacosHotkeyScript("#s");
  assert.ok(built.script);
  assert.match(built.script, /keystroke "s"/);
  assert.match(built.script, /command down/);
  const f5 = buildMacosHotkeyScript("{F5}");
  assert.match(f5.script, /key code 96/);
});

check("summarizeMacosDesktopUiResult cancel/timeout/accessibility/ok", () => {
  const canceled = summarizeMacosDesktopUiResult({ canceled: true, code: 130 }, { type: "click" });
  assert.strictEqual(canceled.ok, false);
  assert.strictEqual(canceled.code, "CANCELED");
  assert.strictEqual(canceled.type, "click");
  const timed = summarizeMacosDesktopUiResult({ timedOut: true, code: 124 }, { type: "typeText" });
  assert.strictEqual(timed.code, "TIMEOUT");
  assert.ok(isMacosAccessibilityDeniedMessage("osascript is not allowed assistive access."));
  const denied = summarizeMacosDesktopUiResult(
    { code: 1, stderr: "System Events got an error: osascript is not allowed assistive access." },
    { type: "typeText" }
  );
  assert.strictEqual(denied.code, "MACOS_ACCESSIBILITY_DENIED");
  assert.strictEqual(denied.accessibilitySettingsUrl, MACOS_ACCESSIBILITY_SETTINGS_URL);
  const ok = summarizeMacosDesktopUiResult({ code: 0, stdout: "", stderr: "" }, { type: "moveMouse", x: 1, y: 2 });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.x, 1);
  const stub = describeMacosAccessibilityDenied("nope");
  assert.strictEqual(stub.code, "MACOS_ACCESSIBILITY_DENIED");
  assert.match(stub.error, /detail: nope/);
});

check("describeScreenshotPermissionGuidance darwin opens Screen Recording", () => {
  const g = describeScreenshotPermissionGuidance({}, "darwin");
  assert.strictEqual(g.kind, "macos-screen-recording");
  assert.strictEqual(g.canOpenSettings, true);
  assert.strictEqual(g.settingsUrl, MACOS_SCREEN_RECORDING_SETTINGS_URL);
  assert.match(g.hint, /Screen Recording/i);
});

check("describeScreenshotPermissionGuidance wayland portal guidance", () => {
  const g = describeScreenshotPermissionGuidance(
    { XDG_SESSION_TYPE: "wayland", WAYLAND_DISPLAY: "wayland-0" },
    "linux"
  );
  assert.strictEqual(g.kind, "wayland-portal");
  assert.strictEqual(g.canOpenSettings, false);
  assert.strictEqual(g.settingsUrl, "");
  assert.match(g.hint, /xdg-desktop-portal/i);
  assert.strictEqual(g.waylandStack, null);
});

check("summarizeWaylandCaptureStack n/a off Wayland", () => {
  const s = summarizeWaylandCaptureStack({ wayland: false, sessionType: "x11" });
  assert.strictEqual(s.applicable, false);
  assert.strictEqual(s.ready, "n/a");
  assert.match(s.summary, /X11/i);
  assert.strictEqual(formatWaylandCaptureStackNote(s), "");
});

check("summarizeWaylandCaptureStack ready when portal+backend+pipewire", () => {
  const s = summarizeWaylandCaptureStack({
    wayland: true,
    sessionType: "wayland",
    portal: true,
    backends: { gnome: true },
    pipewireSocket: true
  });
  assert.strictEqual(s.applicable, true);
  assert.strictEqual(s.ready, "ok");
  assert.deepStrictEqual(s.backendsFound, ["gnome"]);
  assert.strictEqual(s.pipewireOk, true);
  assert.strictEqual(s.missing.length, 0);
  assert.match(s.summary, /ready/i);
  assert.strictEqual(s.chips.length, 3);
  assert.ok(s.chips.every((c) => c.ok));
});

check("summarizeWaylandCaptureStack partial missing PipeWire", () => {
  const s = summarizeWaylandCaptureStack({
    wayland: true,
    portal: true,
    backends: ["wlr", "gtk"],
    pipewire: false,
    pipewireSocket: false
  });
  assert.strictEqual(s.ready, "partial");
  assert.deepStrictEqual(s.backendsFound, ["wlr", "gtk"]);
  assert.deepStrictEqual(s.missing, ["pipewire"]);
  assert.match(formatWaylandCaptureStackNote(s), /PipeWire/i);
});

check("summarizeWaylandCaptureStack missing everything", () => {
  const s = summarizeWaylandCaptureStack({ wayland: true });
  assert.strictEqual(s.ready, "missing");
  assert.ok(s.missing.includes("xdg-desktop-portal"));
  assert.ok(s.missing.includes("portal-backend"));
  assert.ok(s.missing.includes("pipewire"));
});

check("describeScreenshotPermissionGuidance includes probed stack note", () => {
  const stack = summarizeWaylandCaptureStack({
    wayland: true,
    portal: true,
    backends: { kde: true },
    pipewireCli: true
  });
  const g = describeScreenshotPermissionGuidance(
    { XDG_SESSION_TYPE: "wayland", WAYLAND_DISPLAY: "wayland-0" },
    "linux",
    { waylandStack: stack }
  );
  assert.strictEqual(g.waylandStack.ready, "ok");
  assert.match(g.hint, /Stack:/);
  assert.match(g.hint, /KDE/i);
});

check("listWaylandPortalBackendIds covers known backends", () => {
  const ids = listWaylandPortalBackendIds();
  assert.ok(ids.includes("gnome"));
  assert.ok(ids.includes("kde"));
  assert.ok(ids.includes("wlr"));
  assert.ok(ids.includes("hyprland"));
  assert.ok(ids.includes("gtk"));
  assert.strictEqual(WAYLAND_PORTAL_BACKENDS.length, ids.length);
});

check("enrichScreenshotError appends stack note when provided", () => {
  const stack = summarizeWaylandCaptureStack({
    wayland: true,
    portal: false,
    backends: {},
    pipewireSocket: true
  });
  const err = enrichScreenshotError(
    "BLANK_SCREEN",
    "denied",
    { XDG_SESSION_TYPE: "wayland", WAYLAND_DISPLAY: "wayland-0" },
    "linux",
    { waylandStack: stack }
  );
  assert.match(err.message, /WAYLAND_SCREEN_CAPTURE/);
  assert.match(err.message, /Stack:/);
  assert.match(err.message, /xdg-desktop-portal/);
  assert.strictEqual(err.waylandStack.ready, "partial");
});

check("extractScreenshotErrorCore strips enrichment suffixes", () => {
  const core = extractScreenshotErrorCore(
    "BLANK_SCREEN | denied | session=wayland | WAYLAND_SCREEN_CAPTURE: long hint Stack: missing portal"
  );
  assert.strictEqual(core, "BLANK_SCREEN | denied | session=wayland");
  assert.strictEqual(extractScreenshotErrorCore("plain failure"), "plain failure");
});

check("extractEmbeddedWaylandStackNote reads Stack segment", () => {
  const note = extractEmbeddedWaylandStackNote(
    "BLANK_SCREEN | session=wayland | WAYLAND_SCREEN_CAPTURE: grant portal. Stack: Wayland capture incomplete — missing xdg-desktop-portal"
  );
  assert.match(note, /missing xdg-desktop-portal/);
  assert.strictEqual(extractEmbeddedWaylandStackNote("no stack here"), "");
});

check("resolveScreenshotWaylandStackNote prefers embedded then live stack", () => {
  const embedded = resolveScreenshotWaylandStackNote(
    "ERR | WAYLAND_SCREEN_CAPTURE: hint Stack: from-error",
    { waylandStack: summarizeWaylandCaptureStack({ wayland: true, portal: true, backends: ["gnome"], pipewireSocket: true }) }
  );
  assert.strictEqual(embedded, "from-error");

  const live = resolveScreenshotWaylandStackNote("BLANK_SCREEN | DENIED", {
    waylandStack: summarizeWaylandCaptureStack({
      wayland: true,
      portal: true,
      backends: {},
      pipewireSocket: false
    })
  });
  assert.match(live, /missing/);
  assert.match(live, /portal-backend|pipewire/i);

  const summaryOnly = resolveScreenshotWaylandStackNote("BLANK_SCREEN", {
    waylandCaptureSummary: "summary-from-env"
  });
  assert.strictEqual(summaryOnly, "summary-from-env");
});

check("describeScreenshotFailureToast surfaces stack in wayland toast", () => {
  const stack = summarizeWaylandCaptureStack({
    wayland: true,
    portal: false,
    backends: {},
    pipewireSocket: false
  });
  const toast = describeScreenshotFailureToast(
    "BLANK_SCREEN | session=wayland | WAYLAND_SCREEN_CAPTURE: allow share",
    { waylandHint: "HINT", waylandStack: stack }
  );
  assert.strictEqual(toast.kind, "wayland");
  assert.match(toast.toast, /^BLANK_SCREEN \| session=wayland — HINT · Stack:/);
  assert.match(toast.stackNote, /missing/);
  assert.match(toast.toast, /Stack:/);
  assert.strictEqual(toast.offerRecheck, true);

  const mac = describeScreenshotFailureToast("MACOS_CLI_FAILED | MACOS_SCREEN_CAPTURE: grant", {
    macosHint: "MAC_HINT"
  });
  assert.strictEqual(mac.kind, "macos");
  assert.match(mac.toast, /MAC_HINT/);
  assert.strictEqual(mac.stackNote, "");
  assert.strictEqual(mac.offerRecheck, false);
});

check("summarizeScreenshotFailure returns IPC-shaped payload with stack", () => {
  const stack = summarizeWaylandCaptureStack({
    wayland: true,
    portal: true,
    backends: ["wlr"],
    pipewireSocket: true
  });
  const err = enrichScreenshotError(
    "NO_SCREEN_SOURCE",
    "none",
    { XDG_SESSION_TYPE: "wayland", WAYLAND_DISPLAY: "wayland-0" },
    "linux",
    { waylandStack: stack }
  );
  const payload = summarizeScreenshotFailure(err);
  assert.strictEqual(payload.ok, false);
  assert.strictEqual(payload.code, "NO_SCREEN_SOURCE");
  assert.ok(payload.error);
  assert.strictEqual(payload.kind, "wayland");
  assert.strictEqual(payload.offerRecheck, true);
  assert.ok(payload.waylandStack);
  assert.strictEqual(payload.waylandStack.ready, "ok");
  assert.match(payload.stackNote, /ready/i);
});

check("shouldOfferWaylandPortalRecheck / nextShotFailOffer gate workspace actions", () => {
  assert.strictEqual(shouldOfferWaylandPortalRecheck(null), false);
  assert.strictEqual(shouldOfferWaylandPortalRecheck("macos"), false);
  assert.strictEqual(shouldOfferWaylandPortalRecheck("wayland"), true);
  assert.strictEqual(shouldOfferWaylandPortalRecheck({ kind: "other" }), false);
  assert.strictEqual(shouldOfferWaylandPortalRecheck({ kind: "wayland" }), true);
  assert.strictEqual(shouldOfferWaylandPortalRecheck({ offerRecheck: true }), true);

  assert.strictEqual(nextShotFailOffer({ kind: "macos" }), null);
  const offer = nextShotFailOffer({ kind: "wayland", stackNote: "missing portal", offerRecheck: true });
  assert.deepStrictEqual(offer, {
    kind: "wayland",
    stackNote: "missing portal",
    offerRecheck: true
  });

  const actions = describeWorkspaceShotFailActions(offer, {
    recheckLabel: "RECHECK",
    retryLabel: "RETRY"
  });
  assert.strictEqual(actions.show, true);
  assert.strictEqual(actions.kind, "wayland");
  assert.strictEqual(actions.recheckLabel, "RECHECK");
  assert.strictEqual(actions.retryLabel, "RETRY");
  assert.strictEqual(actions.stackNote, "missing portal");

  assert.strictEqual(describeWorkspaceShotFailActions(null).show, false);
});

check("refreshShotFailOfferFromEnv updates sticky stackNote from envInfo", () => {
  const before = nextShotFailOffer({ kind: "wayland", stackNote: "old", offerRecheck: true });
  const stack = summarizeWaylandCaptureStack({
    wayland: true,
    portal: true,
    backends: ["gnome"],
    pipewireSocket: true
  });
  const refreshed = refreshShotFailOfferFromEnv(before, {
    waylandCapture: stack,
    waylandCaptureSummary: stack.summary
  });
  assert.ok(refreshed);
  assert.strictEqual(refreshed.kind, "wayland");
  assert.strictEqual(refreshed.offerRecheck, true);
  assert.match(refreshed.stackNote, /ready/i);
  assert.strictEqual(refreshShotFailOfferFromEnv(null, { waylandCapture: stack }), null);
});

check("resolveWorkspaceStatusUpdate clears sticky offer on unrelated status", () => {
  const offer = nextShotFailOffer({ kind: "wayland", stackNote: "missing portal", offerRecheck: true });
  const cleared = resolveWorkspaceStatusUpdate(offer, "Archivo abierto");
  assert.strictEqual(cleared.status, "Archivo abierto");
  assert.strictEqual(cleared.shotFailOffer, null);
  assert.strictEqual(nextWorkspaceShotFailOffer(offer, {}), null);
  assert.strictEqual(nextWorkspaceShotFailOffer(offer, { clearShotFailOffer: true }), null);

  const kept = resolveWorkspaceStatusUpdate(offer, "Recheck…", { keepShotFailOffer: true });
  assert.strictEqual(kept.status, "Recheck…");
  assert.deepStrictEqual(kept.shotFailOffer, offer);

  const setOffer = resolveWorkspaceStatusUpdate(null, "WAYLAND fail toast", {
    shotFailOffer: { kind: "wayland", stackNote: "partial", offerRecheck: true }
  });
  assert.strictEqual(setOffer.status, "WAYLAND fail toast");
  assert.deepStrictEqual(setOffer.shotFailOffer, {
    kind: "wayland",
    stackNote: "partial",
    offerRecheck: true
  });

  const explicitNull = resolveWorkspaceStatusUpdate(offer, "Captura lista", { shotFailOffer: null });
  assert.strictEqual(explicitNull.shotFailOffer, null);
  assert.strictEqual(resolveWorkspaceStatusUpdate(offer, null).status, "");
});

async function checkAsync(name, fn) {
  try {
    await fn();
    console.log("ok -", name);
  } catch (e) {
    failed += 1;
    console.error("FAIL -", name + ":", e && e.message ? e.message : e);
  }
}

(async () => {
  await checkAsync("waitForYdotoolSocketReady resolves immediately when socket live", async () => {
    let probes = 0;
    const stack = summarizeYdotoolStack({
      linux: true,
      ydotool: true,
      ydotoold: true,
      socket: true,
      socketPath: "/tmp/.ydotool_socket"
    });
    const out = await waitForYdotoolSocketReady(() => {
      probes += 1;
      return stack;
    }, {
      timeoutMs: 1000,
      intervalMs: 50,
      sleep: async () => {
        throw new Error("sleep should not run when socket already ready");
      }
    });
    assert.strictEqual(probes, 1);
    assert.strictEqual(out.stack, stack);
    assert.strictEqual(out.socketWait.ready, true);
    assert.strictEqual(out.socketWait.timedOut, false);
    assert.strictEqual(out.socketWait.timeoutExplicit, true);
    assert.strictEqual(out.socketWait.intervalExplicit, true);
    assert.strictEqual(out.socketWait.maxAttemptsExplicit, false);
    assert.match(out.socketWait.summary, /ready immediately/i);
    assert.match(out.socketWait.summary, /budget 1s/i);
    assert.match(out.socketWait.summary, /poll 50ms/i);
    assert.doesNotMatch(out.socketWait.summary, /max\s+\d+\s+attempts?/i);
  });

  await checkAsync("waitForYdotoolSocketReady retries until socket appears", async () => {
    let probes = 0;
    let now = 1000;
    const sleeps = [];
    const out = await waitForYdotoolSocketReady(() => {
      probes += 1;
      if (probes < 3) {
        return summarizeYdotoolStack({ linux: true, ydotool: true, socket: false });
      }
      return summarizeYdotoolStack({
        linux: true,
        ydotool: true,
        socket: true,
        socketPath: "/run/user/1000/.ydotool_socket"
      });
    }, {
      timeoutMs: 2000,
      intervalMs: 100,
      maxAttempts: 10,
      now: () => now,
      sleep: async (ms) => {
        sleeps.push(ms);
        now += ms;
      }
    });
    assert.strictEqual(probes, 3);
    assert.deepStrictEqual(sleeps, [100, 100]);
    assert.strictEqual(out.socketWait.ready, true);
    assert.strictEqual(out.socketWait.attempts, 3);
    assert.strictEqual(out.socketWait.maxAttempts, 10);
    assert.strictEqual(out.socketWait.timeoutExplicit, true);
    assert.strictEqual(out.socketWait.intervalExplicit, true);
    assert.strictEqual(out.socketWait.maxAttemptsExplicit, true);
    assert.ok(out.socketWait.elapsedMs >= 200);
    assert.match(out.socketWait.summary, /ready after/i);
    assert.match(out.socketWait.summary, /budget 2s/i);
    assert.match(out.socketWait.summary, /poll 100ms/i);
    assert.match(out.socketWait.summary, /max 10 attempts/i);
  });

  await checkAsync("waitForYdotoolSocketReady times out when socket never appears", async () => {
    let probes = 0;
    let now = 0;
    const out = await waitForYdotoolSocketReady(() => {
      probes += 1;
      return summarizeYdotoolStack({ linux: true, ydotool: true, socket: false });
    }, {
      timeoutMs: 300,
      intervalMs: 100,
      maxAttempts: 10,
      now: () => now,
      sleep: async (ms) => { now += ms; }
    });
    assert.ok(probes >= 2);
    assert.strictEqual(out.socketWait.ready, false);
    assert.strictEqual(out.socketWait.timedOut, true);
    assert.strictEqual(out.socketWait.timeoutExplicit, true);
    assert.strictEqual(out.socketWait.intervalExplicit, true);
    assert.strictEqual(out.socketWait.maxAttemptsExplicit, true);
    assert.match(out.socketWait.summary, /not ready after/i);
    assert.match(out.socketWait.summary, /budget 0\.3s/i);
    assert.match(out.socketWait.summary, /poll 100ms/i);
    assert.match(out.socketWait.summary, /max 10 attempts/i);
  });

  await checkAsync("waitForYdotoolSocketReady honors cancel + wait:false", async () => {
    let now = 0;
    let probes = 0;
    let cancelAfterProbe = false;
    const cancelMid = await waitForYdotoolSocketReady(() => {
      probes += 1;
      cancelAfterProbe = true;
      return summarizeYdotoolStack({ linux: true, ydotool: true, socket: false });
    }, {
      timeoutMs: 1000,
      intervalMs: 50,
      maxAttempts: 8,
      now: () => now,
      sleep: async (ms) => { now += ms; },
      isCanceled: () => cancelAfterProbe
    });
    assert.strictEqual(probes, 1);
    assert.strictEqual(cancelMid.socketWait.canceled, true);
    assert.strictEqual(cancelMid.socketWait.ready, false);
    assert.strictEqual(cancelMid.socketWait.timedOut, false);

    const skipped = await waitForYdotoolSocketReady(
      () => summarizeYdotoolStack({
        linux: true,
        ydotool: true,
        socket: true,
        socketPath: "/tmp/.ydotool_socket"
      }),
      { wait: false }
    );
    assert.strictEqual(skipped.socketWait.skipped, true);
    assert.strictEqual(skipped.socketWait.ready, true);
    assert.strictEqual(skipped.socketWait.reason, "wait-disabled");
  });

  if (failed) {
    console.error("desktop helpers check FAILED (" + failed + ")");
    process.exit(1);
  }
  console.log("desktop helpers OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
