// Card side of "livestock counts come from the log": Edit Entry recounts the tank (script fish_edit), a refusal reads with the date and
// "Check The Date", Delete says the new number, Recalculate is gone, an Edit Tank save keeps each row's baseline (base).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

// One card on its own data. without: scripts this "Home Assistant" doesn't have (the card must fall back).
async function boot(lists, { without = [] } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  // the page's clock can be moved forward (left open over midnight)
  const RD = w.Date; let shift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const SCRIPTS = Object.fromEntries(Object.entries(FishLogic.SCRIPTS).filter(([k]) => !without.includes(k)));
  const logic = { ...FishLogic, SCRIPTS, runScript: (store, svc, data, o) => (SCRIPTS[svc] ? FishLogic.runScript(store, svc, data, o) : Promise.resolve({ ok: false, error: `Service script.${svc} not found` })) };
  const local = LocalHass.createLocalHass(st, logic);
  const h = { w, st, local, calls: [], svc: [], toasts: [], failScript: null, failSvc: null };
  const hass = {
    ...local.hass,
    connection: {
      ...local.hass.connection,
      sendMessagePromise: (m) => { h.calls.push({ service: m.service, data: m.service_data }); return h.failScript && h.failScript(m.service, m.service_data) ? Promise.resolve({ response: { ok: false, error: "boom" } }) : local.hass.connection.sendMessagePromise(m); },
    },
    callService: (d, s, x) => { h.svc.push({ s, x }); return h.failSvc && h.failSvc(s, x) ? Promise.reject(new Error("boom")) : local.hass.callService(d, s, x); },
  };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tankByName: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
  });
  return h;
}
(async () => {
  const ARC = (() => { const d = new Date(); const f = (n) => { const x = new Date(d.getTime() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; }; return f; })();
  const h = await boot({ tanks: [rec("Ta", { id: "ta", name: "Ta", group: "Fish", wcDays: 7, livestock: [] })] });
  const sc = (svc, d) => h.card._script(svc, d);
  assert.ok((await sc("fish_log", { tank: "ta", type: "added", what: "Neon", count: 10, date: ARC(20), as_new: true })).ok);
  const lossRes = await sc("fish_log", { tank: "ta", type: "loss", what: "Neon", count: 2, date: ARC(5) });
  assert.ok(lossRes.ok, J(lossRes));
  await tick();
  const neon = () => h.tankByName("Ta").livestock.find((x) => x.name === "Neon");
  assert.strictEqual(neon().count, 8);
  await h.open("Ta");
  const lossUid = h.st.lists.log.find((x) => P(x.description).type === "loss").uid;
  const edit = async () => { h.R.querySelector(`[data-editlog="${lossUid}"]`).click(); await tick(); };
  // Recalculate is gone
  assert.ok(!h.R.querySelector("[data-recalc]") && !/Recalculate/.test(h.R.innerHTML), "no Recalculate");
  // Edit Entry: Loss 2 -> 5 recounts the tank, through fish_edit
  await edit(); h.set("le_count", "5"); h.calls.length = 0; h.$("lesave").click(); await tick(100);
  assert.ok(h.calls.some((c) => c.service === "fish_edit" && c.data.changes.count === 5), "saved through fish_edit");
  assert.strictEqual(neon().count, 5, "10 - 5");
  assert.ok(/^✅ Saved: .*· Neon Now 5$/.test(h.last()), h.last());
  assert.ok(!/Not Changed/.test(h.last()));
  // a refusal from the script ("Only 0 Neon On <date>", as fish_log words it) reads with the date as shown on screen
  await edit(); h.set("le_date", ARC(30));
  const realScript = h.card._script.bind(h.card);
  h.card._script = async (svc, d) => (svc === "fish_edit" ? { ok: false, error: `Only 0 Neon On ${ARC(30)}` } : realScript(svc, d));
  h.$("lesave").click(); await tick(100); h.card._script = realScript;
  const pretty = h.w.ARC.pretty(ARC(30));
  assert.strictEqual(h.last(), `⚠️ Only 0 Neon On ${pretty}: Check The Date`);
  assert.ok(h.$("lesave"), "the form stays open");
  assert.strictEqual(neon().count, 5); assert.strictEqual(P(h.st.lists.log.find((x) => x.uid === lossUid).description).date, ARC(5), "entry unchanged");
  h.R.getElementById("lecancel").click(); await tick(); h.R.getElementById("lecancel")?.click();
  // a note-only edit keeps the plain path
  await edit(); h.set("le_note", "x"); h.calls.length = 0; h.$("lesave").click(); await tick(100);
  assert.ok(!h.calls.some((c) => c.service === "fish_edit"), "no recount for a note"); assert.ok(/^✅ Saved/.test(h.last()), h.last());
  // delete: the toast says the new number
  await h.card._removeLog("todo.fish_log", lossUid, "Loss"); await tick(60);
  assert.strictEqual(neon().count, 10);
  assert.strictEqual(h.last(), "🗑️ Deleted: Loss · Neon Now 10");
  // Edit Tank keeps each row's base
  assert.ok(neon().base && neon().base.n != null || neon().base, "row has a baseline: " + J(neon()));
  const base = J(neon().base);
  await h.card._script("fish_log", { tank: "ta", type: "loss", what: "Neon", count: 1, date: ARC(2) }); await tick();
  h.R.getElementById("close")?.click(); await tick();
  await h.open("Ta"); h.$("editbtn").click(); await tick();
  h.calls.length = 0; h.$("edsave").click(); await tick(100);
  assert.strictEqual(h.last(), "No Changes", "a row with a base is not a change");
  h.$("editbtn")?.click(); await tick();
  const row = h.R.querySelector("#rows_ls .erow"); assert.strictEqual(row.dataset.orig, "Neon");
  row.querySelector(".r-count").value = "7"; h.calls.length = 0; h.$("edsave").click(); await tick(150);
  const upd = h.calls.find((c) => c.service === "fish_tank_update");
  assert.ok(upd && upd.data.changes.livestock[0].base, "the rows sent keep base: " + J(upd && upd.data));
  assert.strictEqual(J(upd.data.changes.livestock[0].base), base);
  assert.strictEqual(neon().count, 7); assert.ok(neon().base, "base still on the saved row");
  console.log("test72 ok");
})().catch((e) => { console.error(e); process.exit(1); });
