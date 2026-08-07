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
| Provider chat/stream abort (Stop cancels in-flight LLM calls) | Working (terminal/banner show abort status) |
| Exec timeouts report `timedOut` / exit 124 (not fake success) | Working |
| Web search / fetch / media download | Working |
| GitHub / npm search helpers | Working |
| Gmail + Calendar (OAuth) | Working (needs Google client id) |
| Local models (Ollama, LM Studio, Groq, OpenRouter, Pollinations) | Working |
| Settings Models tab: key badges + local provider readiness | Working (preferred-missing streak hint + expire note) |
| MCP client manager + bridge + install configs | Working (`oracle_git_commit` + `oracle_git_stash`; status shares IPC path) |
| Automations tick + cloud sync (Supabase) | Working |
| Desktop openPath / openUrl / wait | Cross-platform |
| Desktop screenshot | Electron `desktopCapturer` (+ Windows PowerShell; Linux `grim` / `gnome-screenshot` / `spectacle` / ImageMagick `import` / `scrot` fallback) |
| Desktop mouse/keyboard | Windows-only (clear error elsewhere) |
| `runCode` python | Uses `python3` on Linux/macOS, `python` on Windows |
| Smoke tests | `npm run check` (HTML JS + preload API + git + desktop + local-model helpers) |

## Done this run (v2.9.33)
- Soft-expire preferred-missing after `PREFERRED_MISSING_MAX_STREAK` (3) consecutive non-empty probes that omit the preferred Ollama/LM model.
- Empty model lists freeze the miss streak (mid-reload / offline list) instead of clearing preference.
- Settings amber notes show streak progress (`n/max`) and an expire note when preference is cleared to an installed model.
- Pure helpers + unit tests in `lib/local-model.js` / `scripts/check-local-model.js`; mirrored in `ORACLE.html`.
- Version → 2.9.33.

## Next priorities
1. Extract more pure helpers from `main.js` (e.g. provider cancel/fetch) as unit-tested libs when touching those paths.
2. Optional `maim` / `flameshot` CLI candidates only if still needed on niche distros.
3. Optional stash rename / apply+index / branch-from-stash helpers if demand appears.
4. Lightweight provider readiness polish (last-error age / retry countdown) if settings still feel noisy.
