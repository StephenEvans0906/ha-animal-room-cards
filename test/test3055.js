// Maintenance Days, finding 15 (Stephen, Dec 26: keep the simple rule and show it; test3055): when the days change a
// schedule's rhythm for good (every snapped gap differs from its interval: one day a week and an interval that isn't a
// multiple of 7), its schedule line adds the muted "Lands Every 7 Days On Your Days", the same words in all three apps:
// Siphon's tank page and Edit Tank, Corkbark's animal Details, care rows and Edit Details, Leaflitter's bin popup and
// Edit Bin. Never with Keep Exact Date or the setting off, or when some gap keeps the interval. The setting's hint says
// "With one day a week, a job lands every 1 or 2 weeks; its schedule line says which."
const fs = require("fs"), path = require("path");
const { boot } = require("./suprun-rig.js");
const RB = require("./reptile-app-rig.js");
const B = require("./iso-boot.js");
const R = require("../apps/reptile/www/rmodel.js");
const L = require("../app/www/isopodlogic.js");
let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log("FAIL - " + msg); } else console.log("ok - " + msg); };
const HINT = "With one day a week, a job lands every 1 or 2 weeks; its schedule line says which.";
(async () => {
  const b = await boot({ now: "2026-12-26T10:00:00", layout: "app" });
  const M = b.w.ARC.MAINT, c = b.card;
  // ---- the rule, the same in all three ----
  const cases = [[10, { days: [1], mode: "closest" }, "Lands Every 7 Days On Your Days"], [10, { days: [1], mode: "earlier" }, "Lands Every 7 Days On Your Days"], [10, { days: [1], mode: "later" }, "Lands Every 14 Days On Your Days"],
    [11, { days: [1], mode: "closest" }, "Lands Every 14 Days On Your Days"], [30, { days: [6], mode: "closest" }, "Lands Every 28 Days On Your Days"], [5, { days: [1, 4], mode: "closest" }, "Lands Every 3 Or 4 Days On Your Days"],
    [14, { days: [1], mode: "closest" }, ""], [7, { days: [3], mode: "later" }, ""], [10, { days: [1, 5], mode: "closest" }, ""], [3, { days: [1], mode: "closest" }, ""], [1, { days: [1] }, ""],
    [10, null, ""], [10, { days: [], mode: "closest" }, ""], [10, { days: [1, 2, 3, 4, 5, 6, 7] }, ""], [0, { days: [1] }, ""]];
  for (const [ev, set, want] of cases) {
    const got = [c._mdLandsTxt(ev, set), R.maintLandsTxt(ev, set), L.maintLandsTxt(ev, set)];
    check(got.every((g) => g === want), `every ${ev}, ${JSON.stringify(set)}: "${want}" (${JSON.stringify(got)})`);
  }
  check([c._mdLandsTxt(10, { days: [1] }, true), R.maintLandsTxt(10, { days: [1] }, true), L.maintLandsTxt(10, { days: [1] }, true)].every((g) => g === ""), "Keep Exact Date: no note");
  // ---- Siphon: the tank page and Edit Tank ----
  await b.tank("Reef", { wcDays: 10, feedDays: 2, testDays: 14, started: "2026-06-01" });
  await b.tank("Exact", { wcDays: 10, started: "2026-06-01", maintExact: true });
  const S = c.shadowRoot, uid = (n) => c._model().tanks.find((x) => x.name === n).uid;
  const page = async (n) => { c._state.editing = false; c._state.modal = null; c._state.open = uid(n); c._render(); await b.tick(120); return [...S.querySelectorAll(".kv")].map((x) => x.textContent.replace(/\s+/g, " ").trim()); };
  const edit = async (n) => { c._state.open = uid(n); c._state.modal = null; c._state.editing = uid(n); c._render(); await b.tick(120); const e = S.getElementById("ed_lands"); return e ? e.innerHTML : ""; };
  check(!(await page("Reef")).some((x) => /Lands Every/.test(x)) && !(await edit("Reef")), "Siphon, off: no note");
  b.w.ARC.maintDays = { days: [1], mode: "closest" };
  const kv = await page("Reef");
  check(kv.some((x) => /^Water Changes ?Every 10 Days · Lands Every 7 Days On Your Days$/.test(x)), `Siphon tank page: ${kv.find((x) => /^Water Changes/.test(x))}`);
  check(kv.some((x) => /^Feeding ?Every 2 Days$/.test(x)), `every 2 days (under the gap) has none: ${kv.find((x) => /^Feeding/.test(x))}`);
  check(!!S.querySelector(".kv .mdlands.muted"), "the note is muted");
  const ed = await edit("Reef");
  check(ed === "Water Change: Every 10 Days · Lands Every 7 Days On Your Days", `Siphon Edit Tank: ${ed}`);
  check(!(await page("Exact")).some((x) => /Lands Every/.test(x)) && !(await edit("Exact")), "Siphon, Keep Exact Date: no note");
  check(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8").includes(`id="md_one">${HINT}<`), "Siphon: the setting's hint");
  // ---- Corkbark: Details, a care row, Edit Details ----
  const r = await RB.boot({});
  await r.addAnimal("Bo", { a_feed: "10" });
  r.R.db.settings.maint = { days: [1], mode: "closest" }; await r.R.db.save(); r.R.refresh(); r.R.render();
  await r.click('[data-act="animal"][data-id="bo"]'); await r.click('[data-act="atab"][data-t="details"]');
  const feedKv = r.$("main").textContent.replace(/\s+/g, " ");
  check(/Every 10 Days\S* · Lands Every 7 Days On Your Days/.test(feedKv) || /Every 10 Days.{0,60}· Lands Every 7 Days On Your Days/.test(feedKv), `Corkbark Details: ${(feedKv.match(/Feeding.{0,90}/) || [""])[0]}`);
  check(!!r.$("main .mdlands"), "muted");
  await r.click('[data-act="editanimal"][data-id="bo"]');
  const al = r.w.document.getElementById("a_lands");
  check(!!al && /^Feeding: Every 10 Days · Lands Every 7 Days On Your Days/.test(al.textContent), `Corkbark Edit Details: ${al ? al.textContent : "(not opened)"}`);
  const bo = r.R.db.lists.animals.find((x) => x.summary === "Bo"), d = JSON.parse(bo.description); d.keepExact = true; bo.description = JSON.stringify(d); await r.R.db.save(); r.R.refresh(); r.R.render();
  await r.click('[data-act="tab"][data-t="animals"]'); await r.click('[data-act="animal"][data-id="bo"]'); await r.click('[data-act="atab"][data-t="details"]');
  check(!/Lands Every/.test(r.$("main").textContent), "Corkbark, Keep Exact Date: no note");
  check(fs.readFileSync(path.join(__dirname, "../apps/reptile/www/rapp.js"), "utf8").includes(`id="md_one">${HINT}<`), "Corkbark: the setting's hint");
  // ---- Leaflitter: the bin popup and Edit Bin ----
  const a = await B.boot({});
  const run = (s, x) => a.w.IsoScripts.runScript(a.w.IsoApp.store, s, x);
  await a.w.IsoApp.local.run(async () => {
    const res = await run("isopod_add", { species: "Dairy Cow", count: "" }); if (!res.ok) throw new Error(res.error);
    const it = a.lists().tanks.find((x) => x.summary === "Dairy Cow");
    await a.w.IsoApp.store.applyOps([{ op: "update", list: "tanks", uid: it.uid, description: JSON.stringify({ ...JSON.parse(it.description), last_care: "2026-12-20", every: { mist: 10, protein: 14, calcium: 0, topup: 0 } }), status: "completed" }]);
  });
  a.w.IsoApp.local.notify(); await B.tick(150);
  a.w.IsoApp.maintSave({ days: [1], mode: "closest" }); await B.tick(100);
  await a.tab("colonies"); await a.click('[data-open="Dairy Cow"]', 80);
  const pop = [...a.sr().querySelectorAll(".kv")].map((x) => x.textContent.replace(/\s+/g, " ").trim());
  check(pop.some((x) => /^Misted \+ Fed.*· Lands Every 7 Days On Your Days$/.test(x)), `Leaflitter popup: ${pop.find((x) => /^Misted/.test(x))}`);
  check(pop.some((x) => /^Protein/.test(x) && !/Lands/.test(x)), "every 14 days keeps its rhythm: no note");
  await a.click("#editbtn", 80);
  const el = a.sr().getElementById("ed_lands");
  check(el && el.textContent === "Misting: Every 10 Days · Lands Every 7 Days On Your Days", `Leaflitter Edit Bin: ${el && el.textContent}`);
  check(fs.readFileSync(path.join(__dirname, "../apps/isopod/src/isoapp.js"), "utf8").includes(`id="md_one">${HINT}<`), "Leaflitter: the setting's hint");
  console.log(bad ? `test3055: ${bad} failed` : "test3055: all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
