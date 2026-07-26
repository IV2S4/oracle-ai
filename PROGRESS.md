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
| Exec timeouts report `timedOut` / exit 124 (not fake success) | Working |
| Web search / fetch / media download | Working |
| GitHub / npm search helpers | Working |
| Gmail + Calendar (OAuth) | Working (needs Google client id) |
| Local models (Ollama, LM Studio, Groq, OpenRouter, Pollinations) | Working |
| Settings Models tab: key badges + local provider readiness | Working |
| MCP client manager + bridge + install configs | Working |
| Automations tick + cloud sync (Supabase) | Working |
| Desktop openPath / openUrl / wait | Cross-platform |
| Desktop screenshot | Cross-platform via Electron `desktopCapturer` (Windows PowerShell fallback) |
| Desktop mouse/keyboard | Windows-only (clear error elsewhere) |
| `runCode` python | Uses `python3` on Linux/macOS, `python` on Windows |
| Smoke tests | `npm run check` (HTML JS syntax + preload API surface) |

## Done this run (v2.9.16)
- Models settings UX: key presence badges (empty / set / from file), `oracle-local-keys.js` load status, OpenRouter + Pollinations in health grid.
- Local provider readiness cards for Ollama / LM Studio with error + actionable hint; probing state on Detect.
- Status IPC uses 4s timeouts and returns `hint` for offline/timeout/404 cases.
- Debounced re-probe when local base URLs change; optional model selects when servers report models.
- Bundled keys also seed Anthropic; example file documents `google`.
- Bumped app/bridge/fallback version to 2.9.16.

## Next priorities
1. Provider chat cancel/abort (stream abort) to match tool cancel.
2. Linux Wayland screenshot edge cases / optional permission guidance.
3. Harden gitPull conflict messaging + optional fetch-only helper.
4. Lightweight unit tests for `summarizeExecError` / git ref sanitizer without Electron.
5. Persist preferred Ollama/LM model across model-card presets more explicitly in agent prompts.
