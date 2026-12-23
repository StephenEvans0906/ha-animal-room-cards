// Reptile R6: Search, Show More, weight trend over 3+ weighings, weight chart range, shed intervals / Shed Due Soon /
// retained shed, prey % trend, the model cached between renders. Plus three review fixes: a category picked from
// history survives a redraw, Add Animal can't be saved twice by a double tap, Edit Entry keeps an animal no longer listed.
const assert = require("assert");
const R = require("./reptile-rig.js");
const sk = (d) => Date.parse(d + "T08:00:00-07:00");
const L = (uid, d) => ({ uid, summary: `${d.date} · x`, description: { sortKey: sk(d.date), ts: sk(d.date), ...d } });
(async () => {
  const seed = R.SEED();
  // Snakey: 4 weighings falling, 4 sheds ~30 days apart, the last retained 5 days ago; prey grams on feeds
  seed["todo.reptile_log"] = seed["todo.reptile_log"].filter((x) => x.uid !== "l2").concat([
    L("w1", { id: "w1", animalId: "gtp", type: "weight", date: "2026-08-01", grams: 420 }),
    L("w2", { id: "w2", animalId: "gtp", type: "weight", date: "2026-10-01", grams: 410 }),
    L("w3", { id: "w3", animalId: "gtp", type: "weight", date: "2026-11-01", grams: 400 }),
    L("w4", { id: "w4", animalId: "gtp", type: "weight", date: "2026-12-01", grams: 390 }),
    L("s1", { id: "s1", animalId: "gtp", type: "shed", date: "2026-08-17", quality: "clean" }),
    L("s2", { id: "s2", animalId: "gtp", type: "shed", date: "2026-09-16", quality: "clean" }),
    L("s3", { id: "s3", animalId: "gtp", type: "shed", date: "2026-10-16", quality: "sections" }),
    L("s4", { id: "s4", animalId: "gtp", type: "shed", date: "2026-11-15", quality: "clean" }),
    L("p1", { id: "p1", animalId: "gtp", type: "feed", date: "2026-10-05", preyG: 41, freezerItem: "weanedrat" }),
    L("p2", { id: "p2", animalId: "gtp", type: "feed", date: "2026-11-05", preyG: 36, freezerItem: "weanedrat" }),
    L("g1", { id: "g1", animalId: "gus", type: "shed", date: "2026-12-16", quality: "retained", note: "Toe skin stuck" }),
  ]);
  for (let i = 0; i < 20; i++) seed["todo.reptile_log"].push(L(`n${i}`, { id: `n${i}`, animalId: "gus", type: "note", date: `2026-11-${String(i + 1).padStart(2, "0")}`, note: `Note number ${i}` }));
  seed["todo.reptiles"][0].description.notes = "Loves the cork tube; came from Ophélie's rack";
  const h = R.make(seed); await h.ready();
  const m = h.card._model();
  const sn = m.animals.find((a) => a.realName === "Snakey"), gus = m.animals.find((a) => a.realName === "Gus");
  assert.ok(sn.alerts.some((x) => /Losing Weight: −30 g Over 4 Weighings/.test(x)), "trend over 4 weighings: " + sn.alerts.join(" | "));
  assert.strictEqual(sn.shedAvg, 30, "average gap between sheds");
  assert.strictEqual(sn.shedSoon, "Shed Due (Every ~30d)", "36 days since the last of ~30-day sheds");
  assert.ok(gus.alerts.some((x) => /Retained Shed/.test(x)), "a retained shed lately is an alert");
  assert.strictEqual(sn.preyTrend.length, 2); assert.ok(Math.abs(sn.preyTrend[0].pct - 10) < 0.01 && Math.abs(sn.preyTrend[1].pct - 9) < 0.01, JSON.stringify(sn.preyTrend));
  // one lower weighing is not a trend
  const one = R.make(R.SEED()); await one.ready();
  assert.ok(!one.card._model().animals[0].alerts.some((x) => /Losing Weight/.test(x)));
  // the model is cached between renders and worked out again when a list changes
  assert.strictEqual(h.card._model(), h.card._model(), "cached");
  await h.click("[data-open='a1']"); h.set("wq", "395"); await h.click("#wbtn");
  assert.notStrictEqual(h.card._model(), m, "a new entry: worked out again");
  assert.strictEqual(h.card._model().animals.find((a) => a.realName === "Snakey").weights.length, 5);
  // the popup: Prey Trend, Last Shed with its interval, Weights and Sheds lists, weight chart range
  let t = h.modal();
  assert.ok(/Prey Trend10\.0% → 9\.0% Of Body Weight/.test(t), t.slice(t.indexOf("Status"), t.indexOf("Status") + 600));
  assert.ok(/Every ~30d/.test(t) && /Weights/.test(t) && /Sheds/.test(t) && /30d After The Last/.test(t));
  assert.ok(h.q("[data-wr='3m']"), "weight chart range picker");
  await h.click("[data-wr='3m']"); assert.strictEqual(h.card._state.wRange, "3m");
  await h.click("#close");
  // Show More on Recent (12 then more)
  await h.click("[data-open='a3']");
  assert.ok(/Showing The Newest 12 Of 2[0-9]/.test(h.modal()), "Recent shows 12 of the rest");
  const before = h.qa(".mbody .logline, .modal .logline").length;
  await h.click("[data-rmore='recent']");
  assert.ok(h.qa(".modal .logline").length > before, "Show More shows more");
  await h.click("#close");

  // ---- Search
  await h.click("#searchbtn");
  assert.ok(h.$("sq"), "search box");
  h.set("sq", "ophelie"); await h.tick(150);
  assert.ok(/Animals \(1\)/.test(h.modal()) && h.q("[data-sopen='a1']"), "accents folded, notes searched");
  h.set("sq", "note number 7"); await h.tick(150);
  assert.ok(/Log \(\d+\)/.test(h.modal()) && /Note number 7 /.test(h.modal()) && !/Note number 3 /.test(h.modal()), "log notes searched: " + h.modal().slice(0, 200));
  // edit and delete from the results
  const nid = h.logs().find((l) => l.id === "n7")._uid;
  await h.click(`[data-editlog='${nid}']`); h.set("le_note", "Note number 7 edited"); await h.click("#lesave");
  assert.strictEqual(h.logs().find((l) => l.id === "n7").note, "Note number 7 edited");
  assert.strictEqual(h.card._state.modal, "search", "still in Search after the edit");
  await h.click(`[data-del='${nid}']`); await h.click(`[data-del='${nid}']`, 30);
  assert.ok(!h.logs().some((l) => l.id === "n7"), "deleted from the results");
  h.set("sq", "weaned"); await h.tick(150);
  assert.ok(h.q("[data-sfz='weanedrat']"), "freezer items found");
  h.set("sq", "snakey"); await h.tick(150);
  await h.click("[data-sopen='a1']");
  assert.ok(h.q("[data-q='feed']"), "a result opens the animal");
  await h.click("#close");
  assert.strictEqual(h.card._state.modal, "search", "✕ goes back to the search");
  assert.strictEqual(h.$("sq").value, "snakey", "the query kept");
  h.set("sq", "zzzz"); await h.tick(150); assert.ok(/Nothing Found/.test(h.modal()));
  await h.click("#close");

  // ---- review fixes
  // a category picked from history survives a redraw
  await h.click("#buyopen"); h.set("bwhat", "Bulb"); h.set("bcat", "Heat / Light"); h.card._render();
  assert.strictEqual(h.$("bcat").value, "Heat / Light", "category kept across a redraw");
  await h.click("#close"); await h.click("#close");
  // Add Animal: a double tap saves once
  let release; h.script.reptile_update = () => new Promise((res) => { release = res; });
  await h.click("#addanimal"); h.set("ed_name", "Nova");
  h.$("edsave").click(); await h.tick(5); h.$("edsave") && h.$("edsave").click(); await h.tick(5);
  assert.strictEqual(h.scriptCalls("reptile_update").length, 1, "one save for a double tap");
  release({ ok: true, summary: "Added Nova" }); await h.tick(); delete h.script.reptile_update;
  // Edit Entry keeps an animal no longer listed (instead of silently making the entry General)
  assert.ok(h.card._editOptions("animalId", { animalId: "gone_one" }).some((o) => o[0] === "gone_one"));
  console.log("test206 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
