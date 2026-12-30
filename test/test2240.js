// Leaflitter Room Reading (test2240, isoroom.js): Today shows one quiet "Room Temperature" row only when a colony has a
// guide range; Log → the sheet (°F, optional humidity) refuses bad numbers with a toast; a reading above a colony's range
// puts "Too Warm For N Colonies" (names, the lowest top of range) on top of Today with what to do, below → "Too Cold";
// inside every range → "OK For All N Colonies"; Undo removes the reading; the reading is in room.json and in the backup.
const B = require("./iso-boot.js");
const { check, done, tick } = B;
const bin = (name, t, extra = {}) => ({ uid: `u-${name}`, summary: name, status: "completed", description: JSON.stringify({ id: `bin-${name}`, added: "2026-12-01", last_care: "2026-12-23", protein: "2026-12-20", calcium: "2026-12-20", count: 20, v: 1, ...(t ? { tgt: { moist: "medium", t } } : {}), ...extra }) });
const files = (bins) => ({ "fishroom/tanks.json": JSON.stringify(bins), "fishroom/log.json": "[]" });
(async () => {
  // ---- no colony has a range, nothing logged: no room row at all ----
  const z = await B.boot({ files: files([bin("Plain Bin", null)]) }); await tick(300);
  await z.tab("today");
  check(!z.$(".iso-room"), "no ranges and no readings: Today has no room row");

  const h = await B.boot({ files: files([bin("Rubber Ducky", [68, 78]), bin("Panda King", [70, 80]), bin("Dairy Cow", [65, 85]), bin("No Range", null)]) }); await tick(300);
  await h.tab("today");
  const row = h.$(".iso-room");
  check(row && /Room Temperature/.test(row.textContent) && h.$('.iso-room [data-app="room"]'), "a colony with a range: one Room Temperature row with Log");
  check(/3 colonies' ranges/.test(row.textContent), `it says what it checks (${row && row.textContent.trim()})`);
  const wrap = h.$(".iso-wrap"), last = wrap.lastElementChild;
  check(last && last.classList.contains("iso-room"), "with nothing out of range it sits at the bottom of Today");
  const doc = h.w.document, $ = (id) => doc.getElementById(id);
  const openSheet = async () => { await h.click('.iso-room [data-app="room"]', 120); };
  await openSheet();
  check(!$("appsheet").classList.contains("hidden") && $("sheett").textContent === "Room Temperature", "Log opens the Room Temperature sheet");
  check(/70°F–78°F/.test($("sheetbody").textContent), `it says the range every colony is happy in (${$("sheetbody").textContent.replace(/\s+/g, " ").slice(0, 200)})`);
  // refusals
  $("rt_save").click(); await tick(60);
  check(/Type The Temperature/.test(h.toast()), `empty: refused (${h.toast()})`);
  $("rt_t").value = "hot"; $("rt_save").click(); await tick(60);
  check(/Must Be A Number From 20 To 130/.test(h.toast()), `not a number: refused (${h.toast()})`);
  $("rt_t").value = "79"; $("rt_h").value = "140"; $("rt_save").click(); await tick(60);
  check(/Humidity Must Be A Number/.test(h.toast()), `humidity 140: refused (${h.toast()})`);
  check(!h.files["fishroom/room.json"] || !JSON.parse(h.files["fishroom/room.json"]).readings.length, "nothing saved by a refusal");
  // too warm for two (Rubber Ducky's 78 is the lowest top)
  $("rt_h").value = "65%"; $("rt_save").click(); await tick(150);
  check($("appsheet").classList.contains("hidden"), "saved: the sheet closes");
  check(/^⚠️ Room Temperature Logged: 79°F · 🔥 Too Warm For 1/.test(h.toast()), `toast confirms with the verdict, orange when out of range (${h.toast()}; test5931)`);
  const saved = JSON.parse(h.files["fishroom/room.json"] || "{}");
  check(saved.readings && saved.readings.length === 1 && saved.readings[0].t === 79 && saved.readings[0].h === 65, `room.json has it (${h.files["fishroom/room.json"]})`);
  let top = h.$(".iso-wrap .iso-room");
  check(top && /Too Warm For 1 Colony/.test(top.textContent) && /Rubber Ducky/.test(top.textContent) && /Up To 78°F/.test(top.textContent), `Today: Too Warm For 1 Colony: Rubber Ducky (${top && top.textContent.replace(/\s+/g, " ")})`);
  check(/frozen water bottle near \(not in\)/.test(top.textContent), "with what to do in the heat");
  check(h.$(".iso-wrap").firstElementChild === top || h.$(".iso-wrap").children[0].contains(top) || [...h.$(".iso-wrap").children].indexOf(top) <= 1, "out of range: on top of Today");
  // Undo
  doc.getElementById("toastact").click(); await tick(150);
  check(JSON.parse(h.files["fishroom/room.json"]).readings.length === 0 && /Reading Removed/.test(h.toast()), `Undo removes it (${h.toast()})`);
  // 83 → too warm for two, sorted by the lowest top first
  await openSheet(); $("rt_t").value = "83"; $("rt_save").click(); await tick(150);
  top = h.$(".iso-wrap .iso-room");
  check(/Too Warm For 2 Colonies/.test(top.textContent) && /Rubber Ducky, Panda King/.test(top.textContent), `two too warm, most sensitive first (${top.textContent.replace(/\s+/g, " ")})`);
  // 60 → too cold for all three
  await openSheet(); $("rt_t").value = "60"; $("rt_save").click(); await tick(150);
  top = h.$(".iso-wrap .iso-room");
  check(/Too Cold For 3 Colonies/.test(top.textContent) && /70°F Or Warmer/.test(top.textContent) && /heat mat goes on the side/.test(top.textContent), `too cold for three (${top.textContent.replace(/\s+/g, " ")})`);
  // 74 → OK, at the bottom again
  await openSheet(); $("rt_t").value = "74.5"; $("rt_save").click(); await tick(150);
  const ok = h.$(".iso-room");
  check(/74\.5°F/.test(ok.textContent) && /OK For All 3 Colonies/.test(ok.textContent) && !/Too/.test(ok.textContent), `in range: one quiet row (${ok.textContent.replace(/\s+/g, " ")})`);
  check(/Recent/.test(((await openSheet()), $("sheetbody").textContent)) && /74\.5°F/.test($("sheetbody").textContent), "the sheet lists recent readings");
  $("rt_no").click(); await tick(40);
  // the backup has the readings
  const bk = await h.w.IsoApp.backupFile();
  check(bk.room && bk.room.readings.length === 3, `the backup file has the readings (${bk.room && bk.room.readings.length})`);
  check(JSON.stringify(h.w.IsoApp.backupDoc().room) === JSON.stringify(bk.room), "and so does the copy kept for Undo Restore");
  done("test2240");
})().catch((e) => { console.log("FAIL - crashed:", e && e.stack); process.exit(1); });
