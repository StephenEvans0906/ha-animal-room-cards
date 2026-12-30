## Left Different On Purpose

These are allowed in `allow.json` (test3549-3554 accept them and nothing else):

- **Siphon's photo badge on a tank thumbnail** (`.phbtn.addmini`, main list): a 40px camera badge sitting on the
  thumbnail's corner, not a button in the page's flow. A kit 48px button would cover the photo. Corkbark and Leaflitter
  add photos from the detail page's Photos tab (the kit's `.k-btn`).
- **The chart bars in Leaflitter's full Money pop-up** (`.mbar`, "See All Money ›"): each bar is a button so TalkBack
  can read a month's totals, but it is a data mark drawn as a bar, not a button the kit styles. Its breakdown table's column sort headers (`.mthb`) stay the pop-up's own too: the kit's round icon button spilled their words (test522). The pop-up's period
  label, tabs and chips are the kit's. Siphon and Corkbark open their kit Money screen instead of this pop-up.
  Siphon's kit Money screen shows the same chart under its In / Spent / Net tiles, so its bars are allowed on Siphon's
  Money screen too (Dec 30 2026, when the chart came up within the audit's first screen).

- **Siphon's water change pick in Add A Tank** (`#wcq .qb`: "🔔 Remind Me Every 7 Days" and its partner): a two-up
  segment of long labels that wrap at 2× text. The kit's chip and button both cut them short at 2× (test522), so they
  keep Siphon's own wrapping segment buttons and their emoji until the kit has a wrapping two-up choice.

The display font weight (`--k-display-weight`: Leaflitter 700, the others 600) is a per-app token, as the owner decided.
