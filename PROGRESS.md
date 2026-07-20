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
| Git status / diff / commit | Working (no push/pull/log yet) |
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

## Done this run (v2.9.14)
- Cross-platform screenshots via Electron `desktopCapturer` (PowerShell fallback on Windows).
- Non-Windows desktop UI actions return an explicit `DESKTOP_UI_UNSUPPORTED` error instead of a silent PowerShell failure.
- Agent UI reports `desktopAction` failures correctly (`ok: false`).
- `runCode` python picks `python3` on non-Windows (with `python` fallback).
- Added `README.md`, `npm start` / `npm run check`, and Electron as a devDependency.
- Documented feature map for future automation runs.

## Next priorities
1. Harden agent tool reliability (timeouts, clearer errors, cancel/abort mid-run).
2. Add git log / branch / pull helpers for the agent (still no push without user ask).
3. Improve settings UX for local keys + provider status (Ollama/LM Studio readiness).
4. Linux Wayland screenshot edge cases / optional permission guidance.
5. Lightweight smoke tests beyond `npm run check` (preload API surface assert).
