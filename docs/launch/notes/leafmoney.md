# Leaflitter selling and Money (Dec 30 2026): fix commits for the next-update notes

From the seller persona in docs/launch/sim-leaflitter.md. Each line: short sha · app(s) · one plain-English user-facing
line for the notes. Not yet in any coverage file; the notes helper folds them in.

- 4fdbd9ce · Leaflitter · Logging a trade no longer fills in Total Received from the bin's price, so a trade with no money isn't counted as income.
- 4fdbd9ce · Leaflitter · A sale with no bin picked now picks the bin its name matches (tap Save again), or asks which bin, so the count goes down. Money's Need A Look flags a sale of isopods with no bin.
- 4fdbd9ce · Siphon, Corkbark · Money's Need A Look flags a sale of fish, shrimp or snails with no tank (Siphon) and an animal sale with no animal (Corkbark).
- f32b8f75 · Leaflitter · The Available List keeps one breeding group per line across all its bins, not 20 in every bin, so splitting a line into starter bins no longer hides its stock. A new Sale Stock switch in Edit Bin puts every animal in that bin up for sale.
- f32b8f75 · Leaflitter · A Ready you type on the Available List is kept (only more than your bins hold is refused), and lines you turn off stay off next time.
- f32b8f75 · Leaflitter · A DOA refund is now its own entry on the day it was reported, shown as Refunds in Money, Breeder Money, the Sales Log and the Money CSV. The CSV's amounts are rounded to the cent.
- f32b8f75 · Leaflitter · A buyer's page counts Paid claims in Paid You (and says how much isn't logged as a sale yet).
- f32b8f75 · Leaflitter Pro · A waitlist entry has a Claim button that fills in the claim; adding it takes them off the waitlist.
- aaed6ea0 · Leaflitter Pro · Sales take Shipping Charged and Postage Paid; Money shows both, and the net is your profit. Free shows them as a Pro prompt.
- aaed6ea0 · Leaflitter · A heat or cold pack you ship takes one off your Heat Packs supply.
- aaed6ea0 · Siphon, Corkbark, Leaflitter · The Sale form remembers the last platform; Leaflitter's Shipped row remembers the carrier and pack.
- aaed6ea0 · Leaflitter Pro · Today shows a Selling card while claims are open: claimed, held, holds that ended (in red) and paid orders waiting to ship.

## Store text to update

- site/leaflitter/help/index.html, "How Do I Post An Available List?": "(each bin keeps a breeding group)" is now "(each
  line keeps one breeding group across its bins; a Sale Stock bin keeps none)". The store listing doesn't mention it. Leaflitter Pro's list can add
  "shipping charged and postage on sales" and "a Selling card on Today for claims, holds and paid orders".

## Not done (from the seller's list)

- Hold-day reminder notifications (the reminders helper owns notifications).
- Releasing a claim saying who is waiting, buyer rename/merge, claim/sale prices flowing back to the list, Ship All Paid.
- Stop treating a purchase with Category Other as "Missing: Category" (shared Money rule; left for a decision).
