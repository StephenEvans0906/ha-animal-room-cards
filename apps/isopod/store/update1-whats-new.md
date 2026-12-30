# Leaflitter Update 1: What's New On Google Play (30 Dec 2026)

The first update to Leaflitter's closed test on Google Play. Covers every user-facing change on `main` since the live Play
bundle (versionCode 6, versionName 1.0, from `f87bdf5`, 28 Dec). The coverage file is
`docs/launch/notes/leaflitter-play-next.json`; `roomapps-play` runs `node scripts/notes-check.js leaflitter play` before
the bundle is published. The iPhone text (longer) is `store/ios-leaflitter/release-1.0.1.md`; the in-app card is
`apps/isopod/src/whatsnew.json`.

## Google Play: What's New (Paste Into Play Console)

```
Thanks for testing Leaflitter! New:
• Species guide: 201 species and morphs
• Care from close relatives is clearly marked
• Add Your Own Species
• Add A Job: your own jobs for any colony
• Answer reminders: Misted + Fed or Done
• One reminder per colony, stacked
• Tap a status tile to log it
• Tap Due or Problems to open Today
• A tidy quick-action grid
• Calmer screens, no cut-off text
• Many fixes
```

(402 characters; the limit is 500. Check the count Play Console shows before saving: it counts each bullet and line break.)

In Play Console the release notes box takes the language tags around the text:

```
<en-US>
Thanks for testing Leaflitter! New:
...the lines above...
</en-US>
```
