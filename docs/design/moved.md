# Where Everything Moved (Redesign B)

The Siphon app now has a bottom bar: **Tanks · Today · Money · More**. It opens on Tanks; the Today widget's header, Next Up and reminder notifications open Today. Every feature of the old one-page layout is still
there; this is where each one went. The Home Assistant dashboard's Fish Room card is unchanged (test510).

## The Old Main Page

| Before | Now |
|---|---|
| Summary line under the title ("1 WC Due · 1 Water Warning …") | **Today** tab: the tasks themselves, and a count badge on the Today icon |
| 🧾 Purchase, 💵 Sale (header) | **Log** button → pick a tank → Purchase / Sale; **Tanks** ⋮ → Log A Purchase / Log A Sale; **Money** header |
| 🔍 Search (header) | Search icon in the **Today** and **Tanks** top bars |
| 🧮 Calculators (header) | **Tanks** ⋮ → Calculators; **More** → Calculators; a tank's ⋮ → Calculators; the links in Log Something |
| ➕ Tank (header) | **Tanks** top bar **+** |
| 💰 Money tile | **Money** tab |
| Tank tiles, grouped by Fish / Shrimp / Invert … | **Tanks** tab: photo cards, filter chips (All, Fish, Invertebrates, …) |
| 💧 Change All Shrimp Tanks (Shrimp heading) | **Tanks** ⋮ → Change All Shrimp Tanks (when there are shrimp tanks) |
| 📦 N On Order (header) | **Tanks** ⋮ → On Order (N); each tank card's chip; Money |
| Planned, Supplies, General Purchases & Sales, Archived | Bottom of the **Tanks** tab, as before |
| ⬇️ Export | **Tanks** ⋮ → Export; **More** → Backup & Restore → Export A Backup File |
| Sample tank banner, Clear Samples / Remove Sample Tank | Top of **Today** and **Tanks** |
| ⚙️ Backup & Phone Data (link at the bottom) | **More** tab |
| 🐟 Open Siphon (back from Phone Data) | The bottom bar, or Android Back |

## A Tank (Was One Long Popup)

The tank is a full-screen page: back arrow, name, Share, ⋮, the photo whole, then **Overview · Water · Livestock · Log**.

| Before | Now |
|---|---|
| Warnings (banners), quick buttons (💧 10/30/50% WC, Fed, Test, Filter, Trim, Treat, doses, Molted), treatment course | **Overview** |
| Status (Last Water Change, Filter Clean, Tested, Fed, Started, Estimate, molts) | **Overview**: four cards (Water Change, Feeding, Last Test, Gear), then Status |
| On Order, Regular Doses, Equipment (✓ buttons), Tank Details | **Overview** |
| Water Tests, 📈 Graph, 💡 insights, Rising / Falling / Swing | **Water** (graph open first, then Last Test) |
| Livestock (ⓘ, photos, species chips, Moved / Sold Out), 🛒 Will It Fit?, Tank Map / plants, Plant Guide care cards and Plant Tips, Species tips | **Livestock** |
| Your Usual Rhythm and Use My Usual N Days (Smart Reminders) | **Overview**, in Status; a tank's habit line also shows on its Tanks card |
| Log Something, Recent | **Log** |
| 📷 Add Photo | ⋮ → Add Photo; "Add Photo" on Overview when there is none |
| 📸 Share Tank | Share icon in the top bar; ⋮ → Share Tank |
| 📖 Tank Journal | ⋮ → Tank Journal; **More** → Tank Journal |
| ✏️ Edit, ↪️ Move, 🧮 Calculators, 🗄️ Archive (footer) | Edit Tank and Move Livestock buttons on Overview; all of them in ⋮ (Archive: tap twice) |
| ♻️ Unarchive (archived tank) | **Overview**, as before |
| — | **Log** button (bottom right) opens the Log sheet for this tank |

## Edit Tank

Same boxes, grouped in sections that open and close: Basics, Schedules, Livestock, Equipment, Water Targets, Regular
Doses, Plants, More Notes. "Button Says" / "Second Button" are now "Log It As" / "Also Offer" (app only).

## Phone Data → More

| Before (one long page) | Now (More → …) |
|---|---|
| Siphon Pro (status, Unlock, Preview Free Version) | Siphon Pro (the big row at the top) |
| On This Phone, Undo Last Sync, Automatic Backup (restore, older, share), Cloud Backup, Restore A Backup (import file / paste), the import preview | Backup & Restore (plus the new Export A Backup File) |
| Phone Reminders | Phone Reminders |
| Units, Main Page (Money On The Main Page) | Units & Display |
| Import From Spreadsheet Or App | Import From A Spreadsheet |
| Tank Journal | Tank Journal (opens it) |
| Help → Show Quick Tips | Quick Tips (opens them) |
| Feedback, Report A Problem | Help & Feedback |
| About (Rate On Google Play), Privacy Policy, storage, build line (7 taps for the owner link) | About |
| Home Assistant (owner only, after 7 taps; never on Play builds) | Home Assistant (listed only once unlocked) |

## New

- **Today**: the widget's list in the app, with a progress bar, Due Now / Feeding / Done Today / Upcoming. Siphon Pro:
  tap a task's circle twice to log it (Undo in the snackbar). Free: the rows open their tank; the footer offers Pro.
- **Log** button on Today, Tanks and a tank page: pick a tank, then what you did.
- Android Back walks back: menu or sheet → editor → a tank tab → Overview → the list it came from → Tanks → leaves the app.
