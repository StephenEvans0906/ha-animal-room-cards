// Data safety, backups across phones (test1803). Leaflitter's Android backup rules: photos (the page's IndexedDB) stay out
// of Google's cloud backup, whose 25 MB limit would otherwise drop the whole backup, colonies and log included, while
// phone-to-phone transfer keeps them; scripts/android.js points the manifest at the rules. And a backup file that went
// through another phone (iPhone Files, a Windows editor: a byte-order mark in front, CRLF line ends in a pretty-printed
// copy, emoji and other non-ASCII text) reads the same in all three apps.
const fs = require("fs"), path = require("path");
const B = require("./iso-boot.js");
const { check, done, read, ROOT } = B;
(async () => {
  const X = (f) => read(`apps/isopod/native/android/res/xml/${f}`);
  const der = X("data_extraction_rules.xml"), br = X("backup_rules.xml");
  const cloud = der.slice(der.indexOf("<cloud-backup>"), der.indexOf("</cloud-backup>")), dev = der.slice(der.indexOf("<device-transfer>"), der.indexOf("</device-transfer>"));
  check(/app_webview\/Default\/IndexedDB/.test(cloud) && /app_webview\/IndexedDB/.test(cloud), "Leaflitter cloud backup leaves the photos (IndexedDB) out");
  check(!/IndexedDB/.test(dev) && !/path="fishroom"/.test(der), "phone-to-phone transfer keeps the photos; the colonies and log are never left out");
  check(/fishroom\/ha-auth\.json/.test(cloud) && /fishroom\/ha-auth\.json/.test(dev) && /app_webview\/Default\/IndexedDB/.test(br) && /fishroom\/ha-auth\.json/.test(br), "the sign-in never moves; Android 11 and older get the same rule");
  // android.js's manifest edit, on Capacitor's stock manifest
  const aj = read("apps/isopod/scripts/android.js");
  const m = aj.match(/if \(!\/android:dataExtractionRules=\/\.test\(man\)\) man = man\.replace\((\/[^,]+\/), ('[^']+')\);/);
  check(!!m, "android.js adds the backup rules to the manifest");
  if (m) {
    const re = eval(m[1]), rep = eval(m[2]);
    const stock = '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application\n        android:allowBackup="true"\n        android:icon="@mipmap/ic_launcher">\n    </application>\n</manifest>';
    const out = stock.replace(re, rep);
    check(/android:dataExtractionRules="@xml\/data_extraction_rules"/.test(out) && /android:fullBackupContent="@xml\/backup_rules"/.test(out) && /android:allowBackup="true"/.test(out), "the stock manifest gets both rules and keeps its backup on");
  }
  // a backup that went through another phone or computer
  const variants = (t) => [["as made", t], ["with a byte-order mark", "\uFEFF" + t], ["pretty-printed with CRLF", JSON.stringify(JSON.parse(t), null, 2).replace(/\n/g, "\r\n")], ["BOM + CRLF", "\uFEFF" + JSON.stringify(JSON.parse(t), null, 2).replace(/\n/g, "\r\n")]];
  // Corkbark
  const S = require("../apps/reptile/www/rstore.js");
  const cF = JSON.parse(read("test/fixtures/upgrade/corkbark-89b0110.json"));
  const { boot } = require("./reptile-app-rig.js");
  const rh = await boot({ ...cF.storage.localStorage }, Date.parse("2026-12-24T15:00:00"));
  const ct = await rh.R.db.exportBackup(new Date());
  for (const [what, t] of variants(ct)) { const r = S.readBackup(t); check(r.ok && r.counts.animals === 8 && r.counts.log === cF.expect.log && r.counts.photos === 13 && JSON.stringify(r.lists.log).includes("👍"), `Corkbark backup ${what} reads whole, emoji kept`); }
  // Leaflitter
  const lF = JSON.parse(read("test/fixtures/upgrade/leaflitter-5fb4285.json"));
  const lh = await B.boot({ files: { ...lF.storage.files } });
  const lt = JSON.stringify(await lh.w.IsoApp.backupFile());
  for (const [what, t] of variants(lt)) { const r = lh.w.IsoApp.readBackup(t); check(r.ok && r.parsed.counts.tanks === 6 && r.parsed.counts.log === lF.expect.log && r.sitter && r.sitter.owner.name === "Sam Keeper" && JSON.stringify(r.parsed.lists.log).includes("🐛"), `Leaflitter backup ${what} reads whole, emoji and sitter kept`); }
  // Siphon (its fixture files as a backup file)
  const FishStore = require("../app/www/store.js");
  const sF = JSON.parse(read("test/fixtures/upgrade/siphon-974b0a3.json"));
  const lists = {}; for (const n of ["tanks", "log", "deleted", "supplies"]) lists[n] = JSON.parse(sF.storage.files[`fishroom/${n}.json`] || "[]");
  const st = JSON.stringify({ format: FishStore.BACKUP_FORMAT, version: FishStore.BACKUP_VERSION, exported: "2026-12-24T10:00:00Z", lists, sitter: JSON.parse(sF.storage.files["fishroom/sitter.json"]) });
  for (const [what, t] of variants(st)) { const r = FishStore.parseBackup(t); check(r.ok && r.counts.tanks === 3 && r.counts.log === sF.expect.log && JSON.stringify(r.lists.log).includes("🌿"), `Siphon backup ${what} reads whole, emoji kept`); }
  done("test1803");
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
