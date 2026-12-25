// Top Off is never a Water Change (test1401). Logging top offs (today, and backdated after the last water change) leaves
// the tank's Water Change status, next date, Last Water Change, the Water Change row on Today / the widget, the header's
// "N Water Changes Due" and the journal's Water Change count exactly as they were; the tank gets its own Last Top Off
// (status card, Status line, tile line) and the journal counts Top Offs and their gallons apart. Today's "Done" lists it
// as a Top Off. Edit Entry can change its gallons (summary follows).
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  const { R, card } = h;
  const tank = () => card()._model().tanks.find((t) => t.name === "Murder Bowl");
  const snap = () => { const t = tank(); return JSON.stringify({ s: t.status, st: t.statusText, n: t.nextWc, l: t.lastWc && t.lastWc._d.id, wc: card().widgetRows().filter((r) => r.kind === "wc").map((r) => r.key + r.late) }); };
  const before = snap(), due0 = card().dueSchedule(3).map((d) => d.text);
  assert.ok(tank().status === "late", "Murder Bowl's water change is overdue (seeded)");
  // top offs: today, and one backdated after the last water change
  let r = await h.send("fish_log", { tank: "Murder Bowl", type: "topoff", extra: { gal: 2 }, detail: " · 2 gal" }); assert.ok(r.ok, JSON.stringify(r));
  r = await h.send("fish_log", { tank: "Murder Bowl", type: "topoff", date: "2026-12-10", what: "RO/DI" }); assert.ok(r.ok, JSON.stringify(r));
  await h.tick(100); await h.render();
  assert.strictEqual(snap(), before, "the Water Change status, dates and Today row are unchanged");
  assert.deepStrictEqual(card().dueSchedule(3).map((d) => d.text), due0, "the due lines are unchanged (no Top Off schedule yet)");
  assert.strictEqual(tank().lastTop._d.date, "2026-12-20", "Last Top Off is today's");
  // the tank page: its own status card, never the Water Change's
  Object.assign(card()._state, { open: tank().uid, ttab: "overview" }); await h.render();
  const cards = card()._appStatusCards(tank());
  const wcCard = cards.find((c) => c.label === "Water Change"), topCard = cards.find((c) => c.label === "Top Off");
  assert.ok(wcCard && /Overdue/.test(wcCard.value) && /Last .* · 50%/.test(wcCard.sub), `Water Change card unchanged: ${JSON.stringify(wcCard)}`);
  assert.ok(topCard && topCard.icon === "topoff" && /Today/.test(topCard.value) && /2 gal/.test(topCard.sub), `Top Off card: ${JSON.stringify(topCard)}`);
  const page = h.sq(R("#tp-overview").textContent);
  assert.ok(/Last Top Off\s*Sun, Dec 20 · 2 gal/.test(page), "Status: Last Top Off");
  assert.ok(R("#tp-overview svg.ktop"), "drawn with the Top Off icon in its own color");
  // Today's Done: a Top Off, not a Water Change
  const t = card()._appToday();
  assert.ok(t.done.some((d) => d.kind === "topoff" && d.title === "Top Off · 2 gal" && d.sub === "Murder Bowl"), `Done: ${JSON.stringify(t.done)}`);
  assert.ok(!t.done.some((d) => d.kind === "wc" && d.sub === "Murder Bowl"), "no water change done today");
  // the journal: Water Changes unchanged, Top Offs apart
  if (!h.w.ARC.journal) h.w.eval(require("fs").readFileSync(require("path").join(__dirname, "../cards/journal.js"), "utf8"));
  const F = h.w.ARC.journal.facts(card()._jnData("all"), { period: "year" });
  const mb = F.tanks.find((x) => x.name === "Murder Bowl");
  assert.strictEqual(mb.wcN, 1, "the journal still counts one water change for Murder Bowl");
  assert.ok(mb.topN === 2 && mb.topGal === 2, `and two top offs, 2 gallons: ${mb.topN} ${mb.topGal}`);
  assert.strictEqual(F.all.wcN, 3, "three water changes in all (seeded)");
  assert.strictEqual(F.all.topN, 2, "two top offs in all");
  // habits (Usual Rhythm) learn water changes from water changes only
  const hab = card()._habOf(tank()).find((x) => x.kind === "wc");
  if (hab) assert.ok(!hab.h || hab.h.last !== "2026-12-20", "a top off is not a water change for Usual Rhythm");
  // Edit Entry: the gallons change, the summary follows
  const it = h.recs("log").find((x) => x.d.type === "topoff" && x.d.gal === 2);
  const res = await card()._commitEdit("todo.fish_log", { uid: it.uid, summary: it.summary, description: it.description }, it.d, { ...it.d, gal: 3 }, card()._summaryFor({ ...it.d, gal: 3 }));
  await h.tick(100);
  const it2 = h.recs("log").find((x) => x.d.id === it.d.id);
  assert.ok(!(res && res.error) && it2.d.gal === 3 && / · Top Off · 3 gal$/.test(it2.summary), `edited: ${it2.summary}`);
  assert.strictEqual(snap(), before, "still no water change");
  console.log("test1401 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
