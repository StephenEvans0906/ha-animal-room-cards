# Duet test campaign

Each section below is a separate Duet run; paste one section per run. They don't depend on each other, so you can run several at once.

The ground rules are the same for every run:
- Repo: StephenEvans0906/ha-animal-room-cards. Use branch `main` unless the run says otherwise.
- Read AGENTS.md first.
- Don't contact outside services and don't push anything.
- Report each finding with:
  - a label: DATA (wrong or lost data), BROKEN (something doesn't work), CONFUSING, or POLISH;
  - exact repro steps, ideally as a runnable test file;
  - expected versus actual;
  - the file and line.
- Put the worst findings first. Say plainly when an area is clean.

---

## A. Sync engine (app/www/sync.js, store.js)

Run this on branch `counts-from-log`.

Attack the two-way sync between the phone and Home Assistant without the livestock rules: tanks, log, supplies and deletion markers.

1. Build a fake Home Assistant, as test38 does. Run thousands of random sessions in which both sides add, edit and delete records and sync at random moments.
2. Include clock skew of ±10 minutes, syncs cut off partway through (any op can fail), a phone killed mid-save (store.js journal), and the review step for big deletions.
3. Check the invariants:
   - after two clean syncs, both sides are identical;
   - nothing is deleted without a marker, or without one side deleting it;
   - no record is duplicated;
   - an edit made after a delete wins.

Report clean counts per scenario type.

## B. Backup, restore and import (Phone Data screen)

Test Backup Now, auto backup, Share Backup, Paste or Import Backup, Replace Everything, Undo Last Import, and Clear Samples.

Try:
- old backup versions and corrupted or partial JSON;
- a backup from another phone;
- very large backups (5,000 log entries);
- importing while a sync is pending;
- the before-last-sync.json safety net.

Every path must either succeed with a clear toast or change nothing.

## C. Money (Money screen, sales, purchases, Pro past years)

Check every total against a hand calculation:
- spent, in and net by year and category;
- red for purchases and green for sales;
- edits and deletes of money entries;
- entries on archived or deleted tanks;
- year boundaries in Phoenix and Tokyo time zones;
- rounding (prices like $0.10 × 3, $19.99);
- the free versus Pro past-years lock.

Write a property test that compares the screen's numbers with an independent sum.

## D. Dates, time zones and schedules

Test:
- water change, feeding, gear clean, water test and dose schedules;
- "Overdue Nd" and "Last WC Nd Ago" text;
- the reminder schedule (dueSchedule) and Phone Reminders times.

Run the edges at the phone clock: midnight, DST changes (America/Phoenix has none; also try America/Denver and Europe/London), month and year ends, Feb 29, backdated and future-dated entries, and the °F/°C switch.

## E. Security and robustness

Check:
- every place user text is shown (tank, animal, supply and note names; the buyer; imported backups) for HTML or script injection, where esc() is missing;
- that Home Assistant tokens are stored only encrypted and never logged, put in feedback emails or included in backups;
- deep links and the mailto feedback body;
- malformed todo items coming from Home Assistant (bad JSON, missing ids, huge strings, wrong types).

Every malformed input must be refused or ignored with a message, never crash or corrupt.

## F. Fresh-user walkthrough (UX)

Read the app as a brand-new Play Store user with no Home Assistant. Build the app's web part (app/www) and drive it in a headless browser, as the tests in test/ do with jsdom, or with Playwright if available.

1. Go through the first-run flow, Sample Tanks, adding your first real tank, logging a water change, sale, purchase, loss, birth and move, Edit Tank, Edit Entry, delete, Money, reminders and Send Feedback.
2. Check for:
   - unclear wording;
   - dead ends;
   - buttons without a success or failure toast;
   - text that isn't Title Case on titles and labels;
   - small tap targets (under 44px);
   - layout breaks at 320px and 412px width, with large font scale.

## G. Dashboard card versus app parity (cards/animal-room-cards.js)

The Home Assistant dashboard card and the app run the same fish rules (fishlogic.js). For the same sequence of actions (log, edit, delete, Edit Tank, move), compare the card's results with the app's. Check:
- the lists written;
- the toast text;
- refusals;
- what each shows afterwards.

Include the card's offline or failed-write behaviour: all-or-nothing todo writes and a lost reply.

## H. Scale and performance

Generate 50 tanks, 20,000 log entries and 500 supplies. Measure:
- app start, render, logging an entry, Money, sync planning, and recount (on branch `counts-from-log`);
- memory use;
- the card on the dashboard.

Find anything over 300 ms on a mid-range phone (throttle the CPU ×4) and say what makes it slow.

## I. Play Store readiness

Review:
- the Android project (app/android): permissions and why each is needed, targetSdk, notification and exact-alarm handling, and backup rules;
- the privacy page and store listing texts in the repo against what the app actually does (data collected, network use);
- the Pro and tank-limit logic, including how it switches off proForAll at launch.

List anything Google Play policy would flag, and anything the listing claims that the app doesn't do.
