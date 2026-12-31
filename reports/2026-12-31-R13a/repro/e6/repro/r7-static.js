// E6 part 7: the Android manifest and iPhone Info.plist (no hardware required, test6205; Bluetooth permission text),
// what the app says when Bluetooth is refused (Android 12+ "Nearby devices", Android 11 and older "Location", iPhone
// "Bluetooth"), Android's own backup rules versus the Govee key's fallback place, Free keepers and Govee (What's New,
// the Details card, the temp tile), and a sensor saved on one iPhone heard by a new iPhone (another device id).
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { REPO, h5101, advert, until, sleep, checker } = L;
const C = checker("r7-static");
const rd = (f) => fs.readFileSync(path.join(REPO, f), "utf8");

(async () => {
  // ---- Android manifest ----
  const man = rd("apps/reptile/android/app/src/main/AndroidManifest.xml");
  for (const f of ["bluetooth", "bluetooth_le", "location", "location.gps"]) C.ok(new RegExp(`android\\.hardware\\.${f.replace(".", "\\.")}" android:required="false"`).test(man), `uses-feature ${f} required="false"`);
  C.ok(!/android:required="true"/.test(man), "no required hardware in the app's manifest");
  C.ok(/BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation"/.test(man), "BLUETOOTH_SCAN neverForLocation");
  C.ok(/ACCESS_FINE_LOCATION" android:maxSdkVersion="30"/.test(man) && /BLUETOOTH" android:maxSdkVersion="30"/.test(man) && /BLUETOOTH_ADMIN" android:maxSdkVersion="30"/.test(man), "legacy BLUETOOTH / ADMIN / FINE_LOCATION end at Android 11");
  C.ok(/ACCESS_COARSE_LOCATION/.test(man), "ACCESS_COARSE_LOCATION declared (the plugin's initialize asks for it on Android 11 and older; if the plugin's own manifest doesn't add it, Capacitor refuses the request)", "not in the app manifest: depends on the plugin's merged manifest (not checkable here)");
  C.ok(/BLUETOOTH_CONNECT/.test(man), "BLUETOOTH_CONNECT declared (needed by the plugin on Android 12+; it makes the system ask to \"find, connect to, and determine the relative position of nearby devices\")");
  // backup rules vs the key's fallback (localStorage = the WebView's app_webview folder, root domain)
  const br = rd("apps/reptile/android/app/src/main/res/xml/backup_rules.xml") + rd("apps/reptile/android/app/src/main/res/xml/data_extraction_rules.xml");
  C.ok(/app_webview|domain="root"/.test(br), "Android backups leave out the WebView's storage (where the Govee key goes when the encrypted store fails)", "no root / app_webview exclude: the WebView's localStorage is in Google's cloud backup and device transfer");
  C.ok(/allowBackup="true"/.test(man), "(allowBackup is on)");
  // ---- iPhone ----
  const pl = rd("apps/reptile/ios/App/App/Info.plist");
  const bt = (pl.match(/NSBluetoothAlwaysUsageDescription<\/key>\s*<string>([^<]*)</) || [])[1];
  C.ok(bt && /Govee/.test(bt) && /while \$\(REPTILE_APP_NAME\) is open/.test(bt), "iPhone Bluetooth text names Govee and says only while open", bt);
  C.ok(!/bluetooth-central/.test(pl), "no background Bluetooth mode (it reads only while open)");
  // ---- the refusal wording on each platform ----
  const src = rd("apps/reptile/www/rgovee.js");
  const why = (src.match(/const bleWhy = [^\n]+/) || [""])[0];
  C.ok(/Allow Nearby Devices/.test(why) && !/ios|getPlatform|Location/.test(why), "one refusal text on every platform: \"Allow Nearby Devices For Corkbark\" (Android 12+'s name; Android 8–11 call it Location, iPhone calls it Bluetooth)");
  C.ok(/isLocationEnabled/.test(src), "Android 8–11: the app checks Location is on (scans there find nothing with Location off)", "rgovee.js never calls the plugin's isLocationEnabled: \"No Govee sensors found\" says to bring the phone closer");
  // ---- Free keepers ----
  const wn = JSON.parse(rd("apps/reptile/www/whatsnew.json")).notes[0];
  console.log("What's New (shown to every keeper, Free too):", JSON.stringify(wn.lines));
  C.ok(!/Tap the temperature tile to add one/i.test(wn.lines.join(" ")), "What's New doesn't tell Free keepers to tap the temperature tile to add a sensor (their tile logs a reading)", wn.lines[1]);
  {
    const t = await L.boot({});
    await t.addAnimal("Verde");
    await t.update("Verde", { tgt: { tDay: [78, 88] } });
    const id = t.recOf("Verde").id;
    await t.page(id);
    const ov = t.$(".apage").textContent;
    C.ok(!/Govee|Sensor/.test(ov), "Free, Overview: no Govee mention", (ov.match(/[^.]*(Govee|Sensor)[^.]*/) || [""])[0]);
    await t.page(id, "details");
    const det = t.$(".gvcard") ? t.$(".gvcard").textContent.replace(/\s+/g, " ") : "";
    console.log("  Free, Details tab card:", det);
    await t.page(id, "growth");
    C.ok(!/Govee/.test(t.$(".apage").textContent), "Free, Growth: no Govee mention");
    // the whole app's text for a Free keeper, every main tab
    let all = "";
    for (const tab of ["today", "animals", "more"]) { const b = t.$(`[data-act="tab"][data-t="${tab}"]`); if (b) { await t.click(b); all += t.$("#app, body").textContent; } }
    C.ok(!/Govee/.test(all), "Free: no Govee on Today, Animals or More", (all.match(/[^.]{0,60}Govee[^.]{0,60}/) || [""])[0]);
  }
  // ---- a new iPhone: the sensor saved with the old phone's device id ----
  {
    const B = { adverts: [advert("2F6B9A70-1C1D-4F2A-9E55-0B0C0D0E0F10", "GVH5110_2EC8", 1, h5101(25, 50), -50)] };
    const t = await L.boot({ B, platform: "ios" });
    await t.addAnimal("Verde"); t.db().settings.pro = true;
    await t.update("Verde", { govee: { src: "ble", addr: "9C8B7A60-0000-4000-8000-000000000001", model: "H5110", name: "H5110 2EC8" } });
    await t.page(t.recOf("Verde").id); await sleep(500);
    C.ok(!/Listening For The Sensor…/.test(t.row()), "restored on a new iPhone: the same sensor (same Govee name) is heard but the row keeps listening for the old phone's id with no word to pair again", t.row());
  }
  process.exitCode = C.done() ? 1 : 0;
  process.exit();
})().catch((e) => { console.error(e); process.exit(2); });
