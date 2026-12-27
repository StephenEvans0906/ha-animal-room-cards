# Store Releases: Rhythm And Checklist

## Remind Stephen At The Next Store Release
- **Siphon Play listing:** paste the new Full Description from `store/listing.md` into Play Console (Grow → Store presence → Main store listing). Changed 2026-12-25: the Maintenance Days line, ICP import free, and the Pro features named. Also paste the iPhone description from `store/ios/listing.md` into App Store Connect with the next iPhone version.

Two tracks:

| | Stephen's phone (test APKs) | Testers and customers (Google Play, App Store) |
|---|---|---|
| How it updates | Every push to `main` builds a new test APK | Only when Stephen uploads a store build |
| How often | Any time | One release every 1-2 weeks, batched |
| Cost / wait | Free, minutes | Play review (hours to a few days), Apple review (about 1-2 days), Codemagic Mac minutes for iPhone (250 free a month) |
| Home Assistant sync | Yes (owner unlock) | Never (store builds cut it out) |

## Rhythm
- Day to day: everything goes to `main` and Stephen's test APKs first.
- Every 1-2 weeks: one store release per app with what has been on Stephen's phone for at least two days without problems.
  The iPhone gets the same version in the same week (one Codemagic build, about 7-12 minutes).
- Hotfix out of turn only for: a crash, lost or wrong data, Pro or purchases broken, or something a store asks to fix.
  Everything else waits for the next release.
- Before Play production (about Jan 9-10, 2027) closed-test uploads are fine to repeat; after it, each upload reaches everyone.

## What's new since the last release
`node scripts/since-release.js` writes `docs/launch/SINCE-RELEASE.md`: per app and store, the user-facing commits since the
last store build recorded in `docs/launch/releases.json` (tests, docs, CI and merges left out). Read it before writing What's New.

## Checklist (Claude does 1-5 and 9; Stephen does 6-8)
1. Pick the release commit on `main`: all CI green (test, apk, emulator), on Stephen's phone for 2+ days, no open data bugs.
2. Run `node scripts/since-release.js` and read the list for the app.
3. Write What's New: Google Play at most 500 characters (count in Play Console before saving) and the App Store text (no
   Android-only items, nothing about apps that aren't out). Keep them in `store/` (e.g. `store/update2-whats-new.md`) and
   in the iPhone release notes file. Plain words, Title Case feature names, no hype.
4. Check the store-only rules: Pro for everyone only for closed testing; no test-build words or Home Assistant in the bundle
   (the workflows check this); version numbers only go up (Play: versionCode = the play workflow's run number).
5. Ping Stephen with the exact steps for this release, and Codemagic minutes left if it's an iPhone release.
6. Google Play (Stephen): Actions → `play` (Siphon) or `roomapps-play` (Corkbark / Leaflitter) → Run workflow on `main`
   (tick Pro for everyone only for closed testing) → download the `.aab` from the release it makes → Play Console → the track
   (Closed testing now) → Create new release → upload → paste What's New inside `<en-US>` … `</en-US>` → Send for review.
7. App Store (after Apple approved the previous version): **Claude starts the TestFlight build itself** through the Codemagic API (the session's proxy adds the token for api.codemagic.io; app id 6b2d1e01831393209a709786; `POST /builds` with workflowId `siphon-testflight`, branch `main`); Stephen never needs to open Codemagic. Then Stephen:
   App Store Connect → new version → pick the build → paste What's New → Submit for review. Never while a version is in review.
8. Tell Claude what went out (or forward the store's "approved" emails).
9. Record it: update `docs/launch/releases.json` (version, build, commit, date, status), re-run `since-release.js`, add a line
   to the log below, commit.

## Log
| Date | App | Store | Version / build | Commit | Notes |
|---|---|---|---|---|---|
| 2026-12-24 | Siphon | Google Play (closed testing) | 1.0.8 / 8 | e2ac8b8 | First closed-test build; Pro for everyone |
| 2026-12-24 | Siphon | App Store | 1.0 / 5010 | 096de95 | Submitted; in App Review |
