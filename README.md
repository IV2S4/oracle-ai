# ORACLE AI — Neural Command Deck

Desktop Electron app: autonomous agent, workspace tools, web search, Gmail/Calendar, MCP bridge, and local model providers (Ollama / LM Studio / Groq / OpenRouter).

## Requirements

- Node.js 18+ (global `fetch` required)
- npm
- Electron (installed via `npm install`)

## Quick start

```bash
npm install
npm start
```

Optional local keys (never commit real keys):

```bash
cp oracle-local-keys.example.js oracle-local-keys.js
# edit oracle-local-keys.js with your keys
```

## Scripts

| Command | Purpose |
|---------|---------|
| `npm start` | Launch the Electron app |
| `npm run check` | HTML JS syntax + preload API + git helper unit tests |
| `npm run check:git` | Unit tests for `lib/git-helpers.js` |

## Architecture (high level)

| File | Role |
|------|------|
| `main.js` | Electron main process, IPC tools, MCP bridge, Google APIs |
| `preload.js` | Secure `window.oracleLocal` bridge |
| `ORACLE.html` | Full UI + agent loop |
| `lib/git-helpers.js` | Pure git ref sanitizer + pull/fetch error classification |
| `mcp/` | MCP client manager + Oracle MCP server |
| `scripts/check-*.js` | CI-friendly smoke / unit checks |

## Local-only secrets

- Real keys belong in `oracle-local-keys.js` (gitignored).
- Use `oracle-local-keys.example.js` as the template.
- Do not commit `.env`, keystores, or API tokens.

## Automation

Continuous upgrades are tracked in [`PROGRESS.md`](./PROGRESS.md). Prefer incremental improvements; do not rebuild from scratch.
