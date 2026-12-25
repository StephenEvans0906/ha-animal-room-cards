// Screenshots of Corkbark's breeding screens (docs/design/corkbark-clutches/*.png) from the real app (apps/reptile/www,
// opened from disk) with made-up animals. Clock fixed to Thu Dec 24 2026 10:00. Run: node docs/design/corkbark-clutches/make-shots.js
const { chromium } = require("playwright");
const path = require("path");
const ROOT = path.join(__dirname, "../../..");
const APP = "file://" + path.join(ROOT, "apps/reptile/www/index.html");
const NOW = Date.parse("2026-12-24T10:00:00");
const J = JSON.stringify;
let n = 0;
const A = (name, d) => ({ uid: "s" + ++n, summary: name, status: "needs_action", description: J({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, "_"), name, archived: false, acquired: "2024-05-01", feedDays: 14, stage: "adult", ...d }) });
const E = (d) => ({ uid: "l" + ++n, summary: `${d.date} · ${d.type}`, status: "needs_action", description: J({ sortKey: Date.parse(d.date + "T12:00:00Z") + n, ts: n, updated: n, v: 1, source: "app", ...d }) });
const animals = [
  A("Pumpkin", { species: "Ball Python", sex: "Female", morph: "Pastel", group: "snake", guide: "ball-python" }),
  A("Clementine", { species: "Ball Python", sex: "Female", morph: "Mojave", group: "snake", guide: "ball-python" }),
  A("Rex", { species: "Ball Python", sex: "Male", morph: "Clown", group: "snake", guide: "ball-python" }),
  A("Mango", { species: "Leopard Gecko", sex: "Female", morph: "Tangerine", group: "lizard", feedDays: 3 }),
  A("Biscuit", { species: "Leopard Gecko", sex: "Male", group: "lizard", feedDays: 3 }),
  A("Juniper", { species: "Boa Constrictor", sex: "Female", morph: "Hypo", group: "snake", feedDays: 21 }),
];
const CL = "app-1766200000001", CL2 = "app-1766200000002", BI = "app-1766200000003", OLD = "app-1766200000004";
const log = [
  E({ id: "app-p1", animalId: "pumpkin", type: "pair", date: "2026-08-20", mateId: "rex", what: "Rex" }),
  E({ id: "app-p2", animalId: "pumpkin", type: "lock", date: "2026-08-24", mateId: "rex", what: "Rex" }),
  E({ id: "app-p3", animalId: "pumpkin", type: "ovul", date: "2026-09-30" }),
  E({ id: "app-p4", animalId: "pumpkin", type: "preshed", date: "2026-10-16" }),
  E({ id: CL, animalId: "pumpkin", type: "clutch", date: "2026-11-10", count: 7, slugs: 1, mateId: "rex", what: "Rex", incName: "Hova-Bator", incF: 89, incRh: 95, method: "Perlite", expect: "2026-12-29" }),
  E({ id: "app-c1", animalId: "pumpkin", type: "candle", date: "2026-11-17", clutchId: CL, good: 6, slugs: 1 }),
  E({ id: "app-p5", animalId: "clementine", type: "pair", date: "2026-11-02", mateId: "rex", what: "Rex" }),
  E({ id: "app-p6", animalId: "clementine", type: "lock", date: "2026-11-06", mateId: "rex", what: "Rex" }),
  E({ id: "app-p7", animalId: "clementine", type: "lock", date: "2026-12-19", mateId: "rex", what: "Rex" }),
  E({ id: "app-p8", animalId: "mango", type: "pair", date: "2026-11-20", mateId: "biscuit", what: "Biscuit" }),
  E({ id: "app-p9", animalId: "mango", type: "gravid", date: "2026-12-12" }),
  E({ id: CL2, animalId: "mango", type: "clutch", date: "2026-11-28", count: 2, mateId: "biscuit", what: "Biscuit", incName: "Hova-Bator", incF: 84, method: "Spawn Free", expect: "2027-01-22" }),
  E({ id: BI, animalId: "juniper", type: "birth", date: "2026-09-05", count: 18, still: 1, slugs: 3, what: "Kaiser" }),
  E({ id: OLD, animalId: "pumpkin", type: "clutch", date: "2025-04-02", count: 6, slugs: 1, mateId: "rex", what: "Rex", incF: 89, method: "Vermiculite" }),
  E({ id: "app-h0", animalId: "pumpkin", type: "hatch", date: "2025-06-01", clutchId: OLD, count: 5 }),
];
// Juniper's litter: 14 of 18 already animals (Pro), so 4 wait
for (let i = 1; i <= 14; i++) animals.push(A(`Juniper Baby ${i}`, { species: "Boa Constrictor", group: "snake", stage: "baby", clutchId: BI, dam: "juniper", sire: "", sireName: "Kaiser", hatched: "2026-09-05", hatchNo: i, archived: i > 2 }));
for (let i = 1; i <= 5; i++) animals.push(A(`Pumpkin 25-${i}`, { species: "Ball Python", group: "snake", stage: "juv", clutchId: OLD, dam: "pumpkin", sire: "rex", hatched: "2025-06-01", hatchNo: i, archived: true }));
(async () => {
  const b = await chromium.launch();
  const shot = async (file, fn, opt = {}) => {
    const ctx = await b.newContext({ viewport: { width: 412, height: opt.h || 880 }, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    await p.addInitScript(({ NOW, store }) => { window.__now = () => NOW; if (!localStorage.getItem("seeded")) { for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v); localStorage.setItem("seeded", "1"); } }, { NOW, store: { "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/settings.json": J({ pro: true }) } });
    await p.goto(APP); await p.waitForTimeout(400);
    if (opt.big) await p.addStyleTag({ content: "html{font-size:200%!important}" }).then(() => p.evaluate(() => window.dispatchEvent(new Event("resize"))));
    await fn(p); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(__dirname, file), fullPage: !!opt.full });
    await ctx.close();
  };
  const tap = async (p, sel) => { await p.click(sel); await p.waitForTimeout(150); };
  const breeding = async (p) => { await tap(p, '[data-act="tab"][data-t="more"]'); await tap(p, '[data-act="more:breeding"]'); };
  await shot("1-breeding.png", breeding, { full: true });
  await shot("2-clutch-page.png", async (p) => { await breeding(p); await tap(p, `[data-act="brclutch"][data-id="${CL}"]`); }, { full: true });
  await shot("3-today.png", async (p) => { await tap(p, '[data-act="tab"][data-t="today"]'); }, { full: true });
  await shot("4-log-clutch.png", async (p) => { await breeding(p); await tap(p, '.appbar [data-act="brclutchnew"]'); await p.selectOption("#b_dam", "clementine"); await p.waitForTimeout(150); await p.fill("#b_count", "8"); await p.fill("#b_slugs", "1"); await p.fill("#b_incname", "Hova-Bator"); await p.fill("#b_incf", "89"); await tap(p, '[data-act="brmethod"][data-v="Perlite"]'); await p.evaluate(() => document.querySelector(".sheet").scrollTop = 0); }, { h: 1500 });
  await shot("5-log-pairing.png", async (p) => { await breeding(p); await tap(p, '.appbar [data-act="brpairnew"]'); });
  await shot("6-hatched.png", async (p) => { await breeding(p); await tap(p, `[data-act="brclutch"][data-id="${CL}"]`); await tap(p, '.qgrid [data-act="brhatch"]'); });
  await shot("7-make-animals.png", async (p) => { await breeding(p); await tap(p, `[data-act="brclutch"][data-id="${CL}"]`); await tap(p, '.qgrid [data-act="brhatch"]'); await p.fill("#b_count", "4"); await tap(p, '[data-act="save"]'); await p.waitForTimeout(300); await tap(p, '[data-act="brhatchlings"]'); }, { h: 1300 });
  await shot("8-litter-page.png", async (p) => { await breeding(p); await tap(p, `[data-act="brclutch"][data-id="${BI}"]`); }, { full: true });
  await shot("9-animal-page.png", async (p) => { await tap(p, '[data-act="animal"][data-id="pumpkin"]'); await p.evaluate(() => { const s = [...document.querySelectorAll(".sect")].find((x) => x.textContent === "Breeding"); if (s) window.scrollTo(0, s.getBoundingClientRect().top + scrollY - 70); }); });
  await shot("10-breeding-big-text.png", breeding, { big: true, full: true });
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
