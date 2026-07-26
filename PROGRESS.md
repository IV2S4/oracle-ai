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
| Git status / diff / commit / log / branch / pull | Working (pull is ff-only; no push) |
| Agent cancel mid-run (`cancelExec` + Stop button) | Working |
| Provider chat/stream abort (Stop cancels in-flight LLM calls) | Working |
| Exec timeouts report `timedOut` / exit 124 (not fake success) | Working |
| Web search / fetch / media download | Working |
| GitHub / npm search helpers | Working |
| Gmail + Calendar (OAuth) | Working (needs Google client id) |
| Local models (Ollama, LM Studio, Groq, OpenRouter, Pollinations) | Working |
| Settings Models tab: key badges + local provider readiness | Working |
| MCP client manager + bridge + install configs | Working |
| Automations tick + cloud sync (Supabase) | Working |
| Desktop openPath / openUrl / wait | Cross-platform |
| Desktop screenshot | Electron `desktopCapturer` (+ Windows PowerShell fallback); Wayland permission guidance |
| Desktop mouse/keyboard | Windows-only (clear error elsewhere) |
| `runCode` python | Uses `python3` on Linux/macOS, `python` on Windows |
| Smoke tests | `npm run check` (HTML JS syntax + preload API surface) |

## Done this run (v2.9.18)
- Detect Linux display server (`XDG_SESSION_TYPE` / `WAYLAND_DISPLAY` / `DISPLAY`) via `detectDisplayServer`.
- Screenshot failures on Wayland return actionable `WAYLAND_SCREEN_CAPTURE` guidance (portal permission, xdg-desktop-portal, X11 / `ELECTRON_OZONE_PLATFORM_HINT=x11`, PipeWire).
- Reject blank/black `desktopCapturer` thumbnails as `BLANK_SCREEN_THUMBNAIL` (common when Wayland share was denied).
- MCP builtin `screenshot` now uses the same `captureScreenshotWithFallback` path as the IPC tool (no longer PowerShell-only).
- `envInfo` (IPC + MCP) reports `displayServer` / `wayland` / `x11` and a Wayland screenshot hint.
- UI + agent follow-ups surface localized Wayland capture hints; smoke checks cover the new helpers.
- Bumped app/bridge/fallback version to 2.9.18.

## Next priorities
1. Harden gitPull conflict messaging + optional fetch-only helper (`gitFetch`).
2. Lightweight unit tests for `summarizeExecError` / git ref sanitizer / `detectDisplayServer` without Electron.
3. Persist preferred Ollama/LM model across model-card presets more explicitly in agent prompts.
4. Optional staged-only git commit / richer branch UI in the workspace panel.
5. Optional PipeWire/`grim` Linux screenshot fallback when Electron capture stays blank on Wayland.
