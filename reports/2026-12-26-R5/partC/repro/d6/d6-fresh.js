// D6 Leaflitter fresh user: a phone with nothing on it (store build, Free, Pro not on sale). Prints what each page says,
// then the first colony, its first count and first split, step by step, with every toast.
//   REPO=<checkout> node d6-fresh.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const txt = (el) => { if (!el) return "(none)"; const out = []; const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) out.push(c.textContent); else if (c.nodeType === 1 && !["STYLE", "SCRIPT"].includes(c.tagName)) walk(c); } }; walk(el); return out.join(" ").replace(/\s+/g, " ").trim(); };
(async () => {
  const t = await boot({ test: false, proOnSale: false });
  const { w } = t, card = t.card;
  for (const tab of ["today", "colonies", "log", "money", "more"]) { await t.tab(tab); console.log(`[${tab}] ${txt(t.sr().querySelector(".iso-page") || t.sr()).slice(0, 700)}\n`); }
  await t.tab("colonies");
  await t.click("#addbtn", 80);
  console.log(`[Add form] ${txt(t.$(".modal")).slice(0, 900)}\n`);
  t.type("#newname", "dairy cow");
  await tick(120);
  console.log(`[Add form after typing 'dairy cow'] ${txt(t.$(".modal")).slice(0, 900)}\n`);
  await t.click("#addgo", 300);
  console.log(`toast: ${t.toast()}`);
  const b = t.bins()[0];
  console.log(`bin saved: ${b && b.name} ${JSON.stringify(b && { count: b.d.count, guide: b.d.guide, line: b.d.line, arrival: b.d.arrival && b.d.arrival.st })}\n`);
  if (t.$("#close")) await t.click("#close");
  await t.click(`[data-open="${b.name}"]`, 120);
  console.log(`[colony popup] ${txt(t.$(".modal")).slice(0, 1400)}\n`);
  t.type("#ev", "Count Update"); await tick(60); t.type("#qty", "40"); await t.click("#logbtn", 250);
  console.log(`count toast: ${t.toast()}`);
  t.type("#ev", "Split"); await tick(80);
  console.log(`[Split form] ${txt(t.$(".logform") || t.$(".modal")).slice(0, 700)}`);
  console.log(`Into options: ${[...(t.$("#fsplit") || { options: [] }).options].map((o) => o.textContent).join(" | ")} · new name box '${(t.$("#fsplitnew") || {}).value}' placeholder '${(t.$("#fsplitnew") || { placeholder: "" }).placeholder}'`);
  t.type("#qty", "10"); await t.click("#logbtn", 300);
  console.log(`split toast: ${t.toast()}`);
  console.log(`bins: ${t.bins().map((x) => `${x.name}=${x.d.count}${x.d.parent ? ` (parent ${x.d.parent})` : ""}`).join(", ")}`);
  if (t.$("#close")) await t.click("#close");
  await t.tab("today"); console.log(`\n[today after] ${txt(t.sr().querySelector(".iso-page") || t.sr()).slice(0, 600)}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
