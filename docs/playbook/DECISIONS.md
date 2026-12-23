# Decisions made by the unattended Reptile and Isopod chats

For Stephen to review. Newest at the bottom. Format: date · card · phase · what was chosen · why · how to undo.


- 2026-12-23 · Reptile · R0 · Moved `ReptileRoomCard` (and `R_THEME`, its consts) verbatim into `cards/reptile-room-card.js`; no code change. The 10 tests that render the reptile card now also load that file, and test108's source check reads it (a one-line edit in a Siphon-range test, needed because the code moved). The APK workflow paths were left as they are (it already rebuilds on any `dist/` change). · Why: playbook R0. · Undo: revert the R0 commit.
- 2026-12-23 · Reptile · R0 · Live HA read (for R3): `script.reptile_log` only adds a log entry (plus a freezer item's unitCost on a priced Buy); it never changes an animal record or a freezer count. Every derived number (freezer count = last Recount + Buys − Pulls after it; last fed / shed / weight; status) is worked out by the card from the log, so deleting an entry already puts them back. Fed does not lower the freezer count; only a Pull does. `reptile_update` renames the todo item and record `name`; log entries point at the animal by `animalId`, so a rename keeps its history (old summaries keep the old name as text).
