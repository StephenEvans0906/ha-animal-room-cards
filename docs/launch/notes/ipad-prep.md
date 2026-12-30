# iPad prep (Dec 30 2026): commits to fold into the next-update coverage files

How to turn iPad on: docs/launch/ipad.md. Each line: short sha · app(s) · one plain-English user-facing line for the notes.
Not yet in any coverage file; the notes helper folds them in.

- 44fcdf21 · Siphon, Corkbark, Leaflitter (shared app kit) · On an iPad the app says "iPad" instead of "phone" ("On This iPad", "iPad Reminders", "Backup & iPad Data"); Siphon's Tanks show two columns on narrow-wide screens from 480 px (a phone sideways, Split View on a tablet) instead of one stretched column.
- 1570e0ab · Siphon, Corkbark, Leaflitter (shared app kit) · On an iPad, "restored", "data is unchanged" and problem report lines also name the iPad.

Not user-facing (for the record):
- 66c13083 · all three · The iPad switch (store/ipad.json, all off) and Siphon's iPad orientations in Info.plist (used only once iPad is on).
- 8d2f9d64 · all three · 13" iPad store screenshots (store/ios*/screenshots-v2/ipad-13), not uploaded.

Until a switch in store/ipad.json is on, every iOS build stays iPhone-only, so the iPad words show only where an iOS
build's WebView reports an iPad or a Mac (then they say "Mac"), and in full once iPad ships. On Android only Siphon's
480 px Tanks change is visible.
