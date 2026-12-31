// E13 Leaflitter actions through the real screens (from E5's lib.js): add a colony, open one, log an event, close sheets.
const { boot, tick, setNow, clockNow } = require("./leaf-boot");
async function closeAll(a) { for (let i = 0; i < 5 && a.$("#close"); i++) { a.$("#close").click(); await tick(50); } const sx = a.w.document.getElementById("sheetx"); if (sx && a.sheetOpen()) { sx.click(); await tick(40); } }
async function addColony(a, { name, count = "", keep = false }) {
  await closeAll(a); await a.tab("colonies");
  await a.click("#addbtn", 100); a.put("#newname", name); await tick(120); if (count !== "") a.put("#newcount", String(count));
  await a.click("#addgo", 400); const t = a.toast(); if (!keep) await closeAll(a); return t;
}
async function open(a, name) { await closeAll(a); await a.tab("colonies"); const el = a.$$("[data-open]").find((x) => x.dataset.open === name && !x.closest(".hidden")); if (!el) throw new Error(`no tile for ${name}`); el.click(); await tick(120); }
async function logEv(a, name, ev, { qty = "", note = "" } = {}) {
  await open(a, name);
  const sel = a.$("#ev"); if (!sel) throw new Error("no #ev");
  a.put(sel, ev); await tick(80);
  if (qty !== "" && a.$("#qty")) a.put("#qty", String(qty));
  if (note && a.$("#fnote")) a.put("#fnote", note);
  await a.click("#logbtn", 400); return a.toast();
}
module.exports = { boot, tick, setNow, clockNow, closeAll, addColony, open, logEv };
