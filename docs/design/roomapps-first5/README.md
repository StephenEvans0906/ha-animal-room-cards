# Corkbark And Leaflitter: First Five Minutes

A fresh install (no data) of each app, walked through by four personas: a first-time leopard gecko owner and a dart frog
keeper with 12 vivs on Corkbark, and a kid with one isopod bin and a breeder with 30 colonies on Leaflitter. This mirrors
Siphon's pass (`docs/launch/first-five.md`): a clear start, value before Pro, sample data that never leaks. Screenshots are
in `before/` and `after/` (412 × 915, 2×). To make them again: `node apps/reptile/scripts/configure.js && node
apps/isopod/scripts/build.js && node docs/design/roomapps-first5/capture.js after`.

## What They Stumbled On, And The Fix

### Corkbark (green theme kept)
| Stumble | Fix |
|---|---|
| The first screen said "No Animals Yet" with nothing to try. | **Welcome To Corkbark** with one primary button, **Add Your First Animal**, then **Try With Sample Animals** and Restore From A Backup (`cork-1`). The how-it-works line no longer says "Tap Fed, Shed or Weigh" (frog keepers don't weigh or shed-track): it says feeds, sheds, weights and misting. |
| Add An Animal was a very long sheet (targets, prey %, gear, quarantine) with Save at the very bottom. | Name, Species, Life Stage, Type and Feeding up front; **More Details** (closed) holds sex, morph, freezer feeder, care schedule, targets, prey size, gear, quarantine and notes. Editing opens it. Save and Cancel stay on screen (`cork-2`). |
| The species box didn't say it searches the guide; a gecko got the snake default of feeding every 7 days unless "Use Its Care Info" was found. | The label says it searches the care guide, and **Popular** picks from the guide (Leopard Gecko, Ball Python, Crested Gecko, Bearded Dragon, Corn Snake, Blue Poison Dart Frog) fill the species, type, feeding, prey size and targets in one tap. Photo stays optional. |
| Right after the first add the page was one card on a blank screen. | A card under the first animal, **🎉 Mango Is In**, offers Fed Today, Weigh and Add A Photo (`cork-3`). It shows once: Got It, a tap on it, or opening the animal puts it away for good; a phone that already had animals never sees it. |
| Empty Today still showed ✏️ Log, which only said "Add an animal first". Log's empty state offered Log Something (same dead end); Money's had no button. | Today: no Log button, Add Your First Animal. Log: Add Your First Animal. Money: Log A Purchase. Freezer and Supplies already had one action each. |
| More showed "Free: Up To 5 Active Animals" on day one. | Before the first animal of your own the Pro row only says "Restore A Purchase Or See What Pro Adds" (kept so a reinstall can restore a purchase); the limit shows once you have an animal. Nothing pops the Pro sheet before the 6th animal. |

### Leaflitter (brown theme kept)
| Stumble | Fix |
|---|---|
| Try Sample Colonies added three real colonies: the whole free limit, so the kid's first bin of their own was refused. They also went into backups and would sync. | Every sample record is marked `sample: true`. Samples **never count** toward the 3 free colonies, are **left out of Save A Backup File** (the copy kept before a restore still has everything), and the owner link (test builds only) won't sync while they're here (RoomLink's existing guard, now told). |
| Samples could only be archived one by one. | A banner on Colonies and Today, **🧪 You're Looking At Sample Colonies**, with **Remove Samples** (one tap: the samples and entries on them, your colonies stay) and **Keep Them** (they become ordinary colonies; refused if they wouldn't fit the free plan). Both, and the load itself, have Undo (`leaf-6`, `leaf-7`). |
| "Add Species" beside a sample button of the same weight: two equal choices. | **Add Your First Colony** is the one primary button, then Try With Sample Colonies and Add Several Bins At Once (for the 30-colony breeder) (`leaf-1`). |
| The empty Log tab had no button; Today's sent you to Colonies. | Both offer Add Your First Colony. Money already had Purchase and Sale / Trade. |
| After the first colony the page said "Your Colony Is Tended" and little else. | **🎉 Rubber Ducky Is In** with Misted + Fed Today and Open Rubber Ducky, once (`leaf-3`). Same rules as Corkbark's card. |
| More opened with "0 of 3 free colonies used" before any value. | Before a colony of your own: "Restore a purchase or see what Pro adds". |
| The widget's empty text, "Open Leaflitter to add one.", didn't say one what. | "Open Leaflitter to add your first colony." (Corkbark's already said Add Your First Animal.) |

Corkbark's sample animals are three ("Sample: Mango" a leopard gecko, "Sample: Noodle" a ball python that just shed, "Sample:
Azul" a blue poison dart frog) with a few weeks of weights, feeds, a refusal, sheds, a humidity reading and a purchase, so
Animals and Today look alive (`cork-6`, `cork-7`). They behave like Leaflitter's: never counted, left out of the backup
file, no sync, Remove Samples / Keep Them with Undo ("Sample: " goes from the names when kept).

## Not Changed
- Free limits (Corkbark 5 animals, Leaflitter 3 colonies), the dashboard cards (`cards/`, `dist/` untouched; test510),
  the guide data files, the owner Home Assistant sync (still test-only; the sample refusal text is cut from store builds).
- Leaflitter's Add A Species form is the dashboard card's own (already short: kind, species with guide matching, rough
  count, starter size and price), so it was left alone.

## Follow-Ups (Same Pass, After The First Push)
- **Add And Start Another** on a new animal's sheet (the dart frog keeper with 12 vivs): saves with the usual toast and
  Undo, then opens a fresh sheet with the same species and its care info from the guide; it stops at the free limit.
- Corkbark's spreadsheets (animals, log, money) leave sample animals out, like the backup file.
- Leaflitter's Add Several Bins says up front how many colonies the free version has room for (samples not counted),
  so the 30-colony breeder doesn't find out only after filling it in.
- Big text: every new first-run screen checked on a 5-inch phone at Android font scale 1.0 and 2.0 (test1386): no
  sideways scroll, no clipped buttons, every new button at least 44 px tall.

## Left For Later
- A true bulk add for Corkbark (several animals in one sheet, as Leaflitter has).

## Tests
test1380 (Corkbark fresh install: first screen, every tab's empty state, Pro row, widget), test1381 (Corkbark samples:
load / Undo, limits unaffected, backup excludes, sync guard, Remove / Keep with Undo), test1382 (Corkbark first add:
short sheet, Popular picks, first-animal card once), test1383 (Leaflitter fresh install, empty states, widget,
first-colony card once), test1384 (Leaflitter samples), test1385 (both store builds pass and keep the new screens; limits
unchanged), test1386 (100% and 200% text layout), test1387 (Add And Start Another, spreadsheets without samples,
the bulk sheet's free line). Updated for the new behavior: test901 (welcome text), test954 / test956 / test958 (they used samples as
test data for backups, so they keep them first).
