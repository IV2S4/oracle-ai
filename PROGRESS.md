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
| Workspace git panel | Branch list + Fetch/Pull + sync error chips |
| Agent cancel mid-run (`cancelExec` + Stop button) | Working |
| Provider chat/stream abort (Stop cancels in-flight LLM calls) | Working |
| Exec timeouts report `timedOut` / exit 124 (not fake success) | Working |
| Web search / fetch / media download | Working |
| GitHub / npm search helpers | Working |
| Gmail + Calendar (OAuth) | Working (needs Google client id) |
| Local models (Ollama, LM Studio, Groq, OpenRouter, Pollinations) | Working |
| Settings Models tab: key badges + local provider readiness | Working |
| MCP client manager + bridge + install configs | Working (`oracle_git_commit` exposed) |
| Automations tick + cloud sync (Supabase) | Working |
| Desktop openPath / openUrl / wait | Cross-platform |
| Desktop screenshot | Electron `desktopCapturer` (+ Windows PowerShell fallback); Wayland permission guidance |
| Desktop mouse/keyboard | Windows-only (clear error elsewhere) |
| `runCode` python | Uses `python3` on Linux/macOS, `python` on Windows |
| Smoke tests | `npm run check` (HTML JS + preload API + git helpers + desktop helpers unit tests) |

## Done this run (v2.9.21)
- Staged-only git commits: `stagedOnly` / `addAll:false` / optional `paths` via `lib/git-helpers.js` (`resolveGitCommitPlan`, `summarizeGitCommitResult`, `NO_STAGED` / `NOTHING_TO_COMMIT` / `NO_IDENT`).
- Shared `runGitCommit` for IPC + MCP bridge (MCP no longer always force `add -A`).
- Exposed `oracle_git_commit` on `mcp/oracle-mcp-server.mjs`.
- Workspace panel: local branch list, Fetch / Pull ff-only buttons, `git-sync-chip` for last sync result (also set from agent gitFetch/gitPull).
- Agent prompts + `formatGitCommitResult` wired; unit tests extended; version → 2.9.21.

## Next priorities
1. Persist preferred Ollama/LM model across model-card presets more explicitly in agent prompts.
2. Optional PipeWire/`grim` Linux screenshot fallback when Electron capture stays blank on Wayland.
3. Extract more pure helpers from `main.js` (e.g. provider cancel/fetch) as unit-tested libs when touching those paths.
4. Optional commit message field in workspace panel (UI-side staged commit helper).
5. Surface provider abort status more clearly in the terminal strip during Stop.
