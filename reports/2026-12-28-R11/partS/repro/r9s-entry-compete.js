// R9 part S (competing inputs; saves that change what wasn't touched): Edit Entry on entries that hold two values for one
// thing, as the Home Assistant chat (fish_log extra) or an older version can store them: a Top Off with both gal and in, a
// Water Change with pct 30 and gal 10 in a 20 gal tank (that is 50%). Save with nothing changed, then with only a note added.
// Run: REPO=<checkout> node repro/r9s-entry-compete.js     (DASH=1: the dashboard card)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { rig, tank, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const DASH = !!process.env.DASH;
const T = [tank("u-r", "Reef", { size: "20 gal", volume: 20, dimL: 24, dimW: 12, dimH: 16 })];
const L = [mk("t1", "2026-12-19 · Reef · Top Off · 1 gal", { id: "t1", tankId: "r", type: "topoff", date: "2026-12-19", gal: 1, in: 2 }),
  mk("w1", "2026-12-18 · Reef · Water Change · 30%", { id: "w1", tankId: "r", type: "wc", date: "2026-12-18", pct: 30, gal: 10 })];
(async () => {
  const { h, c, rec, type, editLog } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(L) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}`];
  for (const uid of ["t1", "w1"]) {
    let shown = "";
    let r = await editLog(uid, async () => { shown = ["le_gal", "le_in", "le_pct"].map((id) => { const el = h.R("#" + id); return el ? `${id}=${J(el.value)}` : ""; }).filter(Boolean).join(" "); });
    out.push(`${uid} ${J(L.find((x) => x.uid === uid).description)}: form shows ${shown} | Save, nothing changed: ${J(r.toast)} | changed: ${r.changed.map((k) => `${k} → ${J(r.after[k])}`).join("; ") || "(nothing)"}`);
    r = await editLog(uid, async () => { const n = h.R("#le_note"); if (n) type(n, "checked"); });
    out.push(`   then a note only: ${J(r.toast)} | changed: ${r.changed.map((k) => `${k} → ${J(r.after[k])}`).join("; ") || "(nothing)"}`);
  }
  Object.assign(c()._state, { open: "u-r", ttab: "overview", editing: null, modal: null, editLog: null }); await h.render();
  out.push(`page: ${h.RA(".kv").map((x) => h.sq(x.textContent)).filter((x) => /Top Off|Water Change/.test(x)).join(" / ")}`);
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
