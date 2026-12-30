# Siphon: Store Videos

Made by `node scripts/store-video.js siphon` from the real app UI (the Dec 27-29 2026 look) in Chromium, with the
made-up sample data of the v2 screenshots (no real names), the clock at Sun Dec 20 2026 10:00, Pro on. A soft circle shows
each tap; the captions carry it with the sound off. Nothing here has been uploaded anywhere.

| File | What | Spec |
|---|---|---|
| preview-886x1920.mp4 | App Store app preview, 6.9" / 6.5" iPhone slot (App Store build, iOS status bar drawn) | 886x1920, 30 fps, H.264 High 4.0 ~10 Mbps, silent stereo AAC 256 kbps, 23.7 s, 6.5 MB |
| poster.png | The preview's poster frame (the frame at 2.2 s, frame 66: pick the same time code in App Store Connect) | 886x1920 PNG |
| promo-1920x1080.mp4 | Google Play's YouTube promo (Play build), the screen over the app's own photo, blurred | 1920x1080, 30 fps, H.264 High ~8 Mbps, silent AAC, 23.6 s, 5.9 MB |

The promo follows docs/launch/promo-video.md: no "free", prices, "best", sale words or calls to action. Upload it to YouTube
as Unlisted (Made for kids: No, monetization off) and paste the link in Play Console › Main store listing › Video.

## App Preview Timeline (seconds)

| Time | Caption | On screen |
|---|---|---|
|  0.0– 6.5 | Water Change: Tap, Pick 30%. Logged. | Tanks tab → tap Guppy Tank → Water Change → 30% → "Logged: Water Change · Guppy Tank · 30%" with Undo; the tile says In 7d |
|  6.5–13.1 | Will It Fit?: Check A Betta Against Your Tank | Planted Community → Will It Fit? → type "Betta" → pick it: 1 Conflict To Check (may eat the tetras, cories and shrimp), 3 Good To Go, shared water ranges |
| 13.1–19.3 | Today: Every Job, Every Tank | Today tab: Due Now, Feeding, Done Today → Done on Clean HOB Filter → Tap Again → logged, 4 Of 9 Done |
| 19.3–23.7 | Money: Know What The Hobby Really Costs | Money tab, December: In / Spent / Net, Purchase / Sale, the latest entries and the year's bars |

## Promo Timeline (seconds)

| Time | Caption | On screen |
|---|---|---|
|  0.0– 6.5 | Water Change: Tap, Pick 30%. Logged. | Tanks tab → tap Guppy Tank → Water Change → 30% → "Logged: Water Change · Guppy Tank · 30%" with Undo; the tile says In 7d |
|  6.5–13.1 | Will It Fit?: Check A Betta Against Your Tank | Planted Community → Will It Fit? → type "Betta" → pick it: 1 Conflict To Check (may eat the tetras, cories and shrimp), 3 Good To Go, shared water ranges |
| 13.1–19.3 | Today: Every Job, Every Tank | Today tab: Due Now, Feeding, Done Today → Done on Clean HOB Filter → Tap Again → logged, 4 Of 9 Done |
| 19.3–23.6 | Money: Know What The Hobby Really Costs | Money tab, December: In / Spent / Net, Purchase / Sale, the latest entries and the year's bars |
