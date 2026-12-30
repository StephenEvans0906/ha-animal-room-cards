# Corkbark And Leaflitter: Play Console Checklist (In Order, With Times)

What Stephen clicks for the two room apps, in order. Corkbark (`app.onemoretank.reptiles`) and Leaflitter
(`app.onemoretank.isopods`) are separate Play apps, each with its own listing and its own 12-tester, 14-day closed test.
Do them side by side: the 14 days then run at the same time. Written 25 Dec 2026 from `main`.

Where the texts and files are:

| | Corkbark | Leaflitter |
| --- | --- | --- |
| Listing (title, descriptions, captions) | `store/reptile/listing.md` | `apps/isopod/store/listing.md` |
| Play Console answers (Data safety, rating, products) | `store/reptile/play-console.md` | `apps/isopod/store/play-console.md` |
| Icon, feature graphic | `store/reptile/icon-512.png`, `feature-graphic.png` | `apps/isopod/store/icon-512.png`, `feature-graphic.png` |
| 8 phone screenshots | `store/reptile/screenshots/` | `apps/isopod/store/screenshots/` |
| Testers post | `store/reptile/testers-post.md` | `apps/isopod/store/testers-post.md` |
| Remake the images | `node apps/reptile/scripts/configure.js && node scripts/reptile-store-shots.js && node scripts/reptile-feature-graphic.js` | `node apps/isopod/scripts/build.js && node apps/isopod/store/make-store.js` |

Times are Stephen's hands-on time; waits (Google review, the 14 days) are listed separately. The account steps Siphon
already did (developer verification, device check, payments profile, EU trader status) count for every app on the
account, so they aren't repeated here.

## 0. Before Stephen Starts: Code Work (Supervisor; Blocks Step 3)

Both apps only build **debug test APKs** today (`reptile-apk.yml`, `isopod-apk.yml`, signed with the shared test key).
Play needs a signed release bundle (`.aab`), like Siphon's `play` workflow makes. Before the first upload:

- [ ] **A Play bundle workflow for each app** (`corkbark-play`, `leaflitter-play`, or one workflow with an app choice):
      `bundleRelease` signed with the upload key already in GitHub secrets (`UPLOAD_KEYSTORE_B64` and the rest; one upload
      key can sign every app on the account), a version code higher on every run, the store stamp (`store: "play"` for
      Corkbark's `build.json`; `ISO_RELEASE=1` for Leaflitter), and a **Pro for everyone** switch for the closed test.
      Neither app has that switch yet: today a store build of Corkbark asks Google Play for Pro, and a store build of
      Leaflitter stops at 5 colonies.
- [ ] **Leaflitter `proOnSale`:** `apps/isopod/app.config.json` has `"proOnSale": false`, so a store build can't sell Pro.
      Turn it on before the products are tested (step 6) and before production.
- [ ] Fix the screenshot bugs reported by the store helper (Corkbark's prey name, the freezer card's missing separator),
      then remake the images with the commands above and look at each one.
- [ ] Confirm both privacy pages load (the Pages workflow publishes `site/` from `main`):
      https://stephenevans0906.github.io/ha-animal-room-cards/reptile-privacy.html and
      https://stephenevans0906.github.io/ha-animal-room-cards/isopod/privacy.html

## 1. Google Groups For Testers (10 Min, Both Apps)

- [ ] https://groups.google.com → **Create group** → name `corkbark-testers`, email `corkbark-testers@googlegroups.com`,
      "Anyone on the web can join", members can see posts. Join link: `https://groups.google.com/g/corkbark-testers`.
- [ ] Same for `leaflitter-testers` (`https://groups.google.com/g/leaflitter-testers`).
- [ ] Pin a welcome post in each (Siphon's `docs/launch/testers.md` section 1, with the app name and links swapped).

## 2. Create Both Apps (5 Min Each)

- [ ] Play Console → **Create app**: `Corkbark: Reptile Keeper`, English (United States), App, Free, tick both
      declarations, **Create app**.
- [ ] Again: `Leaflitter: Isopod Keeper`, same answers.

## 3. Internal Testing Upload (10 Min Each; Needs Step 0)

The first upload fixes the package name for good, and products can only be made after a billing bundle is uploaded.
- [ ] Run the Corkbark Play bundle workflow with **Pro for everyone off**; download the `.aab`.
- [ ] Corkbark → Test and release → Testing → **Internal testing** → Testers: add your own Gmail (and any license
      testers) → **Create new release** → accept **Play App Signing** → upload the `.aab` → Save → roll out (no review).
- [ ] Same for Leaflitter (after `proOnSale` is on).
- [ ] Settings (all apps) → **License testing**: your Gmail is already there from Siphon; nothing to add unless a new
      tester buys.

## 4. App Content (25 Min Each)

Answers, in Play's order, in each app's `play-console.md` section 2:
- [ ] Privacy policy · App access (no special access) · Ads (No) · Content rating (All Other App Types → Everyone) ·
      Target audience (13-15, 16-17, 18+) · News (No) · Data safety (No data collected or shared) · Government (No) ·
      Financial features (none) · Health (No) · Advertising ID (No).
- [ ] Corkbark done · [ ] Leaflitter done

## 5. Main Store Listing (20 Min Each)

Grow users → Store presence → **Main store listing**, texts from each `listing.md`:
- [ ] App name, short description (Corkbark 79, Leaflitter 80 characters), full description (Corkbark 3,956,
      Leaflitter 2,601 of 4,000).
- [ ] Icon `icon-512.png`, feature graphic `feature-graphic.png`, the 8 phone screenshots in order 1 to 8. Skip tablets.
- [ ] Store settings: category **Lifestyle**, tags (Pets first), contact email siphon.app.help@gmail.com. **Save**.
- [ ] Corkbark done · [ ] Leaflitter done

## 6. Pro Products, Base Plans, Trial (20 Min Each, Plus 15 Min To Test A Purchase)

Each app's `play-console.md` section 3, step by step:

| | Corkbark | Leaflitter |
| --- | --- | --- |
| One-time (lifetime) | `reptile_pro` · $69.99 | `isopod_pro` · $44.99 |
| Subscription | `reptile_pro_sub` | `isopod_pro_sub` |
| Base plan `monthly` (1 month) | $3.99 | $2.99 |
| Base plan `yearly` (1 year) | $29.99 | $19.99 |
| Offer on `yearly` | `yearly-trial`: 7 days free, new customers | `yearly-trial`: 7 days free, new customers |
| Free tier | 5 active animals | 5 active colonies (3 until Dec 30 2026) |

- [ ] Corkbark: lifetime, subscription, `monthly`, `yearly`, `yearly-trial`, each **Activated**.
- [ ] Leaflitter: the same.
- [ ] Install each from the internal test link on your phone and buy each plan with the test card (Yearly shows
      "7-Day Free Trial"); refund with Remove entitlement in Order management afterwards.

## 7. Closed Test (15 Min Each, Then Review: Hours To A Few Days)

- [ ] Run each Play bundle workflow with **Pro for everyone on**; download both `.aab` files.
- [ ] Closed testing → Countries/regions: **United States** only → Testers: the Google Group email, feedback email
      siphon.app.help@gmail.com → **Create new release** → upload → release notes ("What's New" in `listing.md`) →
      Next → Save → **Send for review**.
- [ ] Corkbark sent · [ ] Leaflitter sent
- [ ] Keep license testers off the closed list (a phone on both tracks gets the higher version code; see
      `store/PLAY_CONSOLE.md` "Testing a purchase without paying").

## 8. Recruit Testers (30 Min Each, Spread Over A Few Days)

- [ ] When review passes, copy each **Join on the web** link and check it matches
      `https://play.google.com/apps/testing/app.onemoretank.reptiles` / `.../app.onemoretank.isopods`.
- [ ] Ask group admins, then post `testers-post.md` with its one screenshot in Facebook reptile groups (Corkbark) and
      isopod groups (Leaflitter). Aim for 15 to 20 per app, so 12 stay for 14 days.
- [ ] Day 2: check each closed test's opted-in count; message anyone who joined the group but didn't opt in.

## 9. The 14 Days (5 Min Every Few Days)

- [ ] Post a short "what to try" every few days (Siphon's `docs/launch/testers.md` section 6 plan, renamed).
- [ ] Keep each count at 12 or more every day; add spares if someone leaves.

## 10. Production (30 Min Each, Then Google's Review: Up To 7 Days)

- [ ] Day 15: Dashboard → **Apply for production** (testers, how you found them, feedback, what changed;
      `docs/launch/testers.md` section 7).
- [ ] When approved: Production → Countries/regions **United States** only. Run the Play bundle workflow with **Pro for
      everyone off** (a new run: never promote the closed-test bundle), Production → Create new release → upload →
      release notes → Send for review.
- [ ] Tell the closed testers their free Pro ends with the production build (nothing is deleted).
- [ ] Once live, put each app's Play link in the other apps' "More From One More Tank Studio" rows (today Leaflitter
      shows "Coming Soon" in Corkbark).

## Time At A Glance

| Step | Hands-on (both apps) | Wait |
| --- | --- | --- |
| 0. Code work (supervisor) | none for Stephen | about half a day of agent work and CI |
| 1-2. Groups, create apps | 20 min | none |
| 3. Internal upload | 20 min | minutes |
| 4. App content | 50 min | none |
| 5. Store listing | 40 min | none |
| 6. Products and a test purchase | 70 min | products can take up to a few hours to show in the app |
| 7. Closed test release | 30 min | review: hours to a few days |
| 8. Recruiting | 60 min over a few days | testers trickle in |
| 9. 14 days | about 30 min in all | 14 days |
| 10. Production | 60 min | review up to 7 days each |
| **Total** | **about 6 hours of Stephen's time** | **about 3 to 4 weeks from start to live** |

## Decision (2026-12-28): Testers Community Again

Stephen will buy Testers Community's plan again, once per app (as Siphon: `docs/launch/testers.md`), once each closed test
is approved. When bought, add their group (`testers-community@googlegroups.com`, or whatever they name) to that app's
Closed testing track alongside `corkbark-testers` / `leaflitter-testers`. The 14 days count from when 12 testers have opted in.

