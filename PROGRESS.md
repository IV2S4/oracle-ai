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
| Git status / diff / commit / log / branch / fetch / pull / stash | Working (pull ff-only; stash for dirty worktrees; no push) |
| Workspace git panel | Branch list + Fetch/Pull + Stash/Pop/List + staged counts + commit/amend + sync chips |
| Preferred Ollama/LM model | Persists across model-card presets + soft probe retention when temporarily missing |
| Agent cancel mid-run (`cancelExec` + Stop button) | Working (sticky abort status until next successful generation) |
| Provider chat/stream abort (Stop cancels in-flight LLM calls) | Working (terminal/banner show abort status) |
| Exec timeouts report `timedOut` / exit 124 (not fake success) | Working |
| Web search / fetch / media download | Working |
| GitHub / npm search helpers | Working |
| Gmail + Calendar (OAuth) | Working (needs Google client id) |
| Local models (Ollama, LM Studio, Groq, OpenRouter, Pollinations) | Working |
| Settings Models tab: key badges + local provider readiness | Working |
| MCP client manager + bridge + install configs | Working (`oracle_git_commit` + `oracle_git_stash`) |
| Automations tick + cloud sync (Supabase) | Working |
| Desktop openPath / openUrl / wait | Cross-platform |
| Desktop screenshot | Electron `desktopCapturer` (+ Windows PowerShell; Linux `grim` / `gnome-screenshot` / ImageMagick `import` fallback) |
| Desktop mouse/keyboard | Windows-only (clear error elsewhere) |
| `runCode` python | Uses `python3` on Linux/macOS, `python` on Windows |
| Smoke tests | `npm run check` (HTML JS + preload API + git + desktop + local-model helpers) |

## Done this run (v2.9.26)
- Lightweight `gitStash` helper: `list` / `show` / `push` / `pop` / `apply` / `drop` with typed errors (`NOTHING_TO_STASH`, `NO_STASH`, `CONFLICT`, `BAD_STASH_REF`).
- Pure helpers + unit tests in `lib/git-helpers.js` (`resolveGitStashPlan`, `parseStashList`, `summarizeGitStashResult`, …).
- Wired through IPC (`git:stash`), preload, agent `gitStash`, MCP builtin `git_stash` / `oracle_git_stash`.
- Workspace panel: Stash (+untracked) / Pop / Stash list for dirty-worktree pull recoveries (no remote push).
- `DIRTY_WORKTREE` pull hint now points agents at `gitStash` → `gitPull` → pop/apply.
- Version → 2.9.26.

## Next priorities
1. Extract more pure helpers from `main.js` (e.g. provider cancel/fetch) as unit-tested libs when touching those paths.
2. Optional `spectacle` / `scrot` CLI candidates if present on more distros.
3. Soft-expire preferred-missing after N consecutive probes (optional UX polish).
4. Richer amend safety (warn when HEAD was already pushed / not tip of upstream).
5. Stash `show` preview in workspace UI / keepIndex toggle for advanced stash push.
