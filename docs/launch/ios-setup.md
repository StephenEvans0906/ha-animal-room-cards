# Siphon On iPhone: What You Need To Do Once

Everything on our side is built. The iPhone app and its widgets are made and checked on GitHub's Macs, so you don't need one.
These steps switch on TestFlight (Apple's app for test builds). Do them in order, on a computer.

**Never paste a key, or the text of a key file, into a chat.** Keys go in one place only: GitHub's Secrets page (step 6).

Time at the keyboard: about an hour. Apple can take a day or two to approve step 1.

## 1. Join The Apple Developer Program ($99 A Year)
1. You need an Apple Account with two-factor authentication on. Check at https://account.apple.com → Sign-In And Security.
2. Go to https://developer.apple.com/programs/enroll and choose **Start Your Enrollment**.
3. Sign in, choose **Individual / Sole Proprietor**, and use your legal name. This name shows as the seller in the App Store.
4. Pay the $99. Wait for the "Welcome to the Apple Developer Program" email before going on.

## 2. Register The App's Names
Open https://developer.apple.com/account → **Certificates, Identifiers & Profiles** → **Identifiers**.

1. **App Group:** tap **+** → **App Groups** → Continue. Description `Siphon`, identifier `group.app.siphon.tanks` → Continue → Register.
2. **The app:** tap **+** → **App IDs** → **App** → Continue. Description `Siphon`, Bundle ID **Explicit**: `app.siphon.tanks`.
   In the list tick **App Groups** (In-App Purchase is already on) → Continue → Register.
3. **The widgets:** the same again with description `Siphon Widgets` and Bundle ID `app.siphon.tanks.widgets`, **App Groups** ticked.
4. Open each of the two App IDs again, tap **Configure** (or **Edit**) beside App Groups, tick **Siphon**, Continue, **Save**.

These names must match exactly: they are already in the app.

## 3. Find Your Team ID
https://developer.apple.com/account → **Membership Details** → **Team ID**: 10 letters and numbers. You need it in step 6.

## 4. Make The App Record
1. Open https://appstoreconnect.apple.com → **Apps** → **+** → **New App**.
2. Platform **iOS**. Name `Siphon: Aquarium & Fish Tank`. Primary language **English (U.S.)**. Bundle ID: pick `app.siphon.tanks`.
   SKU `siphon`. User Access **Full Access** → **Create**.
3. If the name is taken, add a word to it. The name on the home screen stays Siphon either way.

## 5. Make The Key GitHub Uses
1. App Store Connect → **Users And Access** → **Integrations** → **App Store Connect API** → **Team Keys**.
2. The first time, tap **Request Access** and agree.
3. **Generate API Key** (or **+**): name `GitHub`, access **Admin** → **Generate**. (Admin lets GitHub make the signing certificate for you.)
4. Leave this page open. You need three things from it:
   - **Issuer ID**: the long code above the list.
   - **Key ID**: 10 letters and numbers in the key's row.
   - **Download** the key: a file ending in `.p8`. Apple lets you download it once, so keep it somewhere safe and private.
     Don't put it in the project folder.

## 6. Put The Four Secrets On GitHub
Open https://github.com/StephenEvans0906/ha-animal-room-cards/settings/secrets/actions and tap **New repository secret** for each:

| Name (exactly) | Secret |
|---|---|
| `APP_STORE_CONNECT_ISSUER_ID` | The Issuer ID from step 5 |
| `APP_STORE_CONNECT_KEY_ID` | The Key ID from step 5 |
| `APP_STORE_CONNECT_KEY_P8` | Open the `.p8` file in Notepad, select everything (the BEGIN and END lines too), copy, paste |
| `APPLE_TEAM_ID` | The Team ID from step 3 |

GitHub never shows a secret again after you save it, not even to you.

## 7. Send The First Build
1. Open https://github.com/StephenEvans0906/ha-animal-room-cards/actions/workflows/ios.yml → **Run workflow**.
2. Tick **Pro for everyone** if testers should get Siphon Pro free. Never tick it for a build that goes to the App Store.
3. **Run workflow**. When it's green, the build is with Apple. It shows in TestFlight after Apple has processed it, usually within half an hour.

From then on, every change to the app sends a new build by itself. Those builds have Pro as a purchase, not free.

## 8. Get It On An iPhone
1. App Store Connect → **Apps** → **Siphon** → **TestFlight** → **Internal Testing** → **+**. Name the group `Me`, leave
   **Enable automatic distribution** on → **Create**.
2. In the group, **Testers** → **+** → tick yourself → **Add**.
3. On the iPhone (iOS 16 or newer; iOS 17 or newer for logging from the widgets), install **TestFlight** from the App Store and sign in with the same Apple Account.
4. Open the invitation email on that iPhone, or open TestFlight: Siphon is there. Tap **Install**.
5. Add a widget: hold an empty spot on the home screen, **Edit** → **Add Widget** → search Siphon. To pick a tank, hold the widget → **Edit Widget**.

People outside your account (**External Testing**) need a short review by Apple for the first build.

## 9. Before Siphon Pro Can Be Bought
Buying fails until all of this is done, in TestFlight too. Nobody is charged in TestFlight. The ids can't be changed or used again later,
so copy them exactly. Prices are only set here: the app shows whatever Apple has.
1. App Store Connect → **Business**: accept the **Paid Apps Agreement**, then add your bank account and tax forms. Wait until it says **Active**.
2. **Lifetime ($99.99 once):** your app → **Monetization** → **In-App Purchases** → **+** → **Non-Consumable**. Reference name `Siphon Pro Lifetime`,
   Product ID `siphon_pro`. Set the price to $99.99 and add the display name `Siphon Pro Lifetime` and a short description.
3. **The subscription group:** **Monetization** → **Subscriptions** → **+** beside Subscription Groups. Reference name `Siphon Pro`. Add a
   localization with the display name `Siphon Pro`.
4. In that group, **Create** two subscriptions:

   | Reference name | Product ID | Duration | Price |
   |---|---|---|---|
   | `Siphon Pro Yearly` | `siphon_pro_yearly` | 1 Year | $39.99 |
   | `Siphon Pro Monthly` | `siphon_pro_monthly` | 1 Month | $4.99 |

   Give each a display name (`Yearly`, `Monthly`) and a short description. Keep both on the same level (Level 1): they unlock the same things.
5. **The 7-day free trial, on Yearly only:** open `Siphon Pro Yearly` → **Subscription Prices** → **+** → **Create Introductory Offer**. All countries you
   sell in, no end date, type **Free**, duration **1 Week**. Apple gives it once per person, and the app only mentions it to people who can have it.
6. **Grace period:** on the Subscriptions page, turn on **Billing Grace Period** (16 days). Someone whose card fails then keeps Pro while Apple tries again.
7. For the App Store review each product also needs a screenshot of the Siphon Pro sheet, and the app's description needs a link to the
   Terms Of Use: `https://stephenevans0906.github.io/ha-animal-room-cards/terms.html`.

## 10. Later: The App Store Itself
The listing needs screenshots, a description, the App Privacy answers and a review by Apple. Once the app has a page, put its number
(the digits after `id` in its link) on GitHub: https://github.com/StephenEvans0906/ha-animal-room-cards/settings/variables/actions →
**New repository variable** → `APP_STORE_APP_ID`. The next build then shows "Rate Siphon In The App Store".

## If A Build Fails
Open the red run on GitHub. The last step says what Apple answered. The usual ones:
- **No profiles / App Group:** step 2.4 wasn't saved for both App IDs.
- **Agreement:** Apple has new terms. Accept them at https://developer.apple.com/account and run it again.
- **Not allowed / 403:** the key's access isn't Admin. Make a new one (step 5) and replace the two key secrets.
- **Isn't a whole .p8 file:** paste the file's text again with its BEGIN and END lines.

## Plan B: Codemagic (Only If GitHub's Macs Stay Unavailable)
Codemagic is a service that rents out Macs for building apps. The project is ready for it (`codemagic.yaml`), and nothing runs there until you start it.
These steps haven't been tried yet, and its buttons may be named a little differently.

- **Cost:** free for a personal account up to a monthly limit. Codemagic announced 250 Mac minutes a month from December 16, 2026 (it was 500).
  Check the number on their pricing page when you sign up, and don't add a payment card.
- **What it can see:** it asks for access to your GitHub. Give it this one repository only.

1. Go to https://codemagic.io, sign up with GitHub, and stay on the personal account.
2. Add an application → GitHub → `ha-animal-room-cards`. If it asks for a project type, choose the one that uses `codemagic.yaml`.
3. Start a build: branch `main`, workflow **Siphon iPhone Check**. This needs no Apple account.
4. For TestFlight you would also trust Codemagic with the Apple key, the one exception to "GitHub only" above. That is your choice: step 3 works without it.
   If you want it, finish steps 1 to 5 above first. Then, in the app's **Environment variables** on Codemagic, add the same four names and
   values as in step 6, each with **Secure** ticked and the group `apple`. Start **Siphon To TestFlight**.
5. Builds sent from Codemagic are numbered from 5000. If you go back to GitHub afterwards, tell Claude first: Apple only takes rising numbers.

## Status (2026-12-24, done by Stephen in App Store Connect)
- Developer Program approved (Individual). Free and Paid Apps agreements, bank account, W-9 and DSA: all Active.
- Identifiers registered (app, widgets, App Group). API key `GitHub` (Admin) made; the four values saved as Secure
  variables in Codemagic, group `apple`. GitHub Secrets: saved too.
- App Privacy: "Data Not Collected". App record created. Price Free, availability **United States only**, Apple silicon Mac and Vision Pro **off** (untested there).
- Products created: `siphon_pro` (Non-Consumable, $99.99, Family Sharing off), group `Siphon Pro` with `siphon_pro_yearly`
  ($39.99, 7-day Free introductory offer, level 1) and `siphon_pro_monthly` ($4.99, level 2: Monthly → Yearly is an
  immediate upgrade). Billing Grace Period 16 days, all renewals, **production and sandbox**.
- Before App Review: replace the products' review screenshot (currently the Android Pro sheet resized) with an iPhone one.
- 2026-12-24: TestFlight build 5008 (Pro for everyone) installed on Stephen's iPhone. Checked by Stephen on the real phone:
  the app runs, the Today widget shows his tanks and logs with two taps, the test reminder arrives with the app closed,
  and iCloud backup succeeds. Not yet checked on a real device: buying Pro and the 7-day trial (needs a paid build), iOS 16.
- 2026-12-24 ~10:00 AM AZ: version 1.0 (build 5010, Pro paid) submitted to App Review with siphon_pro, siphon_pro_yearly,
  siphon_pro_monthly and the Siphon Pro group. Manual release. Sandbox purchase of Yearly worked on Stephen's iPhone; the
  7-day intro offer was missing and was added afterwards (can't be re-tested on his account). Small Business Program
  enrollment submitted. Privacy Policy URL set on App Privacy. After release: set APP_STORE_APP_ID on GitHub (section 10).
- 2026-12-26 ~12:12 PM AZ: Apple approved 1.0 (build 5010); Stephen tapped Release This Version (Ready for Distribution). Next: 1.0.1 from main (store/ios/release-1.0.1.md).
