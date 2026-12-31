# Handoff: Google Play Reviews Access (For The Automatic Review Replies)

For the PC session (browser). Stephen asked on Dec 31, 2026 to never think about reviews again: every new review on both
stores is fetched twice a day, he gets a notification, Claude replies, and suggestions go on the feedback backlog
(docs/launch/reviews.md). Apple already works with the existing key. Google needs its own key, once. This sets it up.

**Keys never go in chat, in a file in the repo, or in any message.** The JSON key file goes only into the GitHub secret in
step 4, then gets deleted from the PC.

## 1. Google Cloud: A Service Account
1. https://console.cloud.google.com, signed in with the Google account that owns the Play developer account
   (the same one used for Play Console).
2. Top bar → project picker → **New Project** → name `onemoretank-reviews` → Create. (If Play Console already
   offered a linked project under Setup → API access, use that one instead.)
3. APIs & Services → Library → search **Google Play Android Developer API** → **Enable**.
4. IAM & Admin → Service Accounts → **Create service account** → name `play-reviews` → Create and continue →
   skip the role step (no project roles needed) → Done.
5. Open `play-reviews` → Keys → **Add key → Create new key → JSON** → Create. A `.json` file downloads. Don't open it
   in anything but the next step.
6. Copy the service account's email (it ends in `@onemoretank-reviews.iam.gserviceaccount.com` or similar).

## 2. Play Console: Give It Reviews Access
Stephen approved adding this one user on Dec 31, 2026, as the only exception to "never change users and permissions".
1. Play Console (all apps view) → **Users and permissions** → **Invite new users** → paste the service account email.
2. App permissions → **Add app** → pick **Siphon, Corkbark and Leaflitter**.
3. Permissions for those apps: **View app information and download bulk reports (read-only)** and **Reply to
   reviews**. Nothing else (no financial, no release, no admin).
4. Invite user → Send. (Service accounts don't need to accept.)

## 3. If Play Console Has "API Access" Under Setup
Some accounts show Setup → **API access**. If it's there and asks to link a Google Cloud project, link the project from
step 1. If the page isn't there, skip this.

## 4. GitHub: Save The Key As A Secret
1. https://github.com/StephenEvans0906/ha-animal-room-cards/settings/secrets/actions → **New repository secret**.
2. Name: `PLAY_REVIEWS_JSON`. Value: open the downloaded `.json` in Notepad, select all, copy, paste. Add secret.
3. Permanently delete just that `.json` file (Shift+Delete). Don't empty the whole Recycle Bin.

## Done
Tell Stephen: service account made, Play permissions set (which apps, which permissions), secret `PLAY_REVIEWS_JSON`
saved, key file deleted. Don't paste the email address of the service account or anything from the key.
The cloud session then runs the reviews workflow once to check that Google answers.

## Redo (Dec 31, 2026, afternoon): The Saved Secret Is Cut Off
The first check ran: Apple works, but Google's secret holds only the end of the key file (about 290 characters; a whole
key file is about 2,300, starting with `{` and containing `"private_key"`). The file was deleted, so make a new key:
1. Google Cloud → IAM & Admin → Service Accounts → `play-reviews` → Keys. **Delete the old key** (the one made today), then
   **Add key → Create new key → JSON**. Play Console permissions stay as they are; nothing to change there.
2. GitHub → the `PLAY_REVIEWS_JSON` secret → **Update**. Open the new `.json` in Notepad, **Ctrl+A** then **Ctrl+C**
   (don't drag to select), paste, Update secret.
3. Permanently delete just that `.json` (Shift+Delete) and clear the clipboard.
Report only: old key deleted, new key saved, file deleted. The cloud session then reruns the check.
