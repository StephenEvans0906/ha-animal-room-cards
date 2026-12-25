// QA night (test1267), Leaflitter outside Arizona and Edit Entry:
// 1. IsoLogic.isoLog joined the entry's date with Phoenix's time of day, so where the phone's day runs ahead of Phoenix's
//    (Tokyo, London mornings) a day's entries sorted out of order: Count Update 100, then 60, then Loss 10 left the bin at
//    100, and editing a Split counted the other bin twice. The app passes its zone; without one the keys are as before.
// 2. Edit Entry takes out no more than a new entry may (Sold 10 → 999, Loss 2 → 100 were saved and zeroed the bin)
const assert = require("assert");
const L = require("../app/www/isopodlogic.js");
const { boot, tick, check, done } = require("./iso-boot.js");
const DAY = 86400000;
(async () => {
  const bin = { description: JSON.stringify({ id: "alpha", count: "100" }), status: "needs_action" };
  const key = (iso, date, tz) => L.isoLog(bin, { species: "Alpha", event: "Note", note: "x", date }, { now: Date.parse(iso), today: date, ...(tz != null ? { tz } : {}) }).entry.sortKey;
  // default (Home Assistant's scripts): unchanged
  for (const iso of ["2026-12-20T06:00:00Z", "2026-12-20T20:00:00Z", "2027-03-14T09:30:00Z"]) {
    const ts = Date.parse(iso), d = new Date(ts - 7 * 3600000).toISOString().slice(0, 10);
    check(key(iso, d) === Date.parse(`${d}T00:00:00-07:00`) + ((ts - 25200000) % DAY), `Phoenix keys unchanged (${iso})`);
  }
  // in Tokyo (UTC+9): 10:00 and 18:00 on Dec 20 keep their order and stay on that day
  const a = key("2026-12-20T10:00:00+09:00", "2026-12-20", 540), b = key("2026-12-20T18:00:00+09:00", "2026-12-20", 540);
  check(b > a && new Date(a + 540 * 60000).toISOString().slice(0, 10) === "2026-12-20", "Tokyo: a day's entries in order, on their day");
  check(key("2026-12-20T06:00:00Z", "2026-12-20", 0) < key("2026-12-20T08:00:00Z", "2026-12-20", 0), "London: 6 am before 8 am");
  const src = require("fs").readFileSync(require("path").join(__dirname, "../apps/isopod/src/isoscripts.js"), "utf8");
  check(/isoLog\(bin, data \|\| \{\}, \{[^}]*tz:/.test(src), "the app passes its zone");

  // 2. Edit Entry over the count
  const h = await boot({ freeColonies: 500 });
  await h.click("#addbtn", 60); h.type("#newname", "Alpha"); h.type("#newcount", "40"); await h.click("#addgo", 300);
  h.card._state.modal = null;
  const run = (svc, d) => h.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d });
  await run("isopod_log", { species: "Alpha", event: "Loss", quantity: 2 }); await tick(200);
  const it = h.lists().log.find((x) => /Loss 2/.test(x.summary)), old = JSON.parse(it.description);
  const r = await h.card._commitEdit("todo.isopod_log", it, old, { ...old, qty: 100 }, it.summary);
  check(r && /Only 40 Alpha In The Bin/.test(r.error || ""), `Loss 2 → 100 is refused (${JSON.stringify(r)})`);
  check(h.bins().find((x) => x.name === "Alpha").d.count == 38 || /38/.test(JSON.stringify(h.bins().find((x) => x.name === "Alpha").d.count)), "the bin keeps 38");
  const ok = await h.card._commitEdit("todo.isopod_log", it, old, { ...old, qty: 40 }, it.summary);
  check(!(ok && ok.error), `Loss 2 → 40 (all of them) is allowed (${JSON.stringify(ok && ok.error)})`);
  done("test1267");
})().catch((e) => { console.error(e); process.exit(1); });
