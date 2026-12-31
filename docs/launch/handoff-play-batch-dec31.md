# Handoff: Google Play Update For All 3 Apps (Closed Testing), Dec 31 2026

For the PC session (browser). Stephen said yes on Dec 31: one Android batch, all three apps, then a pause of 1-2 weeks.
Three new bundles are built from main (commit 25463a7) and are waiting on GitHub. Each goes to that app's **Closed testing**
track as a new release. **Not production.** These bundles have Pro for everyone, so they must never be promoted to production.

## 1. Download The Three Bundles
Sign in to GitHub as Stephen and open https://github.com/StephenEvans0906/ha-animal-room-cards/releases. Corkbark and
Leaflitter are drafts, so they only show up when you're signed in.

| App | Release | File | Version |
|---|---|---|---|
| Siphon | "Siphon For Google Play (Latest Bundle)" (tag play-latest) | siphon.aab | 1.0.12 (versionCode 12) |
| Corkbark | the draft whose notes say "Play build 9 ... of Corkbark ... from 25463a7" | corkbark.aab | 1.0 (versionCode 9) |
| Leaflitter | the draft whose notes say "Play build 10 ... of Leaflitter ... from 25463a7" | leaflitter.aab | 1.0 (versionCode 10) |

Download only the `.aab` files. The `-play-check.apk` files are only for checking, so skip them. Check that each release's
notes say **from 25463a7**. An older draft (from ab24e9e) may also be listed. Don't use it, because it's missing today's fixes.

## 2. Upload Each One (Play Console)
For each app: Play Console → the app → Test and release → Testing → **Closed testing** → the track testers are on
(Alpha) → **Create new release** → upload the `.aab` → Release name: leave Play's default → Release notes: paste the
block below for that app (including the `<en-US>` tags) → Next → **Save and publish** (or Send for review).
- If Play warns that the new release doesn't include an earlier one's version codes, that's expected. Each new
  versionCode replaces the old one.
- Check the character count Play shows. Each block is under 500.
- Leave the track's countries and testers as they are.

### Siphon
```
<en-US>
Thanks for testing Siphon! New:
• Free daily reminder summary
• Pro: a reminder per task, 5+ as one
• On These Days for Regular Doses and jobs
• Log All saves every tank at once
• Your plan on More > Siphon Pro
• Loss button on livestock rows
• Out Of Range warnings as you log
• Fish-in cycling advice
• Careful tankmates for bettas
• Fractions like 1/2 in number boxes
• Easier with TalkBack and big text
• ‹ Back from a form to Log
• Other no longer flagged in Money
• Many fixes
</en-US>
```

### Corkbark
```
<en-US>
Thanks for testing Corkbark! New:
• Done For All counts what it logs
• Gravid and In Blue start on Skip
• One-tap Refused and Shed
• Gravid and hatchling feeding pauses
• Free temp and humidity charts
• Free What's Normal tips
• One daily reminder summary
• Add A Job, with On These Days
• Spreadsheet import brings it all
• Thaw card and What To Buy
• Weekly Automatic Backup
• Pro: Cloud Backup, Genetics Calculator, Govee
• Care guide: 1,466 species
• ‹ Back from a form to Log
• Many fixes
</en-US>
```

### Leaflitter
```
<en-US>
Thanks for testing Leaflitter! New:
• Log All Due and a bin-by-bin round
• Springtails don't count toward Free's 5
• Free for 5 colonies, up from 3
• Away Mode and plain words
• Problems in words, with what to do
• Breeding reserve per line, Sale Stock
• Trades and refunds kept apart
• Pro: claims, holds, shipping costs
• One nightly reminder summary
• Add A Job, with On These Days
• Import keeps lineage, Undo Last Import
• Automatic Backup, Cloud Backup (Pro)
• ‹ Back to Log, many fixes
</en-US>
```

## 3. Corkbark: Bluetooth Questions
Corkbark now asks for Bluetooth permission so it can read Govee sensors. If Play asks about it (a permissions or Data
safety prompt): the readings come only from the user's own sensor, stay on the phone with the animal's record, aren't
shared, and no location is read (Android 11 and older ask for location for any Bluetooth scan). Nothing is sent to us.
With Govee Cloud (optional, Pro only), the user's own Govee key stays on the phone and goes only to Govee to read their
sensors; nothing about the animals is sent. That matches the privacy page (site/reptile-privacy.html). If Play's Data
safety form asks about it, or asks a question these answers don't cover, stop and ask Stephen. Don't change Data safety
on your own.

## 4. App Store Connect: Siphon Not On Mac (Stephen, Dec 31)
Siphon 1.0.5 adds iPad, and once an app runs on iPad Apple offers it on Apple Silicon Macs ("Designed for iPad") by
default. Stephen said turn it off: nobody has checked Siphon on a Mac.
App Store Connect → Apps → Siphon → Pricing and Availability → **iPhone and iPad Apps on Apple Silicon Macs** → turn off
"Make this app available" (untick it) → Save. Do the same for Corkbark and Leaflitter if they show it as on (their iPad
support is already out). Don't change anything else on that page.

## Done
Tell Stephen, per app: Mac availability now off (part 4); and for Play: uploaded, the version shown, and its status (In review / Published). Also mention any warning Play
showed. The cloud session records it in docs/launch/releases.json and RELEASES.md's Log.
