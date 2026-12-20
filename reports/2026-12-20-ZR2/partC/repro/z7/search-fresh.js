// ZR part C: the Search index is cached per model (c5404d9). Does Search see a change made after the index was built?
// Rename a tank, log a new entry with a new word, delete an entry, then search again in the same session.
// Run: REPO=<checkout> node search-fresh.js
const L = require("./lib.js");
L.ensureFlags(__filename);
const { tick } = L;
(async () => {
  const data = L.bigData({ tanks: 5, per: 200, years: 10 });
  const h = await L.bootApp(data); await tick(1500);
  const R = h.R, card = h.card();
  const search = async (word) => { R().getElementById("searchbtn").click(); await tick(20); const q = R().getElementById("sq"); q.value = word; q.dispatchEvent(new h.w.Event("input", { bubbles: true })); await tick(20); const t = (R().getElementById("sres") || {}).textContent || ""; h.close(); await tick(20); return t; };
  const out = [];
  const check = (name, ok, d) => { out.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}  — ${d.slice(0, 160)}`); };
  const name0 = data.tanks[0].summary;
  check(`before: "${name0}" found`, (await search(name0)).includes(name0), "");
  // rename through the script the card uses (same path as Edit Tank's save)
  await card._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_tank_update", service_data: { tank: name0, changes: { name: "Reef Alpha" } } });
  await tick(500);
  const r1 = await search("reef alpha");
  check("after renaming to Reef Alpha: the tank and its log lines are found by the new name", /Reef Alpha/.test(r1) && /Log/.test(r1), r1);
  // a new entry with a word nobody used
  await card._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: "Reef Alpha", type: "note", note: "zanzibar snail spotted" } });
  await tick(500);
  const r2 = await search("zanzibar");
  check("a note logged after the index was built is found", /zanzibar/i.test(r2), r2);
  // delete it again
  const it = card._model().logs.find((x) => /zanzibar/i.test(x.description));
  if (it) { await card._hass.callService("todo", "remove_item", { entity_id: "todo.fish_log", item: it.uid }); await tick(500); }
  const r3 = await search("zanzibar");
  check("after deleting it, Search no longer lists it", !/zanzibar/i.test(r3) || /No Matches/.test(r3), r3 || "(empty)");
  console.log(`${out.filter(Boolean).length}/${out.length} passed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
