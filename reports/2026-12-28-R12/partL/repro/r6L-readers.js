// R6 part L, class "two readers for one value": the Added date. Money and the due dates read it with careIso / iAddedIso;
// the Photo Timeline (app) reads it with its own `new Date(...)`; the colony popup prints it as stored.
// Run: REPO=<checkout> node r6L-readers.js   → out/r6L-readers.txt
const { app, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  const a = await app();
  const W = a.w, ARC = W.ARC;
  const ADDED = ["Dec 7", "December 15", "Dec 7, 2026", "12/01/2026", "2026-12-07", "Dec 24, 2026"];
  await a.seed({ tanks: ADDED.map((x, i) => ({ summary: `Bin ${i + 1}`, d: { id: `b${i}`, added: x, count: 30, starterPrice: 25 } })), log: [], supplies: [] });
  // the Photo Timeline's group, as the colony page draws it when photos are on (app layout); stubs make it draw in jsdom
  const keep = { tl: ARC.photoTL, av: ARC.photos && ARC.photos.available };
  ARC.photoTL = ARC.photoTL || { fill() {} }; if (ARC.photos) ARC.photos.available = () => true;
  const m = a.card._model();
  for (const [i, x] of ADDED.entries()) {
    const b = m.bins.find((y) => y.summary === `Bin ${i + 1}`);
    const html = a.card._ptlHtml("tank:x", b.summary, b._d), g = (html.match(/data-ptl="([^"]+)"/) || [])[1];
    const start = g ? JSON.parse(g.replace(/&quot;/g, '"').replace(/&amp;/g, "&"))[0].start : "(no timeline)";
    const starter = m.money.spends.find((e) => e.entity === b.summary);
    say(`Added ${show(x)}: Money's starter culture dated ${show(starter && starter.date)} · Photo Timeline's start ${show(start)}`);
  }
  ARC.photoTL = keep.tl; if (ARC.photos) ARC.photos.available = keep.av;
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r6L-readers.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
