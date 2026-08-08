# ORACLE AI — Automation Progress

Desktop Electron app (Neural Command Deck): agent, web, Gmail/Calendar, skills, local tools.

Source synced from the installed ORACLE app lineage (v2.9.x). Keep improving this existing codebase — do not rebuild from scratch.

## Rules
- Never commit API keys or `oracle-local-keys.js` (use the example file).
- Prefer incremental upgrades: stability, UX, agent tools, sync, performance.
- After each run, update this file and leave the app runnable (`npm install` / `npm start`).

## Feature map (current)
| Area | Status |
|------|--------|
| Electron shell + static UI server (`ORACLE.html`) | Working |
| Workspace FS tools (list/search/read/write/patch/grep/exec) | Working |
| Project detect / build / test / parseErrors | Working |
| Git status / diff / commit / log / branch / fetch / pull / stash | Working (pull ff-only; stash push/pop/apply/drop/**branch**/**rename**; apply/pop **--index**; amend blocks published tips; no push) |
| Agent gitStatus summary | Includes ahead/behind/upstream + `amend: OK\|AMEND_PUBLISHED` line |
| Agent gitStash branch/rename lines | Dry-run shapes covered by `simulateAgentGitStashDryRun` + `formatGitStashResult` (lib + HTML mirror) |
| Workspace git panel | Branch list + ahead/behind · Fetch/Pull + Stash/Pop/Apply/**Drop (confirm)**/**Branch**/**Rename**/List + **stash message + branch-from-stash fields** + clickable stash show preview + keep-index + **Apply/Pop --index** toggles + staged counts + commit/amend/force-amend + sync chips + clickable amendSafety chip |
| Preferred Ollama/LM model | Persists across model-card presets + soft probe retention; **soft-expires after 3 consecutive missing probes** |
| Agent cancel mid-run (`cancelExec` + Stop button) | Working (sticky abort status until next successful generation; **also aborts in-flight web + GitHub/npm + media/download + generic httpRequest + unzip + external MCP connect+callTool + MCP connect+listTools**) |
| Provider chat/stream abort (Stop cancels in-flight LLM calls) | Working (registry + cancellable fetch in `lib/provider-helpers.js`) |
| Web search / fetch cancel + per-engine timeout | Working (`createCancellableTimedFetchText` + `runWebSearchCascade`; Stop via `webAbortRegistry`) |
| GitHub / npm API cancel + timeout | Working (`createCancellableTimedFetchJson` + `summarizeApiSearchFailure`; 12s default; same `webAbortRegistry`) |
| Media / download cancel + timeout | Working (`createCancellableTimedFetchBinary` + `summarizeMediaFetchFailure`; 45s default / 120s max; same `webAbortRegistry`) |
| Generic `httpRequest` / MCP `http_request` cancel + timeout | Working (`createCancellableTimedFetchHttp` + `summarizeHttpRequestFailure`; 30s default / 120s max; same `webAbortRegistry`) |
| Workspace `unzip` / MCP `unzip` cancel + timeout | Working (shared `runUnzip` via `trackedExec`; `buildUnzipCommand` + `summarizeUnzipResult`; 120s default / 300s max; Stop via `cancelExec`) |
| External MCP `callTool` cancel + timeout | Working (`createCancellableTimedMcpCall` + `summarizeMcpCallFailure`; 60s default / 180s max; `mcpAbortRegistry`; **connect + callTool under one race**; `_safeDisconnect` **force-closes pending stdio child** on cancel/timeout) |
| External MCP `listTools` cancel + timeout | Working (`runMcpListCancellableTimed` + `summarizeMcpListToolsFailure`; 8s default; same `mcpAbortRegistry`; cancel aborts listing + **stdio kill**; per-server timeout stubs + continues) |
| MCP stdio child force-close | Working (`forceCloseMcpTransport` / `pendingTransports`: SIGTERM → 500ms grace → SIGKILL; no wait for full connect timeout) |
| MCP stdio process-group kill | Working (Unix/macOS `detached` spawn + `process.kill(-pid)` via `killMcpChild`; reaps grandchildren in the same group) |
| MCP stdio Windows tree-kill | Working (`taskkill /T` soft + `/T /F` on SIGKILL escalate via `runMcpTreeKill` / `markMcpChildTreeKill`; methods `*-tk`) |
| Exec timeouts report `timedOut` / exit 124 (not fake success) | Working |
| Web search / fetch / media download | Working (**pure helpers** in `lib/web-helpers.js`: stripHtml, DDG/Bing parse, media save source, GitHub/npm mappers, **timed/cancellable text + JSON + binary + generic HTTP fetch**) |
| GitHub / npm search helpers | Working (shared mappers + timed/cancellable JSON; agent reports CANCELED\|TIMEOUT) |
| Gmail + Calendar (OAuth) | Working (needs Google client id) |
| Local models (Ollama, LM Studio, Groq, OpenRouter, Pollinations) | Working |
| Settings Models tab: key badges + local provider readiness | Working (preferred-missing streak/expire + live relative last-check / last-error age + retry countdown + **soft health-chip refresh / 30s soft re-probe**) |
| Settings General: screenshot permission guidance | Working (**macOS Screen Recording deep-link**; **Wayland portal/PipeWire stack chips + recheck**) |
| Settings General: Accessibility / UI guidance | Working (**macOS Accessibility TCC deep-link**; **Linux desktop UI** via `linux-desktop-ui` — xdotool + **wtype/ydotool** incl. **ydotool mouse** + **ydotoolStack chips** for socket/**systemd --user** (failed → last-exit + journal)/uinput/input-group + **Enable ydotoold** + **Restart ydotoold** + **socket-wait budget + poll-interval + max-attempts sliders**) |
| Settings General: Active displays | Working (**name + resolution + scaleFactor + workArea inset chips**; detail summary; Recheck displays; from `envInfo.screenBounds` / `screenWorkArea`; **persisted mouse clampRegion default** chips: full bounds vs work area; **synced to main** via `desktop:setMouseClampRegion` → live `envInfo.desktopMouseClampRegion` for MCP/IPC; **persisted screenClamp default** chips: clamp / reject / off; **synced to main** via `desktop:setMouseScreenClamp` → live `envInfo.desktopMouseScreenClamp` for MCP/IPC) |
| ydotool / uinput readiness probe | Working (`envInfo.ydotoolStack` — client, ydotoold/socket, **systemd --user unit** + **last-exit/journal on failed**, `/dev/uinput` RW, `input` group; Settings recheck) |
| ydotoold systemd restart | Working (`desktopAction restartYdotoold` + Settings button; Full Access + **confirm:true**; `systemctl --user restart` whitelisted units; **post-restart socket wait/retry** then re-probes stack) |
| ydotoold systemd enable --now | Working (`desktopAction enableYdotoold` + Settings button when inactive/not-enabled; Full Access + **confirm:true**; `systemctl --user enable --now` whitelisted units; **post-enable socket wait/retry** then re-probes stack) |
| ydotoold socket wait after daemon change | Working (`waitForYdotoolSocketReady` / `probeYdotoolStackAfterDaemonChange`; default ~4s / 250ms polls; Stop cancels wait; `socketWait` on restart/enable results) |
| ydotoold socket-wait budget (Settings) | Working (persisted `ydotoolSocketWaitMs` 0–15s slider; **synced to main** via `desktop:setYdotoolSocketWait` → live `envInfo.ydotoolSocketWaitMs` for MCP/IPC when `timeoutMs`/`socketWaitMs` omitted; Restart/Enable + agent; 0 = skip wait; factory `envInfo.ydotoolSocketWaitDefaultMs` / `MaxMs`; **non-default overrides appear in socketWait.summary as `; budget Ns`**) |
| ydotoold socket-wait poll interval (Settings) | Working (persisted `ydotoolSocketWaitIntervalMs` 50–2000ms slider; **synced to main** with budget/maxAttempts → live `envInfo.ydotoolSocketWaitIntervalMs` when interval aliases omitted; Restart/Enable + agent; `envInfo.ydotoolSocketWaitInterval*Ms`; **non-default overrides appear in socketWait.summary as `; poll Nms`**) |
| ydotoold socket-wait max attempts (Settings) | Working (persisted `ydotoolSocketWaitMaxAttempts` 0–40 slider; **synced to main** → live `envInfo.ydotoolSocketWaitMaxAttempts` when maxAttempts omitted; 0 = auto from budget÷interval; Restart/Enable + agent; `envInfo.ydotoolSocketWaitAttempts*` + `ydotoolSocketWaitSummary`; **explicit caps appear in socketWait.summary + agent OK / restart-enable Socket: hints**) |
| MCP client manager + bridge + install configs | Working (`oracle_git_commit` + `oracle_git_stash` branch/rename/restoreIndex; status shares IPC path; web_search/web_fetch use timed cascade; download_file + **http_request** + **unzip** share cancellable paths; **desktop_action** mouse/keyboard/scroll/**drag** on Windows/macOS/**Linux xdotool + Wayland wtype/ydotool (ydotool mouse+scroll+drag)** + **restartYdotoold** + **enableYdotoold**; **external callTool + listTools timed/cancellable with connect inside race + aggressive stdio kill + Unix process-group + Windows taskkill /T tree-kill**) |
| Automations tick + cloud sync (Supabase) | Working |
| Desktop openPath / openUrl / wait | Cross-platform (`openUrl` allows http(s) + macOS Screen Recording **and Accessibility** privacy URLs only) |
| Desktop openScreenshotSettings | macOS → System Settings Privacy → Screen Recording |
| Desktop openAccessibilitySettings | macOS → System Settings Privacy → Accessibility |
| Desktop screenshot | Electron `desktopCapturer` (+ Windows PowerShell; Linux `grim` / `gnome-screenshot` / `spectacle` / `flameshot` / ImageMagick `import` / `scrot` / `maim`; **macOS `screencapture` CLI fallback**) |
| Wayland capture stack probe | Detects `xdg-desktop-portal` + backends (gnome/kde/wlr/hyprland/gtk) + PipeWire socket/CLI; exposed via `envInfo.waylandCapture` |
| Screenshot failure toast | Workspace status + agent lines include **portal/PipeWire stack note** (embedded Stack: / live `waylandCapture` / summary) |
| Workspace Wayland fail actions | After Wayland screenshot failure, status line offers **Recheck portal / PipeWire** + **Capture screen** retry; **cleared when unrelated workspace status overwrites** via `setWorkspaceStatus` |
| Desktop mouse/keyboard | **Windows + macOS + Linux** (Linux: **xdotool** on X11/XWayland for mouse+keyboard; **wtype** then **ydotool** for `typeText`/`hotkey` on pure Wayland; **ydotool** absolute `mousemove` + click/scroll/drag for `moveMouse`/`click`/`scroll`/`drag` when DISPLAY/xdotool absent; **click button left|right|middle + clicks 1–3**; aliases `doubleClick` / `rightClick` / `middleClick`; **`scroll`** with dy/dx or direction up|down|left|right + amount; **`drag`/`dragTo`** from→to (or dx,dy) + button + optional steps; **multi-monitor virtual desktop** coords (may be negative; default clamp to `envInfo.screenBounds`; `screenClamp:reject` → `OUT_OF_SCREEN`; `screenClamp:off` disables; **Settings persisted default** `desktopMouseScreenClamp` (`clamp`\|`reject`\|`off`) applied when agent/MCP/IPC omit screenClamp (explicit wins; live `envInfo.desktopMouseScreenClamp` synced to main; factory `envInfo.desktopMouseScreenClampDefault`)); **`clampRegion:"workArea"` / `useWorkArea:true`** clamps/offsets to usable workArea excluding taskbar/dock (`envInfo.screenWorkArea` + per-display `workArea`; agent OK tags `workArea`); **Settings persisted default** `desktopMouseClampRegion` (`bounds`\|`workArea`) applied when agent/MCP/IPC omit clampRegion (explicit wins; live `envInfo.desktopMouseClampRegion` synced to main; factory `envInfo.desktopMouseClampRegionDefault`); **per-display targeting** via `displayId`/`displayIndex`/`display:"primary"`/**displayName**/label (coords relative to that monitor origin, or workArea origin when requested; `coordSpace:"absolute"` skips offset; clamp/reject scoped to selected display; `UNKNOWN_DISPLAY`); **display label + scaleFactor + work inset** in `envInfo.screenBounds.displays` + Settings chips; agent OK appends `@2x` when DPR ≠ 1; codes `XDOTOOL_MISSING` / `WTYPE_MISSING` / `YDOTOOL_MISSING` / `LINUX_KB_MISSING` / `LINUX_UI_NO_DISPLAY` / `BAD_MOUSE_BUTTON` / `BAD_MOUSE_SCROLL` / `BAD_MOUSE_DRAG` / `OUT_OF_SCREEN` / `UNKNOWN_DISPLAY`; macOS Accessibility TCC; AX/UIA targeting still Windows+macOS only) |
| Desktop AX / UIA targeting | **macOS AX + Windows UIA:** `clickAx` / `listAx` / `focusAx` / `setValueAx` / `toggleAx` / `selectAx` / `menuAx` (nested MenuBar path; Windows ExpandCollapse + macOS System Events). Role+title targeting; optional process/index/match. |
| `runCode` python | Uses `python3` on Linux/macOS, `python` on Windows |
| Smoke tests | `npm run check` (HTML JS + preload API + git incl. **stash branch/rename agent dry-run** + desktop incl. **unzip cancel/timeout** + **macOS mouse/keyboard + AX + Windows UIA + Linux xdotool/wtype/ydotool mouse+keyboard helpers** + **mouse button/clicks + doubleClick/rightClick/middleClick** + **scroll dy/dx/direction** + **drag/dragTo from→to + button/steps** + **multi-monitor screenBounds clamp/reject/off** + **per-display displayId/index origin offset** + **display name + scaleFactor + Settings chips** + **workArea clampRegion / usable bounds targeting** + **persisted Settings clampRegion default helpers** + **main-process clampRegion sync / summarizeDesktopMouseClampRegionPreference** + **persisted Settings screenClamp default helpers** + **main-process screenClamp sync / summarizeDesktopMouseScreenClampPreference** + **ydotoolStack summarize/probe + systemd --user unit + last-exit/journal + restart + enable-now + socket wait/retry + configurable budget + poll-interval + max-attempts helpers** + **explicit budget + poll-interval + maxAttempts summary notes** + **main-process ydotool socket-wait preference sync / summarizeYdotoolSocketWaitPreference** + local-model + provider-helpers + web-helpers + **mcp-helpers** callTool + **listTools** + **connect-inside-callTool race** + **stdio force-close** + **process-group kill** + **Windows taskkill /T tree-kill**) |

## Done this run (v2.9.92)
- **Settings + main-process sync of ydotool socket-wait prefs for MCP/IPC**: Settings → Accessibility sliders (budget / poll interval / max attempts) persist and push to main via `desktop:setYdotoolSocketWait` / `getDesktopYdotoolSocketWait` (preload).
- Pure helpers: `hasExplicitYdotoolSocketWaitBudget|Interval|MaxAttempts`, `normalizeYdotoolSocketWaitPreference`, `formatYdotoolSocketWaitPreferenceLabel`, `applyYdotoolSocketWaitDefaults`, `summarizeYdotoolSocketWaitPreference`.
- `restartYdotooldSystemdUnit` / `enableYdotooldSystemdUnit` / `probeYdotoolStackAfterDaemonChange` apply `applyYdotoolSocketWaitDefaults(opts, ydotoolSocketWaitPreference)` so MCP `desktop_action` and IPC share Settings defaults when timeout/interval/maxAttempts aliases are omitted (explicit opts still win).
- `envInfo.ydotoolSocketWaitMs` / `IntervalMs` / `MaxAttempts` expose live synced prefs; factory defaults remain; `envInfo.ydotoolSocketWaitSummary` is a one-line label.
- HTML sync on load + slider change; agent prompt + MCP copy updated; unit + preload asserts; version → 2.9.92.

## Next priorities
1. Keep stash/git dry-run helpers in sync if new stash actions are added.
2. Surface `setWorkspaceStatus` for any remaining agent-driven workspace status toasts if added later.
3. Optional ydotoold disable helper is out of scope unless a user explicitly asks.
4. Optional rotation / internal-display flags on display chips if needed for exotic layouts.
5. Optional sync of any remaining renderer-only desktop prefs through the same main-process preference channel.
