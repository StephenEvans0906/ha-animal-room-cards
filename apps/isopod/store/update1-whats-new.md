# Leaflitter Update 1: What's New On Google Play (30 Dec 2026, rewritten 31 Dec)

The first update to Leaflitter's closed test on Google Play. Covers every user-facing change on `main` since the live Play
bundle (versionCode 6, versionName 1.0, from `f87bdf5`, 28 Dec). The coverage file is
`docs/launch/notes/leaflitter-play-next.json`; `roomapps-play` runs `node scripts/notes-check.js leaflitter play` before
the bundle is published. The iPhone text (longer) is `store/ios-leaflitter/release-1.0.1.md`; the in-app card is
`apps/isopod/src/whatsnew.json`.

## Google Play: What's New (Paste Into Play Console)

```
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
```

(492 characters; the limit is 500. Check the count Play Console shows before saving: it counts each bullet and line break.)

In Play Console the release notes box takes the language tags around the text:

```
<en-US>
Thanks for testing Leaflitter! New:
...the lines above...
</en-US>
```
