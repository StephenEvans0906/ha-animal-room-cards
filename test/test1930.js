// Travel (test1930): Corkbark and Leaflitter daily reminders keep the person's clock time after a time-zone change
// without opening the app, as Siphon's do (ReminderBootReceiver, test870). Each reminder carries its clock time in
// extra.wall; ReminderZoneReceiver.java (TIMEZONE_CHANGED / TIME_SET) moves the plugin's saved reminders to that time in
// the new zone (ReminderZone.moved), drops one whose time has passed there, and has @capacitor/local-notifications set
// the alarms again (LocalNotificationRestoreReceiver). ReminderZone is plain Java, compiled and run here when a JDK is
// present; the receiver is compiled against small stand-ins for the Android classes.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const cp = require("child_process");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const CORK = "apps/reptile/android/app/src/main/java/app/onemoretank/reptileroom/", LEAF = "apps/isopod/native/android/java/";

if (process.argv[2] === "plans") {
  // (child, TZ=America/Phoenix) both apps' plans: extra.wall is the same clock time as schedule.at
  const { boot } = require("./reptile-app-rig.js");
  const iso = require("./iso-boot.js");
  (async () => {
    const t = await boot({}, new Date(2026, 11, 25, 15, 0).getTime(), (w) => { w.Capacitor = { isNativePlatform: () => false, Plugins: { LocalNotifications: { async requestPermissions() { return { display: "granted" }; }, async cancel() {}, async schedule() {}, addListener() {} } } }; });
    await t.addAnimal("Ziggy", { a_feed: "2", a_care_mist: "1" });
    t.R.db.settings.remind = { on: true, hour: 8 };
    const loc = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    const cork = t.R.reminderPlan().map((n) => ({ wall: n.extra.wall, local: loc(n.schedule.at), tab: n.extra.tab, json: JSON.parse(JSON.stringify(n)).schedule.at }));
    const a = await iso.boot({ now: "2026-12-25T10:00:00" });
    await a.w.IsoApp.samples(); await iso.tick(300);
    a.w.localStorage.setItem("isopod/remind", "on"); a.w.localStorage.setItem("isopod/remindAt", "08:30");
    const leaf = a.w.IsoApp.remPlan().map((n) => ({ wall: n.extra && n.extra.wall, local: loc(n.schedule.at) }));
    process.stdout.write(JSON.stringify({ cork, leaf })); process.exit(0);
  })().catch((e) => { console.error(e); process.exit(1); });
  return;
}

// 1. the apps save the clock time with each reminder
const p = JSON.parse(cp.execFileSync(process.execPath, [__filename, "plans"], { env: { ...process.env, TZ: "America/Phoenix" }, encoding: "utf8", timeout: 120000 }));
assert.ok(p.cork.length >= 3 && p.leaf.length >= 1, "reminders planned: " + JSON.stringify(p));
for (const n of [...p.cork, ...p.leaf]) assert.strictEqual(n.wall, n.local, "extra.wall is the reminder's own clock time: " + JSON.stringify(n));
assert.ok(p.cork.every((n) => n.tab === "today" && /T08:00$/.test(n.wall)), "Corkbark keeps tab: today, 8:00 AM");
assert.ok(p.leaf.every((n) => /T08:30$/.test(n.wall)), "Leaflitter at 8:30 AM");
assert.ok(p.cork.every((n) => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(n.json)), "schedule.at reaches the plugin as yyyy-MM-ddTHH:mm:ss.SSSZ (ReminderZone.JS_DATE)");

// 2. the same native code in both apps
const strip = (s) => s.replace(/^package [^;]+;/m, "");
for (const f of ["ReminderZone.java", "ReminderZoneReceiver.java"]) {
  const c = read(CORK + f), l = read(LEAF + f);
  assert.ok(/^package app\.onemoretank\.reptileroom;/m.test(c) && /^package __PKG__;/m.test(l), f + ": package lines");
  assert.strictEqual(strip(l), strip(c), f + ": Leaflitter's copy is Corkbark's");
}
const zone = read(CORK + "ReminderZone.java"), recv = read(CORK + "ReminderZoneReceiver.java");
assert.ok(!/import android\./.test(zone), "ReminderZone is plain Java (runs off the phone)");
assert.ok(/ACTION_TIMEZONE_CHANGED/.test(recv) && /ACTION_TIME_CHANGED/.test(recv), "receiver handles zone and clock changes");
assert.ok(/getSharedPreferences\(STORE/.test(recv) && /STORE = "NOTIFICATION_STORE"/.test(recv), "reads the plugin's store");
assert.ok(/ReminderZone\.moved\(x\.optString\("wall", ""\), old, now, tz\)/.test(recv), "the new time comes from ReminderZone.moved");
assert.ok(/new LocalNotificationRestoreReceiver\(\)\.onReceive\(ctx, intent\)/.test(recv), "the plugin sets the alarms again");
assert.ok(/if \(!changed\) return;/.test(recv), "nothing moved: nothing re-armed");

// 3. the manifests
const cman = read("apps/reptile/android/app/src/main/AndroidManifest.xml");
const recvRe = /<receiver android:name="\.ReminderZoneReceiver" android:exported="true">\s*<intent-filter>\s*<action android:name="android\.intent\.action\.TIME_SET" \/>\s*<action android:name="android\.intent\.action\.TIMEZONE_CHANGED" \/>\s*<\/intent-filter>\s*<\/receiver>/;
assert.ok(recvRe.test(cman), "Corkbark's manifest has the receiver");
const andr = read("apps/isopod/scripts/android.js");
const tmpl = `<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application android:label="x">\n    </application>\n\n    <!-- Permissions -->\n\n    <uses-permission android:name="android.permission.INTERNET" />\n</manifest>\n`;
const step = andr.slice(andr.indexOf("// Travel: after a time-zone change"), andr.indexOf("// Leaflitter Pro through Google Play Billing"));
assert.ok(step.length > 200, "Leaflitter's android.js has the receiver step");
const man = new Function("man", "fail", step + "\nreturn man;")(tmpl, (m) => { throw new Error(m); });
assert.ok(recvRe.test(man) && man.indexOf("ReminderZoneReceiver") < man.indexOf("</application>"), "Leaflitter's manifest gets the receiver: " + man);
assert.strictEqual(new Function("man", "fail", step + "\nreturn man;")(man, () => {}), man, "and running it twice changes nothing");
assert.ok(/for \(const f of fs\.readdirSync\(path\.join\(OVERLAY, 'java'\)\)\)/.test(andr), "android.js copies every overlay .java (the receiver too)");

// 4. ReminderZone off the phone, the receiver compiled against stand-ins
let javac = null;
for (const c of [process.env.JAVA_HOME && path.join(process.env.JAVA_HOME, "bin", "javac"), "javac"]) {
  if (!c) continue;
  try { cp.execFileSync(c, ["-version"], { stdio: "ignore" }); javac = c; break; } catch (e) { /* not here */ }
}
if (!javac) { console.log("test1930 ok (source checks only: no javac here)"); process.exit(0); }
const java = javac.replace(/javac$/, "java");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "room-zone-"));
const put = (rel, s) => { const f = path.join(dir, "src", rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); return f; };
try {
  const files = [put("app/onemoretank/reptileroom/ReminderZone.java", zone), put("app/onemoretank/reptileroom/ReminderZoneReceiver.java", recv)];
  files.push(put("app/onemoretank/reptileroom/ZoneCheck.java", `package app.onemoretank.reptileroom;
import java.util.TimeZone;
public class ZoneCheck {
  public static void main(String[] a) {
    TimeZone phx = TimeZone.getTimeZone("America/Phoenix"), ny = TimeZone.getTimeZone("America/New_York"), tyo = TimeZone.getTimeZone("Asia/Tokyo");
    long at = ReminderZone.wallAt("2026-12-27T08:00", phx), now = ReminderZone.wallAt("2026-12-25T15:00", phx);
    System.out.println("home=" + at);
    System.out.println("ny=" + ReminderZone.moved("2026-12-27T08:00", at, now, ny));
    System.out.println("same=" + ReminderZone.moved("2026-12-27T08:00", at, now, phx));
    System.out.println("nowall=" + ReminderZone.moved("", at, now, ny));
    System.out.println("badwall=" + ReminderZone.moved("8am", at, now, ny));
    System.out.println("fired=" + ReminderZone.moved("2026-12-25T08:00", ReminderZone.wallAt("2026-12-25T08:00", phx), now, ny));
    long today = ReminderZone.wallAt("2026-12-25T20:00", phx); // 8 PM in Phoenix; it is 3 PM there = 7 AM next day in Tokyo
    System.out.println("passed=" + ReminderZone.moved("2026-12-25T20:00", today, now, tyo));
    System.out.println("dstSpring=" + ReminderZone.wallAt("2027-03-14T08:00", ny));
    System.out.println("dstGap=" + ReminderZone.wallAt("2027-03-14T02:30", ny));
    System.out.println("round=" + ReminderZone.parseIso(ReminderZone.iso(at)));
    System.out.println("iso=" + ReminderZone.iso(at));
    System.out.println("parse=" + ReminderZone.parseIso("2026-12-27T15:00:00.000Z"));
    System.out.println("junk=" + ReminderZone.parseIso("soon"));
  }
}
`));
  // just enough of Android, org.json and the plugin for the receiver to compile (signatures only)
  const stub = {
    "android/content/Context.java": "package android.content; public abstract class Context { public static final int MODE_PRIVATE = 0; public static final String ALARM_SERVICE = \"alarm\"; public abstract SharedPreferences getSharedPreferences(String n, int m); public abstract Object getSystemService(String n); }",
    "android/content/SharedPreferences.java": "package android.content; public interface SharedPreferences { java.util.Map<String, ?> getAll(); Editor edit(); interface Editor { Editor putString(String k, String v); Editor remove(String k); boolean commit(); void apply(); } }",
    "android/content/Intent.java": "package android.content; public class Intent { public static final String ACTION_TIMEZONE_CHANGED = \"z\", ACTION_TIME_CHANGED = \"t\"; public Intent(Context c, Class<?> k) {} public String getAction() { return null; } }",
    "android/content/BroadcastReceiver.java": "package android.content; public abstract class BroadcastReceiver { public abstract void onReceive(Context c, Intent i); }",
    "android/app/PendingIntent.java": "package android.app; public class PendingIntent { public static final int FLAG_NO_CREATE = 1, FLAG_MUTABLE = 2; public static PendingIntent getBroadcast(android.content.Context c, int r, android.content.Intent i, int f) { return null; } public void cancel() {} }",
    "android/app/AlarmManager.java": "package android.app; public class AlarmManager { public void cancel(PendingIntent p) {} }",
    "android/os/Build.java": "package android.os; public class Build { public static class VERSION { public static final int SDK_INT = 34; } public static class VERSION_CODES { public static final int S = 31; } }",
    "org/json/JSONObject.java": "package org.json; public class JSONObject { public JSONObject(String s) throws JSONException {} public JSONObject optJSONObject(String k) { return null; } public boolean optBoolean(String k, boolean d) { return d; } public String optString(String k, String d) { return d; } public JSONObject put(String k, Object v) throws JSONException { return this; } }",
    "org/json/JSONException.java": "package org.json; public class JSONException extends Exception {}",
    "com/capacitorjs/plugins/localnotifications/LocalNotificationRestoreReceiver.java": "package com.capacitorjs.plugins.localnotifications; public class LocalNotificationRestoreReceiver extends android.content.BroadcastReceiver { public void onReceive(android.content.Context c, android.content.Intent i) {} }",
    "com/capacitorjs/plugins/localnotifications/TimedNotificationPublisher.java": "package com.capacitorjs.plugins.localnotifications; public class TimedNotificationPublisher extends android.content.BroadcastReceiver { public void onReceive(android.content.Context c, android.content.Intent i) {} }",
  };
  for (const [k, v] of Object.entries(stub)) files.push(put(k, v));
  const out = path.join(dir, "out");
  cp.execFileSync(javac, ["-d", out, ...files], { stdio: "pipe" });
  const text = cp.execFileSync(java, ["-cp", out, "app.onemoretank.reptileroom.ZoneCheck"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const v = Object.fromEntries(text.trim().split(/\r?\n/).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1)]; }));
  const utc = (ms) => new Date(Number(ms)).toISOString().slice(0, 16);
  assert.strictEqual(utc(v.home), "2026-12-27T15:00", "8:00 AM in Phoenix is 15:00 UTC");
  assert.strictEqual(utc(v.ny), "2026-12-27T13:00", "Phoenix → New York: 8:00 AM Eastern (13:00 UTC), not 10:00 AM");
  assert.strictEqual(v.same, v.home, "same zone: unchanged");
  assert.strictEqual(v.nowall, v.home, "no clock time saved (an older plan): unchanged");
  assert.strictEqual(v.badwall, v.home, "unreadable clock time: unchanged");
  assert.strictEqual(utc(v.fired), "2026-12-25T15:00", "already gone off: left alone");
  assert.strictEqual(v.passed, "-1", "Tokyo: 8 PM there has already passed today: dropped (the app plans again when opened)");
  assert.strictEqual(utc(v.dstSpring), "2027-03-14T12:00", "New York on the spring change day: 8:00 AM EDT");
  assert.strictEqual(utc(v.dstGap), "2027-03-14T07:30", "a skipped 2:30 AM comes at 3:30 AM EDT, not never");
  assert.strictEqual(v.round, v.home, "the plugin's date format reads back");
  assert.strictEqual(v.iso, "2026-12-27T15:00:00.000Z", "written as the plugin writes it");
  assert.strictEqual(utc(v.parse), "2026-12-27T15:00", "the plugin's dates read");
  assert.strictEqual(v.junk, "0", "unreadable date: 0");
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log("test1930 ok: Corkbark and Leaflitter reminders keep their clock time after a time-zone change");
