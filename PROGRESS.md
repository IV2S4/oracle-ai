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
| Git status / diff / commit / log / branch / pull | Working (no push; pull is ff-only + Full Access) |
| Web search / fetch / media download | Working |
| GitHub / npm search helpers | Working |
| Gmail + Calendar (OAuth) | Working (needs Google client id) |
| Local models (Ollama, LM Studio, Groq, OpenRouter, Pollinations) | Working |
| MCP client manager + bridge + install configs | Working |
| Automations tick + cloud sync (Supabase) | Working |
| Desktop openPath / openUrl / wait | Cross-platform |
| Desktop screenshot | Cross-platform via Electron `desktopCapturer` (Windows PowerShell fallback) |
| Desktop mouse/keyboard | Windows-only (clear error elsewhere) |
| `runCode` python | Uses `python3` on Linux/macOS, `python` on Windows |
| Agent tool timeouts | Per-action UI timeouts + clearer timeout errors |
| Smoke tests | `npm run check` = HTML syntax + preload/agent API assert |

## Done this run (v2.9.15)
- Agent git helpers: `gitLog`, `gitBranch` (list/checkout/create), `gitPull` (`--ff-only`, Full Access).
- Wired new git actions into preload, agent prompts, skill "Git workflow local", and `executeOracleActions`.
- Per-action timeouts in the agent loop (`agentActionTimeoutMs` + `withTimeout`) so long tools surface clear timeout errors; stop breaks between actions more reliably.
- `gitExec` reports `timedOut` and clearer exit codes.
- Smoke test `scripts/check-preload-api.js`; `npm run check` now runs HTML syntax + API surface asserts.

## Next priorities
1. Hard-cancel in-flight IPC/exec (main-process abort of child processes), not only between actions.
2. Improve settings UX for local keys + provider status (Ollama/LM Studio readiness).
3. Linux Wayland screenshot edge cases / optional permission guidance.
4. Optional staged-only git commit / richer branch UI in the workspace panel.
5. Provider failover polish when active model is offline.
