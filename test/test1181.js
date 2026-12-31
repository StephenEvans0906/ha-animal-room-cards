// Room apps QA (Dec 2026), Leaflitter seams found by the careless-user rounds after the polish and breeder / guide branches met:
// 1. a split (the colony page's Split into a new bin, and Colony Tools → Split) keeps the kind, guide link, targets and care card
// 2. Add Several Bins takes the guide's care when it's sure of the species (and the toast names it)
// 3. the guide screen's search finds while typing ("dair", "rubber du", "cubar") and names run together ("rubberducky")
// 4. a name with words the guide's name hasn't ("Red Panda", "Lemon Ducky") asks instead of linking another species
// 5. None Of These stays chosen while the name is edited
// 6. free tier: a split into an existing colony isn't refused because of a name left in the new bin's box
// 7. a filter emptied by an action is let go (it doesn't come back on its own when the next problem is logged)
// 8. the widget's rows: most days late first, "late" and "count" for +N More, no decorative emoji
const { boot, tick, check, done } = require("./iso-boot.js");
const run = (a, svc, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d });
(async () => {
  const a = await boot({ freeColonies: 500 });
  const G = a.w.ARC.ISOGUIDE;
  // a guide-linked colony
  await a.click("#addbtn", 60); a.type("#newname", "Dairy Cow"); a.type("#newcount", "40"); await a.click("#addgo", 300);
  const src = a.bins().find((x) => x.name === "Dairy Cow");
  check(src && src.d.guide === "laevis-dairy-cow" && src.d.tgt && src.d.care, "Dairy Cow is linked to the guide");
  // 1a. the colony page's Split into a new bin
  const card = a.card, b0 = card._model().bins.find((x) => x.summary === "Dairy Cow");
  await card._split(b0, "5", "\u0001new", "Dairy Cow B", "", ""); await tick(200);
  const nb = a.bins().find((x) => x.name === "Dairy Cow B");
  check(nb && nb.d.guide === "laevis-dairy-cow" && JSON.stringify(nb.d.tgt) === JSON.stringify(src.d.tgt) && nb.d.care && nb.d.care.guide === "laevis-dairy-cow", "the colony page's Split: the new bin keeps the guide link, targets and care card");
  // 1b. Colony Tools → Split
  a.w.ARC.ISOBREED.open(card, "split"); await tick(60);
  card._state.isoSplit = { from: "Dairy Cow", n: "2", each: "5" }; card._render(); await tick(40);
  a.type("#sp_n", "2"); a.type("#sp_each", "5"); await a.click("#sp_go", 600);
  const made = a.bins().filter((x) => /^Dairy Cow #\d+$/.test(x.name));
  check(made.length === 2 && made.every((x) => x.d.guide === "laevis-dairy-cow" && x.d.care && x.d.tgt), `Colony Tools → Split: both new bins keep the guide (${made.map((x) => x.name + ":" + x.d.guide).join(", ")})`);
  // a springtail culture split from its page stays springtails
  await run(a, "isopod_add", { species: "White Springtails", count: "100", kind: "springtail" }); await tick(200);
  const sp = card._model().bins.find((x) => x.summary === "White Springtails");
  check(sp && sp._d.kind === "springtail", "isopod_add keeps kind springtail");
  await card._split(sp, "30", "\u0001new", "Springtails B", "", ""); await tick(200);
  check((a.bins().find((x) => x.name === "Springtails B") || { d: {} }).d.kind === "springtail", "a springtail split from its page is a springtail culture");

  // 2. Add Several Bins with a species the guide is sure of
  a.w.ARC.ISOBREED.open(card, "bulk"); await tick(60);
  a.type("#bk_sp", "Rubber Ducky"); a.type("#bk_n", "3"); await a.click("#bk_go", 600);
  const rd = a.bins().filter((x) => /^Rubber Ducky #\d$/.test(x.name));
  check(rd.length === 3 && rd.every((x) => x.d.guide === "cubaris-rubber-ducky" && x.d.care && x.d.tgt), "Add Several Bins: every bin takes the guide's care");
  check(/Care From The Guide: Rubber Ducky/.test(a.toast()), `the toast names it (${a.toast()})`);
  a.w.ARC.ISOBREED.open(card, "bulk"); await tick(60);
  a.type("#bk_sp", "Mystery Bug"); a.type("#bk_n", "2"); await a.click("#bk_go", 600);
  check(a.bins().filter((x) => /^Mystery Bug #\d$/.test(x.name)).every((x) => !x.d.guide), "a species the guide doesn't know: no guide care");

  // 3. search while typing
  const top = (q) => (G.search(q, 20, true)[0] || {}).n;
  check(top("dair") === "Dairy Cow" && top("rubber du") === "Rubber Ducky" && top("zeb") === "Zebra" && top("rubberducky") === "Rubber Ducky" && top("dairycow") === "Dairy Cow", "the guide finds a name from its first letters, or typed run together");
  check(G.search("cubar", 50, true).some((x) => /^Cubaris/.test(x.sci || "") || /Cubaris/.test(x.n)), "cubar lists Cubaris");
  check(top("dairy cow") === "Dairy Cow" && G.search("dair", 5).length === 0, "the strict search (linking) is unchanged");
  // 4. extra words ask
  check(!(G.match("Blue Panda") || {}).id && !(G.match("Lemon Ducky") || {}).id, "Blue Panda and Lemon Ducky ask instead of linking"); // (Red Panda is a real morph since guide v2)
  check((G.match("Red Panda") || {}).id === "panda-king-red-panda", "Red Panda links to the Red Panda morph");
  check((G.match("Dairy Cow") || {}).id === "laevis-dairy-cow" && (G.match("diary cow") || {}).id === "laevis-dairy-cow", "a whole name (or a small typo) still links");
  // 5. None Of These stays chosen while typing
  await a.click("#addbtn", 60); a.type("#newname", "Dairy Cow");
  await a.click('[data-gadd="none"]', 30); a.type("#newname", "Dairy Cow 2");
  check(a.$('[data-gadd="none"][aria-pressed="true"]'), "None Of These stays chosen after editing the name");
  await a.click("#addgo", 300);
  check(!(a.bins().find((x) => x.name === "Dairy Cow 2") || { d: { guide: 1 } }).d.guide, "and the colony has no guide care");

  // 6. free tier at 3 of 3: split into an existing colony with a name left in the new bin's box
  const f = await boot({ freeColonies: 3, previewFree: true });
  for (const n of ["Dairy Cow", "Dairy Cow #2", "Dairy Cow #3"]) await run(f, "isopod_add", { species: n, count: "20", guide: "laevis-dairy-cow" }); // (one guide entry and one morph: Keep Lines Pure, test2200; E5: names of two morphs on one entry stay apart, test6550)
  await tick(200);
  const fa = f.card._model().bins.find((x) => x.summary === "Dairy Cow");
  const ok = await f.card._split(fa, "5", "Dairy Cow #2", "Leftover Name", "", ""); await tick(200);
  check(ok !== false && !/Free Version/.test(f.toast()), `a split into Dairy Cow #2 goes through (${f.toast()})`);
  const ok2 = await f.card._split(fa, "5", "\u0001new", "Delta", "", ""); await tick(100);
  check(ok2 === false && /Free Version/.test(f.toast()), "a split into a new bin at the limit is still refused");

  // 7. an emptied filter is let go
  const g = await boot({ freeColonies: 500 });
  for (const n of ["A1", "A2", "A3", "A4"]) await run(g, "isopod_add", { species: n, count: "20" });
  await run(g, "isopod_log", { species: "A1", event: "Mold / Mites", note: "mites" }); await tick(200);
  g.card._state.isoFilter = "problem"; g.card._render(); await tick(40);
  check(g.$$(".iso-app .nmb.k-row, .iso-app .k-pcard, .iso-app .tile").length === 1, "Problems shows the one with a problem");
  const t1 = g.lists().tanks.find((x) => x.summary === "A1"), b1 = JSON.parse(t1.description); b1.problem = ""; t1.description = JSON.stringify(b1);
  g.w.IsoApp.local.notify(); await tick(100); g.card._render(); await tick(60);
  check(g.card._state.isoFilter === "all", "with no problems left the filter goes back to All");
  await run(g, "isopod_log", { species: "A2", event: "Mold / Mites", note: "mites" }); await tick(200); g.card._render(); await tick(40);
  check(g.$$(".iso-app .nmb.k-row, .iso-app .k-pcard, .iso-app .tile").length === 4, "a new problem later doesn't bring the filter back");

  // 8. the widget's rows
  await tick(600);
  const last = a.widget[a.widget.length - 1];
  check(last && last.days && Object.keys(last.days).length === 7 && typeof last.count === "number", "the widget gets 7 days and a count");
  check(!/🌿/.test(JSON.stringify(a.widget)), "no decorative emoji in the widget");
  check(last.rows.every((r, i, xs) => typeof r.late === "number" && (i === 0 || xs[i - 1].late >= r.late)), "rows carry days late, most late first");
  done("test1181");
})().catch((e) => { console.error(e); process.exit(1); });
