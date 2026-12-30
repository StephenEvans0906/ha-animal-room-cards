# Corkbark Update 1: What's New On Google Play (30 Dec 2026)

The first update to Corkbark's closed test on Google Play. Covers every user-facing change on `main` since the live Play
bundle (versionCode 5, versionName 1.0, from `f87bdf5`, 28 Dec). The coverage file is
`docs/launch/notes/corkbark-play-next.json`; `roomapps-play` runs `node scripts/notes-check.js corkbark play` before the
bundle is published. The iPhone text (longer) is `store/ios-corkbark/release-1.0.1.md`; the in-app card is
`apps/reptile/www/whatsnew.json`.

## Google Play: What's New (Paste Into Play Console)

```
Thanks for testing Corkbark! New:
• Care guide: 1,466 reptiles and amphibians
• Care from close relatives is clearly marked
• Add Your Own Species
• Add A Job: your own jobs for any animal
• Answer reminders: Fed, Refused or Done
• One reminder per animal, stacked
• Tap a status tile to log it
• Quick menus and a tidy quick-action grid
• What To Buy and Bag Size for the freezer
• Calmer screens, no cut-off text
• Many fixes
```

(427 characters; the limit is 500. Check the count Play Console shows before saving: it counts each bullet and line break.)

In Play Console the release notes box takes the language tags around the text:

```
<en-US>
Thanks for testing Corkbark! New:
...the lines above...
</en-US>
```
