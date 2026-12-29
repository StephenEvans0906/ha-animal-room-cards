# Corkbark and Leaflitter: owner-only sync with Home Assistant

Stephen's own phone can keep **Corkbark** (the Reptile Room app) in step with the **Reptile Room** dashboard card, and
**Leaflitter** (the Isopod app) with the **Isopod Grove** card. It is the same link Siphon has, with the same rules:
hidden, test builds only, signed in with your own Home Assistant login, and the same sync engine
(`app/www/sync.js`, now `FishSync.make(lists)` so all three apps share one engine; Siphon's own use is unchanged).

## Turning it on (on the phone)
1. Install the **test** APK from GitHub (Corkbark Test / Leaflitter Test). Play and App Store builds don't have the link.
2. Open **More**. Tap the build line at the bottom 7 times (Corkbark: "Test Build N · abc1234"; Leaflitter:
   "Leaflitter Test · Build N"). A toast says **✅ Home Assistant Link Shown**.
   - Corkbark opens the new **More → Home Assistant** screen. Leaflitter shows a **Home Assistant** box on More.
   - There is no password: as in Siphon, the link is only hidden, and signing in needs your own Home Assistant login,
     which is what protects the data. 7 more taps hide it again (only when signed out).
3. Type your Home Assistant address (the Home Assistant Cloud remote address, `xxxx.ui.nabu.casa`) and tap **🔐 Sign In**.
   Your Home Assistant sign-in page opens in the phone's browser. Sign in there; the phone comes back to the app.
4. The **first sync shows its plan** ("First sync. This is what it will do: … This phone: 3 animals added, …") and waits.
   Tap **Sync** to go ahead, or **Not Now**.
5. After that it syncs by itself: a few seconds after each change on the phone, when the app comes back to the front,
   and every 2 minutes while it is open. **🔄 Sync Now** syncs at once. The screen shows **Last Sync**, what Home
   Assistant holds, and any error (each error is also a toast when you tapped Sync Now).

Signing out: **Sign Out**, then **Tap Again To Sign Out** (this also cancels the sign-in in Home Assistant).

## What syncs
Whole records of the lists the dashboard cards use, both ways, matched by each record's `id`:

| App | Home Assistant lists |
| --- | --- |
| Corkbark | `todo.reptiles` (animals), `todo.reptile_log`, `todo.reptile_freezer` (feeder sizes), `todo.reptile_supplies`, `todo.reptile_deleted` (deletion records) |
| Leaflitter | `todo.isopods` (colonies; the phone calls this list "tanks", the card's deletion records call it "bins"), `todo.isopod_log`, `todo.isopod_supplies`, `todo.isopod_deleted` |

The phone keeps exactly the dashboard's todo items (name, done, JSON description), so a record goes across whole.
Fields only the app uses stay inside the record (Corkbark: `feedMode`, `group`, `trackWeight`, `guide`, shed `quality`
details, `qSince` quarantine, `fromShop`…; Leaflitter: `guide`, `tgt`, `care`, breeder fields). The card ignores fields
it doesn't know and keeps them when it edits a record (its scripts merge changes into the record), so nothing the app
adds is dropped by a card edit, and nothing the card writes is dropped by the app (test1200, test1201).

Safety rules (Siphon's, unchanged):
- Deletes leave a deletion record (the card's shape: `{id, list, deleted, summary, v}`) that removes the record on the
  other side too, unless it was edited after the delete. Corkbark's older deletion records (`summary "log:<id>"`, `at`)
  are rewritten to that shape on the first sync.
- A record changed on both sides: the newer edit wins (by `updated`), on both sides.
- A first sync, a sync after a backup restore, or one that would remove more than usual shows its plan and waits for OK.
- Before a sync that changes or removes phone records, a copy of the phone is saved: **↩️ Undo Last Sync On This Phone**
  (tap twice) puts it back; the next sync then asks first.
- Restoring a backup on the phone makes the phone what's right: the next sync shows a plan that changes Home Assistant
  to match it.
- Offline or Home Assistant down: nothing changes, the screen says "Can't Reach Home Assistant", the app keeps working
  and syncs when it's back. A sign-in Home Assistant no longer accepts signs the phone out (data kept): sign in again.

## What stays on the phone only
- **Corkbark:** Settings (Feeding Day, After A Refusal, Payday and Paid Every, Feeding Days After Payday), photo captions,
  reminders, the widget, Pro. (Animal photos sync: docs/launch/roomapps-photosync.md.)
- **Leaflitter:** Page Settings (`todo.isopod_notes` is not kept in the app), the daily reminder, the widget, Pro.
  (Photos sync: docs/launch/roomapps-photosync.md.)
- **Dashboard only:** `todo.reptile_briefing` (the Reptile page's settings) and `sensor.reptile_feeding_schedule`.

## Builds
- **Test APKs** (GitHub `reptile-apk` / `isopod-apk`) carry `www/link.js`: `app/www/haauth.js` + `app/www/sync.js` +
  `apps/shared/roomlink.js` + the app's glue (`apps/reptile/link/rlink.js`, `apps/isopod/link/isolink.js`), made by
  `apps/reptile/scripts/configure.js` and `apps/isopod/scripts/build.js`. The deep link Home Assistant's sign-in returns
  to (`app.onemoretank.reptiles://auth-callback`, `app.onemoretank.isopods://auth-callback`) is only in the Android
  **debug** manifest, so a release build can't receive it.
- **Store builds** never contain it: `REPTILE_RELEASE=1 node scripts/configure.js` / `ISO_RELEASE=1 node scripts/build.js`
  leave out `link.js` (roomapps-play.yml sets both), and the few hooks in `rapp.js`, `isoapp.js` and `isolayout.js` sit
  inside `/*@test*/ … /*@end-test*/` markers, which `scripts/roomapp-store.js` cuts out of a Google Play build. test1202
  builds both store bundles, runs that cut, and checks that it passes and leaves no sync code, loader or Home Assistant text. The apps only load
  `link.js` on a test build (Corkbark: no `store` in build.json; Leaflitter: `build.test`).
- **iPhone builds** never have it: Leaflitter's `scripts/ios.js` deletes `www/link.js` before `cap sync ios`;
  Corkbark's iPhone steps run `REPTILE_RELEASE=1 node scripts/configure.js` (apps/reptile/ios/README.md); both apps
  also refuse to load it on iOS (Siphon's iPhone 1.0.1 strips its HA code the same way).
- The token is kept with Android Keystore encryption (`capacitor-secure-storage-plugin`, added to both apps), a private
  file only as a fallback; it is never in a backup file. Sign-in opens the browser with `@capacitor/browser`.

## Sign-in pages (client_id)
Home Assistant checks the app's page during sign-in: `site/link/corkbark/` and `site/link/leaflitter/` on GitHub Pages
(each lists only its app's redirect address). Until those pages are live (they publish when `site/` reaches main), the
apps use the same files on raw.githubusercontent.com pinned to commit `92d3c72` (`PIN` in apps/shared/roomlink.js).
That commit is on the `claude/roomapps-sync` branch: **merge it with a merge commit (not squash) so the pinned commit
stays reachable**, or re-pin `PIN` to the merged commit before Stephen signs in.

## What Stephen must do in Home Assistant
Nothing new, if these lists exist (the cards already use them): `todo.reptiles`, `todo.reptile_log`,
`todo.reptile_freezer`, `todo.reptile_supplies`, `todo.reptile_deleted`, `todo.isopods`, `todo.isopod_log`,
`todo.isopod_supplies`, `todo.isopod_deleted`. If a sync says "Couldn't read todo.reptile_deleted … Check that the
todo.reptile_deleted list is in Home Assistant", add it: Settings → Devices & Services → Add Integration → **Local To-do**,
name it "Reptile Deleted" (or "Isopod Deleted" / "Reptile Supplies" / "Isopod Supplies") so its entity id matches. No
script or helper changes are needed: the sync writes plain todo items, as the cards do.

## Known limits
- A colony or animal changed on both sides between syncs: the newer record wins whole. Siphon joins tank fields
  field-by-field; the room apps don't (yet). Example: deleting an Isopod log entry on the phone and another on the
  dashboard before a sync recomputes the same colony on both sides; the newer one is kept.
- Photos sync through Home Assistant's media folder, not the todo lists: see docs/launch/roomapps-photosync.md.
- The sign-in can't be tested on a desktop browser preview (the button says so); the emulator check doesn't sign in.
- Only one Home Assistant per phone. Sample data never syncs (Corkbark has none; Leaflitter's samples are ordinary
  records, so add them only before linking, or archive them).
