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
| Git status / diff / commit / log / branch / fetch / pull | Working (pull ff-only; typed sync errors; staged-only commit; no push) |
| Workspace git panel | Branch list + Fetch/Pull + commit message (all/staged) + sync chips |
| Preferred Ollama/LM model | Persists across model-card presets; shown in UI + agent prompts |
| Agent cancel mid-run (`cancelExec` + Stop button) | Working |
| Provider chat/stream abort (Stop cancels in-flight LLM calls) | Working (terminal/banner show abort status) |
| Exec timeouts report `timedOut` / exit 124 (not fake success) | Working |
| Web search / fetch / media download | Working |
| GitHub / npm search helpers | Working |
| Gmail + Calendar (OAuth) | Working (needs Google client id) |
| Local models (Ollama, LM Studio, Groq, OpenRouter, Pollinations) | Working |
| Settings Models tab: key badges + local provider readiness | Working |
| MCP client manager + bridge + install configs | Working (`oracle_git_commit` exposed) |
| Automations tick + cloud sync (Supabase) | Working |
| Desktop openPath / openUrl / wait | Cross-platform |
| Desktop screenshot | Electron `desktopCapturer` (+ Windows PowerShell; Linux `grim` / `gnome-screenshot` / ImageMagick `import` fallback) |
| Desktop mouse/keyboard | Windows-only (clear error elsewhere) |
| `runCode` python | Uses `python3` on Linux/macOS, `python` on Windows |
| Smoke tests | `npm run check` (HTML JS + preload API + git + desktop + local-model helpers) |

## Done this run (v2.9.23)
- Linux screenshot fallback when Electron capture is blank/denied: try `grim` (Wayland), then `gnome-screenshot`, then ImageMagick `import`.
- Pure helpers in `lib/desktop-helpers.js`: `pickLinuxScreenshotCli`, `buildLinuxScreenshotArgs`, `pngFileLooksCaptureWorthy`; unit tests in `check:desktop`.
- Shared path still `captureScreenshotWithFallback` (IPC + MCP); UI/agent hints mention installing `grim`.
- Fixed missing `waylandScreenshotHint` import used by `system:envInfo`.
- Version → 2.9.23.

## Next priorities
1. Soften probe reset when a preferred local model is temporarily missing from the installed list.
2. Optional commit amend / show staged file count in workspace panel.
3. Keep abort status sticky in the terminal dock until the next successful generation.
4. Extract more pure helpers from `main.js` (e.g. provider cancel/fetch) as unit-tested libs when touching those paths.
5. Optional `spectacle` / `scrot` CLI candidates if present on more distros.
