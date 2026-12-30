# Handoff: Apple Ads Check And Full API Hookup (Siphon)

For the PC session (browser). Stephen asked on Dec 30, 2026 how Siphon's App Store ad is doing, and wants this session to
do the whole API hookup ("we had issues linking the API"). Account: Apple Ads, "One More Tank Studios", created Dec 27
with a $100 promo credit, linked to App Store Connect.

What already works (checked by the cloud session Dec 30): Home Assistant has the Apple Ads scripts (script.apple_ads_report
and others; they run /config/shell/apple_ads.py, which caps spending at $10/day and $100 total) and a private key in
/config/apple_ads/ that signs correctly. What's missing: the API link in Apple Ads and four IDs in /config/secrets.yaml:
`apple_ads_client_id`, `apple_ads_team_id`, `apple_ads_key_id`, `apple_ads_org_id`.

Rules: never paste the private key, or the IDs, into any chat, the repo or your report. The private key never leaves
Home Assistant. Change no campaign, budget, bid, keyword or payment detail. If a step needs a code sent to Stephen's phone,
ask Stephen for it and wait.

## Part 1: Report (Read Only)
1. Sign in at ads.apple.com with Stephen's Apple account (the App Store Connect one).
2. Basic or Advanced? List every campaign: name, status (running, paused, on hold and why), countries, budget, max CPT or
   target CPA, start date.
3. Since start: spend, impressions, taps, installs, tap-through rate, conversion rate, average CPT, cost per install; top
   keywords and search terms if Advanced.
4. Billing: credit left, whether a card is on file, any charges beyond the credit.
If the account is Basic, the API isn't available: report Part 1 and stop (switching to Advanced is Stephen's call).

## Part 2: API User
Apple only gives API access to a user with an API role, and the account admin usually can't take that role on their own
Apple Account. That's the usual cause of a failed link.
1. Account Settings → User Management. If a user with "API Account Manager" (or "API Account Read Only") already exists
   and Stephen can sign in as it, use it.
2. Otherwise invite a new user: role **API Account Manager**, using an email Stephen controls that is NOT already his Apple
   Account (his other Google account, the One More Tank / Siphon one, if it's signed in on this PC; else ask Stephen which).
3. Open the invite email in that inbox, accept it, and create the Apple Account it asks for (if Apple wants a phone number
   or code, ask Stephen). Then sign in to ads.apple.com as the API user.

## Part 3: Public Key And IDs
1. Get the public key, made from the private key without moving it:
   - In Home Assistant, open the File editor (or Studio Code Server) app and look in /config/apple_ads/ for a public key
     file (text starting `-----BEGIN PUBLIC KEY-----`). Read /config/shell/apple_ads.py to see which key file it uses.
   - If there's no public key file, open the Terminal & SSH app (Settings → Apps; install it only if missing) and run
     `openssl ec -in /config/apple_ads/<private key file> -pubout -out /config/apple_ads/public.pem`, then open public.pem.
   - Copy only the PUBLIC key text.
2. Signed in as the API user: Account Settings → API → paste the public key → Save. The page then shows clientId, teamId and
   keyId. The Org ID is in the account menu (top right).
3. In the File editor, add to /config/secrets.yaml (keep everything else):
   ```
   apple_ads_client_id: <clientId>
   apple_ads_team_id: <teamId>
   apple_ads_key_id: <keyId>
   apple_ads_org_id: <orgId>
   ```
   Save. No restart is needed (the bridge reads them on each call); if the next step still says "Missing", restart Home
   Assistant from Settings → System.
4. Test: Settings → Automations & Scenes → Scripts → "Apple Ads – Report" → Run. It should return without "Not set up yet".

## Done
Tell Stephen: the Part 1 table, and "Apple Ads API linked" (or exactly where it stopped and why). The cloud session will
then pull the report itself.

## Result (Dec 30, 2026)
Part 1 done in the browser: Advanced account, one campaign ("Siphon Search Test", US, $4.50/day). Dec 27-30: $15.92 spent,
231 impressions, 25 taps, 3 installs ($5.31 per install). Keyword "aquarium app" took $12.48 for 18 taps and 0 installs.
API link skipped by Stephen: Apple wouldn't send verification codes for the new API user's Apple Account (invite still
pending) and a second try hit a 503 on Apple's unlock page. The four IDs are still not in secrets.yaml. Ad numbers are read
in the browser by the PC session when Stephen asks. The Terminal & SSH app installed for this was stopped by the cloud
session afterwards (still installed, start it again if needed).
