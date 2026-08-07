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
| Smoke tests | `npm run check` (HTML JS + preload API + git helpers unit tests) |

## Done this run (v2.9.19)
- Extracted pure `lib/git-helpers.js` (`sanitizeGitRef`, `classifyGitSyncFailure`, `summarizeGitSyncResult`).
- `gitPull` (IPC + MCP builtin) now returns typed `error` + actionable `hint` for NON_FF / CONFLICT / DIRTY_WORKTREE / AUTH / NETWORK / NO_UPSTREAM / BAD_REF / TIMEOUT / CANCELED.
- Added `gitFetch` (`git fetch --prune`, optional remote/branch/`all`) across preload, agent actions, MCP builtin, and bridge tools.
- Agent UI formats sync results via `formatGitSyncResult`; git skill prompts prefer fetch-then-ff-only-pull and never force merge/push.
- Added `npm run check:git` unit smoke tests; wired into `npm run check`.
- Bumped app/bridge/`envInfo` version to 2.9.19.

## Next priorities
1. Expand unit tests for `summarizeExecError` / `detectDisplayServer` (more pure helpers out of `main.js`).
2. Persist preferred Ollama/LM model across model-card presets more explicitly in agent prompts.
3. Optional staged-only git commit / richer branch UI in the workspace panel.
4. Optional PipeWire/`grim` Linux screenshot fallback when Electron capture stays blank on Wayland.
5. Surface git sync error chips in the workspace panel (not only agent terminal).
