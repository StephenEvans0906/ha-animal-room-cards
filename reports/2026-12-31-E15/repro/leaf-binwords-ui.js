// E15: Leaflitter, two bins of ONE morph (both linked to the guide's Dairy Cow) named the way keepers name bins
// ("Dairy Cow Main" and "Dairy Cow Backup"). Split 5 from one into the other, rename one with Edit Bin, a Purchase of
// "Dairy Cows" into each, and the Keep Lines Pure check (lineIssues) over a log that already holds such a split (what a
// restore or a sync from an older phone runs). Old (9be7746) against new (main).
// REPO=<checkout> node leaf-binwords-ui.js [nameA] [nameB]
//   DUMP=<file>: also write the bins and log after the split (made by this build); CHECK=<file>: run this build's Keep Lines
//   Pure check (IsoApp.lineIssues, what a restore and a sync run) over a file DUMP wrote, e.g. one an older build made
const path = require("path"), REPO = process.env.REPO || "/root/w/e15w";
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const run = (a, svc, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d, return_response: true }).then((r) => r && r.response);
const [A, Bn] = [process.argv[2] || "Dairy Cow Main", process.argv[3] || "Dairy Cow Backup"];
(async () => {
  const a = await boot({ freeColonies: 500 });
  for (const n of [A, Bn]) await run(a, "isopod_add", { species: n, count: "30", guide: "laevis-dairy-cow" });
  await tick(200);
  const out = [`${REPO}: bins "${A}" and "${Bn}", both guide laevis-dairy-cow`];
  const m = () => a.card._model().bins, cnt = (n) => { const b = m().find((x) => x.summary === n); return b ? b._d.count : "?"; };
  const fa = m().find((x) => x.summary === A);
  const ok = await a.card._split(fa, "5", Bn, "", "", ""); await tick(250);
  out.push(`split 5 ${A} → ${Bn}: ${ok === false ? "REFUSED" : "saved"}; toast "${a.toast()}"; counts ${cnt(A)} / ${cnt(Bn)}`);
  // the line check over the whole lists (restore / sync), with that split in the log (made here, or by an older build)
  const LG = a.w.IsopodLogic;
  // a Purchase of the species name into each bin (IsopodLogic.buyCheck, what the Purchase form asks)
  for (const n of [A, Bn]) { const b = a.lists().tanks.find((x) => x.summary === n); const k = LG.buyCheck ? LG.buyCheck(n, JSON.parse(b.description), "Dairy Cows", a.lists().tanks.map((x) => x.summary)) : null; out.push(`Purchase "Dairy Cows" into ${n}: ${k ? (k.ok ? "ok" : "refused: " + (k.error || k.why || JSON.stringify(k))) : "(no buyCheck)"}`); }
  // Edit Bin: rename "Dairy Cow Backup" to "Dairy Cow Shelf 2" (the same morph, a shelf)
  try {
    await a.tab("colonies"); await a.click(`[data-open="${Bn}"]`, 120);
    const eb = a.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await a.click(eb, 120);
    a.type("#ed_name", "Dairy Cow Shelf 2"); await a.click("#edsave", 250);
    out.push(`Edit Bin rename ${Bn} → Dairy Cow Shelf 2: toast "${a.toast()}"; bins now ${JSON.stringify(a.lists().tanks.map((x) => x.summary))}`);
  } catch (e) { out.push("Edit Bin rename: " + e.message); }
  if (process.env.DUMP) require("fs").writeFileSync(process.env.DUMP, JSON.stringify({ tanks: a.lists().tanks, log: a.lists().log }));
  if (process.env.CHECK) { const l = JSON.parse(require("fs").readFileSync(process.env.CHECK, "utf8")); const is = a.w.IsoApp.lineIssues(l.tanks, l.log); out.push(`Keep Lines Pure over ${process.env.CHECK.split("/").pop()} (${l.log.length} entries): ${JSON.stringify(is)}`); }
  console.log(out.join("\n"));
  process.exit(0);
})();
