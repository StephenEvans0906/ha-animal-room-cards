# Handoff: Apple Ads Check And API Hookup (Siphon)

For the PC session (browser). Stephen asked on Dec 30, 2026 how Siphon's App Store ad is doing. The cloud session can't
see it yet: Home Assistant has the Apple Ads scripts (script.apple_ads_report etc.) and the key under /config/apple_ads/,
but the account IDs were never added, so the report says "Not set up yet". Account: Apple Ads, "One More Tank Studios",
created Dec 27 with a $100 promo credit.

## Part 1: Report (Read Only)
1. Sign in at ads.apple.com with Stephen's Apple account (the same one as App Store Connect).
2. Note whether it's Apple Ads **Basic** or **Advanced**, and list every campaign: name, app, status (running, paused,
   on hold and why), countries, daily or monthly budget, max CPT/CPI or target CPA.
3. For each campaign since it started: spend, impressions, taps, installs, tap-through rate, conversion rate, average CPT,
   cost per install. If Advanced, the top keywords and search terms by installs and by spend.
4. Billing: how much of the $100 credit is left, whether a payment card is on file, and whether anything has been charged
   beyond the credit. Don't add or change payment details.
5. Change nothing: no budgets, bids, keywords or status. Don't accept any suggested "recommendations".

## Part 2: API Hookup (Only If The Account Is Advanced)
The scripts need four IDs in Home Assistant's secrets.yaml: apple_ads_client_id, apple_ads_team_id, apple_ads_key_id,
apple_ads_org_id.
1. In Apple Ads, Account Settings → User Management: check there's an API user (a role like "API Account Read Only" or
   "API Account Manager"). If there isn't one, stop and tell Stephen; inviting one needs his OK.
2. Account Settings → API: if a public key is already uploaded, the page shows clientId, teamId and keyId. Use the
   account's Org ID from the account menu.
3. If no public key is uploaded, stop and tell Stephen. The cloud session will give the public key file to upload
   (it's made from the private key in /config/apple_ads/, which never leaves Home Assistant).
4. In Home Assistant (File editor app, or Studio Code Server), add the four lines to /config/secrets.yaml exactly as named
   above. Don't paste them into any chat, file in the repo or handoff report. Then say "Apple Ads IDs added".

## Done
Tell Stephen the Part 1 numbers in a short table, and whether Part 2 was done or where it stopped.
