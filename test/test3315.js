// R6 findings 16, 18, 24 and part U 10 (Leaflitter dates and quantities, one reader): the Monday reset reads Added as the
// card does ("12/01/2026", "Dec 1", "2026/12/01"), the Photo Timeline puts a yearless "Dec 7" in this year (never 2001), the
// popup's Added says "Dec 7" for "2026-12-07" and for "Dec 7, 2026", and the Colony Size chart keeps a Count Update dated
// "12/20/2026"; a stored How Many "1,000" counts as 1000. From Duet's leaf-monday-reset.js, r6L-readers.js,
// r6L-recheck.js and leaf-two-readers.js.
const { app, tick, check, done, filesOf } = require("./r6leaf.js");
const ADDED = ["2026-12-01", "12/01/2026", "Dec 1", "2026/12/01", "Dec 1, 2026"];
const LISTS = {
  tanks: [
    ...ADDED.map((added, i) => ({ summary: `Reset ${i}`, status: "completed", d: { id: `r${i}`, count: 12, added } })),
    { summary: "Yearless", d: { id: "y1", count: 30, added: "Dec 7" } },
    { summary: "Iso Added", d: { id: "y2", count: 30, added: "2026-12-07" } },
    { summary: "Zebra", d: { id: "z1", count: 80, added: "2026-11-01" } },
  ],
  log: [
    { summary: "Nov 1 · Zebra · Added · 40", d: { id: "e1", type: "event", species: "Zebra", event: "Added", qty: "40", date: "2026-11-01", sortKey: Date.parse("2026-11-01T17:00:00Z") } },
    { summary: "Dec 20 · Zebra · Count Update · 2,000", d: { id: "e2", type: "event", species: "Zebra", event: "Count Update", qty: "2,000", date: "12/20/2026", sortKey: Date.parse("2026-12-20T17:00:00Z") } },
    { summary: "Dec 21 · Zebra · Sold 1,000", d: { id: "e3", type: "event", species: "Zebra", event: "Sold", qty: "1,000", date: "2026-12-21", sortKey: Date.parse("2026-12-21T17:00:00Z") } },
  ],
};
(async () => {
  const a = await app({ files: filesOf(LISTS), freeColonies: 99 });
  const W = a.w, card = a.card;
  await tick(150);
  // the Monday reset (run at start, and again here): every bin added before this week is unchecked
  await W.IsoApp.weeklyReset(); await tick(60);
  const st = W.IsoApp.store.lists.tanks.filter((t) => /^Reset/.test(t.summary)).map((t) => `${t.summary}:${t.status}`);
  check(st.every((x) => /needs_action$/.test(x)), `the Monday reset reads every Added shape: ${st.join(" ")}`);
  // the Photo Timeline's start (app layout, photos on)
  const ARC = W.ARC, keep = { tl: ARC.photoTL, av: ARC.photos && ARC.photos.available };
  ARC.photoTL = ARC.photoTL || { fill() {} }; if (ARC.photos) ARC.photos.available = () => true;
  const startOf = (n) => { const b = card._model().bins.find((x) => x.summary === n), h = card._ptlHtml("tank:x", n, b._d), g = (h.match(/data-ptl="([^"]+)"/) || [])[1]; return g ? JSON.parse(g.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&"))[0].start : "(none)"; };
  check(startOf("Yearless") === "2026-12-07" && startOf("Iso Added") === "2026-12-07", `the Photo Timeline puts "Dec 7" in this year: ${startOf("Yearless")}`);
  ARC.photoTL = keep.tl; if (ARC.photos) ARC.photos.available = keep.av;
  // the popup's Added
  for (const n of ["Iso Added", "Reset 4"]) {
    await a.open(n);
    const rows = a.$$(".kv").filter((x) => /^Added/.test(x.textContent)).map((x) => x.textContent.replace(/^Added/, ""));
    check(rows.length && rows.every((r) => r === (n === "Iso Added" ? "Dec 7" : "Dec 1")), `the popup's Added for ${n}: ${JSON.stringify(rows)}`);
  }
  // the Colony Size chart: the "12/20/2026" Count Update is a mark, and the Sold of "1,000" takes 1000
  const zb = card._model().bins.find((x) => x.summary === "Zebra"), sr = W.ARC.ISOCHARTS.binSeries(card, zb);
  const m = sr.marks.map((x) => `${x.date}:${x.event}:${x.n}:${x.qty}`);
  check(m.includes("2026-12-20:Count Update:2000:2000") && m.includes("2026-12-21:Sold:1000:1000"), `the Colony Size chart reads the same dates and quantities: ${JSON.stringify(m)}`);
  check(W.IsopodLogic.IsoLogic.step({ n: 2000, text: "" }, { event: "Sold", qty: "1,000" }).n === 1000, "the count engine takes a Sold of \"1,000\" as 1000");
  done("test3315");
})().catch((e) => { console.error(e); process.exit(1); });
