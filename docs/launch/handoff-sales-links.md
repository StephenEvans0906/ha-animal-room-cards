# Handoff: Purchase Notice Links for Corkbark and Leaflitter (App Store Connect)

Goal: Corkbark and Leaflitter send their App Store purchase notices to the same Home Assistant link Siphon already uses.
Home Assistant now tells the three apps apart by bundle id, so all three get the same link.
The App Store Connect API accepts this field but doesn't save it, so it has to be done on the website.

The link is private. Don't paste it into chat, a file, a commit or a screenshot you share. Copy it straight from Siphon's page.

1. Open appstoreconnect.apple.com, then Apps, then **Siphon**, then General, then **App Information**.
2. Scroll to **App Store Server Notifications**. Copy the **Production Server URL** (Version 2).
3. Open Apps, then **Corkbark**, then App Information, then App Store Server Notifications.
   - **Production Server URL:** Set Up URL, paste, choose **Version 2**.
   - **Sandbox Server URL:** same link, **Version 2**.
   - Save.
4. Do the same for **Leaflitter**.
5. On each of the two apps, if the page offers **Request a Test Notification**, use it once. Stephen's phone should get
   "💰 Corkbark: Test From Apple: Purchase Pings Work" (then the same for Leaflitter).
6. Report back: "Corkbark: set, V2, test sent" and "Leaflitter: set, V2, test sent", or what the page said instead.
   Report no link text.
