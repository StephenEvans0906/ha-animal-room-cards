// E5 finding 1 (DATA): Orange Dairy Cow, linked to the guide's Dairy Cow entry (the only chip Add A Colony offers for it, under
// "Pick the species to take its care from the guide"), takes a Split from Dairy Cow: the line check compares guide ids and
// stops there, so two morphs that share an entry are "the same line". The app's own lineIssues check misses it too.
// Run: REPO=<checkout> node f1-guide-link-mix.js
const L = require("./lib.js"); const { tick } = L;
const say = (ok, m) => console.log(`${ok ? "ok  " : "BAD "} ${m}`);
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" });
  await L.addColony(a, { name: "Dairy Cow", count: 40 });
  await L.closeAll(a); await a.tab("colonies"); a.$("#addbtn").click(); await tick(100);
  a.put("#newname", "Orange Dairy Cow"); a.put("#newcount", "30"); await tick(200);
  const chips = [...a.$$("[data-gadd]")].filter((b) => b.dataset.gadd !== "none");
  console.log("Add A Colony offers:", chips.map((c) => c.textContent.trim()).join(" | "), "·", (a.$("#ov").textContent.match(/Pick the species[^.]*\./) || [""])[0]);
  chips[0].click(); await tick(150); await a.click("#addgo", 500); console.log("Add:", a.toast()); await L.closeAll(a);
  const o = a.bins().find((b) => b.name === "Orange Dairy Cow"); console.log("Orange Dairy Cow guide:", o.d.guide);
  await L.open(a, "Dairy Cow"); a.put("#ev", "Split"); await tick(80);
  const into = [...a.$("#fsplit").options].map((x) => x.value).filter((v) => !/^\u0001/.test(v));
  say(!into.includes("Orange Dairy Cow"), `Dairy Cow's Split › Into offers: ${into.join(", ") || "(only New Bin)"}`);
  const t = await L.logEv(a, "Dairy Cow", "Split", { qty: 5, into: "Orange Dairy Cow" });
  say(!/Split 5 From Dairy Cow Into Orange Dairy Cow/.test(t), `Split 5 Dairy Cow into Orange Dairy Cow: ${t}`);
  const t2 = await L.logEv(a, "Orange Dairy Cow", "Split", { qty: 3, into: "Dairy Cow" });
  say(!/Split 3 From Orange Dairy Cow Into Dairy Cow/.test(t2), `and back, Orange Dairy Cow into Dairy Cow: ${t2}`);
  const li = a.w.IsoApp.lineIssues(a.lists().tanks, a.lists().log);
  say(li.length > 0, `IsoApp.lineIssues (restore / after a sync) flags it: ${JSON.stringify(li)}`);
  const LG = a.w.IsopodLogic, k = (n) => { const b = a.bins().find((x) => x.name === n); return LG.binKey(n, b.d); };
  say(!LG.sameLine(k("Dairy Cow"), k("Orange Dairy Cow")), `IsopodLogic.sameLine (script.isopod_log's Split In check) says same line: ${LG.sameLine(k("Dairy Cow"), k("Orange Dairy Cow"))}`);
  // the purchase check does refuse (another bin's name): the split check is the odd one out
  const r = await L.buyForm(a, { bin: "Orange Dairy Cow", what: "Dairy Cow", qty: 10, price: 10, cat: "Isopods" }); say(/Lines Stay Separate/.test(r.t), `for comparison, Purchase "Dairy Cow" into Orange Dairy Cow: ${r.t}`);
  console.log("counts:", a.bins().map((b) => `${b.name} ${b.d.count}`).join(", "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
