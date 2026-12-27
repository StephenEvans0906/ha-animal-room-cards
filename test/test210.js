// Reptile R10: export (CSV per list + full backup, Download / Copy), sync-ready data (updated / v stamps on edits,
// deletion markers in todo.reptile_deleted), and app/www/reptilelogic.js: the same records as the scripts (parity with the
// copies of the live scripts in reptile-rig.js), used by the card with `use_logic: true`.
const assert = require("assert");
const R = require("./reptile-rig.js");
const L = require("../app/www/reptilelogic.js");
const strip = (d) => { const x = { ...d }; return x; };
(async () => {
  // ---- parity: the same inputs through the rig's script copies and through ReptileLogic give the same entries
  const cases = [
    { type: "feed", animal: "Snakey" }, { type: "feed", animal: "snakey", grams: 33.5, prey: "Weaned rat" }, { type: "refuse", animal: "Gus", live: true },
    { type: "weight", animal: "Snakey", grams: 400 }, { type: "shed", animal: "Kyle", quality: "retained", note: "Toes" },
    { type: "expense", what: "UVB", price: 30, cat: "Heat / Light" }, { type: "sale", what: "Hides", price: 12.5, count: 3, buyer: "Ann", extra: { fee: 1, platform: "Facebook", id: "no" } },
    { type: "care", animal: "Gus", what: "Misted", extra: { care: "mist" } }, { type: "med", animal: "Gus", what: "Baytril", extra: { days: 5, dosed: true } },
    { type: "freezer", item: "weanedrat", kind: "buy", qty: 20, price: 45 }, { type: "freezer", item: "weanedrat", kind: "pull", qty: 1, animal: "Snakey" },
    { type: "freezer", item: "nope", kind: "count", qty: 3 }, { type: "feed", animal: "Nobody" }, { type: "note", animal: "S" }, { type: "clutch", animal: "Gus", count: 6, date: "2026-12-01" },
  ];
  for (const c of cases) {
    const h = R.make(R.SEED()); await h.ready();
    const lists = { "todo.reptiles": h.data["todo.reptiles"].map((x) => ({ ...x })), "todo.reptile_freezer": h.data["todo.reptile_freezer"].map((x) => ({ ...x })) };
    const now = h.now() + 1; // the rig's script ticks 1 ms first
    const plan = L.log(lists, c, now);
    const res = (await h.hass.connection.sendMessagePromise({ service: "reptile_log", service_data: c })).response;
    assert.strictEqual(plan.result.ok, res.ok, `ok for ${JSON.stringify(c)}`);
    if (!res.ok) { assert.strictEqual(plan.result.error, res.error); continue; }
    assert.strictEqual(plan.result.summary, res.summary, `summary for ${JSON.stringify(c)}`);
    const got = h.data["todo.reptile_log"].pop(), want = plan.adds[0];
    assert.strictEqual(JSON.stringify(JSON.parse(want.description)), JSON.stringify(JSON.parse(got.description)), `entry for ${JSON.stringify(c)}`);
  }
  // reptile_update: add and merge (a partial tgt keeps the rest), refusals
  {
    const h = R.make(R.SEED()); await h.ready();
    const lists = () => ({ "todo.reptiles": h.data["todo.reptiles"].map((x) => ({ ...x })), "todo.reptile_freezer": h.data["todo.reptile_freezer"] });
    for (const c of [{ animal: "Noodle", add: true, changes: { species: "Boa" } }, { animal: "Snakey", add: true }, { animal: "Snakey", changes: { sex: "F", tgt: { tDay: [80, 86] } } }, { animal: "Snakey", changes: { freezerItem: "zzz" } }, { animal: "Zed", changes: {} }]) {
      const plan = L.update(lists(), c, h.now());
      const res = (await h.hass.connection.sendMessagePromise({ service: "reptile_update", service_data: c })).response;
      assert.strictEqual(plan.result.ok, res.ok, JSON.stringify(c)); if (!res.ok) { assert.strictEqual(plan.result.error.split(".")[0], res.error.split(".")[0]); continue; }
      assert.strictEqual(plan.result.summary, res.summary);
    }
    const sn = h.animal("Snakey"); assert.strictEqual(sn.updated, h.now()); assert.strictEqual(sn.v, 1);
  }
  // ---- the card with use_logic: true writes through todo calls, no script
  {
    const h = R.make(R.SEED(), { config: { use_logic: true } }); await h.ready();
    await h.click("[data-open='a1']"); await h.click("[data-q='feed']");
    assert.strictEqual(h.scriptCalls("reptile_log").length, 0, "no script call");
    const e = h.logs().pop(); assert.ok(e.type === "feed" && e.animalId === "gtp" && e.updated && e.v === 1, JSON.stringify(e));
    assert.ok(/Logged: Dec 21 · Snakey · Fed/.test(h.last()) && h.lastT().action, h.last());
    await h.click("#editbtn"); h.set("ed_sex", "Male"); await h.click("#edsave", 30); // (Sex is a pick list since R6)
    assert.strictEqual(h.animal("Snakey").sex, "Male"); assert.strictEqual(h.scriptCalls("reptile_update").length, 0);
  }
  // ---- stamps on edits and deletion markers
  {
    const h = R.make(R.SEED()); await h.ready();
    await h.click("[data-open='a1']");
    await h.click("[data-editlog='l1']"); h.set("le_note", "Took it fast"); await h.click("#lesave");
    const e = h.logs().find((x) => x.id === "e1"); assert.ok(e.updated > 0 && e.v === 1, "an edited entry is stamped");
    await h.click("[data-del='l2']"); await h.click("[data-del='l2']", 30);
    const mk = (h.data["todo.reptile_deleted"] || []).map((x) => JSON.parse(x.description));
    assert.ok(mk.some((m) => m.id === "e2" && m.list === "log" && m.deleted > 0), "a deletion marker: " + JSON.stringify(mk));
  }
  // ---- export
  {
    const seed = R.SEED(); seed["todo.reptile_log"].push({ uid: "x", summary: "s", description: { id: "sx", type: "sale", what: "=SUM(A1)", price: 5, buyer: "Ann, Bo", date: "2026-12-10", sortKey: 1 } });
    const h = R.make(seed); await h.ready();
    await h.click("#exportopen");
    for (const k of ["animals", "feeds", "weights", "sheds", "freezer", "money", "backup"]) assert.ok(h.q(`[data-xdl='${k}']`) && h.q(`[data-xcp='${k}']`), k);
    const an = h.card._exportData("animals"); assert.ok(an.name === "reptiles-animals-2026-12-21.csv" && an.text.startsWith("\uFEFFName,Species") && /Snakey,Green Tree Python/.test(an.text), an.text.slice(0, 200));
    const money = h.card._exportData("money").text;
    assert.ok(money.includes("'=SUM(A1)") && money.includes('"Ann, Bo"') && /Purchase,Weaned Rat,General,Food,20,40/.test(money), money);
    assert.ok(/2026-12-05,Snakey,400,14.1/.test(h.card._exportData("weights").text));
    const bk = JSON.parse(h.card._exportData("backup").text);
    assert.ok(bk.format === "reptile-room-backup" && bk.lists["todo.reptiles"].length === 3 && bk.lists["todo.reptile_log"].length === 5);
    let copied = ""; h.w.ARC.copyText = async (t) => { copied = t; };
    await h.click("[data-xcp='sheds']"); assert.ok(copied.startsWith("Date,Animal,Quality") && /Copied reptiles-sheds/.test(h.last()), h.last());
    h.w.ARC.saveFile = async ({ name }) => `Saved ${name}`;
    await h.click("[data-xdl='backup']"); assert.ok(/Saved reptiles-backup-2026-12-21.json/.test(h.last()));
  }
  console.log("test210 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
