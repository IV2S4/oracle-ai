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
| Git status / diff / commit / log / branch / fetch / pull / stash | Working (pull ff-only; stash for dirty worktrees; amend blocks published tips; no push) |
| Agent gitStatus summary | Includes ahead/behind/upstream + `amend: OK\|AMEND_PUBLISHED` line |
| Workspace git panel | Branch list + ahead/behind · Fetch/Pull + Stash/Pop/Apply/**Drop (confirm)**/List + **stash message field** + clickable stash show preview + keep-index toggle + staged counts + commit/amend/force-amend + sync chips + clickable amendSafety chip |
| Preferred Ollama/LM model | Persists across model-card presets + soft probe retention; **soft-expires after 3 consecutive missing probes** |
| Agent cancel mid-run (`cancelExec` + Stop button) | Working (sticky abort status until next successful generation) |
| Provider chat/stream abort (Stop cancels in-flight LLM calls) | Working (registry + cancellable fetch in `lib/provider-helpers.js`) |
| Exec timeouts report `timedOut` / exit 124 (not fake success) | Working |
| Web search / fetch / media download | Working |
| GitHub / npm search helpers | Working |
| Gmail + Calendar (OAuth) | Working (needs Google client id) |
| Local models (Ollama, LM Studio, Groq, OpenRouter, Pollinations) | Working |
| Settings Models tab: key badges + local provider readiness | Working (preferred-missing streak/expire + live relative last-check / last-error age + retry countdown + **soft health-chip refresh / 30s soft re-probe**) |
| MCP client manager + bridge + install configs | Working (`oracle_git_commit` + `oracle_git_stash`; status shares IPC path) |
| Automations tick + cloud sync (Supabase) | Working |
| Desktop openPath / openUrl / wait | Cross-platform |
| Desktop screenshot | Electron `desktopCapturer` (+ Windows PowerShell; Linux `grim` / `gnome-screenshot` / `spectacle` / `flameshot` / ImageMagick `import` / `scrot` / `maim`; **macOS `screencapture` CLI fallback**) |
| Desktop mouse/keyboard | Windows-only (clear error elsewhere) |
| `runCode` python | Uses `python3` on Linux/macOS, `python` on Windows |
| Smoke tests | `npm run check` (HTML JS + preload API + git + desktop + local-model + **provider-helpers**) |

## Done this run (v2.9.38)
- macOS screenshot CLI fallback via built-in `screencapture -x -t png` when Electron `desktopCapturer` fails / returns blank.
- Pure helpers: `macosScreenshotHint`, `buildMacosScreenshotArgs` in `lib/desktop-helpers.js`; `enrichScreenshotError` adds `MACOS_SCREEN_CAPTURE` on darwin.
- Main wiring: `resolveMacosScreenshotBin` (PATH + `/usr/sbin/screencapture`), `captureScreenshotMacosCli`, `shouldTryMacosScreenshotFallback` in `captureScreenshotWithFallback`.
- UI/agent: `shotMacosHint` (en/es), `formatScreenshotError` + agent VISION prompt for Screen Recording permission guidance; `system:envInfo.screenshotHint` on darwin.
- Extended `npm run check:desktop` + preload assertions; version → 2.9.38.

## Next priorities
1. Optional stash rename / apply+index / branch-from-stash helpers if demand appears.
2. Extract more pure helpers from remaining `main.js` IPC paths (web/media) when next touching them.
3. Linux Wayland screenshot permission guidance polish (portal UX).
4. Optional macOS permission deep-link / TCC guidance surface in Settings.
