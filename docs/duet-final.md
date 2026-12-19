# Final campaign before the Play Store (Z1–Z8)

Test the latest commit on branch `main` (build 85 or later). This is the last big round before Siphon goes to the
Play Store closed test, so be aggressive: try to lose data, crash it, confuse it and break its promises. Reuse every
tester, harness and script from earlier rounds on `duet-reports` (A checker, sync testers, count stress, N1/N1R/W1
repros) and build new ones where needed. Known and accepted: `docs/KNOWN_ISSUES.md` — don't re-report those, but do
say if one is worse than written there.

Each Z item is its own report (`reports/<date>-Z<n>.md`). Label findings DATA, BROKEN, CONFUSING, POLISH; DATA and
BROKEN first, with a runnable repro. End each report with "Release blockers: none" or the list.

## Z1. Full regression
Re-run every repro and stress run from rounds 1–9, campaigns A–Q, N1, N1R and W1 against this commit. Give a table:
script → still passes / now fails / changed on purpose. Anything that passed before and fails now is a blocker.

## Z2. Data-loss hunt (fuzz)
Random action sequences (10,000+ steps, seeded, replayable) across every action a user can take: tanks, livestock,
every log type, edits, deletes, moves, undo, plants, photos, treatments, quarantine, supplies, money, archive/restore,
import/export, Replace Everything, Undo Last Import. After every step check invariants: no count negative or NaN, each
row's count equals its baseline + replay, both halves of every move exist or neither, nothing written to HA in local
mode, every tap toasted or opened a form, no thrown error, export → import round-trips to an identical model.
Shrink any failure to the shortest repro.

## Z3. Sync chaos
Two and three devices (phone, second phone, dashboard) going offline/online at random with random edits, clock skew
±10 min, interrupted writes (kill mid-sync, failed HA calls, timeouts), lists deleted or emptied in HA, a 5,000-entry
log. Check after each settle: every device shows the same model, nothing lost that wasn't in KNOWN_ISSUES, no
duplicates, `recount-owed` retries finish, before-ha-change / before-import copies exist.

## Z4. Upgrade paths
Real backups and local data made by older builds (check out and run 82, 83, 84, 85; and the oldest you have from
earlier rounds) → install this build → open every tank, run the plant review, sync with HA. Nothing lost, nothing
double-counted, no prompt that can't be answered. Also downgrade: this build's backup imported into build 83 must
refuse cleanly or import without corruption.

## Z5. Security and privacy (Play review eyes)
- Untrusted input everywhere it enters: backup files (malformed, huge, deep nesting, prototype pollution keys like
  `__proto__`, wrong types), HA list contents written by someone else, voice/script entries, pasted text, file names,
  photo data. No script injection, no crash, no hang over 5 s.
- What leaves the phone: grep and run — no network calls except the user's own HA URL and the update check (test
  builds only); no analytics; Play builds have no self-update. Tokens only in secure storage, never in backups, logs,
  exports or toasts.
- Android manifest and config: permissions list (each one justified), `allowBackup`/backup rules exclude secrets,
  exported components, cleartext traffic, FileProvider paths, notification permission flow on Android 13+, target SDK.
- Privacy page and Data safety answers (in docs) match what the code really does.

## Z6. Pro, billing gate and free limits
Free build: 5-tank limit everywhere a tank can be created (add, import, restore, sync from HA, unarchive), Pro-only
features refused with the Pro button, nothing Pro leaks. Pro on: all unlocked. Pro lost (expired / build without Pro):
data kept, read-only where documented, nothing deleted. Play build config: `pro_for_all` defaults false, fails closed.

## Z7. Robustness and performance
Big data: 200 tanks, 50,000 log entries, 2,000 plants, 500 photos, 10 years of history — time every screen open,
search, save, sync, export, import (report ms; anything over 1 s on a mid phone estimate is BROKEN). Memory growth
over 1,000 popup opens. Every date edge: DST, leap day, year end, time zones UTC−12..+14, 24h vs 12h, a phone clock
set years ahead then back. Locales: comma decimals, °C, L/cm, non-Latin names, RTL text, emoji, 200-character names.

## Z8. Fresh eyes, accessibility and store look
A brand-new user and a long-time Home Assistant user each do a full first day. Screen reader pass (labels, order,
focus traps, dialogs), 200% font scale, 320 px and 412 px widths, dark and light themes, contrast. Every visible
string: Title Case where it should be, no jargon, no "Fish Room", no ids. Check the store listing text and
screenshots in docs against what the app actually shows.

Release blockers first in each report. **If there are none, say so plainly.**
