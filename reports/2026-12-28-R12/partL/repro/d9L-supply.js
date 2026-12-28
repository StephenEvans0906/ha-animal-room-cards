// D9 steps 2 and 3, Leaflitter: supplies as older data or the HA chat left them (On Hand "2 bags", numbers as strings,
// Expires "Jan 2027", no id). What the Supplies list shows, what − Used / + Bought do, and Edit → Save.
// Run: REPO=<checkout> node d9L-supply.js   → out/d9L-supply.txt
const { app, tick, show, filesOf } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const LISTS = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], supplies: [
  { summary: "Leaf Litter", d: { id: "s1", qty: "2 bags", low: "1", expires: "Jan 2027" } },
  { summary: "Moss", d: { id: "s2", qty: "3", low: "1", unit: "Bags" } },
  { summary: "Coco Fiber", d: { qty: 3, low: 1 } }] };
(async () => {
  const a = await app({ files: filesOf(LISTS) });
  const sup = (n) => { const x = a.lists().supplies.find((y) => y.summary === n); return x ? JSON.parse(x.description) : null; };
  const row = (n) => { const r = a.$$(".suprow").find((x) => x.textContent.includes(n)); return r ? r.textContent.replace(/\s+/g, " ").replace(/− Used.*$/, "").trim() : "(none)"; };
  await a.tab("more");
  for (const n of ["Leaf Litter", "Moss", "Coco Fiber"]) say(`row ${n}: ${show(row(n))} · stored ${show(sup(n))}`);
  const btn = (attr, n) => a.$$(`[${attr}]`).find((b) => /: (.*)$/.exec(b.getAttribute("aria-label"))[1] === n);
  await a.click(btn("data-supused", "Leaf Litter"), 200); say(`Leaf Litter − Used → ${show(a.toast())} · stored qty ${show(sup("Leaf Litter").qty)}`);
  await a.tab("more"); await a.click(btn("data-supbought", "Leaf Litter"), 200); say(`Leaf Litter + Bought → ${show(a.toast())} · stored qty ${show(sup("Leaf Litter").qty)} (was "2 bags")`);
  // Edit the old one and change only the Note
  await a.seed(LISTS); await a.tab("more");
  await a.click(a.$$("[data-supedit]").find((b) => /Leaf Litter/.test(b.getAttribute("aria-label"))), 120);
  const boxes = Object.fromEntries(a.$$(".overlay input, .overlay select").filter((x) => x.id).map((x) => [x.id, x.value]));
  a.type("#su_note", "from the garden center"); await a.click("#susave", 250);
  say(`Edit Leaf Litter, change Note only: boxes ${show(boxes)} → ${show(a.toast())} · stored ${show(sup("Leaf Litter"))}`);
  // the no-id supply: edit, save
  await a.closeAll(); await a.seed(LISTS); await a.tab("more");
  await a.click(a.$$("[data-supedit]").find((b) => /Coco Fiber/.test(b.getAttribute("aria-label"))), 120);
  a.type("#su_note", "x"); await a.click("#susave", 250);
  say(`Edit Coco Fiber (no id), change Note: ${show(a.toast())} · stored ${show(sup("Coco Fiber"))}`);
  // fix On Hand to 2 and change the Note: is Expires "Jan 2027" kept?
  await a.closeAll(); await a.seed(LISTS); await a.tab("more");
  await a.click(a.$$("[data-supedit]").find((b) => /Leaf Litter/.test(b.getAttribute("aria-label"))), 120);
  a.type("#su_qty", "2"); a.type("#su_unit", "Bags"); a.type("#su_note", "from the garden center"); await a.click("#susave", 250);
  say(`Edit Leaf Litter, On Hand 2 + Unit Bags + Note: ${show(a.toast())} · stored ${show(sup("Leaf Litter"))} (Expires was "Jan 2027")`);
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "d9L-supply.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
