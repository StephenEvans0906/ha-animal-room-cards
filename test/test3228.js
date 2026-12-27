// D9 #20 (Leaflitter): a supply saved as text (the HA chat's "2 bags", Expires "Jan 2027") shows "2 bags", − Used / + Bought
// count from 2 (unit "bags" kept), Edit → Save of another box keeps On Hand and Expires as typed, and a changed On Hand doesn't
// delete an Expires the date box couldn't show. Text that isn't a number is never replaced by a tap. From Duet's d9L-supply.js.
const { app, tick, check, done, filesOf } = require("./d9leaf.js");
const LISTS = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], supplies: [
  { summary: "Leaf Litter", d: { id: "s1", qty: "2 bags", low: "1", expires: "Jan 2027" } },
  { summary: "Moss", d: { id: "s2", qty: "some", low: "1" } }] };
(async () => {
  const a = await app({ files: filesOf(LISTS) });
  const sup = (n) => { const x = a.lists().supplies.find((y) => y.summary === n); return x ? JSON.parse(x.description) : null; };
  const row = (n) => { const r = a.$$(".suprow").find((x) => x.textContent.includes(n)); return r ? r.textContent.replace(/\s+/g, " ").replace(/− Used.*$/, "").trim() : ""; };
  const btn = (attr, n) => a.$$(`[${attr}]`).find((b) => /: (.*)$/.exec(b.getAttribute("aria-label"))[1] === n);
  await a.tab("more");
  check(/Leaf Litter 2 bags/.test(row("Leaf Litter")), `row: ${row("Leaf Litter")}`);
  await a.click(btn("data-supused", "Leaf Litter"), 200);
  check(sup("Leaf Litter").qty === 1 && sup("Leaf Litter").unit === "bags" && /Now 1 bags · Low/.test(a.toast()), `− Used counts from 2: ${a.toast()} · ${JSON.stringify(sup("Leaf Litter"))}`);
  await a.tab("more"); await a.click(btn("data-supbought", "Moss"), 200);
  check(sup("Moss").qty === "some" && /Edit It To A Number First/.test(a.toast()), `+ Bought on "some" changes nothing: ${a.toast()}`);
  // Edit → Save with only the Note changed keeps "2 bags" and "Jan 2027"
  await a.seed(LISTS); await a.tab("more");
  await a.click(a.$$("[data-supedit]").find((b) => /Leaf Litter/.test(b.getAttribute("aria-label"))), 120);
  check(a.doc("su_exp").value === "Jan 2027" && a.doc("su_qty").value === "2 bags", "Edit shows On Hand and Expires as typed");
  a.type("#su_note", "garden center"); await a.click("#susave", 250);
  let d = sup("Leaf Litter");
  check(/✅ Saved/.test(a.toast()) && d.qty === "2 bags" && d.expires === "Jan 2027" && d.note === "garden center", `Note save keeps the rest: ${a.toast()} · ${JSON.stringify(d)}`);
  // On Hand fixed to 2: Expires stays
  await a.tab("more"); await a.click(a.$$("[data-supedit]").find((b) => /Leaf Litter/.test(b.getAttribute("aria-label"))), 120);
  a.type("#su_qty", "2"); await a.click("#susave", 250);
  d = sup("Leaf Litter");
  check(d.qty === 2 && d.expires === "Jan 2027", `On Hand 2 keeps Expires: ${JSON.stringify(d)}`);
  // a changed Expires must be a real date
  await a.tab("more"); await a.click(a.$$("[data-supedit]").find((b) => /Leaf Litter/.test(b.getAttribute("aria-label"))), 120);
  a.type("#su_exp", "Feb 2027"); await a.click("#susave", 250);
  check(/⚠️.*Expires/.test(a.toast()) && sup("Leaf Litter").expires === "Jan 2027", `a typed "Feb 2027" is refused: ${a.toast()}`);
  done("test3228");
})().catch((e) => { console.error(e); process.exit(1); });
