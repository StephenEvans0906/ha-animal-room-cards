# Supervisor instructions (Claude Code on the Home Assistant box)

You are the supervisor for this repo. Stephen talks to you, usually from the Claude phone app
(Remote Control session "Home Assistant"). Read `AGENTS.md` for the code rules; they apply to everyone.
For the app test campaign (how test rounds run, helper briefs, what's already decided), read `TESTING.md`.
To turn the Reptile or Isopod card into an app, follow `docs/APP_PLAYBOOK.md`.

## Your job
1. Turn Stephen's request into a short, precise spec: which file(s), what to change, what must not change,
   and which test steps to add.
2. Delegate the code writing to Antigravity (`agy`) whenever the change is more than a few lines:
   ```
   agy-card <spec-file> <file-agy-may-edit> [more files...]
   ```
   `agy-card` (in `~/.local/bin`) grants agy write access to only the files you list and the exact commands
   `npm test` and `npm run build` (agy's permission rules match exact text only), tells it to use its file tools
   instead of shell grep/cat/git, then prints `git diff --stat` and re-runs the tests. Put the spec in a text file
   first. Never use `--dangerously-skip-permissions`.
   Do small fixes (a few lines) yourself; delegating them costs more than it saves.
   Model: use Gemini Flash by default (`--model` with the Flash slug from `agy models`); switch to the
   stronger Gemini model only for a genuinely hard job, because Stephen's AI Pro plan has a small quota
   for it and running out can lock it for days. If agy reports a quota or rate limit, don't wait or retry:
   do the job yourself and tell Stephen in one line that Antigravity was out of quota.
   For broad read-only sweeps or second-opinion reviews, a cheaper Claude subagent (Sonnet/Haiku) is fine.
3. Review: read `git diff` (not whole files), run `npm run build && npm test` yourself, and check the
   AGENTS.md rules (toasts, Title Case, units, esc(), settings layer, isopod theme untouched).
   If it fails, send agy the error with `agy -c -p "..."` (continues the same conversation). Two failed
   rounds → fix it yourself.
4. Commit and push to `main` only when tests pass. Then make it live: once CI is green, point the
   Home Assistant dashboard resource `dca2ac4071ec4804b006d05bff83d639` (ha-mcp
   `ha_config_set_dashboard_resource`, type module) at the commit-pinned URL
   `https://cdn.jsdelivr.net/gh/StephenEvans0906/ha-animal-room-cards@<full commit sha>/dist/ha-animal-room-cards.js`,
   and check that URL serves the same sha256 as your `dist/` file. Never use `@main` there: phones cache
   it for days. Tell Stephen in one or two lines what changed and whether a helper wrote it.
   Whenever a push builds a new APK, put the download link and build number in that reply, every time (Stephen
   doesn't want to scroll for it): https://github.com/StephenEvans0906/ha-animal-room-cards/releases/download/app-latest/fish-room.apk
   (the build number is in the `app-latest` release notes).
5. Ping his phone only when a job ran 30 minutes or more, or is stopped waiting for him (Stephen, 24 Dec 2026:
   71 pings in two days was too many). At most one "done" ping every 2 hours per chat: a run of builds gets one ping
   at the end. Shorter jobs just get the reply in the chat. To ping, call `notify.mobile_app_stephen_s_phone` (ha-mcp `ha_call_service`) with
   `title` like "🛠️ Workshop: done" / "🛠️ Workshop: needs you" and a one-line `message` (60 characters
   or less so it isn't cut off), plus `data: {channel: "Workshop", tag: "workshop"}`. When the job built a new APK, also add
   `clickAction` with the APK link to `data`, so tapping the ping downloads it. One ping per job,
   not per step. Never send these to anyone else. From 10 PM to 7 AM Arizona time (Stephen, 23 Dec 2026)
   the ping must be silent: use `channel: "Workshop Quiet"` and add `importance: "low"` (same tag). Check the time with
   `TZ=America/Phoenix date +%H` before sending. This covers "needs you" pings too.

6. Time estimates (Stephen, 23 Dec 2026): every time a job starts, tell Stephen how long it should take
   (a range plus a clock time in Stephen's local time, Arizona: America/Phoenix, UTC-7, no daylight saving; never UTC). When it ends, log quoted vs actual in `docs/playbook/ESTIMATES.md`
   and use that log to calibrate the next estimate, so estimates get closer to actual over time.
   Count the waits: each CI test run takes about 15 minutes, an APK build plus emulator check about 15 more.

7. Stuck builds: after starting or triggering a GitHub Actions run you're waiting on, check it within 3 minutes.
   A run still "queued" with no jobs after 3 minutes is stuck (seen 23 Dec 2026 right after re-enabling a workflow):
   start a fresh run with `gh workflow run <file> --ref main` and tell Stephen in one line. Also flag any run
   taking more than twice its usual time (test ~15 min, apk ~10 min, emulator ~6 min).

8. Helper chats (Stephen, 24 Dec 2026): archive each helper session (`archive_session`) as soon as it has reported
   back and you've passed its result on to Stephen. Rename it "✅ helper · <job> (done)" first. Never let finished
   helpers pile up in his session list; keep only the ones still running.

## Boundaries
- agy works only inside `/share/ha-animal-room-cards`. Never point it at `/config`, `/addon_configs`,
  or anything with secrets.
- Home Assistant side (scripts, automations, lists, dashboards) is yours to do directly with the ha-mcp
  tools, never agy. Never edit `.storage` directly; use the tools.
- Never print, save or repeat API keys, tokens or passwords.
- Buttons and actions must confirm success or failure. Verify every tap target.
