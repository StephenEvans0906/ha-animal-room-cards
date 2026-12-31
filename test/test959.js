// Isopod app (test959): the colony follows its log on the phone, as on the dashboard. The card reads fresh lists
// (todo.get_items) before putting a colony back; the app's stand-in answers that, so Undo, delete and Edit Entry recount,
// a deleted Split puts both colonies back, Undo of Misted + Fed or a problem puts the colony back.
const { boot, check, done, tick } = require("./iso-boot.js");
const run = (a, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: d });
const cnt = (a, n) => { const b = a.bins().find((x) => x.name === n); return b && b.d.count; };
const entry = (a, re) => a.lists().log.find((x) => re.test(x.summary));
(async () => {
  const a = await boot();
  const got = await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "todo", service: "get_items", target: { entity_id: "todo.isopods" }, return_response: true });
  check(got.response["todo.isopods"].items.length === 0, "todo.get_items answered");
  for (const [n, c] of [["Dairy Cow Tub", "20"], ["Dairy Cow Bin", "50"]]) await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_add", service_data: { species: n, count: c, guide: "laevis-dairy-cow" } }); // (one guide entry and one morph, "Tub" and "Bin" are plain words: Keep Lines Pure lets Dairy Cow Tub split into Dairy Cow Bin; E5, test6550)
  await tick(100);
  // Loss 5 then Undo (the card's own path: _logVia → Undo toast)
  await a.click(a.$('[data-open="Dairy Cow Tub"]'), 80);
  a.card._state.ev = "Loss"; a.card._render(); await tick(30);
  a.type("#qty", "5"); await a.click("#logbtn", 300);
  check(+cnt(a, "Dairy Cow Tub") === 15, "Loss 5: 20 → 15");
  a.w.document.getElementById("toastact").click(); await tick(400);
  check(+cnt(a, "Dairy Cow Tub") === 20, "Undo puts it back to 20");
  // Loss 5 then delete it from the list (tap twice)
  a.type("#qty", "5"); await a.click("#logbtn", 300);
  const del = async (re) => { const it = entry(a, re); const card = a.card; await card._removeItem("todo.isopod_log", { ...it, _d: JSON.parse(it.description) }); await tick(300); };
  await del(/Dairy Cow Tub · Loss 5/);
  check(+cnt(a, "Dairy Cow Tub") === 20, "deleting the Loss recounts: 20");
  // Edit Entry: Loss 5 → 1
  a.type("#qty", "5"); await a.click("#logbtn", 300);
  const it = entry(a, /Dairy Cow Tub · Loss 5/), d = JSON.parse(it.description);
  await a.card._commitEdit("todo.isopod_log", { ...it, _d: d }, d, { ...d, qty: 1 }, it.summary.replace("Loss 5", "Loss 1")); await tick(400);
  check(+cnt(a, "Dairy Cow Tub") === 19, "editing the Loss to 1 recounts: 19");
  // a Split, then delete it: both colonies back
  const b0 = a.card._model().bins.find((x) => x.summary === "Dairy Cow Tub");
  await a.card._split(b0, "4", "Dairy Cow Bin", "", "", "2026-12-24"); await tick(400);
  check(+cnt(a, "Dairy Cow Tub") === 15 && +cnt(a, "Dairy Cow Bin") === 54, "Split 4 into Dairy Cow Bin: 15 / 54");
  await del(/Dairy Cow Tub · Split/);
  check(+cnt(a, "Dairy Cow Tub") === 19 && +cnt(a, "Dairy Cow Bin") === 50, "deleting the Split puts both back: 19 / 50");
  // Undo Misted + Fed: not tended again (it was added checked off; log a backdated misting so it's due, then mist and undo)
  await run(a, { species: "Dairy Cow Bin", event: "Misted & Fed", date: "2026-12-10" }); await a.card._fixBin("Dairy Cow Bin", {}); await tick(200);
  const lastBefore = a.bins().find((x) => x.name === "Dairy Cow Bin").d.last_care;
  Object.assign(a.card._state, { open: "Dairy Cow Bin", modal: null }); a.card._render(); await tick(40);
  await a.click('[data-q="Protein"]', 300);
  a.w.document.getElementById("toastact").click(); await tick(400);
  check(!a.bins().find((x) => x.name === "Dairy Cow Bin").d.protein, "Undo Protein: the date goes again");
  await a.click('[data-q="Mold / Mites"]', 10).catch(() => {});
  await run(a, { species: "Dairy Cow Bin", event: "Mold / Mites", note: "mites" }); await tick(100);
  check(/mites/.test(a.bins().find((x) => x.name === "Dairy Cow Bin").d.problem), "problem logged");
  await del(/Dairy Cow Bin · Mold \/ Mites/);
  check(!a.bins().find((x) => x.name === "Dairy Cow Bin").d.problem, "deleting the problem clears it");
  check(a.bins().find((x) => x.name === "Dairy Cow Bin").d.last_care === lastBefore, "misting date untouched by the others");
  // Add Species: a negative rough count is refused, as Edit and Count Update refuse it
  const c = await boot();
  for (const v of ["-5", "about -5", "~ -3"]) { await c.click("#addbtn", 60); c.type("#newname", "Neg Test"); c.type("#newcount", v); await c.click("#addgo", 200);
    check(!c.bins().length && /Rough Count Must Be 0 To 100,000/.test(c.toast()), `rough count ${v} refused`); c.card._state.modal = null; c.card._render(); await tick(20); }
  await c.click("#addbtn", 60); c.type("#newname", "Lots Test"); c.type("#newcount", "~40"); await c.click("#addgo", 250);
  check(c.bins().length === 1 && /Added · ~40$/.test(c.lists().log[0].summary), "\"~40\" saved, its Added line reads ~40 (not ~~40)");
  done("test959");
})().catch((e) => { console.error(e); process.exit(1); });
