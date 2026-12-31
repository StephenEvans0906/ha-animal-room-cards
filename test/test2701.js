// test2701 (Duet D6 B1, B4, B5, #8): Keep Lines Pure on the dashboard card (no guide) and in script.isopod_log's JavaScript
// copy (isoLog). The dashboard refuses a Split between two differently named bins it can't tell apart, every tap (B5), and
// a Purchase whose What is another bin's species (B1). isoLog refuses a Split / Split In / Arrived without its pair (B4:
// Assist or an automation could otherwise move animals between any two bins). A backdated Count Update with the log at
// hand counts the later entries on top (#8).
const path = require("path"), fs = require("fs");
const { JSDOM } = require("jsdom");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
let bad = 0;
const check = (c, m) => { if (c) console.log(`ok - ${m}`); else { bad++; console.log(`FAIL - ${m}`); } };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };

(async () => {
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" });
  const w = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const run = (s, d) => w.IsoScripts.runScript(store, s, d);
  for (const [sp, n] of [["Dairy Cow", "60"], ["Rubber Ducky", "20"], ["Orange Dairy Cow", "20"], ["Dairy Cow #2", "10"]]) await run("isopod_add", { species: sp, count: n });
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await tick(80);
  const R = c.shadowRoot, $ = (s) => R.querySelector(s);
  const cnt = (n) => String(P((store.lists.tanks.find((x) => x.summary === n) || {}).description).count);
  let toasts = [];
  const t0 = c._toast.bind(c); c._toast = (m, ...a) => { toasts.push(String(m)); return t0(m, ...a); };
  const last = () => toasts[toasts.length - 1] || "";
  check(!c._ig || !c._ig(), "the dashboard has no guide");

  // ---- B5 ----
  for (const to of ["Rubber Ducky", "Orange Dairy Cow"]) {
    const lc = c._lineCheck("Dairy Cow", to);
    check(lc.block && lc.unsure && !lc.ask, `Dairy Cow → ${to}: refused, not asked (${lc.why})`);
    if ($("#close")) { $("#close").click(); await tick(40); }
    [...R.querySelectorAll("[data-open]")].find((b) => b.dataset.open === "Dairy Cow").click(); await tick(60);
    const ev = R.getElementById("ev"); ev.value = "Split"; ev.dispatchEvent(new w.Event("change", { bubbles: true })); await tick(60);
    // (importfix: Into offers only bins of the same species and line, so it isn't listed; underneath, a split into it is
    // refused every time, with the warning's ➕ Split Into A New Bin Instead and no Tap Log Again)
    const f = R.getElementById("fsplit");
    check(![...f.options].some((o) => o.value === to) && /Lines Stay Separate/.test(c._splitWarnHtml("Dairy Cow", to)) && !/Tap Log/i.test(c._splitWarnHtml("Dairy Cow", to)), "the Into box refuses at once, with no Tap Log Again");
    const b0 = cnt(to), dc = () => c._model().bins.find((x) => x.summary === "Dairy Cow");
    await c._split(dc(), "5", to, "", "", ""); await tick(150); await c._split(dc(), "5", to, "", "", ""); await tick(150);
    check(cnt(to) === b0 && /Lines Stay Separate/.test(last()), `two tries never split into ${to} (${last()})`);
  }
  check(c._lineCheck("Dairy Cow", "Dairy Cow #2").ok, "the same name family still splits with no extra tap");
  // ---- B1 on the dashboard: What is another bin's species ----
  const buy = (o) => c._purchaseCfg(c._model().bins.filter((b) => !b._d.archived)).onSubmit({ price: "30", cat: "Isopods", qty: 6, note: "", date: "", seller: "", platform: "", ...o });
  check(!(await buy({ what: "Rubber Ducky", forVal: "Dairy Cow" })) && cnt("Dairy Cow") === "60" && /Lines Stay Separate: Rubber Ducky Can't Go Into Dairy Cow/.test(last()), `Purchase of Rubber Ducky into Dairy Cow is refused (${last()})`);
  const okPlain = await buy({ what: "Starter Culture", forVal: "Dairy Cow" }); await tick(80);
  check(okPlain && store.lists.log.some((x) => { const d = P(x.description); return d.event === "Bought" && d.species === "Dairy Cow" && d.what === "Starter Culture"; }), "a plain What is still logged into the bin");

  // ---- B4: isoLog (script.isopod_log's copy) ----
  const L = w.IsopodLogic, binOf = (count) => ({ description: JSON.stringify({ count }), status: "needs_action" });
  for (const ev of ["Split", "Split In", "Arrived"]) {
    const r = L.isoLog(binOf(20), { species: "Rubber Ducky", event: ev, quantity: "5", note: "From Dairy Cow" });
    check(!r.ok && /split|order/i.test(r.error), `${ev} without its pair is refused (${r.error})`);
    // (since Duet R5 the pair must be a real other half: test3001 checks a made-up one is refused)
    const halves = [{ type: "event", id: "p-1", species: "Rubber Ducky", event: "Bought", qty: 5, order: "open" }, { type: "event", id: "s-1", species: "Rubber Ducky #2", event: "Split", qty: 5, pair: "p-1" }];
    const ok = L.isoLog(binOf(20), { species: "Rubber Ducky", event: ev, quantity: "5", pair: "p-1" }, { log: halves.map((d) => ({ description: JSON.stringify(d) })), bins: [{ summary: "Rubber Ducky #2", description: "{}" }] });
    check(ok.ok, `${ev} with its pair is saved`);
  }
  const r4 = await run("isopod_log", { species: "Rubber Ducky", event: "Split In", quantity: "5", note: "From Dairy Cow" });
  check(!r4.ok && cnt("Rubber Ducky") === "20", "the app's stand-in refuses it too, nothing moves");

  // ---- #8: a backdated Count Update counts the later entries on top ----
  const s2 = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load(), run2 = (d) => w.IsoScripts.runScript(s2, "isopod_log", d);
  await w.IsoScripts.runScript(s2, "isopod_add", { species: "Bin", count: "100" });
  { const it = s2.lists.tanks[0]; await s2.applyOps([{ op: "update", list: "tanks", uid: it.uid, description: JSON.stringify({ ...P(it.description), added: "Dec 1, 2026" }) }]); }
  await run2({ species: "Bin", event: "Split", quantity: "10", pair: "p-2", date: "2026-12-24" });
  const r8 = await run2({ species: "Bin", event: "Count Update", quantity: "120", date: "2026-12-20" });
  const b8 = P(s2.lists.tanks[0].description);
  check(r8.ok && b8.count === 110 && b8.countBase && b8.countBase.n === 120, `120 on Dec 20, then the Dec 24 split of 10: 110 (${b8.count}, base ${JSON.stringify(b8.countBase)})`);
  const e8 = s2.lists.log.map((x) => P(x.description)).find((d) => d.event === "Count Update");
  check(b8.countBase.seen.includes(e8.id), "the baseline names the entry by its saved id");
  await run2({ species: "Bin", event: "Count Update", quantity: "80" });
  check(P(s2.lists.tanks[0].description).count === 80, "a Count Update today still sets the count");
  console.log(bad ? `test2701: ${bad} failed` : "test2701: all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log("FAIL -", (e && e.stack) || e); process.exit(1); });
