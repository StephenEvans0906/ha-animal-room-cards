// The log survives the app being closed (written to files/problems/log.json, read back next start, before notes
// made while it was being read), the old 20-entry log (raw text) is removed, Send Feedback still works,
// and the ⚠️ toasts and app notes land in the log.
const assert = require("assert");
const { boot, tick, J, leaks, SECRET } = require("./problems-rig.js");
(async () => {
  const a = await boot({ ls: { "fishroom/problems": J([{ t: "2026-12-20 10:00", m: "Error: Old thing broke" }, { t: "2026-12-21 08:00", m: `⚠️ Couldn't Save ${SECRET.tanks[0]}` }, { t: "2026-12-21 09:00", m: "Automatic backup skipped: the phone's data looks damaged" }]) } });
  await tick(450);
  assert.strictEqual(a.w.localStorage.getItem("fishroom/problems"), null, "the old raw log is removed");
  assert.ok(!a.log().some((e) => /Old thing|backup skipped/.test(e.m)), "and not moved in (raw text can't be scrubbed reliably)");
  a.w.dispatchEvent(new a.w.ErrorEvent("error", { message: "Couldn't save", error: new a.w.Error("Couldn't save") }));
  a.w.document.dispatchEvent(new a.w.CustomEvent("hass-notification", { detail: { message: "⚠️ Couldn't Read That File" } }));
  a.w.document.dispatchEvent(new a.w.CustomEvent("hass-notification", { detail: { message: "✅ Saved" } }));
  await tick(450);
  assert.ok(a.log().some((e) => e.k === "warn" && e.m === "⚠️ Couldn't Read That File"), "⚠️ toasts logged");
  assert.ok(!a.log().some((e) => /Saved/.test(e.m)), "other toasts aren't");
  // next start: read back
  const b = await boot({ files: { "problems/log.json": a.files["problems/log.json"] } });
  await tick(300);
  assert.strictEqual(b.log().length, a.log().length, "kept across starts");
  assert.ok(b.$("probcount").textContent.startsWith(`${a.log().length} Problems`));
  // hidden: written at once
  b.w.dispatchEvent(new b.w.ErrorEvent("error", { message: "late", error: new b.w.Error("late") }));
  Object.defineProperty(b.w.document, "hidden", { value: true, configurable: true });
  b.w.document.dispatchEvent(new b.w.Event("visibilitychange"));
  await tick(5);
  assert.ok(b.log().some((e) => e.m === "late"), "written when the app is put away");
  // Send Feedback still opens the email with the build, and the recent problems scrubbed
  b.w.__openUrl = (u) => { b.w.__mail = u; };
  b.$("feedback").click(); await tick();
  const body = decodeURIComponent(b.w.__mail.split("body=")[1]);
  assert.ok(/Recent problems on this phone/.test(body) && /Couldn't save/.test(body) && /Couldn't Read That File/.test(body), body);
  assert.deepStrictEqual(leaks(body), []);
  console.log("test408 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
