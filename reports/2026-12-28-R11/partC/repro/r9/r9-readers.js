// R9 part C: two readers for one value, Corkbark vs the Reptiles card, on gear: rows past three, a Today row's verb, the
// Last of a piece just added, and a no-change card save on a record with a junk gear row (HA chat / hand edit).
// Run: REPO=<checkout> node r9-readers.js   (output OUT/out/r9-readers.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const CR = require("../card-rig.js");
const { item, seedStore, sleep, act } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
(async () => {
  const five = { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", gear: [1, 2, 3, 4, 5].map((i) => ({ name: `Gear ${i}`, kind: "other", every: 30 * i, last: "2026-12-01" })), updated: 1, v: 1 };
  {
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", five, "u-rex")], settings: { pro: true } }) });
    await act(T, "animal", { id: "rex" }, 80); const t = T.text("#app");
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: five }] }); await h.ready(); await h.click("[data-open='a1']");
    const m = h.modal();
    say(`5 gear pieces stored: Corkbark says ${J((t.match(/\d more gear pieces? (is|are) saved but not shown here\./) || ["(nothing)"])[0])} · the card's popup lists ${["Gear 1", "Gear 2", "Gear 3", "Gear 4", "Gear 5"].filter((g) => m.includes(g)).length} and says ${J((m.match(/[^.]*not shown[^.]*/i) || ["(nothing)"])[0])}`);
  }
  {
    const rex = { ...five, gear: [{ name: "Mister Filter", kind: "other", every: 30, last: "2026-11-21" }, { name: "UVB Tube", kind: "uvb", every: 180, last: "2026-06-01" }] };
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], settings: { pro: true } }) });
    const rows = T.R.model.todayRows ? T.R.model.todayRows.filter((r) => r.kind === "gear") : [];
    await T.tab("today"); const tt = T.text("#app");
    say(`Corkbark Today, Mister Filter (kind Other, overdue) and UVB Tube (kind UVB): rows ${J(rows.map((r) => r.text))} · buttons ${J(T.acts("#app").filter((x) => /^gearrep/.test(x)))}`);
  }
  {
    // a piece added today: Corkbark stores last = today; the card stores no Last
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", { ...five, gear: [] }, "u-rex")], settings: { pro: true } }) });
    await act(T, "editanimal", { id: "rex" }, 100); T.fill("a_gear0", "Thermostat"); T.fill("a_gevery0", "180"); await T.click('#sheethost [data-act="save"]'); await sleep(150);
    const gC = T.R.model.byId.rex.gearList[0];
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: { ...five, gear: [] } }] }); await h.ready();
    await h.click("[data-open='a1']"); await h.click("#editbtn"); h.set("ed_gname_0", "Thermostat"); h.set("ed_gkind_0", "heat"); h.set("ed_gevery_0", "180"); await h.click("#edsave", 80);
    const gK = (h.card._model().animals.find((a) => a.id === "rex") || {}).gearList[0];
    say(`New piece "Thermostat" every 180, added today: Corkbark stores ${J(JSON.parse(T.R.db.lists.animals[0].description).gear)} → page "${gC.act} ${gC.last}" due ${gC.due} · the card stores ${J(h.animal("Rex").gear)} → popup last ${J(gK && gK.last)} due ${J(gK && gK.due)}`);
  }
  {
    // a junk row first (Home Assistant chat or a hand edit): the card's Edit saved with nothing typed
    const rex = { ...five, gear: ["heat mat", { name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01" }] };
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: rex }] }); await h.ready();
    await h.click("[data-open='a1']"); await h.click("#editbtn"); const n0 = h.toasts.length; await h.click("#edsave", 80);
    say(`Card Edit saved as shown, gear ["heat mat" (a string), Thermostat]: toast ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · stored gear ${J(h.animal("Rex").gear)}`);
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], settings: { pro: true } }) });
    await act(T, "editanimal", { id: "rex" }, 100); T.fill("a_notes", "calm"); await T.click('#sheethost [data-act="save"]'); await sleep(150);
    say(`Corkbark Edit, only Notes typed, same record: toast ${J(T.toast())} · stored gear ${J(JSON.parse(T.R.db.lists.animals[0].description).gear)}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r9-readers.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
