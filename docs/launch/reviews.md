# Store Reviews: Fetched, Answered, Posted Automatically

Stephen doesn't have to think about store reviews. Every review of Siphon, Corkbark and Leaflitter on both stores
reaches Home Assistant privately, a daily Claude session writes the replies, and a workflow posts them.

## How It Works
1. **Fetch** (`.github/workflows/store-reviews.yml`, twice a day at 6:17 AM and 6:17 PM Arizona, or by hand with
   mode `fetch`): `scripts/reviews/run.js` reads the newest reviews of the 3 apps from App Store Connect
   (`scripts/reviews/apple.js`) and Google Play (`scripts/reviews/play.js`). Each review from the last 8 days that has
   no developer reply is POSTed to the Home Assistant webhook in the `SALES_HOOK` secret (the same hook as the daily
   sales summary) as JSON:
   ```json
   {"kind": "review", "app": "siphon|corkbark|leaflitter", "store": "ios|play", "id": "…", "stars": 5, "title": "…",
    "body": "… (1500 characters at most)", "date": "YYYY-MM-DD", "country": "USA", "version": "1.0.3 (Google Play only)"}
   ```
   The reviewer's name is never sent. Home Assistant drops ids it already has, so sending one again is harmless.
   Google Play only gives reviews from the last 7 days that have text (star-only ratings never come through).
2. **Home Assistant** keeps the open reviews (set up by the main session on the Home Assistant side).
3. **Daily Claude session** (set up by the main session) reads the open reviews in Home Assistant and writes a reply
   to each, following the rules below.
4. **Reply** (the same workflow, dispatched with mode `reply` and inputs `store`, `app`, `id`, `text`): posts that one
   reply. It refuses, posting nothing, when:
   - the review already has a developer reply (it never overwrites one; edit a posted reply by hand in the store),
   - the text is empty or too long (iPhone 5970 characters, Google Play 350),
   - the text has "Stephen", a sign-off name at the end ("– Alex", "Cheers,\nAlex") or the word "owner" in it.

   Example: `gh workflow run store-reviews.yml --ref main -f mode=reply -f store=play -f app=corkbark -f id=gp:AOqp… -f text="…"`.

**Public logs.** The repository and its Actions logs are public. The script prints only counts and outcomes
("Siphon iPhone: 2 sent (1 already answered)", "Corkbark Google Play: replied", an HTTP status), never review text,
titles, names, reply text or the hook address. The reply inputs do show on the run's page; that's acceptable because the
reply itself is public once posted.

## Reply Rules
(Copied from `docs/launch/handoff-reviews.md`; keep the two in step.)

Replies are public. They go out from the developer account (One More Tank Studio), never with Stephen's name.

**The rule Stephen chose:** post replies to 3, 4 and 5 star reviews yourself. For 1 and 2 star reviews, write the reply,
show Stephen the review and your draft together, and post only what he approves (he may edit it).

### How To Write The Replies
- Written as the developer, a small one-person studio whose keeper uses the apps for their own fish, reptiles and isopods.
  First person ("I"), plain and friendly, 1–3 short sentences. No "We value your feedback", no "Thank you for reaching out", no exclamation pile-ups, no emoji.
- Answer what the person actually said. Name the feature or problem they mentioned.
- A bug: say what's happening if known, and whether it's fixed and in which version (see the table below). If it isn't
  fixed or you're not sure, say you're looking into it and ask them to use **More → Send Feedback** in the app so you can
  reply directly. Never promise a date.
- A feature request: thank them for the idea; if it's in the table as coming, say it's coming in the next update.
  Otherwise say it's on the list. Don't promise.
- Praise: a short, real thank-you that mentions what they liked.
- Pro or price complaints: don't argue. Point out what Free includes (Siphon: 3 tanks free; Corkbark: 5 animals free;
  Leaflitter: 5 colonies free) and that the yearly plan has a 7-day free trial where that's true for the app.
- Never: ask for a better rating, mention other apps or competitors, share personal details, or argue.
- Different wording each time; don't paste the same reply twice.
- **No sign-off and no name.** Never write "Stephen", "– Stephen" or any personal name in a reply.

### What's Fixed Or Coming (Use In Replies)
| App | Version | What |
|---|---|---|
| Siphon | 1.0.4 (next update, in a few days) | Phone reminders stop properly when Pro ends; free users get one daily reminder; Log All for several tanks saves all at once; out-of-range water tests warn when logged and on Today; Top Off keeps inches or gallons; "On These Days" repeats (any days of the week); a Loss button on livestock rows; fractions like 1/2 accepted; typed water tests kept when you switch tabs; snail/shrimp searches; With Fish or Fishless cycling; safer betta tankmates |
| Corkbark | next update | Thaw card and prey on Today; Fed / Refused / Skip for everyone at once; Regurgitated; Last Fed and Last Shed when adding an animal; weekly automatic backup (free); Genetics Calculator and Cloud Backup (Pro) |
| Leaflitter | next update | Tending Round by rack with All Done; Racks And Shelves; the new Log sheet; free limit raised to 5 colonies; waitlist and Claimed / Held / Paid (Pro); spreadsheet import; weekly automatic backup (free) |

If a review mentions something not covered here, don't guess about whether it's fixed: use the "looking into it, please
use Send Feedback" line.

## Setup Still Needed For Google Play
Until this is done, fetch prints "Google Play: not set up yet" and carries on with the App Store (not a failure).
1. **Google Cloud:** in a Google Cloud project, enable the **Google Play Android Developer API** (Android Publisher
   API), then create a **service account** (IAM & Admin → Service Accounts) and add a **JSON key** to it (Keys → Add
   Key → JSON). The file downloads once; keep it private.
2. **Play Console:** Users and permissions → Invite new users → the service account's email address. Under App
   permissions add Siphon, Corkbark and Leaflitter, each with **Reply to reviews** and **View app information
   (read-only)**. Invite.
3. **GitHub:** save the whole JSON file's text as the repository secret **`PLAY_REVIEWS_JSON`** (Settings → Secrets and
   variables → Actions). Never commit it or paste it into chat.
4. Run the workflow by hand (mode `fetch`) and check each "Google Play" line says "N sent" rather than an HTTP status.
   A 401/403 right after the invite usually means Google hasn't applied the permissions yet (it can take up to a day).

The App Store side needs nothing new: it uses the App Store Connect key the iPhone submits already use
(`APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_KEY_P8`). Tests: `test/test6310.js`
(fetch), `test/test6311.js` (reply, refusals, the Google JWT).
