// D2 Siphon: a Health case closed by Lost (its Loss logged from the case) stays "Lost" when that Loss is deleted (✕ twice in
// Recent), though the toast's Undo of the same Loss opens the case again. The case then says Lost with no loss behind it,
// leaves the open cases on Today and the tank page, and the animal count is back as if nothing died.
// REPO=<checkout> node repro-health-lost-delete.js        (and `… undo` for the toast's Undo, which does open it again)
const L = require("./lib.js");
const P = JSON.parse;
(async () => {
  const env = { files: {}, idb: L.fakeIndexedDB(), now: Date.parse("2026-05-10T15:00:00"), pro: true };
  const h = await L.boot(env); const w = h.w, c = h.card(), R = () => c.shadowRoot, tick = L.tick;
  const q = (s) => R().querySelector(s), qa = (s) => [...R().querySelectorAll(s)];
  const tap = async (el, ms = 150) => { if (typeof el === "string") el = q(el); if (!el) throw new Error("nothing to tap"); env.now += 800; el.click(); await tick(ms); };
  const set = (id, v) => { const el = R().getElementById(id); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const logs = () => P(h.files["fishroom/log.json"]).map((x) => ({ uid: x.uid, ...P(x.description) }));
  const toast = () => w.document.getElementById("toasttext").textContent;
  await c._script("fish_tank_update", { add: true, tank: "Black Rose", changes: { group: "Fish" } }); await tick(50);
  await c._script("fish_log", { tank: "Black Rose", type: "added", what: "Ember Tetras", count: 10 }); await tick(50);
  const uid = () => c._model().tanks[0].uid, count = () => (c._model().tanks[0].livestock || []).find((x) => /Ember/.test(x.name)).count;
  const page = async (ttab) => { Object.assign(c._state, { open: uid(), ttab, modal: null }); c._render(); await tick(60); };
  // a case: White Spots on the Ember Tetras
  await page("log"); set("ev", "health"); await tick(60);
  await tap('[data-hlsym="White Spots"]'); set("f_what", "Ember Tetras"); await tap("#logbtn", 300);
  console.log("1.", toast());
  // Lost: the Loss form on Disease for that animal; log 1
  await page("overview"); await tap("[data-hllost]");
  set("f_count", "1"); await tap("#logbtn", 400);
  console.log("2.", toast(), "· count", count());
  let cs = logs().find((x) => x.type === "health"), loss = logs().find((x) => x.type === "loss");
  console.log("   case:", cs.outcome, cs.closed, "· the loss is tied to it:", loss.health === cs.id);
  if (process.argv[2] === "undo") { // for comparison: the toast's Undo of the same Loss
    w.document.getElementById("toastact").click(); await tick(500);
    cs = logs().find((x) => x.type === "health");
    console.log("3. Undo:", toast(), "· count", count(), "· the case:", JSON.stringify({ outcome: cs.outcome, closed: cs.closed }), "· open cases:", c.hlOpenAll().length);
    process.exit(0);
  }
  // delete that Loss from Recent (✕ twice)
  await page("log");
  const del = () => qa("[data-del]").find((b) => b.dataset.del === loss.uid);
  await tap(del()); await tick(600); await tap(del(), 400);
  console.log("3.", toast(), "· count", count());
  cs = logs().find((x) => x.type === "health");
  console.log("   the Loss is gone:", !logs().some((x) => x.type === "loss"), "· the case:", JSON.stringify({ outcome: cs.outcome, closed: cs.closed }), "· open cases:", c.hlOpenAll().length);
  console.log(cs.outcome === "lost" ? "REPRODUCED: the case still says Lost with no loss behind it" : "not reproduced");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
