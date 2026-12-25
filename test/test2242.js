// Leaflitter Room And Trips in the backup file (test2242): a backup with room readings and Away Dates restores them on a
// new phone (Today shows the reading's verdict, the trip pauses Today); Undo Restore brings the phone's own back; an
// older backup made before them (fixture leaflitter-5fb4285, no `room`, no `away`) still restores and keeps the phone's
// readings; damaged readings are left out; the store build keeps the forbidden-word check passing (scripts/roomapp-store.js).
const fs = require("fs"), path = require("path");
const B = require("./iso-boot.js");
const { check, done, tick } = B;
const F = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/upgrade/leaflitter-5fb4285.json"), "utf8"));
const restore = async (h, text) => { await h.w.IsoApp.restore(text); await tick(50); const go = h.w.document.getElementById("rgo"); if (go) { go.click(); await tick(700); } return !!go; };
const bin = (name, t) => ({ uid: `u-${name}`, summary: name, status: "completed", description: JSON.stringify({ id: `bin-${name}`, added: "2026-12-01", last_care: "2026-12-23", count: 20, v: 1, tgt: { moist: "medium", t } }) });
(async () => {
  // ---- the old phone: a reading, a trip with Away Dates on ----
  const at = Date.parse("2026-12-24T09:30:00");
  const h = await B.boot({ files: { "fishroom/tanks.json": JSON.stringify([bin("Rubber Ducky", [68, 78])]), "fishroom/log.json": "[]", "fishroom/room.json": JSON.stringify({ v: 1, readings: [{ at, t: 86, h: 70 }, { at: "bad", t: 70 }, { at: at - 1000, t: "hot" }] }), "fishroom/sitter.json": JSON.stringify({ v: 1, from: "2026-12-24", to: "2026-12-30", away: true }) } }); await tick(300);
  check(h.w.IsoApp.roomLoad().readings.length === 1, "damaged readings are left out when room.json is read");
  const text = JSON.stringify(await h.w.IsoApp.backupFile());
  // ---- a new phone with a reading of its own ----
  const own = { v: 1, readings: [{ at: at - 86400000 * 3, t: 72 }] };
  const a = await B.boot({ files: { "fishroom/room.json": JSON.stringify(own) } }); await tick(200);
  await restore(a, text); await tick(300);
  check(a.w.IsoApp.roomLoad().readings.length === 1 && a.w.IsoApp.roomLoad().readings[0].t === 86, `restored: the backup's reading (${JSON.stringify(a.w.IsoApp.roomLoad())})`);
  check(a.w.IsoApp.sitterLoad().away === true && a.w.IsoApp.sitterLoad().to === "2026-12-30", "restored: Away Dates");
  await a.tab("today");
  check(a.$(".iso-away") && /Away Until/.test(a.$(".iso-away").textContent), "Today: away");
  check(a.$(".iso-room") && /Too Warm For 1 Colony/.test(a.$(".iso-room").textContent), "Today: the reading's verdict");
  // Undo Restore: the phone's own reading, no trip
  a.w.document.getElementById("toastact").click(); await tick(1000);
  check(a.w.IsoApp.roomLoad().readings.length === 1 && a.w.IsoApp.roomLoad().readings[0].t === 72, `Undo Restore: the phone's own reading is back (${JSON.stringify(a.w.IsoApp.roomLoad())})`);
  check(a.w.IsoApp.sitterLoad().away === undefined, "and no Away Dates");
  // ---- an older backup (before room readings): restores, the phone's readings are kept ----
  const o = await B.boot({ files: { ...F.storage.files } }); await tick(600);
  const old = await o.w.IsoApp.backupFile(); delete old.room; // (what that version's file had)
  const n = await B.boot({ files: { "fishroom/room.json": JSON.stringify(own) } }); await tick(200);
  const r = n.w.IsoApp.readBackup(JSON.stringify(old));
  check(r.ok && r.room === null, "an older backup reads, with no room readings");
  await restore(n, JSON.stringify(old)); await tick(300);
  check(n.lists().tanks.length === F.storage.files["fishroom/tanks.json"].length || n.lists().tanks.length > 0, `its colonies are restored (${n.lists().tanks.length})`);
  check(n.w.IsoApp.roomLoad().readings[0].t === 72, "the phone's own readings are kept");
  check(!n.w.IsoApp.sitterLoad().away, "its sitter details come back with Away Dates off");
  // ---- the store build's forbidden words ----
  const R = require("../scripts/roomapp-store.js");
  const src = fs.readFileSync(path.join(B.ROOT, "apps/isopod/src/isoroom.js"), "utf8"), words = R.literals(R.strip(src));
  const bad = words.filter((w) => R.FORBIDDEN.some(([re]) => re.test(w)));
  check(!bad.length, `isoroom.js has no word a store build forbids (${bad.join(" | ")})`);
  check(/<script src="isoroom\.js"><\/script>/.test(fs.readFileSync(path.join(B.ROOT, "apps/isopod/src/index.html"), "utf8")), "index.html loads isoroom.js");
  done("test2242");
})().catch((e) => { console.log("FAIL - crashed:", e && e.stack); process.exit(1); });
