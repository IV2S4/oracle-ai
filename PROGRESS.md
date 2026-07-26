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
| Desktop screenshot | Cross-platform via Electron `desktopCapturer` (Windows PowerShell fallback) |
| Desktop mouse/keyboard | Windows-only (clear error elsewhere) |
| `runCode` python | Uses `python3` on Linux/macOS, `python` on Windows |
| Smoke tests | `npm run check` (HTML JS syntax + preload API surface) |

## Done this run (v2.9.17)
- Stop now aborts in-flight provider chat/stream requests (Claude/OpenAI/Gemini SSE + non-stream fetches).
- Main-process `provider:cancelChat` + tracked AbortControllers for Ollama/LM Studio/Groq/OpenRouter/Pollinations IPC chats.
- `cancelExec` also aborts provider chats so one Stop path clears tools + LLM calls.
- Cancel errors skip provider failover / retry and show a calm "Generacion cancelada." message (no false connection failure).
- Puter calls race against the shared abort signal.
- Smoke checks assert cancelChat IPC + renderer abort helpers.
- Bumped app/bridge/fallback version to 2.9.17.

## Next priorities
1. Linux Wayland screenshot edge cases / optional permission guidance.
2. Harden gitPull conflict messaging + optional fetch-only helper.
3. Lightweight unit tests for `summarizeExecError` / git ref sanitizer without Electron.
4. Persist preferred Ollama/LM model across model-card presets more explicitly in agent prompts.
5. Optional staged-only git commit / richer branch UI in the workspace panel.
