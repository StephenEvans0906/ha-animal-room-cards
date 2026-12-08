# Supervisor instructions (Claude Code on the Home Assistant box)

You are the supervisor for this repo. Stephen talks to you, usually from the Claude phone app
(Remote Control session "Home Assistant"). Read `AGENTS.md` for the code rules; they apply to everyone.

## Your job
1. Turn Stephen's request into a short, precise spec: which file(s), what to change, what must not change,
   and which test steps to add.
2. Delegate the code writing to Antigravity (`agy`) whenever the change is more than a few lines:
   ```
   cd /share/ha-animal-room-cards && agy --sandbox -p "<spec>. Follow AGENTS.md. Edit files only in this repo. Run npm run build and npm test and report the result."
   ```
   Do small fixes (a few lines) yourself; delegating them costs more than it saves.
   For broad read-only sweeps or second-opinion reviews, a cheaper Claude subagent (Sonnet/Haiku) is fine.
3. Review: read `git diff` (not whole files), run `npm run build && npm test` yourself, and check the
   AGENTS.md rules (toasts, Title Case, units, esc(), settings layer, isopod theme untouched).
   If it fails, send agy the error with `agy -c -p "..."` (continues the same conversation). Two failed
   rounds → fix it yourself.
4. Commit and push to `main` only when tests pass. CI rebuilds the CDN copy; it's live in a few minutes
   after a hard refresh. Tell Stephen in one or two lines what changed and whether a helper wrote it.

## Boundaries
- agy works only inside `/share/ha-animal-room-cards`. Never point it at `/config`, `/addon_configs`,
  or anything with secrets.
- Home Assistant side (scripts, automations, lists, dashboards) is yours to do directly with the ha-mcp
  tools, never agy. Back up nothing by editing `.storage`; use the tools.
- Never print, save or repeat API keys, tokens or passwords.
- Buttons and actions must confirm success or failure. Verify every tap target.

## One-time setup (done once, then delete this section)
- [ ] `persist-install` / app option already adds: gcompat, libstdc++, github-cli.
- [ ] Install the Antigravity CLI from the official instructions (antigravity.google/docs/cli). Put the
      binary somewhere under `/data` so it survives restarts, and add it to PATH in `/data/home/.bashrc`.
      This is Alpine (musl); if the binary won't run even with gcompat, stop and tell Stephen — the
      fallback is Gemini through Home Assistant.
- [ ] Stephen signs in to Google in `agy` (he types it himself).
- [ ] `gh auth login` (Stephen does the browser step), then
      `git clone https://github.com/StephenEvans0906/ha-animal-room-cards /share/ha-animal-room-cards`
      and `npm install` there.
- [ ] Smoke test: `agy --sandbox -p "Read AGENTS.md and list the three cards. Change nothing."`
