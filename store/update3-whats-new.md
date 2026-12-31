# Siphon Update 3: What's New On Google Play (31 Dec 2026)

The next closed-test update on Google Play, the one halfway through the 14-day closed test (Jan 2, 2027,
`docs/launch/RELEASES.md`). Covers every user-facing change on `main` since the live Play bundle (versionCode 10,
versionName 1.0.10, from `237256f`, Dec 29). The coverage file is `docs/launch/notes/siphon-play-next.json`; `play` runs
`node scripts/notes-check.js siphon play` before the bundle is published. The iPhone text (longer) is
`store/ios/release-1.0.4.md`; the in-app card is `app/www/whatsnew.json` (its newest entry, play 1.0.11 / iPhone 1.0.4).

## Google Play: What's New (Paste Into Play Console)

```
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
```

(482 characters; the limit is 500. Check the count Play Console shows before saving: it counts each bullet and line break.)

In Play Console the release notes box takes the language tags around the text:

```
<en-US>
Thanks for testing Siphon! New:
...the lines above...
</en-US>
```

## Version Numbers

The play workflow sets both from its run number: the last was 10, so this one is versionCode 11, versionName 1.0.11 or
higher. Always start a new run (Re-run jobs reuses the number, which Play refuses).
