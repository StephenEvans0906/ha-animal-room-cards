const F = require("/root/w/d2/repro/leaflitter/fuzz.js"), fs = require("fs");
(async () => {
  const x = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const S = await F.runTrace(x.seed, x.trace.slice(0, -1), { keepOpen: true });
  const show = (snap) => snap.tanks.map((t) => { const d = JSON.parse(t.description); return `${t.summary.length}:${t.summary.slice(0, 12)}… id=${d.id} count=${d.count}`; });
  const b = F.app.snap(S); console.log("before", show(b));
  const text = JSON.stringify(await S.h.w.IsoApp.backupFile());
  const bk = JSON.parse(text); console.log("backup keys:", Object.keys(bk).join(","), JSON.stringify(bk).match(/X{150,}[^"]*/g)?.map((x) => x.length).slice(0, 6));
  await S.h.w.IsoApp.restore(text); await new Promise((r) => setTimeout(r, 50)); S.h.w.document.getElementById("rgo").click(); await new Promise((r) => setTimeout(r, 900));
  const a = F.app.snap(S); console.log("after ", show(a));
  const names = a.tanks.map((t) => t.summary); console.log("distinct names before:", new Set(b.tanks.map((t) => t.summary)).size, "after:", new Set(names).size);
  const sp = (snap) => { const o = {}; snap.log.forEach((l) => { const d = JSON.parse(l.description); const k = `${String(d.species || "").length}:${String(d.species || "").slice(-4)}`; o[k] = (o[k] || 0) + 1; }); return o; };
  console.log("log entries by species (length:end) before", JSON.stringify(sp(b)), "after", JSON.stringify(sp(a)));
  console.log("bins shown by the card:", S.h.card._model().bins.map((x) => `${x.summary.length}:${x._d.count}`).join(", "));
  process.exit(0);
})();
