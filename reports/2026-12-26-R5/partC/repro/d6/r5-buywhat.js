// R5 part C: Purchase into a bin, with Whats a keeper would really type for another species or line (app, guide loaded;
// and the dashboard card, no guide). REPO=<checkout> node r5-buywhat.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick, read } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const say = (v, what, detail) => console.log(`${v.padEnd(6)} ${what}${detail ? ` :: ${detail}` : ""}`);
(async () => {
  const t = await boot({ freeColonies: 50 }), D = "2026-12-01";
  await seed(t, [["isopod_add", { species: "Dairy Cow #1", count: "100", guide: "laevis-dairy-cow" }, D], ["isopod_add", { species: "Dairy Cow #2", count: "100", guide: "laevis-dairy-cow", line: "Line A" }, D], ["isopod_add", { species: "Rubber Ducky", count: "20", guide: "cubaris-rubber-ducky" }, D]]);
  const card = t.card, cnt = (n) => String((t.bins().find((x) => x.name === n) || { d: {} }).d.count);
  const G = t.w.ARC && t.w.ARC.ISOGUIDE;
  const buy = async (into, what, same) => {
    if (t.$("#close")) await t.click("#close");
    const c0 = cnt(into), cfg = card._purchaseCfg(card._model().bins.filter((b) => !b._d.archived));
    const ok = await cfg.onSubmit({ what, price: "10", cat: "Isopods", forVal: into, qty: 3, note: "", date: "2026-12-24", seller: "", platform: "" }); await tick(120);
    let gm = ""; try { const m = G && G.match && G.match(what); gm = m ? (m.id || JSON.stringify(m).slice(0, 60)) : "-"; } catch (e) { gm = "err"; }
    say(cnt(into) !== c0 ? (same ? "ok" : "MIXED") : (same ? "REFUSED" : "HELD"), `app Purchase 3 '${what}' into ${into}`, `guide match ${gm} · toast='${t.toast()}' ${into} ${c0} -> ${cnt(into)}`);
  };
  for (const w of ["Cubaris", "Cubaris sp. Panda King", "Panda King", "Armadillidium vulgare", "Porcellio scaber", "Zebra", "Orange Dairy Cow", "Orange Laevis", "Dairy Cow (Line B)", "Dairy Cow Line B", "Dairy Cow F2"]) await buy("Dairy Cow #1", w, false);
  // Line A goes on Dairy Cow #2 through Edit Bin's Line box (isopod_add has no line field)
  if (t.$("#close")) await t.click("#close"); await t.tab("colonies"); await t.click('[data-open="Dairy Cow #2"]', 80);
  const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80); t.type("#ed_line", "Line A"); await t.click("#edsave", 200);
  console.log("info   Dairy Cow #2 line now:", JSON.stringify((t.bins().find((x) => x.name === "Dairy Cow #2") || { d: {} }).d.line), "·", t.toast());
  for (const w of ["Dairy Cow (Line B)", "Dairy Cow Line B", "Line B", "Dairy Cow"]) await buy("Dairy Cow #2", w, false);
  await buy("Dairy Cow #2", "Dairy Cow (Line A)", true);
  // the dashboard card: bins made on HA, no guide
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" }), dw = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) dw.eval(read(f));
  const ds = await new dw.FishStore.Store(dw.FishStore.memoryBackend({})).load(), local = dw.IsoHass.createLocalHass(ds, dw.IsoScripts);
  for (const n of ["Dairy Cow", "Rubber Ducky"]) await dw.IsoScripts.runScript(ds, "isopod_add", { species: n, count: "50" });
  const c = dw.document.createElement("isopod-room-card"); c.setConfig({}); dw.document.body.appendChild(c); c.hass = { ...local.hass, local: false }; await tick(120);
  const toasts = []; c.addEventListener("hass-notification", (e) => toasts.push(e.detail.message)); dw.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const dc = (n) => String(JSON.parse((ds.lists.tanks.find((x) => x.summary === n) || {}).description || "{}").count);
  for (const w of ["Rubber Ducky", "rubber duckies", "Panda King", "Cubaris"]) {
    const c0 = dc("Dairy Cow"), cfg = c._purchaseCfg(c._model().bins.filter((b) => !b._d.archived));
    const ok = await cfg.onSubmit({ what: w, price: "10", cat: "Isopods", forVal: "Dairy Cow", qty: 3, note: "", date: "2026-12-24", seller: "", platform: "" }); await tick(120);
    say(ok ? "LOGGED" : "HELD", `dashboard Purchase 3 '${w}' into Dairy Cow`, `onSubmit=${ok} toast='${toasts.slice(-1)[0] || ""}' Dairy Cow ${c0} -> ${dc("Dairy Cow")}`);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
