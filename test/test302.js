// Onboarding (test302): Explore With A Sample Tank. One labelled demo tank "Sample: Planted 20" with 60 days of history
// (tests that draw the graph and give a 💡 insight, water changes, livestock, plants, gear, doses, trims), a Sample badge
// and banner, never counted toward the Free 3-tank limit, kept out of Money, the widget and phone reminders, and never synced.
const assert = require("assert");
const { boot, tick } = require("./onb-boot");
(async () => {
  const e = await boot({});
  const btn = e.R("sampletank");
  assert.ok(btn && /Explore With A Sample Tank/.test(btn.textContent), "welcome offers the sample tank");
  btn.click(); await tick(900);
  assert.ok(/Sample Tank Added: Try anything on it/.test(e.toast()), e.toast());
  const tanks = e.recs("tanks"), logs = e.recs("log");
  assert.strictEqual(tanks.length, 1, "exactly one tank");
  const t = tanks[0];
  assert.strictEqual(t.summary, "Sample: Planted 20");
  assert.ok(t.d.sample === true && t.d.sampleKit === "planted20", "marked as the sample");
  assert.strictEqual(t.d.volume, 20); assert.strictEqual(t.d.volumeUnit, "gal"); assert.strictEqual(t.d.wcDays, 7);
  assert.strictEqual(t.d.waterPreset, "planted");
  assert.ok(t.d.plants2.length >= 6 && t.d.plants2.every((p) => p.id && p.name), "a plant list");
  assert.ok(logs.length >= 35 && logs.every((l) => l.d.sample === true && l.d.tankId === t.d.id), "every entry a sample on that tank");
  assert.ok(logs.every((l) => l.d.id && l.d.updated && l.d.v === 1), "sync contract fields");
  const dates = logs.map((l) => l.d.date).sort(), span = (Date.parse(dates[dates.length - 1]) - Date.parse(dates[0])) / 864e5;
  assert.ok(span >= 55 && span <= 61, `about 60 days of history (${span})`);
  assert.ok(logs.filter((l) => l.d.type === "test").length >= 8, "tests for the graph");
  assert.ok(logs.filter((l) => l.d.type === "wc").length >= 8, "weekly water changes");
  // the model: livestock counted from the log, a WC due today, the insight
  const card = e.card(), m = card._model().tanks[0];
  const ls = Object.fromEntries(m.livestock.map((x) => [x.name, x.count]));
  assert.deepStrictEqual(ls, { "Harlequin Rasbora": 8, Otocinclus: 3, "Amano Shrimp": 4, "Neon Tetra": 9, "Nerite Snail": 2 }, JSON.stringify(ls));
  assert.strictEqual(m.status, "due", "water change due today");
  assert.ok((m.insights || []).some((x) => x.p.k === "no3"), "a nitrate insight");
  assert.ok(!m.outRange.length, "nothing out of range now");
  assert.ok(!(m.falling || []).length && !(m.swings || []).length, "no warnings");
  // badge, banner, welcome gone
  assert.ok(/Sample/.test(e.root().querySelector(".tile .onbbadge").textContent), "badge on its tile");
  assert.ok(e.R("removesample") && /Remove Sample Tank/.test(e.R("removesample").textContent), "banner with Remove");
  assert.ok(!e.R("clearsamples"), "not the old Clear Samples banner");
  assert.ok(!e.R("guidestart") && !e.R("sampletank"), "welcome gone");
  // the popup: the graph and the Free teaser for the insight; Pro sees it
  e.root().querySelector(".tile").click(); await tick();
  assert.ok(e.root().querySelector("#ov svg, #ov .wcwrap"), "graph drawn");
  assert.ok(/💡 1 Water Insight With Siphon Pro/.test(e.root().getElementById("ov").textContent), "free: teaser");
  e.w.SiphonPro.active = true; await e.render();
  assert.ok(/💡 Nitrate is up about/.test(e.root().getElementById("ov").textContent), "pro: the insight");
  e.w.SiphonPro.active = false; card._state.open = null; await e.render();
  // Free limit: never counted, also with an entry of the person's own on it
  assert.strictEqual(card._activeTankCount(), 0);
  assert.ok((await e.send("fish_log", { tank: t.d.id, type: "wc", pct: 25 })).ok); await tick(60);
  assert.strictEqual(card._activeTankCount(), 0, "still not counted after a real entry");
  for (const n of ["A", "B", "C"]) assert.ok((await e.send("fish_tank_update", { add: true, tank: n, changes: { group: "Fish", wcDays: 7 } })).ok);
  await tick(60);
  assert.strictEqual(card._activeTankCount(), 3, "three real tanks: the Free limit, the sample on top");
  assert.ok(card._atTankLimit(), "the fourth real one needs Pro");
  // Money: none of its sales or purchases
  const mon = card._model().money;
  assert.strictEqual(mon.moneySales.length + mon.moneySpends.length + mon.moneyUnpriced.length, 0, "nothing in Money");
  assert.strictEqual(mon.year, 0); assert.strictEqual(mon.spentYear, 0);
  // widget and phone reminders: not the sample's
  assert.ok(!card.widgetRows().some((r) => r.tank === t.d.id), "not on the widget");
  assert.ok(card.dueSchedule(14).every((d) => !d.named.join(" ").includes("Sample")), "no reminders for it");
  // Quick Tips (never seen) wait until the sample's popup is closed, not over it at once
  {
    const t1 = await boot({}, { tipsSeen: false });
    t1.R("sampletank").click(); await tick(1200);
    assert.ok(t1.$("tips").classList.contains("hidden"), "not right away");
    t1.root().querySelector(".tile").click(); await tick(200);
    t1.R("close").click(); await tick(700);
    assert.ok(!t1.$("tips").classList.contains("hidden"), "after the first look");
  }
  // never synced: linked phones refuse it
  const e2 = await boot({ "fishroom/owner.json": JSON.stringify({ unlocked: true }) });
  e2.w.document.dispatchEvent(new e2.w.CustomEvent("siphon-sample-tank")); await tick(200);
  assert.ok(/Linked To Home Assistant/.test(e2.toast()), e2.toast());
  assert.strictEqual(e2.list("tanks").length, 0);
  // twice: refused
  e.w.document.dispatchEvent(new e.w.CustomEvent("siphon-sample-tank")); await tick(200);
  assert.ok(/Already Here/.test(e.toast()), e.toast());
  assert.strictEqual(e.recs("tanks").filter((x) => x.d.sampleKit).length, 1);
  // the dashboard never shows it
  assert.ok(!/sampletank/.test(require("./onb-boot").read("cards/animal-room-cards.js").match(/if \(!this\._onbOn\(\)\) return [^\n]*/)[0]), "plain welcome has no sample button");
  console.log("test302 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test302", err); process.exit(1); });
