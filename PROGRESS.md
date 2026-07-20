# ORACLE AI — Automation Progress

Desktop Electron app (Neural Command Deck): agent, web, Gmail/Calendar, skills, local tools.

Source synced from the installed ORACLE app lineage (v2.9.x). Keep improving this existing codebase — do not rebuild from scratch.

## Rules
- Never commit API keys or `oracle-local-keys.js` (use the example file).
- Prefer incremental upgrades: stability, UX, agent tools, sync, performance.
- After each run, update this file and leave the app runnable (`npm install` / Electron start as documented).

## Next priorities
1. Map current features from ORACLE.html / main.js / preload.js.
2. Fix bugs and harden agent/desktop tool flows.
3. Improve settings, key handling (local-only), and mobile/desktop consistency where relevant.
4. Keep package version and README accurate.
