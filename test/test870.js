// Reminders you can trust (test870): the Android reminder clock (ReminderClock.java, plain Java) compiled and run off
// the phone when a JDK is here (javac; the check is skipped, said so, when it isn't). A day's reminder stays at the
// instant the app worked out while the phone is in the plan's own time zone (JavaScript already got daylight saving
// right); after a trip to another zone it is that date at the person's time where the phone is now, across a daylight
// saving change too, and Arizona never moves. A 2-hour snooze never rings in the night (10 PM to 7 AM): it waits for
// the next reminder time. Then the wiring in SiphonReminders.java that uses it.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const JAVA = "app/android/app/src/main/java/io/github/stephenevans0906/fishroom/";

const clock = read(JAVA + "ReminderClock.java"), rem = read(JAVA + "SiphonReminders.java");
assert.ok(!/import android\./.test(clock), "ReminderClock is plain Java (runs off the phone)");
assert.ok(/static long at\(JSONObject p, JSONObject d\)[\s\S]{0,300}ReminderClock\.dayAt\(d\.optString\("date"\), p\.optString\("time", ""\), d\.optLong\("at", 0\), p\.optString\("zone", ""\), java\.util\.TimeZone\.getDefault\(\)\)/.test(rem), "a day's time comes from ReminderClock.dayAt");
assert.strictEqual((rem.match(/\b(d|day|best)\.optLong\("at"/g) || []).length, 1, "a day's raw \"at\" is read only in at(p, d) (nextDay, fire, arm use it)");
assert.ok(/return ReminderClock\.snoozeAt\(plan\.optString\("time", "09:00"\), when, now, java\.util\.TimeZone\.getDefault\(\)\);/.test(rem), "snoozes come from ReminderClock.snoozeAt");

let javac = null;
for (const c of [process.env.JAVA_HOME && path.join(process.env.JAVA_HOME, "bin", "javac"), "javac"]) {
  if (!c) continue;
  try { execFileSync(c, ["-version"], { stdio: "ignore" }); javac = c; break; } catch (e) { /* not here */ }
}
if (!javac) { console.log("test870 ok (source checks only: no javac here)"); process.exit(0); }
const java = javac.replace(/javac$/, "java");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "siphon-clock-"));
const src = path.join(dir, "src", "io", "github", "stephenevans0906", "fishroom");
fs.mkdirSync(src, { recursive: true });
fs.copyFileSync(path.join(__dirname, "..", JAVA, "ReminderClock.java"), path.join(src, "ReminderClock.java"));
// prints one line per case: name=value (ms or true/false)
fs.writeFileSync(path.join(src, "ClockCheck.java"), `package io.github.stephenevans0906.fishroom;
import java.util.TimeZone;
public class ClockCheck {
  static TimeZone z(String id) { return TimeZone.getTimeZone(id); }
  public static void main(String[] a) {
    TimeZone phx = z("America/Phoenix"), la = z("America/Los_Angeles"), ny = z("America/New_York");
    long sent = 1798300800000L; // 2026-12-26 16:00 UTC: 9:00 AM in Phoenix
    System.out.println("same=" + ReminderClock.dayAt("2026-12-26", "09:00", sent, "America/Phoenix", phx));
    System.out.println("nozone=" + ReminderClock.dayAt("2026-12-26", "09:00", sent, "", la));
    System.out.println("trip=" + ReminderClock.dayAt("2026-12-26", "09:00", sent, "America/Phoenix", la));
    System.out.println("bad=" + ReminderClock.dayAt("2026-12-26", "9am", sent, "America/Phoenix", la));
    System.out.println("nyBefore=" + ReminderClock.localAt("2027-03-13", "09:00", ny));
    System.out.println("nyAfter=" + ReminderClock.localAt("2027-03-14", "09:00", ny));
    System.out.println("phxBefore=" + ReminderClock.localAt("2027-03-13", "09:00", phx));
    System.out.println("phxAfter=" + ReminderClock.localAt("2027-03-14", "09:00", phx));
    System.out.println("nyFall=" + ReminderClock.localAt("2027-11-07", "09:00", ny));
    long day = ReminderClock.localAt("2026-12-26", "14:00", phx), eve = ReminderClock.localAt("2026-12-26", "21:00", phx), late = ReminderClock.localAt("2026-12-26", "23:30", phx), early = ReminderClock.localAt("2026-12-27", "01:00", phx);
    System.out.println("snDay=" + ReminderClock.snoozeAt("09:30", "later", day, phx));
    System.out.println("snEve=" + ReminderClock.snoozeAt("09:30", "later", eve, phx));
    System.out.println("snLate=" + ReminderClock.snoozeAt("09:30", "later", late, phx));
    System.out.println("snEarly=" + ReminderClock.snoozeAt("09:30", "later", early, phx));
    System.out.println("snTomorrow=" + ReminderClock.snoozeAt("09:30", "tomorrow", day, phx));
    System.out.println("snUnset=" + ReminderClock.snoozeAt(null, "tomorrow", day, phx));
    System.out.println("snDst=" + ReminderClock.snoozeAt("09:00", "tomorrow", ReminderClock.localAt("2027-03-13", "12:00", ny), ny));
  }
}
`);
const out = path.join(dir, "out");
try {
  execFileSync(javac, ["-d", out, path.join(src, "ReminderClock.java"), path.join(src, "ClockCheck.java")], { stdio: "pipe" });
  const text = execFileSync(java, ["-cp", out, "io.github.stephenevans0906.fishroom.ClockCheck"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const v = Object.fromEntries(text.trim().split(/\r?\n/).map((l) => l.split("=")).map(([k, x]) => [k, Number(x)]));
  const iso = (ms) => new Date(ms).toISOString().slice(0, 16);
  assert.strictEqual(v.same, 1798300800000, "the plan's own zone: the instant the app sent");
  assert.strictEqual(v.nozone, 1798300800000, "an older plan without a zone: as sent");
  assert.strictEqual(iso(v.trip), "2026-12-26T17:00", "Phoenix → Los Angeles: 9:00 AM Pacific (17:00 UTC), not 8:00 AM");
  assert.strictEqual(v.bad, 1798300800000, "an unreadable time: as sent");
  assert.strictEqual(iso(v.nyBefore), "2027-03-13T14:00", "New York before daylight saving: 9:00 AM EST");
  assert.strictEqual(iso(v.nyAfter), "2027-03-14T13:00", "after the spring change: still 9:00 AM (EDT)");
  assert.strictEqual(iso(v.nyFall), "2027-11-07T14:00", "after the fall change: still 9:00 AM (EST)");
  assert.strictEqual(iso(v.phxBefore), "2027-03-13T16:00", "Arizona: 9:00 AM");
  assert.strictEqual(iso(v.phxAfter), "2027-03-14T16:00", "Arizona has no daylight saving: still 16:00 UTC");
  // snoozes (Phoenix is UTC-7 all year)
  assert.strictEqual(iso(v.snDay), "2026-12-26T23:00", "2 PM + 2 hours: 4 PM");
  assert.strictEqual(iso(v.snEve), "2026-12-27T16:30", "9 PM + 2 hours would be 11 PM: tomorrow at 9:30 AM instead");
  assert.strictEqual(iso(v.snLate), "2026-12-27T16:30", "11:30 PM: tomorrow at 9:30 AM, not 1:30 AM");
  assert.strictEqual(iso(v.snEarly), "2026-12-27T16:30", "1 AM: 9:30 AM the same morning, not 3 AM");
  assert.strictEqual(iso(v.snTomorrow), "2026-12-27T16:30", "Tomorrow: at the reminder time");
  assert.strictEqual(iso(v.snUnset), "2026-12-27T16:00", "no time set: 9:00 AM");
  assert.strictEqual(iso(v.snDst), "2027-03-14T13:00", "Tomorrow across the spring change: 9:00 AM EDT");
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log("test870 ok");
