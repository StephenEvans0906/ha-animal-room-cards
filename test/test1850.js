// Device checks (test1850): reminders in real life, Corkbark and Leaflitter. Their daily reminders are inexact
// (isExactNotification: false, as Siphon's): with exact alarms not allowed (Android 12+, the permission left out of the
// manifest) @capacitor/local-notifications would otherwise open "Alarms & reminders" on every schedule, i.e. each time the
// app opens. allowWhileIdle on all (Doze, battery saver). Leaflitter's manifest drops the exact-alarm permission too.
// Across a daylight-saving change day (New York, March and November) each reminder stays at the person's clock time,
// ids never repeat, and scheduling again (every resume) cancels the old ones first, so nothing comes twice.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const cp = require("child_process");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

if (process.argv[2] === "reptile-dst") {
  // (child, TZ=America/New_York) Corkbark's plan for the 7 days around a change
  const { boot } = require("./reptile-app-rig.js");
  (async () => {
    const out = {};
    for (const [k, start] of [["spring", new Date(2026, 2, 5, 15, 0)], ["fall", new Date(2026, 9, 29, 15, 0)]]) {
      const t = await boot({}, start.getTime(), (w) => { w.Capacitor = { isNativePlatform: () => false, Plugins: { LocalNotifications: { async requestPermissions() { return { display: "granted" }; }, async cancel() {}, async schedule() {}, addListener() {} } } }; });
      await t.addAnimal("Ziggy", { a_feed: "2", a_care_mist: "1" });
      t.R.db.settings.remind = { on: true, hour: 8 };
      out[k] = t.R.reminderPlan().map((n) => ({ id: n.id, h: n.schedule.at.getHours(), m: n.schedule.at.getMinutes(), d: n.schedule.at.getDate(), iso: n.schedule.at.toISOString(), exact: n.isExactNotification, idle: n.schedule.allowWhileIdle }));
    }
    process.stdout.write(JSON.stringify(out)); process.exit(0);
  })().catch((e) => { console.error(e); process.exit(1); });
  return;
}
if (process.argv[2] === "iso-dst") {
  const { boot, tick } = require("./iso-boot.js");
  (async () => {
    const out = {};
    for (const [k, now] of [["spring", "2026-03-05T10:00:00"], ["fall", "2026-10-29T10:00:00"]]) {
      const a = await boot({ now });
      await a.w.IsoApp.samples(); await tick(300);
      a.w.localStorage.setItem("isopod/remind", "on"); a.w.localStorage.setItem("isopod/remindAt", "08:30");
      out[k] = a.w.IsoApp.remPlan().map((n) => ({ id: n.id, h: n.schedule.at.getHours(), m: n.schedule.at.getMinutes(), iso: n.schedule.at.toISOString(), exact: n.isExactNotification, idle: n.schedule.allowWhileIdle }));
    }
    process.stdout.write(JSON.stringify(out)); process.exit(0);
  })().catch((e) => { console.error(e); process.exit(1); });
  return;
}

// 1. the code: inexact, allowWhileIdle, in both apps (Siphon's is test120)
const rapp = read("apps/reptile/www/rapp.js"), iso = read("apps/isopod/src/isoapp.js");
assert.ok(/schedule: \{ at, allowWhileIdle: true \}, isExactNotification: false/.test(rapp), "Corkbark: inexact daily reminder");
assert.ok(/schedule: \{ at, allowWhileIdle: true \}, isExactNotification: false/.test(iso), "Leaflitter: inexact daily reminder");
// 2. the manifests: no exact-alarm permission (a plugin's manifest can't add it back), boot permission from the plugin
assert.ok(/SCHEDULE_EXACT_ALARM" tools:node="remove"/.test(read("apps/reptile/android/app/src/main/AndroidManifest.xml")), "Corkbark manifest drops exact alarms");
const andr = read("apps/isopod/scripts/android.js");
// run Leaflitter's manifest step on Capacitor's own template manifest
const tmpl = `<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application android:label="x">\n    </application>\n\n    <!-- Permissions -->\n\n    <uses-permission android:name="android.permission.INTERNET" />\n</manifest>\n`;
const step = andr.slice(andr.indexOf("if (!/xmlns:tools=/.test(man))"), andr.indexOf("write(manFile, man);"));
assert.ok(step.length > 100, "Leaflitter's android.js has the exact-alarm step");
const man = new Function("man", "fail", step + "\nreturn man;")(tmpl, (m) => { throw new Error(m); });
assert.ok(/xmlns:tools="http:\/\/schemas\.android\.com\/tools"/.test(man) && /<uses-permission android:name="android\.permission\.SCHEDULE_EXACT_ALARM" tools:node="remove" \/>/.test(man), "Leaflitter manifest drops exact alarms: " + man);
assert.strictEqual(new Function("man", "fail", step + "\nreturn man;")(man, () => {}), man, "and running it twice changes nothing");
// the plugin restores its reminders after a restart (LocalNotificationRestoreReceiver, BOOT_COMPLETED) with its own
// RECEIVE_BOOT_COMPLETED: neither manifest may take that out
for (const f of ["apps/reptile/android/app/src/main/AndroidManifest.xml", "app/android/app/src/main/AndroidManifest.xml"]) assert.ok(!/RECEIVE_BOOT_COMPLETED" tools:node="remove"/.test(read(f)), f + " keeps the boot permission");

// 3. daylight-saving change days, in New York (Arizona has none; travel is test870 for Siphon)
const run = (mode) => JSON.parse(cp.execFileSync(process.execPath, [__filename, mode], { env: { ...process.env, TZ: "America/New_York" }, encoding: "utf8", timeout: 120000 }));
const r = run("reptile-dst");
for (const k of ["spring", "fall"]) {
  const p = r[k];
  assert.ok(p.length >= 5, `Corkbark ${k}: reminders made (${p.length})`);
  assert.ok(p.every((n) => n.h === 8 && n.m === 0), `Corkbark ${k}: every day at 8:00 AM local: ` + JSON.stringify(p));
  assert.ok(p.every((n) => n.exact === false && n.idle === true), `Corkbark ${k}: inexact, allowed in Doze`);
  assert.strictEqual(new Set(p.map((n) => n.id)).size, p.length, `Corkbark ${k}: no id twice`);
}
// the UTC hour moves by one across the change (12:00Z in EDT, 13:00Z in EST): local time was kept, not the instant
assert.ok(r.spring.some((n) => n.iso.slice(11, 13) === "13") && r.spring.some((n) => n.iso.slice(11, 13) === "12"), "Corkbark spring change: " + r.spring.map((n) => n.iso));
assert.ok(r.fall.some((n) => n.iso.slice(11, 13) === "12") && r.fall.some((n) => n.iso.slice(11, 13) === "13"), "Corkbark fall change: " + r.fall.map((n) => n.iso));
const i = run("iso-dst");
for (const k of ["spring", "fall"]) {
  const p = i[k];
  assert.ok(p.length >= 1, `Leaflitter ${k}: reminders made (${p.length})`);
  assert.ok(p.every((n) => n.h === 8 && n.m === 30 && n.exact === false && n.idle === true), `Leaflitter ${k}: 8:30 AM local, inexact: ` + JSON.stringify(p));
  assert.strictEqual(new Set(p.map((n) => n.id)).size, p.length, `Leaflitter ${k}: no id twice`);
}
// (the sample colonies' next reminder falls after each change: 8:30 EDT is 12:30Z, 8:30 EST is 13:30Z)
assert.ok(i.spring.filter((n) => n.iso > "2026-03-08T12").every((n) => n.iso.slice(11, 16) === "12:30") && i.fall.filter((n) => n.iso > "2026-11-01T12").every((n) => n.iso.slice(11, 16) === "13:30"), "Leaflitter across the change: " + JSON.stringify(i));
console.log("test1850 ok: Corkbark and Leaflitter reminders inexact, no exact-alarm permission, daylight-saving days keep the clock time");
