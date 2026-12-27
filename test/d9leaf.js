// Shared helpers for the D9 Leaflitter tests (test3222-test3230): the app boot (iso-boot.js) with the phone's lists seeded
// as an older build or Home Assistant left them, a colony opened, a value typed into a box. From Duet's D9 part L repro
// lib.js. Not a test itself.
const B = require("./iso-boot.js");
const { tick } = B;
const item = (k, x, i) => ({ uid: x.uid || `seed-${k}-${i}`, summary: x.summary, status: x.status || "needs_action", description: typeof x.description === "string" ? x.description : JSON.stringify(x.d || {}) });
// the phone files an older build left (fishroom/<list>.json)
const filesOf = (lists) => Object.fromEntries(["tanks", "log", "supplies", "deleted"].map((k) => [`fishroom/${k}.json`, JSON.stringify((lists[k] || []).map((x, i) => item(k, x, i)))]));
async function app(opts = {}) {
  const a = await B.boot(opts);
  a.L = a.w.IsopodLogic; a.A = a.w.IsoApp;
  a.bin = (n) => a.bins().find((x) => x.name === n);
  a.logs = () => a.lists().log.map((x) => { let d = {}; try { d = JSON.parse(x.description || "{}"); } catch (e) { d = { _raw: x.description }; } return { summary: x.summary, d }; });
  a.doc = (id) => a.$(`#${id}`) || a.w.document.getElementById(id);
  a.put = (id, v) => { const el = typeof id === "string" ? a.doc(id) : id; if (!el) throw new Error(`no #${id}`); el.value = v; el.dispatchEvent(new a.w.Event("input", { bubbles: true })); el.dispatchEvent(new a.w.Event("change", { bubbles: true })); return el.value; };
  a.closeAll = async () => { for (let i = 0; i < 4 && a.$("#close"); i++) await a.click("#close", 50); const sx = a.w.document.getElementById("sheetx"); if (sx) { sx.click(); await tick(40); } };
  a.open = async (name) => { await a.closeAll(); await a.tab("colonies"); const el = a.$$("[data-open]").find((x) => x.dataset.open === name); if (!el) throw new Error(`no tile for ${name}`); el.click(); await tick(100); };
  a.seed = async (lists) => {
    const st = a.A.store, next = {};
    for (const k of ["tanks", "log", "supplies", "deleted"]) next[k] = (lists[k] || []).map((x, i) => item(k, x, i));
    await st.restoreLists(next); a.A.local.notify(); await tick(120);
  };
  return a;
}
module.exports = { app, tick, item, filesOf, check: B.check, done: B.done };
