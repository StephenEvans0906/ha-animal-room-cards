// Leaflitter supplies ride-alongs (cards/isopod-room-card.js; the dashboard card has them too): a supply's Prepared date
// and how (Baked, Frozen, Bought Ready) shown on its row; 🛒 Copy Shopping List (only when something is low or expiring);
// a Litter / Substrate Top-Up's optional From Supply: the note says which batch went in, 1 comes off On Hand, and the one
// toast's Undo takes back both. Supplies with the new fields round-trip a backup; older ones read as before.
const { boot, tick, check, done } = require("./iso-boot");
(async () => {
  const a = await boot();
  const C = a.card, s = C._state;
  await C._script("isopod_add", { species: "Dairy Cow", count: "40" }); await tick(80);
  const sup = () => a.lists().supplies.map((x) => ({ name: x.summary, d: JSON.parse(x.description) }));
  // add a supply with a Prepared date (More → Supplies)
  await a.tab("more"); await a.click("#supadd");
  a.type("#su_name", "oak leaf litter"); a.type("#su_qty", "3"); a.type("#su_unit", "Bags"); a.type("#su_low", "1");
  a.type("#su_prep", "2026-12-20"); a.type("#su_how", "baked");
  await a.click("#susave", 300);
  let x = sup().find((y) => y.name === "Oak Leaf Litter");
  check(x && x.d.prepared === "2026-12-20" && x.d.prep === "baked", `Prepared and How saved (${JSON.stringify(x && x.d)})`);
  check(/Baked Dec 20/.test(a.$(".suprow").textContent), "the row says Baked Dec 20");
  check(!a.$("#supshop"), "no Shopping List while nothing is low");
  // a future Prepared date is refused (it's a past day)
  await a.click(`[data-supedit]`); a.type("#su_prep", "2027-02-01"); await a.click("#susave", 200);
  check(sup().find((y) => y.name === "Oak Leaf Litter").d.prepared === "2026-12-20", `a future Prepared date isn't saved (${a.toast()})`);
  a.type("#su_prep", "2026-12-20"); await a.click("#sucancel", 100);
  // Top-Up From Supply
  await a.tab("colonies"); await a.click('[data-open="Dairy Cow"]');
  a.type("#ev", "Litter / Substrate Top-Up"); a.$("#ev").dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(80);
  check(!!a.$("#fsup") && /Oak Leaf Litter \(Baked Dec 20\) · 3 Left/.test(a.$("#fsup").textContent), "a Top-Up offers From Supply, with the batch and what's left");
  a.type("#fsup", sup()[0] && a.lists().supplies[0].uid);
  await a.click("#logbtn", 500);
  const e = a.lists().log.map((y) => JSON.parse(y.description)).find((d) => d.event === "Litter / Substrate Top-Up");
  check(e && e.note === "From Oak Leaf Litter (Baked Dec 20)", `the note says which batch went in (${e && e.note})`);
  check(sup()[0].d.qty === 2 && /Oak Leaf Litter Now 2 Bags/.test(a.toast()), `1 off On Hand, said in the toast (${a.toast()})`);
  a.w.document.getElementById("toastact").click(); await tick(800);
  check(!a.lists().log.some((y) => JSON.parse(y.description).event === "Litter / Substrate Top-Up") && sup()[0].d.qty === 3 && /Back To 3/.test(a.toast()), `Undo takes back the entry and the bag (${a.toast()})`);
  // without a supply picked: as before, nothing taken off
  a.type("#ev", "Litter / Substrate Top-Up"); a.$("#ev").dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(80);
  a.type("#fnote", "Magnolia"); await a.click("#logbtn", 500);
  check(sup()[0].d.qty === 3 && a.lists().log.some((y) => JSON.parse(y.description).note === "Magnolia"), "no supply picked: logged as before, nothing taken off");
  // another kind of entry has no From Supply box
  a.type("#ev", "Note"); a.$("#ev").dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(80);
  check(!a.$("#fsup"), "only a Top-Up has From Supply");
  await a.click("#close");
  // Shopping List: low supplies only
  await a.tab("more"); await a.click("[data-supused]", 300); await C._supStep(a.lists().supplies[0].uid, -1); await tick(100);
  check(sup()[0].d.qty === 1 && !!a.$("#supshop"), `low now: 🛒 Copy Shopping List shows (${sup()[0].d.qty}, ${a.toast()})`);
  let copied = ""; a.w.navigator.clipboard = { writeText: async (t) => { copied = t; } };
  await a.click("#supshop", 200);
  check(/🛒 Shopping List · Dec 24/.test(copied) && /☐ Oak Leaf Litter \(1 Bags Left\)/.test(copied), `the list (${copied})`);
  check(/Copied A Shopping List Of 1 Supply/.test(a.toast()), `toast: ${a.toast()}`);
  // backup round trip keeps the new fields; an old supply without them still draws
  const doc = a.w.IsoApp.backupDoc();
  check(doc.lists.supplies.some((y) => JSON.parse(y.description).prep === "baked"), "the backup keeps Prepared and How");
  await C._hass.callService("todo", "add_item", { entity_id: "todo.isopod_supplies", item: "Old Moss", description: JSON.stringify({ id: "sup-old", qty: 1, updated: 1 }) }); await tick(80);
  check(/Old Moss/.test(a.$("#isotoolov, .iso-wrap").textContent) || /Old Moss/.test(C.shadowRoot.textContent), "an older supply without them still shows");
  done("test2224");
})().catch((e) => { console.error(e); process.exit(1); });
