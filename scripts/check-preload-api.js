#!/usr/bin/env node
/**
 * Smoke test: assert preload oracleLocal surface + matching main.js IPC handlers.
 * Does not launch Electron.
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");
const main = fs.readFileSync(path.join(root, "main.js"), "utf8");

const requiredApis = [
  ["chooseWorkspace", "workspace:choose"],
  ["runCommand", "workspace:exec"],
  ["cancelExec", "workspace:cancelExec"],
  ["cancelChat", "provider:cancelChat"],
  ["runBuild", "workspace:build"],
  ["gitStatus", "git:status"],
  ["gitDiff", "git:diff"],
  ["gitCommit", "git:commit"],
  ["gitLog", "git:log"],
  ["gitBranch", "git:branch"],
  ["gitPull", "git:pull"],
  ["gitFetch", "git:fetch"],
  ["gitStash", "git:stash"],
  ["captureScreenshot", "desktop:screenshot"],
  ["desktopAction", "desktop:action"],
  ["setDesktopMouseClampRegion", "desktop:setMouseClampRegion"],
  ["getDesktopMouseClampRegion", "desktop:getMouseClampRegion"],
  ["setDesktopMouseScreenClamp", "desktop:setMouseScreenClamp"],
  ["getDesktopMouseScreenClamp", "desktop:getMouseScreenClamp"],
  ["setDesktopMouseDisplayTarget", "desktop:setMouseDisplayTarget"],
  ["getDesktopMouseDisplayTarget", "desktop:getMouseDisplayTarget"],
  ["setDesktopMouseButton", "desktop:setMouseButton"],
  ["getDesktopMouseButton", "desktop:getMouseButton"],
  ["setDesktopMouseClickCount", "desktop:setMouseClickCount"],
  ["getDesktopMouseClickCount", "desktop:getMouseClickCount"],
  ["setDesktopMouseScrollAmount", "desktop:setMouseScrollAmount"],
  ["getDesktopMouseScrollAmount", "desktop:getMouseScrollAmount"],
  ["setDesktopMouseDragSteps", "desktop:setMouseDragSteps"],
  ["getDesktopMouseDragSteps", "desktop:getMouseDragSteps"],
  ["setDesktopTypeTextDelay", "desktop:setTypeTextDelay"],
  ["getDesktopTypeTextDelay", "desktop:getTypeTextDelay"],
  ["setDesktopHotkeyHold", "desktop:setHotkeyHold"],
  ["getDesktopHotkeyHold", "desktop:getHotkeyHold"],
  ["setDesktopHotkeyTimes", "desktop:setHotkeyTimes"],
  ["getDesktopHotkeyTimes", "desktop:getHotkeyTimes"],
  ["setDesktopHotkeyTimesGap", "desktop:setHotkeyTimesGap"],
  ["getDesktopHotkeyTimesGap", "desktop:getHotkeyTimesGap"],
  ["setDesktopHotkeySequenceStepGap", "desktop:setHotkeySequenceStepGap"],
  ["getDesktopHotkeySequenceStepGap", "desktop:getHotkeySequenceStepGap"],
  ["setDesktopYdotoolSocketWait", "desktop:setYdotoolSocketWait"],
  ["getDesktopYdotoolSocketWait", "desktop:getYdotoolSocketWait"],
  ["mcpListTools", "mcp:listTools"],
  ["ollamaStatus", "local:ollamaStatus"],
  ["envInfo", "system:envInfo"]
];

let failed = 0;
for (const [api, channel] of requiredApis) {
  const apiRe = new RegExp("\\b" + api + "\\s*:");
  if (!apiRe.test(preload)) {
    console.error("MISSING preload API:", api);
    failed += 1;
  }
  const chRe = new RegExp("ipcMain\\.handle\\(\\s*[\"']" + channel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\"']");
  if (!chRe.test(main)) {
    console.error("MISSING main handler:", channel);
    failed += 1;
  }
}

if (!/trackedExec\s*\(/.test(main) || !/cancelAllTrackedExecs\s*\(/.test(main)) {
  console.error("MISSING tracked exec / cancel helpers in main.js");
  failed += 1;
}

if (!/summarizeExecError/.test(main) || !/lib\/desktop-helpers\.js/.test(main)) {
  console.error("MISSING summarizeExecError / lib/desktop-helpers.js wiring in main.js");
  failed += 1;
}

if (!/cancelAllProviderChats\s*\(/.test(main) || !/fetchJsonCancellable\s*\(/.test(main)) {
  console.error("MISSING provider chat cancel helpers in main.js");
  failed += 1;
}

if (!/lib\/provider-helpers\.js/.test(main) || !/createChatAbortRegistry/.test(main) || !/createCancellableFetchJson/.test(main)) {
  console.error("MISSING lib/provider-helpers.js wiring in main.js");
  failed += 1;
}

if (!/detectDisplayServer/.test(main) || !/function\s+captureScreenshotWithFallback\s*\(/.test(main)) {
  console.error("MISSING Wayland/display screenshot helpers in main.js");
  failed += 1;
}
const desktopHelpers = fs.readFileSync(path.join(root, "lib", "desktop-helpers.js"), "utf8");
if (!/function\s+waylandScreenshotHint\s*\(/.test(desktopHelpers) || !/function\s+thumbnailLooksBlank\s*\(/.test(desktopHelpers)) {
  console.error("MISSING screenshot blank/Wayland hint helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+macosScreenshotHint\s*\(/.test(desktopHelpers) || !/function\s+buildMacosScreenshotArgs\s*\(/.test(desktopHelpers)) {
  console.error("MISSING macOS screencapture helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+macosScreenRecordingSettingsUrl\s*\(/.test(desktopHelpers) || !/function\s+isSafeDesktopExternalUrl\s*\(/.test(desktopHelpers) || !/function\s+describeScreenshotPermissionGuidance\s*\(/.test(desktopHelpers)) {
  console.error("MISSING macOS Screen Recording deep-link / safe openUrl helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+macosAccessibilitySettingsUrl\s*\(/.test(desktopHelpers) || !/function\s+describeAccessibilityPermissionGuidance\s*\(/.test(desktopHelpers) || !/function\s+describeDesktopUiUnsupported\s*\(/.test(desktopHelpers) || !/Privacy_Accessibility/.test(desktopHelpers)) {
  console.error("MISSING macOS Accessibility deep-link / DESKTOP_UI_UNSUPPORTED helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+buildMacosMouseJxaScript\s*\(/.test(desktopHelpers) || !/function\s+buildMacosTypeTextScript\s*\(/.test(desktopHelpers) || !/function\s+buildMacosHotkeyScript\s*\(/.test(desktopHelpers) || !/function\s+summarizeMacosDesktopUiResult\s*\(/.test(desktopHelpers) || !/function\s+parseDesktopHotkeyKeys\s*\(/.test(desktopHelpers)) {
  console.error("MISSING macOS mouse/keyboard osascript helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+resolveMacosAxQuery\s*\(/.test(desktopHelpers) || !/function\s+buildMacosAxScript\s*\(/.test(desktopHelpers) || !/function\s+summarizeMacosAxResult\s*\(/.test(desktopHelpers) || !/function\s+parseMacosAxScriptOutput\s*\(/.test(desktopHelpers) || !/function\s+normalizeMacosAxMode\s*\(/.test(desktopHelpers) || !/function\s+sanitizeMacosAxValue\s*\(/.test(desktopHelpers) || !/function\s+parseMacosAxToggleState\s*\(/.test(desktopHelpers) || !/function\s+normalizeMacosAxMenuPath\s*\(/.test(desktopHelpers) || !/function\s+formatMacosAxMenuPath\s*\(/.test(desktopHelpers) || !/MACOS_AX_ROLE_ALIASES/.test(desktopHelpers) || !/MACOS_AX_VALUE_MAX/.test(desktopHelpers) || !/MACOS_AX_MENU_PATH_MAX/.test(desktopHelpers) || !/AX_FOCUSED/.test(desktopHelpers) || !/AX_SET_VALUE/.test(desktopHelpers) || !/AX_TOGGLED/.test(desktopHelpers) || !/AX_SELECTED/.test(desktopHelpers) || !/AX_MENU/.test(desktopHelpers) || !/function\s+normalizeMacosAxMatchMode\s*\(/.test(desktopHelpers) || !/function\s+resolveMacosAxNamedFilter\s*\(/.test(desktopHelpers) || !/function\s+resolveMacosAxEnabledFilter\s*\(/.test(desktopHelpers) || !/function\s+resolveMacosAxVisibleFilter\s*\(/.test(desktopHelpers) || !/function\s+formatMacosAxQueryLabel\s*\(/.test(desktopHelpers) || !/startsWith/.test(desktopHelpers) || !/endsWith/.test(desktopHelpers) || !/requireNamed/.test(desktopHelpers) || !/enabledFilter/.test(desktopHelpers) || !/visibleFilter/.test(desktopHelpers) || !/IsOffscreen/.test(desktopHelpers) || !/Oracle-UiaTitleMatch/.test(desktopHelpers)) {
  console.error("MISSING macOS AX clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+resolveWindowsUiaQuery\s*\(/.test(desktopHelpers) || !/function\s+buildWindowsUiaScript\s*\(/.test(desktopHelpers) || !/function\s+buildWindowsUiaMenuScript\s*\(/.test(desktopHelpers) || !/function\s+summarizeWindowsUiaResult\s*\(/.test(desktopHelpers) || !/function\s+buildWindowsUiaPowerShellCommand\s*\(/.test(desktopHelpers) || !/function\s+resolveWindowsUiaControlType\s*\(/.test(desktopHelpers) || !/WINDOWS_UIA_FROM_AX_ROLE/.test(desktopHelpers) || !/WINDOWS_UIA_MODES/.test(desktopHelpers) || !/UIAutomationClient/.test(desktopHelpers) || !/Oracle-UiaEmit/.test(desktopHelpers) || !/ExpandCollapsePattern/.test(desktopHelpers) || !/Oracle-UiaExpandMenu/.test(desktopHelpers)) {
  console.error("MISSING Windows UIA clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+summarizeWaylandCaptureStack\s*\(/.test(desktopHelpers) || !/WAYLAND_PORTAL_BACKENDS/.test(desktopHelpers) || !/function\s+formatWaylandCaptureStackNote\s*\(/.test(desktopHelpers)) {
  console.error("MISSING Wayland portal/PipeWire stack helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+shouldOfferWaylandPortalRecheck\s*\(/.test(desktopHelpers) || !/function\s+nextShotFailOffer\s*\(/.test(desktopHelpers) || !/function\s+describeWorkspaceShotFailActions\s*\(/.test(desktopHelpers) || !/function\s+refreshShotFailOfferFromEnv\s*\(/.test(desktopHelpers)) {
  console.error("MISSING Wayland portal recheck offer helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+probeWaylandCaptureStack\s*\(/.test(main) || !/waylandCapture/.test(main) || !/summarizeWaylandCaptureStack/.test(main)) {
  console.error("MISSING probeWaylandCaptureStack / envInfo waylandCapture wiring in main.js");
  failed += 1;
}
if (!/summarizeScreenshotFailure/.test(main) || !/waylandStack:\s*\(e\s*&&\s*e\.waylandStack\)\s*\|\|\s*cachedWaylandCaptureStack/.test(main)) {
  console.error("MISSING summarizeScreenshotFailure / structured screenshot error return in main.js");
  failed += 1;
}if (!/function\s+pickLinuxScreenshotCli\s*\(/.test(desktopHelpers) || !/function\s+buildLinuxScreenshotArgs\s*\(/.test(desktopHelpers)) {
  console.error("MISSING Linux CLI screenshot helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/thumbnailLooksBlank\s*\(/.test(main) || !/enrichScreenshotError\s*\(/.test(main)) {
  console.error("MISSING thumbnailLooksBlank / enrichScreenshotError usage in main.js");
  failed += 1;
}
if (!/function\s+captureScreenshotLinuxCli\s*\(/.test(main) || !/pickLinuxScreenshotCli/.test(main) || !/describeScreenshotPermissionGuidance/.test(main)) {
  console.error("MISSING captureScreenshotLinuxCli / grim fallback wiring in main.js");
  failed += 1;
}
if (!/function\s+captureScreenshotMacosCli\s*\(/.test(main) || !/buildMacosScreenshotArgs/.test(main) || !/shouldTryMacosScreenshotFallback/.test(main) || !/describeScreenshotPermissionGuidance/.test(main)) {
  console.error("MISSING captureScreenshotMacosCli / screencapture fallback / TCC guidance wiring in main.js");
  failed += 1;
}
if (!/openScreenshotSettings/.test(main) || !/isSafeDesktopExternalUrl/.test(main) || !/screenshotSettingsUrl/.test(main)) {
  console.error("MISSING openScreenshotSettings / safe external URL / envInfo screenshotSettingsUrl in main.js");
  failed += 1;
}
if (!/openAccessibilitySettings/.test(main) || !/accessibilitySettingsUrl/.test(main) || !/describeDesktopUiUnsupported/.test(main) || !/describeAccessibilityPermissionGuidance/.test(main)) {
  console.error("MISSING openAccessibilitySettings / envInfo accessibilitySettingsUrl / DESKTOP_UI_UNSUPPORTED wiring in main.js");
  failed += 1;
}
if (!/function\s+runMacosDesktopUiAction\s*\(/.test(main) || !/function\s+runDesktopMouseKeyboardAction\s*\(/.test(main) || !/buildMacosMouseJxaScript/.test(main) || !/summarizeMacosDesktopUiResult/.test(main)) {
  console.error("MISSING runMacosDesktopUiAction / runDesktopMouseKeyboardAction wiring in main.js");
  failed += 1;
}
if (!/function\s+runLinuxDesktopUiAction\s*\(/.test(main) || !/buildLinuxDesktopMouseCommand/.test(main) || !/buildLinuxDesktopKeyboardCommand/.test(main) || !/summarizeLinuxDesktopUiResult/.test(main) || !/resolveLinuxDesktopUiSupport/.test(main) || !/whichBinary\("wtype"\)/.test(main) || !/whichBinary\("ydotool"\)/.test(main)) {
  console.error("MISSING runLinuxDesktopUiAction / xdotool|wtype|ydotool wiring in main.js");
  failed += 1;
}
if (!/function\s+buildLinuxXdotoolMouseCommand\s*\(/.test(desktopHelpers) || !/function\s+buildLinuxYdotoolMouseCommand\s*\(/.test(desktopHelpers) || !/function\s+buildLinuxDesktopMouseCommand\s*\(/.test(desktopHelpers) || !/function\s+buildLinuxWtypeTypeCommand\s*\(/.test(desktopHelpers) || !/function\s+buildLinuxYdotoolHotkeyCommand\s*\(/.test(desktopHelpers) || !/function\s+buildLinuxDesktopKeyboardCommand\s*\(/.test(desktopHelpers) || !/function\s+resolveLinuxDesktopUiSupport\s*\(/.test(desktopHelpers) || !/LINUX_XDOTOOL_KEY_NAMES/.test(desktopHelpers) || !/LINUX_YDOTOOL_KEY_CODES/.test(desktopHelpers) || !/LINUX_YDOTOOL_BTN_LEFT_CLICK/.test(desktopHelpers) || !/LINUX_YDOTOOL_BTN_RIGHT_CLICK/.test(desktopHelpers) || !/LINUX_YDOTOOL_BTN_MIDDLE_CLICK/.test(desktopHelpers) || !/LINUX_YDOTOOL_BTN_BACK_CLICK/.test(desktopHelpers) || !/LINUX_YDOTOOL_BTN_FORWARD_CLICK/.test(desktopHelpers) || !/function\s+resolveDesktopMouseClickOptions\s*\(/.test(desktopHelpers) || !/function\s+buildWindowsMousePowerShell\s*\(/.test(desktopHelpers) || !/normalizeDesktopMouseButton/.test(desktopHelpers) || !/function\s+resolveDesktopMouseScrollOptions\s*\(/.test(desktopHelpers) || !/function\s+buildWindowsMouseScrollPowerShell\s*\(/.test(desktopHelpers) || !/function\s+buildMacosMouseScrollJxaScript\s*\(/.test(desktopHelpers) || !/function\s+buildLinuxXdotoolScrollCommand\s*\(/.test(desktopHelpers) || !/function\s+buildLinuxYdotoolScrollCommand\s*\(/.test(desktopHelpers) || !/isDesktopMouseScrollAction/.test(desktopHelpers)) {
  console.error("MISSING Linux xdotool/wtype/ydotool helpers / mouse button+clicks/scroll in lib/desktop-helpers.js");
  failed += 1;
}
if (!/resolveDesktopMouseClickOptions/.test(main) || !/buildWindowsMousePowerShell/.test(main) || !/doubleClick/.test(main) || !/rightClick/.test(main) || !/middleClick/.test(main) || !/backClick/.test(main) || !/forwardClick/.test(main) || !/touchClick/.test(main) || !/penClick/.test(main) || !/resolveDesktopMouseScrollOptions/.test(main) || !/buildWindowsMouseScrollPowerShell/.test(main) || !/buildMacosMouseScrollJxaScript/.test(main) || !/isDesktopMouseScrollAction/.test(main)) {
  console.error("MISSING desktop mouse button/doubleClick/rightClick/middleClick/backClick/forwardClick/touchClick/penClick/scroll wiring in main.js");
  failed += 1;
}
if (!/function\s+summarizeDesktopScreenBounds\s*\(/.test(desktopHelpers) || !/function\s+clampDesktopMousePoint\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopMouseScreenClamp\s*\(/.test(desktopHelpers) || !/function\s+resolveDesktopMouseScreenClampMode\s*\(/.test(desktopHelpers) || !/OUT_OF_SCREEN/.test(desktopHelpers) || !/function\s+resolveDesktopMouseDisplayTarget\s*\(/.test(desktopHelpers) || !/function\s+offsetDesktopMousePointToDisplay\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopMouseDisplayOffset\s*\(/.test(desktopHelpers) || !/function\s+resolveDesktopMouseActionCoords\s*\(/.test(desktopHelpers) || !/function\s+pickDesktopMouseCoordMeta\s*\(/.test(desktopHelpers) || !/UNKNOWN_DISPLAY/.test(desktopHelpers) || !/function\s+normalizeDesktopDisplayName\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopDisplayScaleFactor\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopDisplayRotation\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopDisplayRotationSuffix\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopDisplayInternal\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopDisplayInternalLabel\s*\(/.test(desktopHelpers) || !/function\s+matchDesktopDisplayByInternal\s*\(/.test(desktopHelpers) || !/function\s+matchDesktopDisplayByRotation\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopDisplayChip\s*\(/.test(desktopHelpers) || !/function\s+buildDesktopDisplayChips\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopDisplaysDetailSummary\s*\(/.test(desktopHelpers) || !/function\s+matchDesktopDisplayByName\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopDisplayWorkArea\s*\(/.test(desktopHelpers) || !/function\s+resolveDesktopMouseClampRegion\s*\(/.test(desktopHelpers) || !/function\s+pickDesktopMouseClampBounds\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopMouseWorkAreaOkSuffix\s*\(/.test(desktopHelpers) || !/DESKTOP_MOUSE_CLAMP_REGION_DEFAULT/.test(desktopHelpers) || !/function\s+hasExplicitDesktopMouseClampRegion\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopMouseClampRegionPreference\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopMouseClampRegionLabel\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopMouseClampRegionDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopMouseClampRegionPreference\s*\(/.test(desktopHelpers) || !/DESKTOP_MOUSE_SCREEN_CLAMP_DEFAULT/.test(desktopHelpers) || !/function\s+hasExplicitDesktopMouseScreenClamp\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopMouseScreenClampPreference\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopMouseScreenClampLabel\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopMouseScreenClampDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopMouseScreenClampPreference\s*\(/.test(desktopHelpers) || !/DESKTOP_MOUSE_DISPLAY_TARGET_DEFAULT/.test(desktopHelpers) || !/function\s+hasExplicitDesktopMouseDisplayTarget\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopMouseDisplayTargetPreference\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopMouseDisplayTargetLabel\s*\(/.test(desktopHelpers) || !/function\s+desktopMouseDisplayTargetFromChip\s*\(/.test(desktopHelpers) || !/function\s+desktopMouseDisplayTargetPreferenceMatches\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopMouseDisplayTargetDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopMouseDisplayTargetPreference\s*\(/.test(desktopHelpers) || !/DESKTOP_MOUSE_BUTTON_DEFAULT/.test(desktopHelpers) || !/function\s+hasExplicitDesktopMouseButton\s*\(/.test(desktopHelpers) || !/function\s+desktopMouseActionImpliesButton\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopMouseButtonPreference\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopMouseButtonLabel\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopMouseButtonDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopMouseButtonPreference\s*\(/.test(desktopHelpers) || !/function\s+hasExplicitDesktopMouseClickCount\s*\(/.test(desktopHelpers) || !/function\s+desktopMouseActionImpliesClickCount\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopMouseClickCountPreference\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopMouseClickCountLabel\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopMouseClickCountDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopMouseClickCountPreference\s*\(/.test(desktopHelpers) || !/function\s+hasExplicitDesktopMouseScrollAmount\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopMouseScrollAmountPreference\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopMouseScrollAmountLabel\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopMouseScrollAmountDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopMouseScrollAmountPreference\s*\(/.test(desktopHelpers) || !/function\s+hasExplicitDesktopMouseDragSteps\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopMouseDragStepsPreference\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopMouseDragStepsLabel\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopMouseDragStepsDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopMouseDragStepsPreference\s*\(/.test(desktopHelpers) || !/DESKTOP_TYPE_TEXT_DELAY_DEFAULT/.test(desktopHelpers) || !/function\s+hasExplicitDesktopTypeTextDelay\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopTypeTextDelayPreference\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopTypeTextDelayLabel\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopTypeTextDelayDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopTypeTextDelayPreference\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopHotkeyHoldDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopHotkeyHoldPreference\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopHotkeyTimesDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopHotkeyTimesPreference\s*\(/.test(desktopHelpers) || !/function\s+resolveDesktopHotkeyTimes\s*\(/.test(desktopHelpers) || !/function\s+expandShellCommandTimes\s*\(/.test(desktopHelpers)   || !/function\s+applyDesktopHotkeyTimesGapDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopHotkeyTimesGapPreference\s*\(/.test(desktopHelpers) || !/function\s+resolveDesktopHotkeyTimesGapMs\s*\(/.test(desktopHelpers) || !/DESKTOP_HOTKEY_TIMES_GAP_MS_DEFAULT/.test(desktopHelpers) || !/function\s+normalizeDesktopHotkeySequenceStepGapPreference\s*\(/.test(desktopHelpers) || !/function\s+formatDesktopHotkeySequenceStepGapLabel\s*\(/.test(desktopHelpers) || !/function\s+applyDesktopHotkeySequenceStepGapDefault\s*\(/.test(desktopHelpers) || !/function\s+summarizeDesktopHotkeySequenceStepGapPreference\s*\(/.test(desktopHelpers) || !/function\s+resolveDesktopHotkeySequenceStepGapMs\s*\(/.test(desktopHelpers) || !/function\s+normalizeDesktopHotkeySequence\s*\(/.test(desktopHelpers) || !/function\s+hasDesktopHotkeySequence\s*\(/.test(desktopHelpers) || !/function\s+buildLinuxDesktopHotkeySequenceCommand\s*\(/.test(desktopHelpers) || !/function\s+buildWindowsHotkeySequencePowerShell\s*\(/.test(desktopHelpers) || !/function\s+buildMacosHotkeySequenceCommand\s*\(/.test(desktopHelpers) || !/DESKTOP_HOTKEY_SEQUENCE_MAX/.test(desktopHelpers) || !/function\s+buildWindowsHotkeyPowerShell\s*\(/.test(desktopHelpers)  || !/function\s+resolveDesktopTypeTextDelay\s*\(/.test(desktopHelpers) || !/function\s+buildWindowsTypeTextPowerShell\s*\(/.test(desktopHelpers)) {
  console.error("MISSING multi-monitor screen bounds clamp / per-display offset / display name+scale / rotation+internal / workArea / clampRegion / screenClamp / mouseButton / mouseClickCount / mouseScrollAmount / mouseDragSteps / typeTextDelay / hotkeyHold / hotkeyTimes / hotkeySequence preference helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+probeDesktopScreenBounds\s*\(/.test(main) || !/function\s+clampDesktopMouseActionCoords\s*\(/.test(main) || !/resolveDesktopMouseActionCoords/.test(main) || !/pickDesktopMouseCoordMeta/.test(main) || !/screenBounds/.test(main) || !/screenBoundsSummary/.test(main) || !/screenBoundsDetailSummary/.test(main) || !/screenBoundsChips/.test(main) || !/screenWorkArea/.test(main) || !/screenWorkAreaSummary/.test(main) || !/desktopMouseClampRegionDefault/.test(main) || !/desktopMouseClampRegionPreference/.test(main) || !/desktop:setMouseClampRegion/.test(main) || !/desktop:getMouseClampRegion/.test(main) || !/applyDesktopMouseClampRegionDefault\(opts,\s*desktopMouseClampRegionPreference\)/.test(main) || !/desktopMouseScreenClampDefault/.test(main) || !/desktopMouseScreenClampPreference/.test(main) || !/desktop:setMouseScreenClamp/.test(main) || !/desktop:getMouseScreenClamp/.test(main) || !/applyDesktopMouseScreenClampDefault\(opts,\s*desktopMouseScreenClampPreference\)/.test(main) || !/desktopMouseDisplayTargetDefault/.test(main) || !/desktopMouseDisplayTargetPreference/.test(main) || !/desktop:setMouseDisplayTarget/.test(main) || !/desktop:getMouseDisplayTarget/.test(main) || !/applyDesktopMouseDisplayTargetDefault\(opts,\s*desktopMouseDisplayTargetPreference\)/.test(main) || !/desktopMouseButtonDefault/.test(main) || !/desktopMouseButtonPreference/.test(main) || !/desktop:setMouseButton/.test(main) || !/desktop:getMouseButton/.test(main) || !/applyDesktopMouseButtonDefault\(opts,\s*desktopMouseButtonPreference,\s*type\)/.test(main) || !/desktopMouseClickCountDefault/.test(main) || !/desktopMouseClickCountPreference/.test(main) || !/desktop:setMouseClickCount/.test(main) || !/desktop:getMouseClickCount/.test(main) || !/applyDesktopMouseClickCountDefault\(opts,\s*desktopMouseClickCountPreference,\s*type\)/.test(main) || !/desktopMouseScrollAmountDefault/.test(main) || !/desktopMouseScrollAmountPreference/.test(main) || !/desktop:setMouseScrollAmount/.test(main) || !/desktop:getMouseScrollAmount/.test(main) || !/applyDesktopMouseScrollAmountDefault\(opts,\s*desktopMouseScrollAmountPreference,\s*type\)/.test(main) || !/desktopMouseDragStepsDefault/.test(main) || !/desktopMouseDragStepsPreference/.test(main) || !/desktop:setMouseDragSteps/.test(main) || !/desktop:getMouseDragSteps/.test(main) || !/applyDesktopMouseDragStepsDefault\(opts,\s*desktopMouseDragStepsPreference,\s*type\)/.test(main) || !/desktopTypeTextDelayDefault/.test(main) || !/desktopTypeTextDelayPreference/.test(main) || !/desktop:setTypeTextDelay/.test(main) || !/desktop:getTypeTextDelay/.test(main) || !/applyDesktopTypeTextDelayDefault\(opts,\s*desktopTypeTextDelayPreference,\s*type\)/.test(main) || !/desktopHotkeyHoldMsDefault/.test(main) || !/desktopHotkeyHoldPreference/.test(main) || !/desktop:setHotkeyHold/.test(main) || !/desktop:getHotkeyHold/.test(main) || !/applyDesktopHotkeyHoldDefault\(opts,\s*desktopHotkeyHoldPreference,\s*type\)/.test(main) || !/desktopHotkeyHoldMs/.test(main) || !/desktopHotkeyTimesPreference/.test(main) || !/desktop:setHotkeyTimes/.test(main) || !/desktop:getHotkeyTimes/.test(main) || !/applyDesktopHotkeyTimesDefault\(opts,\s*desktopHotkeyTimesPreference,\s*type\)/.test(main) || !/desktopHotkeyTimes/.test(main)   || !/desktopHotkeyTimesGapPreference/.test(main) || !/desktop:setHotkeyTimesGap/.test(main) || !/desktop:getHotkeyTimesGap/.test(main) || !/applyDesktopHotkeyTimesGapDefault\(opts,\s*desktopHotkeyTimesGapPreference,\s*type\)/.test(main) || !/desktopHotkeyTimesGapMs/.test(main) || !/desktopHotkeySequenceStepGapPreference/.test(main) || !/desktop:setHotkeySequenceStepGap/.test(main) || !/desktop:getHotkeySequenceStepGap/.test(main) || !/applyDesktopHotkeySequenceStepGapDefault\(opts,\s*desktopHotkeySequenceStepGapPreference,\s*type\)/.test(main) || !/desktopHotkeySequenceStepGapMs/.test(main) || !/hasDesktopHotkeySequence/.test(main) || !/buildLinuxDesktopHotkeySequenceCommand/.test(main) || !/buildWindowsHotkeySequencePowerShell/.test(main) || !/buildMacosHotkeySequenceCommand/.test(main) || !/screenClamp/.test(main) || !/clampRegion/.test(main) || !/displayId/.test(main) || !/displayName/.test(main) || !/scaleFactor/.test(main)) {
  console.error("MISSING probeDesktopScreenBounds / clampDesktopMouseActionCoords / displayId / displayName / scaleFactor / workArea / desktopMouseClampRegion / desktopMouseScreenClamp / desktopMouseDisplayTarget / desktopMouseButton / desktopMouseClickCount / desktopMouseScrollAmount / desktopMouseDragSteps / desktopTypeTextDelay / desktopHotkeyHoldMs / desktopHotkeyTimes / desktopHotkeyTimesGapMs / hotkeySequence preference sync / envInfo.screenBounds wiring in main.js");
  failed += 1;
}
if (!/linuxUi/.test(main) || !/xdotoolReady/.test(main) || !/wtypeReady/.test(main) || !/ydotoolReady/.test(main) || !/linux-desktop-ui/.test(desktopHelpers)) {
  console.error("MISSING envInfo linuxUi / xdotoolReady / wtypeReady / ydotoolReady / linux-desktop-ui guidance wiring");
  failed += 1;
}
if (!/function\s+listYdotoolSocketCandidates\s*\(/.test(desktopHelpers) || !/function\s+summarizeYdotoolStack\s*\(/.test(desktopHelpers) || !/function\s+formatYdotoolStackNote\s*\(/.test(desktopHelpers) || !/function\s+parseSystemctlShowOutput\s*\(/.test(desktopHelpers) || !/function\s+sanitizeSystemdJournalSnippet\s*\(/.test(desktopHelpers) || !/function\s+summarizeSystemdUnitLastExit\s*\(/.test(desktopHelpers) || !/function\s+summarizeYdotooldSystemdUnit\s*\(/.test(desktopHelpers) || !/function\s+canRestartYdotooldSystemdUnit\s*\(/.test(desktopHelpers) || !/function\s+canEnableNowYdotooldSystemdUnit\s*\(/.test(desktopHelpers) || !/function\s+resolveYdotooldSystemdRestartUnit\s*\(/.test(desktopHelpers) || !/function\s+buildYdotooldSystemdRestartCommand\s*\(/.test(desktopHelpers) || !/function\s+summarizeYdotooldSystemdRestartResult\s*\(/.test(desktopHelpers) || !/function\s+buildYdotooldSystemdEnableNowCommand\s*\(/.test(desktopHelpers) || !/function\s+summarizeYdotooldSystemdEnableNowResult\s*\(/.test(desktopHelpers) || !/YDOTOOLD_SYSTEMD_UNIT_CANDIDATES/.test(desktopHelpers) || !/function\s+normalizeYdotoolSocketWaitBudgetMs\s*\(/.test(desktopHelpers) || !/function\s+formatYdotoolSocketWaitBudgetLabel\s*\(/.test(desktopHelpers) || !/function\s+pickYdotoolSocketWaitTimeoutMs\s*\(/.test(desktopHelpers) || !/function\s+normalizeYdotoolSocketWaitIntervalMs\s*\(/.test(desktopHelpers) || !/function\s+formatYdotoolSocketWaitIntervalLabel\s*\(/.test(desktopHelpers) || !/function\s+pickYdotoolSocketWaitIntervalMs\s*\(/.test(desktopHelpers) || !/function\s+resolveYdotoolSocketWaitOptsFromBudget\s*\(/.test(desktopHelpers) || !/YDOTOOL_SOCKET_WAIT_INTERVAL_MIN_MS/.test(desktopHelpers) || !/YDOTOOL_SOCKET_WAIT_INTERVAL_MAX_MS/.test(desktopHelpers) || !/function\s+hasExplicitYdotoolSocketWaitBudget\s*\(/.test(desktopHelpers) || !/function\s+hasExplicitYdotoolSocketWaitInterval\s*\(/.test(desktopHelpers) || !/function\s+hasExplicitYdotoolSocketWaitMaxAttempts\s*\(/.test(desktopHelpers) || !/function\s+normalizeYdotoolSocketWaitPreference\s*\(/.test(desktopHelpers) || !/function\s+formatYdotoolSocketWaitPreferenceLabel\s*\(/.test(desktopHelpers) || !/function\s+applyYdotoolSocketWaitDefaults\s*\(/.test(desktopHelpers) || !/function\s+summarizeYdotoolSocketWaitPreference\s*\(/.test(desktopHelpers)) {
  console.error("MISSING ydotool stack / systemd unit / restart / enable-now / socket-wait budget+interval / preference sync helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+probeYdotoolStack\s*\(/.test(main) || !/function\s+probeYdotooldSystemdUnit\s*\(/.test(main) || !/function\s+probeYdotooldSystemdJournal\s*\(/.test(main) || !/function\s+restartYdotooldSystemdUnit\s*\(/.test(main) || !/function\s+enableYdotooldSystemdUnit\s*\(/.test(main) || !/function\s+probeYdotoolStackAfterDaemonChange\s*\(/.test(main) || !/waitForYdotoolSocketReady/.test(main) || !/resolveYdotoolSocketWaitOptsFromBudget/.test(main) || !/pickYdotoolSocketWaitTimeoutMs/.test(main) || !/ydotoolStack/.test(main) || !/ydotoolStackSummary/.test(main) || !/canRestartYdotoold/.test(main) || !/canEnableYdotoold/.test(main) || !/ydotoolSocketWaitDefaultMs/.test(main) || !/ydotoolSocketWaitMaxMs/.test(main) || !/ydotoolSocketWaitIntervalDefaultMs/.test(main) || !/ydotoolSocketWaitIntervalMinMs/.test(main) || !/ydotoolSocketWaitIntervalMaxMs/.test(main) || !/pickYdotoolSocketWaitIntervalMs/.test(main) || !/probeLinuxInputGroupMembership/.test(main) || !/summarizeYdotoolStack/.test(main) || !/summarizeYdotooldSystemdUnit/.test(main) || !/ExecMainStatus/.test(main) || !/journalctl/.test(main) || !/restartYdotoold/.test(main) || !/enableYdotoold/.test(main) || !/socketWait/.test(main) || !/ydotoolSocketWaitPreference/.test(main) || !/desktop:setYdotoolSocketWait/.test(main) || !/desktop:getYdotoolSocketWait/.test(main) || !/applyYdotoolSocketWaitDefaults\(opts,\s*ydotoolSocketWaitPreference\)/.test(main) || !/ydotoolSocketWaitSummary/.test(main)) {
  console.error("MISSING probeYdotoolStack / probeYdotooldSystemdUnit / journal / restartYdotoold / enableYdotoold / socket wait budget+interval / preference sync / envInfo ydotoolStack wiring in main.js");
  failed += 1;
}
if (!/clickAx/.test(main) || !/listAx/.test(main) || !/focusAx/.test(main) || !/setValueAx/.test(main) || !/toggleAx/.test(main) || !/selectAx/.test(main) || !/menuAx/.test(main) || !/buildMacosAxScript/.test(main) || !/summarizeMacosAxResult/.test(main) || !/resolveMacosAxQuery/.test(main) || !/AX_UNSUPPORTED/.test(main) || !/named:\s*!!query\.named/.test(main) || !/enabled:\s*query\.enabled === true/.test(main) || !/visible:\s*query\.visible === true/.test(main) || !/match=contains\|exact\|startsWith\|endsWith/.test(main) || !/listAx role\/title optional/.test(main) || !/enabledOnly\/disabledOnly/.test(main) || !/visibleOnly\/hiddenOnly/.test(main)) {
  console.error("MISSING clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx / AX_UNSUPPORTED wiring in main.js");
  failed += 1;
}
if (!/buildWindowsUiaScript/.test(main) || !/summarizeWindowsUiaResult/.test(main) || !/resolveWindowsUiaQuery/.test(main) || !/buildWindowsUiaPowerShellCommand/.test(main) || !/function\s+runWindowsDesktopUiAction\s*\(/.test(main) || !/Windows UIA/.test(main) || !/meta\.pathLabel/.test(main)) {
  console.error("MISSING Windows UIA clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx wiring in main.js");
  failed += 1;
}
if (!/ValuePattern/.test(desktopHelpers) || !/TogglePattern/.test(desktopHelpers) || !/SelectionItemPattern/.test(desktopHelpers) || !/ExpandCollapsePattern/.test(desktopHelpers) || !/Oracle-UiaClick/.test(desktopHelpers) || !/\$setValue=/.test(desktopHelpers) || !/\$desiredToggle=/.test(desktopHelpers) || !/\$pathSegs=@/.test(desktopHelpers) || !/MenuBar/.test(desktopHelpers)) {
  console.error("MISSING Windows UIA ValuePattern/TogglePattern/SelectionItemPattern/ExpandCollapsePattern setValue/toggle/select/menu protocol in lib/desktop-helpers.js");
  failed += 1;
}
if (!/macOS requiere Accessibility/.test(main) || !/runDesktopMouseKeyboardAction/.test(main) || !/clickAx\/listAx\/focusAx\/setValueAx\/toggleAx\/selectAx\/menuAx/.test(main) || !/Windows UIA \+ macOS AX/.test(main) || !/listAx role\/title optional browse/.test(main) || !/named:true skips empty labels/.test(main) || !/enabledOnly\/disabledOnly or isEnabled/.test(main) || !/visibleOnly\/hiddenOnly or isVisible/.test(main) || !/menuAx nested path via ExpandCollapse/.test(main) || !/Linux\(xdotool/.test(main) || !/wtype\/ydotool/.test(main) || !/ydotool también moveMouse\/click|ydotool\+ydotoold/.test(main)) {
  console.error("MISSING macOS Accessibility / Linux xdotool|wtype|ydotool desktop_action MCP description / shared UI runner in main.js");
  failed += 1;
}
if (!/resolveMacosScreenshotBin/.test(main) || !/\/usr\/sbin\/screencapture/.test(main)) {
  console.error("MISSING resolveMacosScreenshotBin /usr/sbin/screencapture path in main.js");
  failed += 1;
}
if (!/\bspectacle\b/.test(desktopHelpers) || !/\bscrot\b/.test(desktopHelpers)) {
  console.error("MISSING spectacle/scrot Linux screenshot CLI candidates in lib/desktop-helpers.js");
  failed += 1;
}
if (!/\bflameshot\b/.test(desktopHelpers) || !/\bmaim\b/.test(desktopHelpers)) {
  console.error("MISSING flameshot/maim Linux screenshot CLI candidates in lib/desktop-helpers.js");
  failed += 1;
}
if (!/whichBinary\("spectacle"\)/.test(main) || !/whichBinary\("scrot"\)/.test(main)) {
  console.error("MISSING spectacle/scrot whichBinary discovery in main.js");
  failed += 1;
}
if (!/whichBinary\("flameshot"\)/.test(main) || !/whichBinary\("maim"\)/.test(main)) {
  console.error("MISSING flameshot/maim whichBinary discovery in main.js");
  failed += 1;
}
if (!/tool === "screenshot"[\s\S]*captureScreenshotWithFallback/.test(main)) {
  console.error("MCP screenshot tool must use captureScreenshotWithFallback (not PowerShell-only)");
  failed += 1;
}
if (
  !/function\s+resolveScreenshotCaptureTarget\s*\(/.test(main) ||
  !/resolveScreenshotDisplayTarget/.test(main) ||
  !/pickDesktopCapturerSourceForDisplay/.test(main) ||
  !/buildWindowsScreenshotPowerShell/.test(main) ||
  !/captureScreenshotWithFallback\(/.test(main) ||
  !/captureScreenshotElectron\(shotOpts\)/.test(main) ||
  !/captureScreenshotWindows\(shotOpts\)/.test(main) ||
  !/captureScreenshotLinuxCli\(shotOpts\)/.test(main) ||
  !/captureScreenshotMacosCli\(shotOpts\)/.test(main) ||
  !/desktop:screenshot[\s\S]*opts/.test(main) ||
  !/captureScreenshot:\s*\(opts\)\s*=>\s*ipcRenderer\.invoke\("desktop:screenshot"/.test(preload) ||
  !/displayId\/displayIndex\/display/.test(main)
) {
  console.error("MISSING per-display screenshot targeting wiring in main.js / preload.js");
  failed += 1;
}

const html = fs.readFileSync(path.join(root, "ORACLE.html"), "utf8");
if (
  !/displayId\/displayIndex\/display:\\"primary\\"/.test(html) ||
  !/shotOpts\.displayId/.test(html) ||
  !/UNKNOWN_DISPLAY/.test(html) ||
  !/screenshot capture when displayId/.test(html) ||
  !/capturas screenshot/.test(html)
) {
  console.error("MISSING per-display screenshot agent/Settings copy in ORACLE.html");
  failed += 1;
}
if (!/displaysSettingsTitle/.test(html) || !/refresh-displays/.test(html) || !/screenBoundsChips/.test(html) || !/displayName/.test(html) || !/scaleFactor/.test(html) || !/clampRegion/.test(html) || !/workArea/.test(html) || !/data-displays-workarea/.test(html) || !/displaysClampRegionTitle/.test(html) || !/set-clamp-region/.test(html) || !/desktopMouseClampRegion/.test(html) || !/function\s+normalizeDesktopMouseClampRegionPreference\s*\(/.test(html) || !/function\s+applyDesktopMouseClampRegionDefault\s*\(/.test(html) || !/function\s+currentDesktopMouseClampRegion\s*\(/.test(html) || !/function\s+syncDesktopMouseClampRegionToMain\s*\(/.test(html) || !/setDesktopMouseClampRegion/.test(html) || !/syncDesktopMouseClampRegionToMain\(\)/.test(html) || !/data-displays-clamp-region/.test(html) || !/applyDesktopMouseClampRegionDefault\(a,\s*currentDesktopMouseClampRegion\(\)\)/.test(html) || !/envInfo\.desktopMouseClampRegion/.test(html) || !/displaysScreenClampTitle/.test(html) || !/set-screen-clamp/.test(html) || !/desktopMouseScreenClamp/.test(html) || !/function\s+normalizeDesktopMouseScreenClampPreference\s*\(/.test(html) || !/function\s+applyDesktopMouseScreenClampDefault\s*\(/.test(html) || !/function\s+currentDesktopMouseScreenClamp\s*\(/.test(html) || !/function\s+syncDesktopMouseScreenClampToMain\s*\(/.test(html) || !/setDesktopMouseScreenClamp/.test(html) || !/syncDesktopMouseScreenClampToMain\(\)/.test(html) || !/data-displays-screen-clamp/.test(html) || !/applyDesktopMouseScreenClampDefault\(daOpts,\s*currentDesktopMouseScreenClamp\(\)\)/.test(html) || !/envInfo\.desktopMouseScreenClamp/.test(html) || !/displaysDisplayTargetTitle/.test(html) || !/set-display-target/.test(html) || !/desktopMouseDisplayTarget/.test(html) || !/function\s+normalizeDesktopMouseDisplayTargetPreference\s*\(/.test(html) || !/function\s+applyDesktopMouseDisplayTargetDefault\s*\(/.test(html) || !/function\s+currentDesktopMouseDisplayTarget\s*\(/.test(html) || !/function\s+syncDesktopMouseDisplayTargetToMain\s*\(/.test(html) || !/setDesktopMouseDisplayTarget/.test(html) || !/syncDesktopMouseDisplayTargetToMain\(\)/.test(html) || !/data-displays-display-target/.test(html) || !/applyDesktopMouseDisplayTargetDefault\(daOpts,\s*currentDesktopMouseDisplayTarget\(\)\)/.test(html) || !/envInfo\.desktopMouseDisplayTarget/.test(html) || !/displaysMouseButtonTitle/.test(html) || !/set-mouse-button/.test(html) || !/desktopMouseButton/.test(html) || !/function\s+normalizeDesktopMouseButtonPreference\s*\(/.test(html) || !/function\s+applyDesktopMouseButtonDefault\s*\(/.test(html) || !/function\s+currentDesktopMouseButton\s*\(/.test(html) || !/function\s+syncDesktopMouseButtonToMain\s*\(/.test(html) || !/setDesktopMouseButton/.test(html) || !/syncDesktopMouseButtonToMain\(\)/.test(html) || !/data-displays-mouse-button/.test(html) || !/applyDesktopMouseButtonDefault\(daOpts,\s*currentDesktopMouseButton\(\)\)/.test(html) || !/envInfo\.desktopMouseButton/.test(html) || !/displaysMouseClickCountTitle/.test(html) || !/set-mouse-click-count/.test(html) || !/desktopMouseClickCount/.test(html) || !/function\s+normalizeDesktopMouseClickCountPreference\s*\(/.test(html) || !/function\s+applyDesktopMouseClickCountDefault\s*\(/.test(html) || !/function\s+currentDesktopMouseClickCount\s*\(/.test(html) || !/function\s+syncDesktopMouseClickCountToMain\s*\(/.test(html) || !/setDesktopMouseClickCount/.test(html) || !/syncDesktopMouseClickCountToMain\(\)/.test(html) || !/data-displays-mouse-click-count/.test(html) || !/applyDesktopMouseClickCountDefault\(daOpts,\s*currentDesktopMouseClickCount\(\)\)/.test(html) || !/envInfo\.desktopMouseClickCount/.test(html) || !/displaysMouseScrollAmountTitle/.test(html) || !/set-mouse-scroll-amount/.test(html) || !/desktopMouseScrollAmount/.test(html) || !/function\s+normalizeDesktopMouseScrollAmountPreference\s*\(/.test(html) || !/function\s+applyDesktopMouseScrollAmountDefault\s*\(/.test(html) || !/function\s+currentDesktopMouseScrollAmount\s*\(/.test(html) || !/function\s+syncDesktopMouseScrollAmountToMain\s*\(/.test(html) || !/setDesktopMouseScrollAmount/.test(html) || !/syncDesktopMouseScrollAmountToMain\(\)/.test(html) || !/displaysMouseDragStepsTitle/.test(html) || !/set-mouse-drag-steps/.test(html) || !/desktopMouseDragSteps/.test(html) || !/function\s+normalizeDesktopMouseDragStepsPreference\s*\(/.test(html) || !/function\s+applyDesktopMouseDragStepsDefault\s*\(/.test(html) || !/function\s+currentDesktopMouseDragSteps\s*\(/.test(html) || !/function\s+syncDesktopMouseDragStepsToMain\s*\(/.test(html) || !/setDesktopMouseDragSteps/.test(html) || !/syncDesktopMouseDragStepsToMain\(\)/.test(html) || !/data-displays-mouse-drag-steps/.test(html) || !/applyDesktopMouseDragStepsDefault\(daOpts,\s*currentDesktopMouseDragSteps\(\)\)/.test(html) || !/envInfo\.desktopMouseDragSteps/.test(html) || !/displaysTypeTextDelayTitle/.test(html) || !/set-type-text-delay/.test(html) || !/desktopTypeTextDelay/.test(html) || !/function\s+normalizeDesktopTypeTextDelayPreference\s*\(/.test(html) || !/function\s+applyDesktopTypeTextDelayDefault\s*\(/.test(html) || !/function\s+currentDesktopTypeTextDelay\s*\(/.test(html) || !/function\s+syncDesktopTypeTextDelayToMain\s*\(/.test(html) || !/function\s+syncDesktopHotkeyHoldToMain\s*\(/.test(html) || !/function\s+applyDesktopHotkeyHoldDefault\s*\(/.test(html) || !/set-hotkey-hold/.test(html) || !/data-displays-hotkey-hold/.test(html) || !/displaysHotkeyHoldTitle/.test(html) || !/desktopHotkeyHoldMs/.test(html) || !/setDesktopTypeTextDelay/.test(html) || !/syncDesktopTypeTextDelayToMain\(\)/.test(html) || !/data-displays-type-text-delay/.test(html) || !/applyDesktopTypeTextDelayDefault\(daOpts,\s*currentDesktopTypeTextDelay\(\)\)/.test(html) || !/envInfo\.desktopTypeTextDelay/.test(html) || !/data-displays-mouse-scroll-amount/.test(html) || !/applyDesktopMouseScrollAmountDefault\(daOpts,\s*currentDesktopMouseScrollAmount\(\)\)/.test(html) || !/envInfo\.desktopMouseScrollAmount/.test(html) || !/rot90/.test(html) || !/internal:true/.test(html) || !/da\.internal/.test(html) || !/da\.rotation/.test(html) || !/displaysHotkeyTimesTitle/.test(html) || !/set-hotkey-times/.test(html) || !/data-displays-hotkey-times/.test(html) || !/data-hotkey-times-chips/.test(html) || !/function\s+normalizeDesktopHotkeyTimesPreference\s*\(/.test(html) || !/function\s+applyDesktopHotkeyTimesDefault\s*\(/.test(html) || !/function\s+currentDesktopHotkeyTimes\s*\(/.test(html) || !/function\s+syncDesktopHotkeyTimesToMain\s*\(/.test(html) || !/setDesktopHotkeyTimes/.test(html) || !/syncDesktopHotkeyTimesToMain\(\)/.test(html) || !/applyDesktopHotkeyTimesDefault\(daOpts,\s*currentDesktopHotkeyTimes\(\)\)/.test(html) || !/envInfo\.desktopHotkeyTimes/.test(html) || !/times=/.test(html) || !/displaysHotkeyTimesGapTitle/.test(html) || !/set-hotkey-times-gap/.test(html) || !/data-displays-hotkey-times-gap/.test(html) || !/data-hotkey-times-gap-chips/.test(html) || !/function\s+normalizeDesktopHotkeyTimesGapPreference\s*\(/.test(html) || !/function\s+applyDesktopHotkeyTimesGapDefault\s*\(/.test(html) || !/function\s+currentDesktopHotkeyTimesGap\s*\(/.test(html) || !/function\s+syncDesktopHotkeyTimesGapToMain\s*\(/.test(html) || !/setDesktopHotkeyTimesGap/.test(html) || !/syncDesktopHotkeyTimesGapToMain\(\)/.test(html)   || !/applyDesktopHotkeyTimesGapDefault\(daOpts,\s*currentDesktopHotkeyTimesGap\(\)\)/.test(html) || !/envInfo\.desktopHotkeyTimesGapMs/.test(html) || !/displaysHotkeySequenceStepGapTitle/.test(html) || !/set-hotkey-sequence-step-gap/.test(html) || !/data-displays-hotkey-sequence-step-gap/.test(html) || !/data-hotkey-sequence-step-gap-chips/.test(html) || !/function\s+normalizeDesktopHotkeySequenceStepGapPreference\s*\(/.test(html) || !/function\s+applyDesktopHotkeySequenceStepGapDefault\s*\(/.test(html) || !/function\s+currentDesktopHotkeySequenceStepGap\s*\(/.test(html) || !/function\s+syncDesktopHotkeySequenceStepGapToMain\s*\(/.test(html) || !/setDesktopHotkeySequenceStepGap/.test(html) || !/syncDesktopHotkeySequenceStepGapToMain\(\)/.test(html) || !/applyDesktopHotkeySequenceStepGapDefault\(daOpts,\s*currentDesktopHotkeySequenceStepGap\(\)\)/.test(html) || !/envInfo\.desktopHotkeySequenceStepGapMs/.test(html) || !/gap=/.test(html) || !/chord sequences:/.test(html) || !/chord-then-type:/.test(html) || !/stepGap/.test(html) || !/seq=/.test(html) || !/stepGap=/.test(html)) {
  console.error("MISSING Settings active-displays chips / refresh-displays / displayName / scaleFactor / workArea / clampRegion + screenClamp + mouseButton + mouseClickCount + mouseScrollAmount / mouseDragSteps / typeTextDelay / hotkeyHold / hotkeyTimes / hotkeySequence Settings default + main sync wiring in ORACLE.html");
  failed += 1;
}
if (!/MACOS_ACCESSIBILITY_DENIED/.test(html) || !/cmd\+s/.test(html) || /mouse\/keyboard still Windows-only today/.test(html)) {
  console.error("MISSING updated macOS mouse/keyboard agent/UI copy in ORACLE.html");
  failed += 1;
}
if (!/clickAx/.test(html) || !/listAx/.test(html) || !/focusAx/.test(html) || !/setValueAx/.test(html) || !/toggleAx/.test(html) || !/selectAx/.test(html) || !/menuAx/.test(html) || !/AX_NOT_FOUND/.test(html) || !/AX_SET_VALUE_FAILED/.test(html) || !/AX_TOGGLE_FAILED/.test(html) || !/AX_MENU_NOT_FOUND/.test(html) || !/BAD_AX_VALUE/.test(html) || !/role\+title/.test(html) || !/nested menu path/.test(html) || !/menuPath|submenus/.test(html) || !/pathLabel/.test(html) || !/Windows UIA \+ macOS AX/.test(html) || !/clickAx\/listAx\/focusAx\/setValueAx\/toggleAx\/selectAx\/menuAx on Windows \(UIA\)/.test(html) || !/Windows UIA ValuePattern/.test(html) || !/Windows UIA TogglePattern/.test(html) || !/Windows UIA SelectionItem/.test(html) || !/Windows UIA ExpandCollapse/.test(html) || !/a\.action === "menuAx"/.test(html) || !/typeof da\.path === "string"/.test(html) || !/match=contains\|exact\|startsWith\|endsWith/.test(html) || !/named:true/.test(html) || !/enabledOnly/.test(html) || !/visibleOnly/.test(html) || !/role\/title optional to browse/.test(html) || !/da\.query/.test(html) || !/da\.named/.test(html) || !/da\.enabled === true/.test(html) || !/da\.visible === true/.test(html) || !/match=/.test(html)) {
  console.error("MISSING clickAx/listAx/focusAx/setValueAx/toggleAx/selectAx/menuAx agent prompt / AX failure copy in ORACLE.html");
  failed += 1;
}
if (!/desktopAction CANCELED/.test(html) || !/desktopAction TIMEOUT/.test(html)) {
  console.error("MISSING desktopAction CANCELED/TIMEOUT agent lines in ORACLE.html");
  failed += 1;
}
if (!/spectacle/.test(html) || !/scrot/.test(html)) {
  console.error("MISSING spectacle/scrot screenshot hints in ORACLE.html");
  failed += 1;
}
if (!/flameshot/.test(html) || !/\bmaim\b/.test(html)) {
  console.error("MISSING flameshot/maim screenshot hints in ORACLE.html");
  failed += 1;
}
if (!/function\s+abortProviderRequest\s*\(/.test(html) || !/function\s+beginProviderRequest\s*\(/.test(html)) {
  console.error("MISSING provider abort helpers in ORACLE.html");
  failed += 1;
}
if (!/signal:\s*providerSignal\s*\(\s*\)/.test(html)) {
  console.error("MISSING fetch signal wiring in ORACLE.html streams");
  failed += 1;
}
if (!/shotMacosHint/.test(html) || !/MACOS_SCREEN_CAPTURE/.test(html) || !/screencapture/.test(html)) {
  console.error("MISSING macOS screencapture / shotMacosHint hints in ORACLE.html");
  failed += 1;
}
if (!/open-screenshot-settings/.test(html) || !/openScreenshotSettings/.test(html) || !/shotOpenSettings/.test(html) || !/function\s+openScreenshotSettingsPane\s*\(/.test(html)) {
  console.error("MISSING Settings Screen Recording deep-link UI in ORACLE.html");
  failed += 1;
}
if (!/open-accessibility-settings/.test(html) || !/openAccessibilitySettings/.test(html) || !/accessOpenSettings/.test(html) || !/function\s+openAccessibilitySettingsPane\s*\(/.test(html)) {
  console.error("MISSING Settings Accessibility deep-link UI in ORACLE.html");
  failed += 1;
}
if (!/refresh-wayland-stack/.test(html) || !/function\s+refreshWaylandCaptureStack\s*\(/.test(html) || !/shotWaylandStackTitle/.test(html) || !/waylandCapture/.test(html)) {
  console.error("MISSING Wayland portal/PipeWire stack Settings UI in ORACLE.html");
  failed += 1;
}
if (!/refresh-ydotool-stack/.test(html) || !/function\s+refreshYdotoolStack\s*\(/.test(html) || !/accessYdotoolStackTitle/.test(html) || !/accessYdotoolSystemdFailed/.test(html) || !/ydotoolStack/.test(html) || !/data-ydotool-chip/.test(html) || !/data-ydotool-systemd-failed/.test(html) || !/last-exit/.test(html) || !/journalText/.test(html) || !/restart-ydotoold/.test(html) || !/enable-ydotoold/.test(html) || !/function\s+restartYdotooldDaemon\s*\(/.test(html) || !/function\s+enableYdotooldDaemon\s*\(/.test(html) || !/accessYdotoolRestart/.test(html) || !/accessYdotoolEnable/.test(html) || !/accessYdotoolSocketWait/.test(html) || !/data-ydotool-socket-wait/.test(html) || !/data-field=\"ydotoolSocketWaitMs\"/.test(html) || !/function\s+normalizeYdotoolSocketWaitBudgetMs\s*\(/.test(html) || !/function\s+formatYdotoolSocketWaitBudgetLabel\s*\(/.test(html) || !/function\s+currentYdotoolSocketWaitBudgetMs\s*\(/.test(html) || !/ydotoolwaitval/.test(html) || !/accessYdotoolSocketWaitInterval/.test(html) || !/data-ydotool-socket-wait-interval/.test(html) || !/data-field=\"ydotoolSocketWaitIntervalMs\"/.test(html) || !/function\s+normalizeYdotoolSocketWaitIntervalMs\s*\(/.test(html) || !/function\s+formatYdotoolSocketWaitIntervalLabel\s*\(/.test(html) || !/function\s+currentYdotoolSocketWaitIntervalMs\s*\(/.test(html) || !/ydotoolwaitintervalval/.test(html) || !/intervalMs:\s*currentYdotoolSocketWaitIntervalMs/.test(html) || !/pollIntervalMs:\s*currentYdotoolSocketWaitIntervalMs/.test(html) || !/accessYdotoolSocketWaitAttempts/.test(html) || !/data-ydotool-socket-wait-attempts/.test(html) || !/data-field=\"ydotoolSocketWaitMaxAttempts\"/.test(html) || !/function\s+normalizeYdotoolSocketWaitMaxAttempts\s*\(/.test(html) || !/function\s+formatYdotoolSocketWaitMaxAttemptsLabel\s*\(/.test(html) || !/function\s+currentYdotoolSocketWaitMaxAttempts\s*\(/.test(html) || !/ydotoolwaitattemptsval/.test(html) || !/maxAttempts:\s*currentYdotoolSocketWaitMaxAttempts/.test(html) || !/socketWaitMaxAttempts:\s*currentYdotoolSocketWaitMaxAttempts/.test(html) || !/restartYdotoold/.test(html) || !/enableYdotoold/.test(html) || !/canRestartYdotoold/.test(html) || !/canEnableYdotoold/.test(html) || !/socketWait/.test(html) || !/timeoutMs:\s*currentYdotoolSocketWaitBudgetMs/.test(html) || !/socketWaitMs:\s*currentYdotoolSocketWaitBudgetMs/.test(html) || !/da\.socketWait\s*&&\s*da\.socketWait\.summary/.test(html) || !/a\.action\s*===\s*"restartYdotoold"/.test(html) || !/appendYdotoolSocketWaitMaxAttemptsNote/.test(desktopHelpers) || !/maxAttemptsExplicit/.test(desktopHelpers) || !/function\s+currentYdotoolSocketWaitPreference\s*\(/.test(html) || !/function\s+syncDesktopYdotoolSocketWaitToMain\s*\(/.test(html) || !/setDesktopYdotoolSocketWait/.test(html) || !/syncDesktopYdotoolSocketWaitToMain\(\)/.test(html) || !/envInfo\.ydotoolSocketWaitMs/.test(html) || !/Synced to main for agent \+ MCP/.test(html) || !/Sincronizado al main para agente \+ MCP/.test(html)) {
  console.error("MISSING ydotool/uinput stack Settings UI / restart / enable / socket-wait budget+interval+maxAttempts / preference sync / agent OK socketWait in ORACLE.html");
  failed += 1;
}
if (!/function\s+formatScreenshotError\s*\(/.test(html) || !/shotWaylandHint/.test(html)) {
  console.error("MISSING screenshot Wayland UX helpers in ORACLE.html");
  failed += 1;
}
if (!/function\s+describeScreenshotFailureToast\s*\(/.test(html) || !/function\s+resolveScreenshotWaylandStackNote\s*\(/.test(html) || !/shotStackPrefix/.test(html) || !/screenshot stack:/.test(html)) {
  console.error("MISSING screenshot portal-stack toast helpers in ORACLE.html");
  failed += 1;
}
if (!/function\s+shouldOfferWaylandPortalRecheck\s*\(/.test(html) || !/function\s+nextShotFailOffer\s*\(/.test(html) || !/function\s+workspaceShotStatusHTML\s*\(/.test(html) || !/workspace-shot-status/.test(html) || !/shotFailOffer/.test(html)) {
  console.error("MISSING workspace Wayland portal recheck status-line affordance in ORACLE.html");
  failed += 1;
}
if (!/function\s+refreshShotFailOfferFromEnv\s*\(/.test(html) || !/function\s+describeWorkspaceShotFailActions\s*\(/.test(html)) {
  console.error("MISSING shot-fail offer refresh helpers in ORACLE.html");
  failed += 1;
}
if (!/function\s+resolveWorkspaceStatusUpdate\s*\(/.test(html) || !/function\s+nextWorkspaceShotFailOffer\s*\(/.test(html) || !/function\s+setWorkspaceStatus\s*\(/.test(html)) {
  console.error("MISSING setWorkspaceStatus / resolveWorkspaceStatusUpdate helpers in ORACLE.html");
  failed += 1;
}
if (!/function\s+resolveWorkspaceStatusUpdate\s*\(/.test(desktopHelpers) || !/function\s+nextWorkspaceShotFailOffer\s*\(/.test(desktopHelpers)) {
  console.error("MISSING resolveWorkspaceStatusUpdate helpers in lib/desktop-helpers.js");
  failed += 1;
}
// Unrelated workspace status writes must go through setWorkspaceStatus (clears sticky offer).
if (!/setWorkspaceStatus\s*\(\s*"Archivo abierto"\s*\)/.test(html) || !/setWorkspaceStatus\s*\(\s*toastInfo\.toast\s*,\s*\{\s*shotFailOffer:/.test(html)) {
  console.error("MISSING setWorkspaceStatus wiring for workspace / shot-fail status in ORACLE.html");
  failed += 1;
}
if (!/function\s+formatGitSyncResult\s*\(/.test(html) || !/\bgitFetch\b/.test(html)) {
  console.error("MISSING gitFetch / formatGitSyncResult wiring in ORACLE.html");
  failed += 1;
}
if (!/function\s+formatGitCommitResult\s*\(/.test(html) || !/stagedOnly/.test(html)) {
  console.error("MISSING formatGitCommitResult / stagedOnly wiring in ORACLE.html");
  failed += 1;
}
if (!/git-sync-chip/.test(html) || !/runWorkspaceGitSync/.test(html) || !/data-act=\"git-fetch\"/.test(html)) {
  console.error("MISSING workspace git sync chip / fetch-pull UI in ORACLE.html");
  failed += 1;
}
if (!/function\s+resolvePreferredModel\s*\(/.test(html) || !/MODELO LOCAL PREFERIDO/.test(html) || !/function\s+displayModelLabel\s*\(/.test(html)) {
  console.error("MISSING preferred local-model helpers in ORACLE.html");
  failed += 1;
}
if (!/function\s+nextPreferredAfterProbe\s*\(/.test(html) || !/localPreferredMissing/.test(html) || !/ollamaPreferredMissing/.test(html)) {
  console.error("MISSING soft preferred-model probe retention in ORACLE.html");
  failed += 1;
}
if (!/PREFERRED_MISSING_MAX_STREAK/.test(html) || !/ollamaPreferredMissStreak/.test(html) || !/localPreferredMissingStreakHint/.test(html) || !/localPreferredExpiredHint/.test(html) || !/function\s+preferredMissingHintText\s*\(/.test(html)) {
  console.error("MISSING preferred-missing soft-expire streak UX in ORACLE.html");
  failed += 1;
}
if (!/function\s+runWorkspaceGitCommit\s*\(/.test(html) || !/data-act=\"git-commit-all\"/.test(html) || !/data-act=\"git-commit-staged\"/.test(html)) {
  console.error("MISSING workspace git commit message UI in ORACLE.html");
  failed += 1;
}
if (!/data-act=\"toggle-commit-amend\"/.test(html) || !/commitAmend/.test(html) || !/function\s+gitStatusCounts\s*\(/.test(html)) {
  console.error("MISSING workspace amend / staged-count UI in ORACLE.html");
  failed += 1;
}
if (!/Cancelado · provider\/exec\/web\/mcp abortados/.test(html)) {
  console.error("MISSING Stop abort status messaging in ORACLE.html");
  failed += 1;
}
if (!/agentAbortSticky/.test(html) || !/function\s+displayAgentStatus\s*\(/.test(html) || !/function\s+clearAgentAbortSticky\s*\(/.test(html) || !/Stop sticky:/.test(html)) {
  console.error("MISSING sticky abort status helpers in ORACLE.html");
  failed += 1;
}
const localModelHelpers = fs.readFileSync(path.join(root, "lib", "local-model.js"), "utf8");
if (!/function\s+resolvePreferredModel\s*\(/.test(localModelHelpers) || !/function\s+nextPreferredAfterCardSelect\s*\(/.test(localModelHelpers) || !/function\s+nextPreferredAfterProbe\s*\(/.test(localModelHelpers) || !/PREFERRED_MISSING_MAX_STREAK/.test(localModelHelpers) || !/function\s+describePreferredMissingState\s*\(/.test(localModelHelpers)) {
  console.error("MISSING helpers in lib/local-model.js");
  failed += 1;
}
if (!/summarizeGitSyncResult/.test(main) || !/lib\/git-helpers\.js/.test(main)) {
  console.error("MISSING summarizeGitSyncResult / lib/git-helpers.js wiring in main.js");
  failed += 1;
}
if (!/resolveGitCommitPlan/.test(main) || !/summarizeGitCommitResult/.test(main) || !/emptyStagedCommitResult/.test(main)) {
  console.error("MISSING staged-only git commit helpers wiring in main.js");
  failed += 1;
}
if (!/emptyAmendNoopResult/.test(main) || !/summarizePorcelainFiles/.test(main) || !/commit --amend/.test(main)) {
  console.error("MISSING git amend / porcelain count wiring in main.js");
  failed += 1;
}
if (!/assessAmendSafety/.test(main) || !/emptyAmendPublishedResult/.test(main) || !/parseBranchStatusLine/.test(main) || !/forceAmend/.test(main)) {
  console.error("MISSING amend safety (AMEND_PUBLISHED / forceAmend) wiring in main.js");
  failed += 1;
}
const gitHelpers = fs.readFileSync(path.join(root, "lib", "git-helpers.js"), "utf8");
if (!/assessAmendSafety/.test(gitHelpers) || !/parseBranchStatusLine/.test(gitHelpers) || !/emptyAmendPublishedResult/.test(gitHelpers)) {
  console.error("MISSING amend safety helpers in lib/git-helpers.js");
  failed += 1;
}
if (!/function\s+assessAmendSafetyUi\s*\(/.test(html) || !/data-act=\"toggle-commit-force-amend\"/.test(html) || !/AMEND_PUBLISHED/.test(html) || !/commitForceAmend/.test(html)) {
  console.error("MISSING amend safety UI in ORACLE.html");
  failed += 1;
}
if (!/function\s+formatAmendSafetyChip\s*\(/.test(html) || !/function\s+amendSafetyChipFromStatus\s*\(/.test(html) || !/git-amend-chip/.test(html)) {
  console.error("MISSING amendSafety chip UI in ORACLE.html");
  failed += 1;
}
if (!/function\s+formatGitStatusResult\s*\(/.test(html) || !/summarizeGitStatus/.test(main) || !/function\s+runGitStatus\s*\(/.test(main)) {
  console.error("MISSING formatGitStatusResult / summarizeGitStatus / runGitStatus wiring");
  failed += 1;
}
if (!/amendSafety/.test(gitHelpers) || !/function\s+summarizeGitStatus\s*\(/.test(gitHelpers)) {
  console.error("MISSING summarizeGitStatus helper in lib/git-helpers.js");
  failed += 1;
}
if (!/function\s+formatAmendSafetyChip\s*\(/.test(gitHelpers)) {
  console.error("MISSING formatAmendSafetyChip helper in lib/git-helpers.js");
  failed += 1;
}
if (!/resolveGitStashPlan/.test(main) || !/summarizeGitStashResult/.test(main) || !/function\s+runGitStash\s*\(/.test(main) || !/buildGitStashArgs/.test(main)) {
  console.error("MISSING git stash helpers wiring in main.js");
  failed += 1;
}
if (!/stash push/.test(gitHelpers) || !/function\s+buildGitStashArgs\s*\(/.test(gitHelpers)) {
  console.error("MISSING buildGitStashArgs / stash push args in lib/git-helpers.js");
  failed += 1;
}
if (!/git_fetch/.test(main)) {
  console.error("MISSING git_fetch MCP builtin in main.js");
  failed += 1;
}
if (!/git_stash/.test(main)) {
  console.error("MISSING git_stash MCP builtin in main.js");
  failed += 1;
}
const mcpServer = fs.readFileSync(path.join(root, "mcp", "oracle-mcp-server.mjs"), "utf8");
if (!/oracle_git_commit/.test(mcpServer) || !/amend/.test(mcpServer) || !/forceAmend/.test(mcpServer)) {
  console.error("MISSING oracle_git_commit amend/forceAmend support in mcp/oracle-mcp-server.mjs");
  failed += 1;
}
if (!/oracle_git_stash/.test(mcpServer)) {
  console.error("MISSING oracle_git_stash in mcp/oracle-mcp-server.mjs");
  failed += 1;
}
if (!/function\s+formatGitStashResult\s*\(/.test(html) || !/\bgitStash\b/.test(html) || !/data-act=\"git-stash-push\"/.test(html) || !/runWorkspaceGitStash/.test(html)) {
  console.error("MISSING gitStash / workspace stash UI in ORACLE.html");
  failed += 1;
}
if (!/data-act=\"git-stash-show\"/.test(html) || !/toggle-stash-keep-index/.test(html) || !/gitStashPreview/.test(html)) {
  console.error("MISSING workspace stash show preview / keepIndex UI in ORACLE.html");
  failed += 1;
}
if (!/data-act=\"git-stash-drop\"/.test(html) || !/data-field=\"workspace.stashMessage\"/.test(html)) {
  console.error("MISSING workspace stash drop / stashMessage field in ORACLE.html");
  failed += 1;
}
if (!/data-act=\"git-stash-branch\"/.test(html) || !/data-act=\"git-stash-rename\"/.test(html) || !/data-field=\"workspace.stashBranchName\"/.test(html)) {
  console.error("MISSING workspace stash branch/rename UI in ORACLE.html");
  failed += 1;
}
if (!/toggle-stash-restore-index/.test(html) || !/stashRestoreIndex/.test(html) || !/restoreIndex/.test(html)) {
  console.error("MISSING workspace stash apply/pop --index (restoreIndex) UI in ORACLE.html");
  failed += 1;
}
if (!/buildGitStashArgs/.test(main) || !/stashRefAfterStore/.test(main) || !/stash store/.test(main) || !/stash branch/.test(gitHelpers)) {
  console.error("MISSING stash branch/rename helpers wiring in main.js / git-helpers");
  failed += 1;
}
if (!/emptyStashPlanErrorResult/.test(main) || !/function\s+emptyStashPlanErrorResult\s*\(/.test(gitHelpers)) {
  console.error("MISSING emptyStashPlanErrorResult wiring in main.js / git-helpers");
  failed += 1;
}
if (!/function\s+formatGitStashResult\s*\(/.test(gitHelpers) || !/function\s+simulateAgentGitStashDryRun\s*\(/.test(gitHelpers) || !/function\s+describeGitStashCommandPlan\s*\(/.test(gitHelpers)) {
  console.error("MISSING agent stash dry-run / formatGitStashResult helpers in lib/git-helpers.js");
  failed += 1;
}
if (!/Mirror of lib\/git-helpers formatGitStashResult/.test(html)) {
  console.error("MISSING formatGitStashResult mirror comment in ORACLE.html");
  failed += 1;
}
if (!/confirm\([\s\S]{0,120}Drop[\s\S]{0,80}permanently/.test(html)) {
  console.error("MISSING stash drop confirm() in ORACLE.html");
  failed += 1;
}
if (!/data-act=\"toggle-amend-chip\"/.test(html)) {
  console.error("MISSING clickable amendSafety chip in ORACLE.html");
  failed += 1;
}
if (!/truncateStashDiff/.test(main)) {
  console.error("MISSING truncateStashDiff usage in main.js stash show");
  failed += 1;
}

const webHelpersPath = path.join(root, "lib", "web-helpers.js");
if (!fs.existsSync(webHelpersPath)) {
  console.error("MISSING lib/web-helpers.js");
  failed += 1;
} else {
  const webHelpers = fs.readFileSync(webHelpersPath, "utf8");
  if (!/function\s+stripHtml\s*\(/.test(webHelpers) || !/function\s+parseDdgHtmlResults\s*\(/.test(webHelpers) || !/function\s+mapNpmSearchResults\s*\(/.test(webHelpers) || !/function\s+resolveMediaSaveSource\s*\(/.test(webHelpers) || !/function\s+createCancellableTimedFetchText\s*\(/.test(webHelpers) || !/function\s+createCancellableTimedFetchJson\s*\(/.test(webHelpers) || !/function\s+createCancellableTimedFetchBinary\s*\(/.test(webHelpers) || !/function\s+createCancellableTimedFetchHttp\s*\(/.test(webHelpers) || !/function\s+summarizeApiSearchFailure\s*\(/.test(webHelpers) || !/function\s+summarizeMediaFetchFailure\s*\(/.test(webHelpers) || !/function\s+summarizeHttpRequestFailure\s*\(/.test(webHelpers) || !/function\s+buildHttpRequestInit\s*\(/.test(webHelpers) || !/function\s+runWebSearchCascade\s*\(/.test(webHelpers)) {
    console.error("MISSING core helpers in lib/web-helpers.js");
    failed += 1;
  }
}
if (!/lib\/web-helpers\.js/.test(main) || !/parseDdgHtmlResults/.test(main) || !/mapGithubSearchResults/.test(main) || !/mapNpmSearchResults/.test(main) || !/resolveMediaSaveSource/.test(main) || !/requireHttpUrl/.test(main) || !/createCancellableTimedFetchText/.test(main) || !/createCancellableTimedFetchJson/.test(main) || !/createCancellableTimedFetchBinary/.test(main) || !/createCancellableTimedFetchHttp/.test(main) || !/summarizeApiSearchFailure/.test(main) || !/summarizeMediaFetchFailure/.test(main) || !/summarizeHttpRequestFailure/.test(main) || !/buildHttpRequestInit/.test(main) || !/runWebSearchCascade/.test(main) || !/webAbortRegistry/.test(main) || !/cancelAllWebFetches/.test(main) || !/fetchTextCancellableTimed/.test(main) || !/fetchJsonCancellableTimed/.test(main) || !/fetchBinaryCancellableTimed/.test(main) || !/fetchHttpCancellableTimed/.test(main) || !/runHttpRequest/.test(main) || !/downloadUrlToWorkspace/.test(main) || !/WEB_API_TIMEOUT_MS/.test(main) || !/WEB_MEDIA_TIMEOUT_MS/.test(main) || !/WEB_HTTP_TIMEOUT_MS/.test(main)) {
  console.error("MISSING lib/web-helpers.js wiring in main.js");
  failed += 1;
}
if (!/requireHttpUrl/.test(main) || !/summarizeWebFetchSuccess/.test(main) || !/classifyMediaContentType/.test(main)) {
  console.error("MISSING web fetch / media helper usage in main.js");
  failed += 1;
}
if (!/provider\/exec\/web(?:\/mcp)? abortados/.test(html) || !/webSearch CANCELED/.test(html) || !/fetchUrl CANCELED/.test(html) || !/downloadFile CANCELED/.test(html) || !/httpRequest CANCELED/.test(html) || !/web fetch aborted/.test(html)) {
  console.error("MISSING web cancel/timeout UX in ORACLE.html");
  failed += 1;
}
if (!/function\s+buildUnzipCommand\s*\(/.test(desktopHelpers) || !/function\s+summarizeUnzipResult\s*\(/.test(desktopHelpers) || !/function\s+clampUnzipTimeoutMs\s*\(/.test(desktopHelpers) || !/UNZIP_TIMEOUT_MS/.test(desktopHelpers)) {
  console.error("MISSING unzip cancel/timeout helpers in lib/desktop-helpers.js");
  failed += 1;
}
if (!/function\s+runUnzip\s*\(/.test(main) || !/buildUnzipCommand/.test(main) || !/summarizeUnzipResult/.test(main) || !/clampUnzipTimeoutMs/.test(main) || !/UNZIP_TIMEOUT_MS/.test(main)) {
  console.error("MISSING runUnzip / unzip helper wiring in main.js");
  failed += 1;
}
if (!/async function runUnzip[\s\S]*trackedExec/.test(main) || !/tool === "unzip"[\s\S]*runUnzip/.test(main) || !/workspace:unzip[\s\S]*runUnzip/.test(main)) {
  console.error("MISSING shared runUnzip via trackedExec for IPC + MCP unzip in main.js");
  failed += 1;
}
if (!/unzip CANCELED/.test(html) || !/unzip TIMEOUT/.test(html) || !/Stop\/cancelExec aborta con CANCELED\|TIMEOUT via trackedExec/.test(html)) {
  console.error("MISSING unzip CANCELED/TIMEOUT agent UX in ORACLE.html");
  failed += 1;
}
if (!/provider\/exec\/web\/mcp abortados/.test(html) || !/mcpTool CANCELED/.test(html) || !/mcp tool aborted/.test(html)) {
  console.error("MISSING MCP cancel/timeout UX in ORACLE.html");
  failed += 1;
}

const mcpHelpersPath = path.join(root, "lib", "mcp-helpers.js");
if (!fs.existsSync(mcpHelpersPath)) {
  console.error("MISSING lib/mcp-helpers.js");
  failed += 1;
} else {
  const mcpHelpers = fs.readFileSync(mcpHelpersPath, "utf8");
  if (!/function\s+createCancellableTimedMcpCall\s*\(/.test(mcpHelpers) || !/function\s+summarizeMcpCallFailure\s*\(/.test(mcpHelpers) || !/function\s+summarizeMcpListToolsFailure\s*\(/.test(mcpHelpers) || !/function\s+withMcpTimeout\s*\(/.test(mcpHelpers) || !/function\s+forceCloseMcpTransport\s*\(/.test(mcpHelpers) || !/function\s+getMcpTransportChild\s*\(/.test(mcpHelpers) || !/function\s+killMcpChild\s*\(/.test(mcpHelpers) || !/function\s+supportsMcpProcessGroupKill\s*\(/.test(mcpHelpers) || !/function\s+supportsMcpTreeKill\s*\(/.test(mcpHelpers) || !/function\s+buildMcpTreeKillArgs\s*\(/.test(mcpHelpers) || !/function\s+runMcpTreeKill\s*\(/.test(mcpHelpers) || !/function\s+markMcpChildTreeKill\s*\(/.test(mcpHelpers) || !/function\s+stdioSpawnOptionsForProcessGroup\s*\(/.test(mcpHelpers) || !/MCP_TOOL_TIMEOUT_MS/.test(mcpHelpers) || !/MCP_LIST_TIMEOUT_MS/.test(mcpHelpers) || !/MCP_STDIO_KILL_GRACE_MS/.test(mcpHelpers)) {
    console.error("MISSING core helpers in lib/mcp-helpers.js");
    failed += 1;
  }
}
if (!/lib\/mcp-helpers\.js/.test(main) || !/mcpAbortRegistry/.test(main) || !/cancelAllMcpCalls/.test(main) || !/runMcpCallCancellableTimed/.test(main) || !/runMcpListCancellableTimed/.test(main) || !/createCancellableTimedMcpCall/.test(main) || !/summarizeMcpCallFailure/.test(main) || !/summarizeMcpListToolsFailure/.test(main) || !/MCP_TOOL_TIMEOUT_MS/.test(main) || !/MCP_LIST_TIMEOUT_MS/.test(main)) {
  console.error("MISSING lib/mcp-helpers.js wiring in main.js");
  failed += 1;
}
if (!/runTimed:\s*runMcpCallCancellableTimed/.test(main)) {
  console.error("MISSING runTimed MCP cancel wiring in main.js invokeMcpTool");
  failed += 1;
}
if (!/runMcpListCancellableTimed/.test(main) || !/summarizeMcpListToolsFailure/.test(main)) {
  console.error("MISSING runTimed MCP listTools cancel wiring in main.js mcp:listTools");
  failed += 1;
}
if (!/mcpListTools CANCELED/.test(html)) {
  console.error("MISSING agent mcpListTools CANCELED handling in ORACLE.html");
  failed += 1;
}
const mcpClient = fs.readFileSync(path.join(root, "mcp", "client-manager.js"), "utf8");
if (!/withMcpTimeout/.test(mcpClient) || !/forceCloseMcpTransport/.test(mcpClient) || !/pendingTransports/.test(mcpClient) || !/disconnect\s*\(/.test(mcpClient) || !/opts\.runTimed/.test(mcpClient) || !/_safeDisconnect/.test(mcpClient) || !/_forceClosePending/.test(mcpClient) || !/listAllTools/.test(mcpClient)) {
  console.error("MISSING cancellable/timeout support in mcp/client-manager.js");
  failed += 1;
}
// callExternal must race connect + callTool together (not connect outside runTimed)
if (!/async callExternal\s*\(/.test(mcpClient) || !/connect \+ callTool/.test(mcpClient)) {
  console.error("MISSING callExternal connect+callTool race docs in mcp/client-manager.js");
  failed += 1;
}
if (!/const invoke = async function \(\) \{\s*const \{ client \} = await this\.getClient/.test(mcpClient.replace(/\n/g, " "))) {
  console.error("MISSING callExternal connect-inside-runTimed wiring in mcp/client-manager.js");
  failed += 1;
}
if (!/isMcpCanceledError\(e\) \|\| isMcpTimeoutError\(e\)[\s\S]*?_safeDisconnect\(parsed\.server\)/.test(mcpClient)) {
  console.error("MISSING callExternal _safeDisconnect on cancel/timeout in mcp/client-manager.js");
  failed += 1;
}
// pending transport must be registered before connect await so Stop can kill stdio child
if (!/pendingTransports\.set\(serverName,\s*transport\)/.test(mcpClient) || !/_forceClosePending/.test(mcpClient)) {
  console.error("MISSING pendingTransports force-close wiring in mcp/client-manager.js");
  failed += 1;
}
if (!/forceCloseMcpTransport\(entry\.transport\)/.test(mcpClient)) {
  console.error("MISSING forceCloseMcpTransport in disconnect() in mcp/client-manager.js");
  failed += 1;
}
if (!/patchStdioTransportProcessGroup/.test(mcpClient) || !/stdioSpawnOptionsForProcessGroup/.test(mcpClient) || !/markMcpChildProcessGroup/.test(mcpClient) || !/detached/.test(mcpClient)) {
  console.error("MISSING stdio process-group (detached) patch in mcp/client-manager.js");
  failed += 1;
}
if (!/supportsMcpTreeKill/.test(mcpClient) || !/markMcpChildTreeKill/.test(mcpClient) || !/taskkill/i.test(mcpClient)) {
  console.error("MISSING Windows stdio taskkill /T tree-kill patch in mcp/client-manager.js");
  failed += 1;
}
if (!/mcp connect aborted/.test(html) || !/connect\+callTool/.test(html)) {
  console.error("MISSING agent connect+callTool cancel copy in ORACLE.html");
  failed += 1;
}
if (!/stdio child|force-close|force close|kill stdio/i.test(html)) {
  console.error("MISSING agent MCP stdio force-close cancel copy in ORACLE.html");
  failed += 1;
}
if (!/process.group|process-group|process group|grandchildren|negative PID|kill\(-pid/i.test(html)) {
  console.error("MISSING agent MCP stdio process-group kill copy in ORACLE.html");
  failed += 1;
}
if (!/taskkill\s*\/T|tree-kill|tree kill/i.test(html)) {
  console.error("MISSING agent MCP Windows taskkill /T tree-kill copy in ORACLE.html");
  failed += 1;
}

if (failed) {
  console.error("preload API check FAILED (" + failed + ")");
  process.exit(1);
}
console.log("preload API OK (" + requiredApis.length + " surfaces)");
