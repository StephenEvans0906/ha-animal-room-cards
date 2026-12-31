# Siphon 1.0.4: free daily reminder, On These Days repeats; one daily summary in Corkbark and Leaflitter (Dec 30 2026)

Commits to fold into the next-update coverage files. Each line: short sha · app(s) · one plain-English user-facing line.

## Commits

- f2cc2bd8 Siphon: Phone Reminders are free as one daily summary at the time you pick ("3 Jobs Due Today: Water Change · Tank A, …"), planned 14 days ahead; Pro keeps a reminder for each task with Log It and Snooze. When Pro ends, the summary carries on and "Pro Has Ended" says so. More shows "Daily Summary · 9:00 AM". (test5950)
- f2cc2bd8 Siphon Pro: when more than 5 tasks are due at once, they come as one summary instead of a stack. (test5951)
- f2cc2bd8 Leaflitter: the Daily Reminder is one summary a night, not one per colony plus a summary (9 to 56 a night in sim runs l-weekly25, l-seller, l-collector). "One Per Colony" (off by default) brings back one each. (test5952)
- f2cc2bd8 Corkbark: one summary a day by default ("6 Animals Due Today"), with "One Per Animal" (off by default) for one each (c-breeder). Reminders are planned 14 days ahead, not 7, so a weekly keeper gets next Sunday's (c-mixed15), and they are planned again after every log and Undo. (test5952)
- 5f46f2f2 Siphon, Corkbark, Leaflitter: "On These Days" repeat for Add A Job, and in Siphon for Regular Doses (Edit Tank). Pick any mix of Sun to Sat. Overdue counts from the latest picked day missed. Older records and builds keep every N days. (test5953)
- 5f46f2f2 Leaflitter: the nightly summary's title names the jobs ("🪲 26 Colonies To Tend: Misting 25 · Protein 4"). (test5952)

## Store Text To Update

Edited in the repo copies; paste into Google Play Console / App Store Connect with the 1.0.4 release.

- `store/listing.md`: "• Phone reminders you can act on (Siphon Pro): Log It, In 2 Hours or Tomorrow, right from the notification" → "• Phone reminders: a free daily summary, or with Siphon Pro one per task: Log It, In 2 Hours or Tomorrow"
- `store/ios/listing.md`: "• Phone reminders you can act on (Siphon Pro): Log It, In 2 Hours or Tomorrow, right from the notification" → "• Phone reminders: a free daily summary, or with Siphon Pro one per task: Log It, In 2 Hours or Tomorrow"
- `site/press/index.html`: "• Phone reminders you can act on (Siphon Pro): Log It, In 2 Hours or Tomorrow, right from the notification" → "• Phone reminders: a free daily summary, or with Siphon Pro one per task: Log It, In 2 Hours or Tomorrow"
- `store/listing.md`: "past years in Money, phone reminders, logging tasks" → "past years in Money, task reminders, logging tasks"
- `site/press/index.html`: "past years in Money, phone reminders, logging tasks" → "past years in Money, task reminders, logging tasks"
- `store/ios/listing.md`: "past years in Money, phone reminders, logging tasks" → "past years in Money, task reminders, logging tasks"
- `store/ios/listing.md`: "Free covers up to 3 active tanks and this year in Money. Pro also adds phone reminders, logging tasks" → "Free covers up to 3 active tanks, this year in Money and a daily summary reminder. Pro also adds a reminder for each task with Log It and Snooze, logging tasks"
- `store/PLAY_CONSOLE.md` (×2): "water insights, phone reminders, the Tank Journal" → "water insights, a reminder for each task with Log It and Snooze, the Tank Journal"
- `store/PLAY_CONSOLE.md`: "`Siphon Pro for life: unlimited tanks, Cloud Backup, reminders and more. One payment.`" → "`Siphon Pro for life: unlimited tanks, Cloud Backup, task reminders and more. One payment.`"
- `store/PLAY_CONSOLE.md`: "`Unlimited tanks` · `Cloud Backup` · `Phone reminders` · `Past years in Money`" → "`Unlimited tanks` · `Cloud Backup` · `Task reminders` · `Past years in Money`"
- `site/index.html`: "and Siphon Pro adds more tanks and phone reminders, beside" → "and Siphon Pro adds more tanks and a reminder for each task, beside"
- `site/index.html`: "with optional phone reminders you can act on: Log It or Snooze right from the notification <span class="pro-tag">PRO</span></li>" → "with an optional daily summary reminder, or reminders you can act on: Log It or Snooze right from the notification <span class="pro-tag">PRO</span></li>"
- `site/index.html`: "logging from the widgets and right on Today, phone reminders, water insights" → "logging from the widgets and right on Today, a reminder for each task with Log It and Snooze, water insights"
- `site/index.html`: "<tr><th scope="row">Phone reminders with Log It and Snooze</th>" → "<tr><th scope="row">Phone reminders: one daily summary</th><td><span class="yes" aria-hidden="true">✓</span><span class="sr-only">Included</span></td><td><span class="yes" aria-hidden="true">✓</span><span class="sr-only">Included</span></td></tr>
          <tr><th scope="row">Phone reminders for each task, with Log It and Snooze</th>"
- `site/help/index.html`: "<p>Yes, with Siphon Pro. Go to <span class="ui">More</span>" → "<p>Yes. Go to <span class="ui">More</span>"
- `site/help/index.html`: "<p>On days something is due you get a notification for each task (grouped together, with one sound)" → "<p>With Siphon Free you get one summary at that time on days something is due, such as "3 Jobs Due Today: 30% Water Change · Reef, …". Tap it to open Today.</p>
    <p>With Siphon Pro, on days something is due you get a notification for each task (grouped together, with one sound; more than 5 at once come as one summary)"
- `site/help/index.html`: "<p>While reminders are on, <b>Remind Me About</b>" → "<p>If Siphon Pro ends, the per-task reminders stop and the daily summary carries on.</p>
    <p>With Siphon Pro, while reminders are on, <b>Remind Me About</b>"
- `site/help/index.html`: "<li>Phone reminders when a water change, feeding, test, dose or gear clean is due, or a supply runs low</li>" → "<li>Phone reminders for each task, with Log It and Snooze, when a water change, feeding, test, dose or gear clean is due, or a supply runs low (Siphon Free sends one summary a day)</li>"

Not edited (release notes of earlier versions; change only if not yet submitted): `store/ios-corkbark/release-1.0.1.md` and `store/reptile/update1-whats-new.md` say "One reminder per animal, stacked"; `store/ios-leaflitter/release-1.0.1.md` and `apps/isopod/store/update1-whats-new.md` say "One reminder per colony, stacked". Since 1.0.4 that is One Per Animal / One Per Colony, off by default.
