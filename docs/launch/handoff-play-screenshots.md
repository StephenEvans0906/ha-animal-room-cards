# Handoff: New Phone Screenshots On Google Play (All 3 Apps)

For the PC session (browser). Stephen approved these sets on Dec 29, 2026. The phone screenshots change, and the
feature graphic (see Feature Graphics below): leave the text, icon, tablet screenshots and video alone.

AI disclosure: if Play asks whether these images were created or edited using AI, the screenshots are NOT AI: they are
real screens of the running app (made-up sample data) and our own real photos. The new feature graphics are NOT AI
either. The app icon stays declared as AI (it was drawn with an AI assistant).

Get the images from GitHub (public repo StephenEvans0906/ha-animal-room-cards, branch main). Download each PNG with
its raw link, `https://raw.githubusercontent.com/StephenEvans0906/ha-animal-room-cards/main/<path>`, into a new folder on the PC.

| App (Play Console) | Package | Folder | Files, in this order |
|---|---|---|---|
| Siphon | app.siphon.tanks | store/screenshots-v2/ | 1-glance, 2-today, 3-tankmates, 4-quick, 5-money, 6-jobs, 7-free, 8-share |
| Corkbark | app.onemoretank.reptiles | store/reptile/screenshots-v2/ | 1-glance, 2-fed-refused, 3-prey-size, 4-care-guide, 5-refusals, 6-uvb-bulb, 7-freezer, 8-free |
| Leaflitter | app.onemoretank.isopods | apps/isopod/store/screenshots-v2/ | 1-colonies, 2-care-days, 3-lines-pure, 4-splits, 5-selling, 6-guide, 7-money, 8-free |

All files are .png, 1080x1920. Don't upload compare.png.

## Steps (each app)
1. Play Console (account "One More Tank Studio") → the app → Grow users → Store presence → Main store listing.
2. Phone screenshots: remove the current ones, then upload the 8 new ones in the order above. Images 1 and 2 are one
   wide picture split in two, so their order matters most.
3. Save, then send the change for review. If it asks to send other unsent changes too, list them for Stephen instead
   of sending.
4. Check the listing preview shows 1-8 in order.

## Feature Graphics
Each new feature graphic (1024x500, 24-bit PNG, no alpha) is made only from our own real photos and a real screen of the
running app, with the app's name and one line of text; no app icon, no drawn art (scripts/feature-graphic-v2.js).

| App (Play Console) | Raw link | Photo and screen in it |
|---|---|---|
| Siphon | https://raw.githubusercontent.com/StephenEvans0906/ha-animal-room-cards/main/store/feature-graphic-v2.png | Stephen's planted betta tank; the Tanks screen |
| Corkbark | https://raw.githubusercontent.com/StephenEvans0906/ha-animal-room-cards/main/store/reptile/feature-graphic-v2.png | Jennie's day gecko vivarium; the Animals screen |
| Leaflitter | https://raw.githubusercontent.com/StephenEvans0906/ha-animal-room-cards/main/apps/isopod/store/feature-graphic-v2.png | Jennie's orange isopod; the Colonies screen |

Each app: Main store listing → Graphics → Feature graphic: replace the current one with the new file, then save (send it
for review with the screenshots). If Play asks, declare the feature graphic NOT created or edited using AI (real photos
and real app screens only). The icon stays declared as AI: don't change the icon or its answer.

## Tablet Screenshots
Same headlines and photos as the phone sets, drawn on the real tablet layout (made by the same three scripts with
`--tablet`). Main store listing → **7-inch tablet screenshots**: the `tablet-7/` folder (1440x2560); **10-inch tablet
screenshots**: the `tablet-10/` folder (1800x3200). Both 9:16 PNG, under 8 MB each. Same file names and order as the phone
set in each app (1 and 2 are one wide picture split in two). Don't upload compare-tablet.png.

| App | 7-inch slot | 10-inch slot | Files, in this order |
|---|---|---|---|
| Siphon | store/screenshots-v2/tablet-7/ | store/screenshots-v2/tablet-10/ | 1-glance, 2-today, 3-tankmates, 4-quick, 5-money, 6-jobs, 7-free, 8-share |
| Corkbark | store/reptile/screenshots-v2/tablet-7/ | store/reptile/screenshots-v2/tablet-10/ | 1-glance, 2-fed-refused, 3-prey-size, 4-care-guide, 5-refusals, 6-uvb-bulb, 7-freezer, 8-free |
| Leaflitter | apps/isopod/store/screenshots-v2/tablet-7/ | apps/isopod/store/screenshots-v2/tablet-10/ | 1-colonies, 2-care-days, 3-lines-pure, 4-splits, 5-selling, 6-guide, 7-money, 8-free |

Only upload these once Stephen approves them (they are new, unlike the phone sets above): remove the current tablet
screenshots in each slot first. No iPad sets: all three iOS apps are iPhone-only, so App Store Connect asks for none.

## Done
Tell Stephen per app (screenshots and feature graphic): saved and sent for review, or what stopped you. Note it in docs/launch/RELEASES.md's Log if you can
commit; otherwise the cloud session will.

## Siphon Full Description (Update, Dec 30)
The live Play description still says 554 animals and 167 plants. Replace Siphon's Full Description (Main store listing)
with the text under "## Full Description (Max 4000)" in store/listing.md, from "Siphon keeps the whole fish room" through
"Made by a fish keeper ... more than one tank." (3,996 characters; keep the line breaks and bullets). It now says 3303
species and 913 plants and adds Quick menus and Add A Job. Leave the short description and title as they are.
Send it for review together with the feature graphic change.
