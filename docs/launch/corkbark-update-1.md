# Corkbark: The First Update After Launch

Decided by Stephen, Dec 27 2026, after looking at Scale & Tell (scaleandtell.app: a web app with an account, $48/yr or
$6.99/mo for 40 animals, $69.99-79.99/yr for breeders, "works with Govee sensors and Herpstat thermostats").
Nothing here goes in before launch: launch first (new look → Duet R11 → Apple + Google), then this.

## In The Update
1. **Govee sensors over Bluetooth (free to link, Pro for the rest).**
   - Link A Sensor on an animal's page: the app listens about 10 s, lists nearby Govee thermo-hygrometers with their live
     reading and signal (closest first; "breathe on it" tip), one tap links it. Animals in one enclosure share it.
   - With the app open in range: "Now 78.4°F · 54%" on each animal in green / amber / red against its day or night target;
     Today says "N Enclosures Off Target"; out of range it shows the last reading and its age.
   - Free: linking and live readings. Pro: automatic logging of a reading on each open, and charts.
   - Passive listening only (no pairing): it never disturbs the Govee Home app or Home Assistant.
   - Test data: record the real advertisements of Stephen's 18 Govee H5110s through Home Assistant (govee_ble) and build
     the parser tests from them; the parser follows the open-source govee-ble formats Home Assistant uses.
   - **History download (in this update, Stephen Dec 27):** on each open, connect to each linked sensor and download
     everything it recorded since the last visit (Govee sensors keep about 20 days at about one reading a minute; confirm
     the H5110's figure), so someone who opens the app most days gets the same full history as the cloud, minus remote
     viewing and alerts. Runs in the background while the app is in use (18 sensors may take a minute or two). Away
     longer than the sensor's memory leaves a gap.
2. **Govee cloud: "See Readings While You're Away" (Pro, optional).**
   - For keepers with Govee WiFi sensors or a Govee hub: paste a Govee developer API key once (requested in the Govee Home
     app). Readings from anywhere; on Android a background check every 15 minutes with a local alert when off target;
     iPhone background checks are best-effort.
   - Respect Govee's limits (about 10 requests a minute per device, 10,000 a day per key).
   - First confirm with a real key that the API returns thermometer readings at all (Govee's public model list shows
     lights, plugs and switches). Testing needs a Govee WiFi sensor or a hub; Stephen's H5110s alone aren't on the cloud.
     The key goes only into the app on the phone (never into chat or the repo).
3. **Feed A Whole Rack:** select several animals (or a rack / group) and log one feeding for all of them.
4. **Vet History PDF:** one animal's care history (feeds, refusals, sheds, weights, vet visits, meds) as a PDF to send
   the vet, reusing Siphon's journal PDF code.

## After That
5. **Genetics calculator:** possible babies from a pairing (morphs: recessive, co-dominant, dominant, het percentages),
   starting with ball pythons and leopard geckos. The big one for breeders.

## Not Doing
- Rescue tools (intake, fosters, contracts) and shared logins: a different product, and logins would need accounts and
  servers, which throws away "no account, nothing leaves your phone".

## Store Listing (Before Launch, Not The Update)
Lead with what Scale & Tell can't say: no account, works offline, your data never leaves your phone, a one-time lifetime
price ($69.99, less than one year of their breeder plan).
