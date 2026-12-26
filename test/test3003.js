// test3003 (Duet R5 blockers 3 and 4, finding 12): Keep Lines Pure on the card, in the app (guide loaded) and on the dashboard
// (no guide). Purchase into a bin refuses any What that names another species, morph, genus, line or generation than the
// bin's ("Dairy Cow Line B" into a Line A bin, "Orange Dairy Cow", "Dairy Cow F2", "Cubaris", "Panda King", "rubber
// duckies") with a toast that says to use ➕ New Bin; the bin's own name and plain Whats ("Starter Culture") are logged.
// Split Into A New Bin never names the new bin after another species ("Kim" can't make a "Zebra"). After a sync's "(2)",
// the line check doesn't read "(2)" as a Line, and its why never says to set the same Line on both.
const { boot, tick, read, check, done } = require("./iso-boot.js");
const { seed } = require("./test1350.js");
const { JSDOM } = require("jsdom");
(async () => {
  const t = await boot({ freeColonies: 50 }), D = "2026-12-01";
  await seed(t, [["isopod_add", { species: "Dairy Cow #1", count: "100", guide: "laevis-dairy-cow" }, D], ["isopod_add", { species: "Dairy Cow #2", count: "100", guide: "laevis-dairy-cow" }, D],
    ["isopod_add", { species: "Rubber Ducky", count: "20", guide: "cubaris-rubber-ducky" }, D], ["isopod_add", { species: "Kim", count: "40" }, D],
    ["isopod_add", { species: "Colony 3", count: "8" }, D], ["isopod_add", { species: "Colony 3 (2)", count: "10" }, D]]);
  const card = t.card, cnt = (n) => String((t.bins().find((x) => x.name === n) || { d: {} }).d.count);
  const buy = async (into, what) => {
    if (t.$("#close")) await t.click("#close");
    const c0 = cnt(into), cfg = card._purchaseCfg(card._model().bins.filter((b) => !b._d.archived));
    const ok = await cfg.onSubmit({ what, price: "10", cat: "Isopods", forVal: into, qty: 3, note: "", date: "2026-12-24", seller: "", platform: "" }); await tick(120);
    return { ok, moved: cnt(into) !== c0, toast: t.toast() };
  };
  for (const w of ["Orange Dairy Cow", "Dairy Cow F2", "Dairy Cow (Line B)", "Dairy Cow Line B", "Cubaris", "Panda King", "rubber duckies", "Zebra", "Magic Potion"]) {
    const r = await buy("Dairy Cow #1", w);
    check(!r.ok && !r.moved && /^⚠️ Lines Stay Separate: .+ Can't Go Into Dairy Cow #1\. Pick ➕ New Bin Under Bin$/.test(r.toast), `app: ${w} into Dairy Cow #1 is refused (${r.toast})`);
  }
  for (const w of ["Dairy Cow", "Starter Culture", "Restock", "Isopods"]) { const r = await buy("Dairy Cow #1", w); check(r.ok && r.moved, `app: ${w} into Dairy Cow #1 is logged (${r.toast})`); }
  // a Line A bin
  if (t.$("#close")) await t.click("#close"); await t.tab("colonies"); await t.click('[data-open="Dairy Cow #2"]', 80);
  const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80); t.type("#ed_line", "Line A"); await t.click("#edsave", 200);
  check((t.bins().find((x) => x.name === "Dairy Cow #2") || { d: {} }).d.line === "Line A", "Dairy Cow #2 is Line A");
  for (const w of ["Dairy Cow Line B", "Line B", "Dairy Cow (Line B)"]) { const r = await buy("Dairy Cow #2", w); check(!r.ok && !r.moved, `app: ${w} into the Line A bin is refused (${r.toast})`); }
  const plain = await buy("Dairy Cow #2", "Dairy Cow");
  check(!plain.ok && !plain.moved && plain.toast === "⚠️ Lines Stay Separate: Dairy Cow #2 Is Line A And Dairy Cow Doesn't Say That Line. Write Dairy Cow Line A In What Or Pick ➕ New Bin", `app: Dairy Cow (no line) into the Line A bin is refused and says how (${plain.toast})`);
  for (const w of ["Dairy Cow (Line A)", "Dairy Cow Line A", "Starter Culture"]) { const r = await buy("Dairy Cow #2", w); check(r.ok && r.moved, `app: ${w} into the Line A bin is logged`); }
  // another bin's name, and a sync's "(2)"
  const r3 = await buy("Colony 3 (2)", "Colony 3"); check(!r3.ok && !r3.moved, `app: Colony 3 into Colony 3 (2) is refused (${r3.toast})`);
  const lc = card._lineCheck("Colony 3 (2)", "Colony 3");
  check(lc.block && !/same Line on both/i.test(lc.why) && /different names/.test(lc.why), `the line check doesn't read (2) as a Line (${lc.why})`);
  const lc2 = card._lineCheck("Dairy Cow #1", "Dairy Cow #2");
  check(lc2.block && /^Dairy Cow #2 is Line A and Dairy Cow #1 has no Line/.test(lc2.why) && !/Set the same Line/i.test(lc2.why), `a Line on one side never says to set the same Line (${lc2.why})`);

  // ---- Split Into A New Bin ----
  const split = async (from, n, name) => { if (t.$("#close")) await t.click("#close"); const b = card._model().bins.find((x) => x.summary === from); const ok = await card._split(b, n, "\u0001new", name, "", ""); await tick(150); return { ok, toast: t.toast() }; };
  let s = await split("Kim", "10", "Zebra");
  check(!s.ok && s.toast === "⚠️ Lines Stay Separate: Zebra isn't Kim's species or morph. Leave New Bin blank for Kim #2." && !t.bins().some((x) => x.name === "Zebra"), `Kim can't make a bin named Zebra (${s.toast})`);
  s = await split("Dairy Cow #1", "5", "Rubber Ducky Tub"); check(!s.ok && !t.bins().some((x) => x.name === "Rubber Ducky Tub"), `Dairy Cow #1 can't make a bin named after Rubber Ducky (${s.toast})`);
  s = await split("Dairy Cow #2", "5", "Dairy Cow (Line B)"); check(!s.ok && /Dairy Cow #2 is Line A, so its new bin can't be another line/.test(s.toast), `a Line A bin can't make a Line B bin (${s.toast})`);
  s = await split("Kim", "10", ""); check(s.ok && t.bins().some((x) => x.name === "Kim #2"), `a blank name still makes Kim #2 (${s.toast})`);
  s = await split("Dairy Cow #1", "5", "Dairy Cow F2"); check(s.ok && t.bins().some((x) => x.name === "Dairy Cow F2"), `a generation in the name is fine (${s.toast})`);
  // the real Zebra and a bin without a guide species: only the same name base
  check(card._lineCheck("Kim", "Rubber Ducky").block && card._lineCheck("Kim #2", "Kim").ok, "a bin without a guide species splits only into the same name base");

  // ---- the dashboard card (no guide) ----
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" }), dw = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) dw.eval(read(f));
  const ds = await new dw.FishStore.Store(dw.FishStore.memoryBackend({})).load(), local = dw.IsoHass.createLocalHass(ds, dw.IsoScripts);
  for (const n of ["Dairy Cow", "Rubber Ducky", "Kim"]) await dw.IsoScripts.runScript(ds, "isopod_add", { species: n, count: "50" });
  const c = dw.document.createElement("isopod-room-card"); c.setConfig({}); dw.document.body.appendChild(c); c.hass = { ...local.hass, local: false }; await tick(120);
  const toasts = []; dw.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message)); c.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const dc = (n) => String(JSON.parse((ds.lists.tanks.find((x) => x.summary === n) || {}).description || "{}").count);
  const dbuy = async (w) => { const c0 = dc("Dairy Cow"), cfg = c._purchaseCfg(c._model().bins.filter((b) => !b._d.archived)); const ok = await cfg.onSubmit({ what: w, price: "10", cat: "Isopods", forVal: "Dairy Cow", qty: 3, note: "", date: "2026-12-24", seller: "", platform: "" }); await tick(120); return { ok, moved: dc("Dairy Cow") !== c0, toast: toasts.slice(-1)[0] || "" }; };
  for (const w of ["Rubber Ducky", "rubber duckies", "Panda King", "Cubaris", "Orange Dairy Cow", "Dairy Cow Line B"]) { const r = await dbuy(w); check(!r.ok && !r.moved && /Pick ➕ New Bin/.test(r.toast), `dashboard: ${w} into Dairy Cow is refused (${r.toast})`); }
  for (const w of ["Dairy Cow", "Starter Culture"]) { const r = await dbuy(w); check(r.ok && /^✅ Logged/.test(r.toast), `dashboard: ${w} into Dairy Cow is logged (${r.toast})`); }
  const ds2 = await c._split(c._model().bins.find((x) => x.summary === "Kim"), "5", "\u0001new", "Zebra", "", ""); await tick(150);
  check(!ds2 && !ds.lists.tanks.some((x) => x.summary === "Zebra"), "dashboard: Kim can't make a bin named Zebra");
  done("test3003");
})().catch((e) => { console.log("FAIL", e && e.stack); process.exit(1); });
