# Log All data loss and the Pro plan page (Dec 30 2026): commits to fold into the next-update coverage files

From the s-fishroom simulated user (Siphon iOS 1.0.2): Today's Log All saved tanks one by one, and closing the app right
after the tap kept 6 of 11 feeds with no word on which were lost; More → Siphon Pro showed only a thank-you line. Each line:
short sha · app(s) · one plain-English user-facing line for the notes. Not yet in any coverage file.

- eefd0761 · Siphon · Log All on Today saves every tank in one go: closing the app right after the tap can no longer keep some tanks and lose the rest.
- eefd0761 · Siphon · While Log All saves, the row says "Saving 11 Tanks…" and can't be tapped again; the toast says the exact count ("Logged Feeding For 11 Tanks") and Undo takes them all back.
- eefd0761 · Siphon · Log For Several Tanks, the shrimp rack water change, Active Tanks, Edit Tank's entries and a new tank's starting fish each save as one change too.
- eefd0761 · Siphon, Leaflitter · If a change is ever cut off and undone, the next start names what was undone ("11 Log Entries (Endler Colony · Fed, …)") with a Redo button that saves it again.
- eefd0761 · Leaflitter · Tend All, Bulk Add and Split each save as one change, and Tend All reads Saving… while it works.
- eefd0761 · Corkbark · A save that touches several lists (Done For All, a feeding with the freezer) is finished at the next start if the app was closed mid-save, never left half done; Save reads Saving… while it works.
- eefd0761 · Siphon, Corkbark, Leaflitter · More → Pro shows your plan and its renewal or end date, Upgrade To Lifetime for subscribers, and Manage Subscription (the store's own subscription page).
- a1d87be9 · Leaflitter · The Tending Round's All Done and Several Colonies save every job in one go.
