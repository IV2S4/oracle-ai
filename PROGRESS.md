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
| Git status / diff / commit / log / branch / fetch / pull | Working (pull ff-only; typed sync errors; no push) |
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
| Smoke tests | `npm run check` (HTML JS + preload API + git helpers + desktop helpers unit tests) |

## Done this run (v2.9.20)
- Extracted pure `lib/desktop-helpers.js`: `summarizeExecError`, `detectDisplayServer`, `waylandScreenshotHint`, `enrichScreenshotError`, `bitmapBufferLooksBlank`, `thumbnailLooksBlank`.
- `main.js` now requires those helpers (same behavior; timeouts still map null/`ETIMEDOUT` → exit 124 + `timedOut`).
- Added `npm run check:desktop` unit smoke tests (timeout edge cases, Wayland/X11 detection, blank bitmap heuristic).
- Wired desktop helpers into `npm run check`; bumped app/bridge/`envInfo` version to 2.9.20.

## Next priorities
1. Persist preferred Ollama/LM model across model-card presets more explicitly in agent prompts.
2. Optional staged-only git commit / richer branch UI in the workspace panel.
3. Optional PipeWire/`grim` Linux screenshot fallback when Electron capture stays blank on Wayland.
4. Surface git sync error chips in the workspace panel (not only agent terminal).
5. Extract more pure helpers from `main.js` (e.g. provider cancel/fetch) as unit-tested libs when touching those paths.
