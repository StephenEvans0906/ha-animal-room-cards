// Two devices edit plants while out of sync, then sync through the real sync.js (runSync + the app's recount).
// Phone = a card on Store P. Dashboard = a card on Store D, and D is what Home Assistant holds (fakeHA reads/writes D).
// Each scenario: a first sync (so both share a base), offline edits on both through the real UI, a sync, a second sync,
// then checks: no plant id lost, no id twice, no active name twice, both sides equal, trims' plantIds all known.
const L = require("./lib.js");
const { J, P, tick, rec, boot, makeStore, sync } = L;
const fs = require("fs");
const out = [];
const say = (s) => { out.push(s); };

const tankOf = (st, id = "a") => { const x = st.lists.tanks.find((x) => P(x.description).id === id); return x ? P(x.description) : null; };
const plStr = (t) => (t && Array.isArray(t.plants2) ? t.plants2.map((p) => `${p.id}:${p.name}${p.gone ? "(gone)" : ""}[${(p.cells || []).join("")}|${(p.tags || []).join(",")}]`).join("  ") : J(t && t.plants2));

async function devices(tankRec) {
  const P0 = await makeStore({ tanks: [tankRec] });
  const D0 = await makeStore({});
  // first sync: Home Assistant gets the tank, both share a base
  let r = await sync(P0, D0);
  const hp = await boot(P0), hd = await boot(D0);
  return { hp, hd, P0, D0, r };
}
async function editTank(h, fn) { await h.open("A"); await h.click(h.$("editbtn")); await fn(); await h.save(); const t = h.last(); await h.closeModal(); return t; }
async function finish(name, { hp, hd, P0, D0 }, expect = {}) {
  const r1 = await sync(P0, D0, hp.local.hass); hp.local.notify(); hd.local.notify(); await tick();
  const r2 = await sync(P0, D0, hp.local.hass); hp.local.notify(); hd.local.notify(); await tick();
  const tp = tankOf(P0), td = tankOf(D0);
  const ids = (t) => (t.plants2 || []).map((p) => p.id);
  const all = new Set([...(expect.ids || [])]);
  const lost = [...all].filter((id) => !ids(tp).includes(id) || !ids(td).includes(id));
  const dupId = ids(tp).filter((x, i, a) => a.indexOf(x) !== i);
  const act = (tp.plants2 || []).filter((p) => !p.gone).map((p) => p.name.trim().toLowerCase());
  const dupName = act.filter((x, i, a) => a.indexOf(x) !== i);
  const same = J(tp.plants2) === J(td.plants2);
  const trims = P0.lists.log.map((x) => P(x.description)).filter((x) => x.type === "trim");
  const orphan = trims.flatMap((x) => (x.plantIds || []).filter((id) => !ids(tp).includes(id)));
  say(`== ${name}`);
  say(`   sync1 ${r1.status} ${J(r1.counts && r1.counts.byList)} conflicts=${r1.counts && r1.counts.conflicts}; sync2 ${r2.status}`);
  say(`   phone: ${plStr(tp)}`);
  say(`   HA   : ${plStr(td)}`);
  say(`   ${lost.length ? "FAIL" : "OK  "} no plant lost${lost.length ? `: ${J(lost)}` : ""}`);
  say(`   ${dupId.length ? "FAIL" : "OK  "} no id twice${dupId.length ? `: ${J(dupId)}` : ""}`);
  say(`   ${dupName.length ? "FAIL" : "OK  "} no active name twice${dupName.length ? `: ${J(dupName)}` : ""}`);
  say(`   ${same ? "OK  " : "FAIL"} both sides hold the same plants`);
  say(`   ${orphan.length ? "FAIL" : "OK  "} every trim's plantIds are on the tank (${trims.length} trims)${orphan.length ? `: ${J(orphan)}` : ""}`);
  for (const [lbl, f] of Object.entries(expect.checks || {})) { const v = f(tp); say(`   ${v === true ? "OK  " : "FAIL"} ${lbl}${v === true ? "" : `: ${v}`}`); }
  // can the person still save Edit Tank on each side afterwards?
  for (const [side, h] of [["phone", hp], ["dashboard", hd]]) {
    const msg = await editTank(h, async () => { h.set("ed_notes", `edited ${side}`); });
    say(`   ${/✅/.test(msg) ? "OK  " : "FAIL"} Edit Tank Save on the ${side} after the sync: ${msg}`);
  }
  return { tp, td };
}
const base = (pl, extra = {}) => rec("A", { id: "a", name: "A", group: "Fish", ...(pl ? { plants2: pl } : {}), ...extra });
const PL = () => [{ id: "p1", name: "Rotala", cells: ["bl", "bc"], tags: [] }, { id: "p2", name: "Ludwigia", cells: ["ml"], tags: [] }, { id: "p3", name: "Java fern", cells: [], tags: ["wood"], gone: "2026-12-01" }];

async function trim(h, names, typed = "") {
  await h.open("A"); await h.click(h.q("[data-trimform]"));
  for (const n of names) h.qa("[data-trimpl]").find((b) => b.textContent === n).click();
  if (typed) h.set("f_what", typed);
  h.$("logbtn").click(); await tick(120); const t = h.last(); await h.closeModal(); return t;
}
async function popupRestore(h, name) { await h.open("A"); const b = h.qa("[data-plrestore]").find((b) => b.closest(".kv").textContent.includes(name)); b.click(); await tick(120); const t = h.last(); await h.closeModal(); return t; }

(async () => {
  // S1 / S2: the full mix on both sides; S1 the dashboard edits last (its record wins), S2 the phone edits last
  for (const [label, order] of [["S1 full mix, dashboard newer", ["phone", "dash"]], ["S2 full mix, phone newer", ["dash", "phone"]]]) {
    const dv = await devices(base(PL()));
    const acts = {
      phone: async () => {
        const h = dv.hp;
        await editTank(h, async () => {
          await h.plAdd("Moss", ["fc"], ["rock"]);                                   // add
          await h.plOpen("Rotala"); await h.click(h.q('[data-plcell="br"]')); await h.click(h.$("pl_done")); // edit cells
          await h.plOpen("Ludwigia"); h.set("pl_name", "Ludwigia Repens"); await h.click(h.$("pl_done"));   // rename
        });
        say(`   [phone] restore Java fern: ${await popupRestore(h, "Java fern")}`);
        say(`   [phone] trim: ${await trim(h, ["Rotala", "Moss"], "Hornwort")}`);
      },
      dash: async () => {
        const h = dv.hd;
        await editTank(h, async () => {
          await h.plAdd("Frogbit", [], ["floating"]);                                // add
          await h.plOpen("Rotala"); await h.click(h.$("pl_rm"));                      // remove
          await h.plOpen("Ludwigia"); await h.click(h.q('[data-pltag="emersed"]')); await h.click(h.$("pl_done")); // edit tags
        });
        say(`   [dash] trim: ${await trim(h, ["Ludwigia", "Frogbit"])}`);
      },
    };
    say(`-- ${label}`);
    for (const who of order) { await acts[who](); await tick(5); }
    const ph = tankOf(dv.P0).plants2.find((p) => p.name === "Moss"), dh = tankOf(dv.D0).plants2.find((p) => p.name === "Frogbit");
    await finish(label, dv, { ids: ["p1", "p2", "p3", ph.id, dh.id] });
  }
  // S3: both sides read the same old Plants note into a list while out of sync (no plants2 on either side before)
  {
    const dv = await devices(base(null, { plants: "Back: Rotala, Ludwigia. Front: Monte Carlo" }));
    for (const h of [dv.hp, dv.hd]) say(`   [${h === dv.hp ? "phone" : "dash"}] migrate: ${await editTank(h, async () => { await h.click(h.$("pl_use")); })}`);
    await finish("S3 both sides check the old note offline", dv, {});
  }
  // S4: both sides add a plant with the same name
  {
    const dv = await devices(base(PL()));
    for (const h of [dv.hp, dv.hd]) say(`   add Moss: ${await editTank(h, async () => { await h.plAdd("Moss", ["fc"]); })}`);
    await finish("S4 both sides add 'Moss'", dv, { ids: ["p1", "p2", "p3"] });
  }
  // S5: phone migrates the note; the dashboard (no plant list) changes something else later and wins
  {
    const dv = await devices(base(null, { plants: "Back: Rotala, Ludwigia" }));
    say(`   [phone] migrate: ${await editTank(dv.hp, async () => { await dv.hp.click(dv.hp.$("pl_use")); })}`);
    say(`   [dash] notes: ${await editTank(dv.hd, async () => { dv.hd.set("ed_wcDays", "5"); })}`);
    await finish("S5 phone migrates, dashboard newer with no list", dv, { checks: { "phone's 2 plants kept": (t) => (t.plants2 || []).length === 2 || J(t.plants2) } });
  }
  // S6: phone taps Start Empty (an empty list on purpose); the dashboard changes something else later and wins
  {
    const dv = await devices(base(null, { plants: "Back: Rotala, Ludwigia" }));
    say(`   [phone] start empty: ${await editTank(dv.hp, async () => { await dv.hp.click(dv.hp.$("pl_skip")); })}`);
    say(`   [dash] wc: ${await editTank(dv.hd, async () => { dv.hd.set("ed_wcDays", "5"); })}`);
    await finish("S6 phone Start Empty, dashboard newer", dv, { checks: { "the empty list made on purpose is kept (the review isn't offered again)": (t) => Array.isArray(t.plants2) || `plants2=${J(t.plants2)}` } });
  }
  // S7: phone removes a plant; dashboard changes the tank later (wins): does the removed plant come back?
  {
    const dv = await devices(base(PL()));
    say(`   [phone] remove Ludwigia: ${await editTank(dv.hp, async () => { await dv.hp.plOpen("Ludwigia"); await dv.hp.click(dv.hp.$("pl_rm")); })}`);
    say(`   [dash] wc: ${await editTank(dv.hd, async () => { dv.hd.set("ed_wcDays", "5"); })}`);
    await finish("S7 phone removes, dashboard newer (other field)", dv, { ids: ["p1", "p2", "p3"], checks: { "Ludwigia stays removed": (t) => !!t.plants2.find((p) => p.id === "p2").gone || "Ludwigia is active again" } });
  }
  // S8: phone renames a plant; dashboard edits an unrelated field later (wins)
  {
    const dv = await devices(base(PL()));
    say(`   [phone] rename: ${await editTank(dv.hp, async () => { await dv.hp.plOpen("Rotala"); dv.hp.set("pl_name", "Rotala Blood Red"); await dv.hp.click(dv.hp.$("pl_done")); })}`);
    say(`   [dash] wc: ${await editTank(dv.hd, async () => { dv.hd.set("ed_wcDays", "5"); })}`);
    await finish("S8 phone renames, dashboard newer (other field)", dv, { ids: ["p1", "p2", "p3"], checks: { "rename kept": (t) => t.plants2.find((p) => p.id === "p1").name === "Rotala Blood Red" || t.plants2.find((p) => p.id === "p1").name } });
  }
  // S9: a trim on the phone of a plant the phone added; the dashboard removes another plant later (wins); the phone's
  //     plant must come over and keep its trim history
  {
    const dv = await devices(base(PL()));
    say(`   [phone] add Moss: ${await editTank(dv.hp, async () => { await dv.hp.plAdd("Moss"); })}`);
    say(`   [phone] trim: ${await trim(dv.hp, ["Moss"])}`);
    say(`   [dash] remove Rotala: ${await editTank(dv.hd, async () => { await dv.hd.plOpen("Rotala"); await dv.hd.click(dv.hd.$("pl_rm")); })}`);
    const moss = tankOf(dv.P0).plants2.find((p) => p.name === "Moss").id;
    await finish("S9 phone add+trim, dashboard newer remove", dv, { ids: ["p1", "p2", "p3", moss] });
    await dv.hd.open("A"); const b = dv.hd.qa("[data-plhist]").find((b) => b.textContent === "Moss");
    if (b) { await dv.hd.click(b); say(`   dashboard history of Moss: ${dv.hd.q(".plhist").textContent.replace(/\s+/g, " ").slice(0, 120)}`); }
  }
  fs.writeFileSync(__dirname + "/out/sync.txt", out.join("\n") + "\n");
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(__dirname + "/out/sync.txt", out.join("\n") + "\nCRASH " + e.stack); console.log(out.join("\n")); console.error(e); process.exit(1); });
