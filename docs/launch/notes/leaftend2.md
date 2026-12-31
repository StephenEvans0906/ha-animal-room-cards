# Leaflitter tending, wording and trust fixes (leaftend2)

From the simulated-user run (docs/launch/sim-leaflitter.md; Beginner, Casual and Weekly Keeper reports). App:
apps/isopod/src (isotend.js, isolayout.js, isoapp.js, isoroom.js, isocharts.js); shared logic app/www/isopodlogic.js;
dashboard card cards/isopod-room-card.js (dist rebuilt). Tests 5990-5995.

## User-facing (for release notes)

- **Log All Due (N)** on Today and the Log sheet logs every due job (misting, protein, calcium, top-up, your own jobs) plus a
  Looks Fine for each bin, in one save with one Undo. It is only greyed out when nothing is due. Racks and bins say
  **Mark All Done**, which includes Looks Fine. (d31b3cd3)
- **Springtail cultures don't count** toward Free's 5 colonies. When you hit the limit, the Pro sheet lists your colonies
  under "Make Room: Archive A Colony" (tap twice to archive, with a toast). A colony's page keeps its place when it redraws
  (Archive, Arrival Checklist). (7c1a217f)
- **Plain words first**: Babies Spotted (Mancae), Top Up Leaf Litter, Protein (e.g. Fish Flakes), Calcium (e.g. Cuttlebone)
  on Today, Coming Up, the Log sheet, a colony's buttons and History. A one-tap job's toast says what the job means, with
  Undo, the first 3 times. (9809a204)
- **Away Mode** has its own row in More and a "Going Away?" link on Today. After 7+ days without opening the app, Today
  offers **Mark The Gap As Away**; jobs around a trip say Due Today, not Overdue. (ebf24992)
- **No calcium nag** when the care card says calcium is always in (Edit Bin's Calcium Every still sets one). (e5708651)
- **Problems read as words**: "Mites Since Dec 20" on tiles, Colonies, Today and the colony's page, whose banner gives the
  guide's Watch Out tip, what to do for mold or mites, and **Problem Cleared**. (f772e8a3)
- **Rack Or Shelf on Add A Colony** (the racks you use are offered), and **Set Racks And Shelves** under the Colonies list
  and on Today's No Rack Set group. Add A Colony puts the counts above the guide's match chips, clear of the Cancel / Add
  bar. Counts read "about 15", "maybe 15", "roughly 15". (f772e8a3, 6f645cfc)
- Weekly Tending reads your Misted & Fed history (no more "No Weekly History Yet"); springtail purchases are Springtails in
  Money; Room Over Time marks a split as Split Out, not Arrival; a Done chip tapped by mistake stays as Not Done, with Undo;
  Room Over Time is one line for a few colonies, so a short list clears + Log on small phones. (81ed77ff; big-text
  wrapping and the Away Mode icon 6a6c8ea9)

## Store and site text changed (7c1a217f)

- "up to 5 active colonies" → "up to 5 active colonies (springtail cultures don't count)": apps/isopod/store/listing.md,
  store/ios-leaflitter/listing.md (2 places), site/leaflitter/index.html (2), help/index.html, press/index.html (2).
- iOS listing "SPECIES GUIDE FOR 166" → 201 (the guide has 201 isopod species plus 7 springtails).
- "Tend All for the lot" → "Log All Due for the lot": both listings and press.
- Play listing length note "(3225 of 4000)" → "(3262 of 4000)".

## Rule 0

| Fix | Siphon (app/www) | Corkbark (apps/reptile) |
|---|---|---|
| Log All Due / Mark All Done | Already fine (Log All per group) | Not applicable (Done For All is its own flow, corktrust) |
| Archive keeps place, confirm, toast | Already fine (archive changes the text without a redraw) | Not applicable (different archive) |
| Springtails don't count | Not applicable | Not applicable |
| Plain words | Not applicable (no hobby terms) | Not applicable |
| Away Mode | Already fine (its own Away Dates, app/www/away.js) | Not fixed: Away comes only from Pet Sitter dates (follow-up) |
| Calcium "always in" | Not applicable | Not applicable (one calcium record, corktrust) |
| Problem labels | Not applicable | Not applicable |
| Rack field | Not applicable | Not applicable |
| Small bugs (weekly strip, split mark, kept chip, counts) | Not applicable (no weekly strip or room chart) | Not applicable |

Dashboard card: Tend All stays Monday mist + feed (tests 8 and 16 rely on it); the plain-word labels are app-only. Calcium,
problem labels, rack on Add, count words and the springtail Money category are shared, so the dashboard gets them.

## Skipped

- Notifications wording: the reminders belong to another helper (REM_EV / remAction in isoapp.js).
- Springtail Money category: a display mapping only (the stored cat is unchanged); the Money forms are another helper's.

## Open

- test890 (main bundle under 1.65e6 characters) fails on main: about 1.667e6 with every helper's changes (this branch added
  about 13k). The budget is a decision for the owner, so it was left as is.
