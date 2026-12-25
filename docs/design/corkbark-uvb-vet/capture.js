// Corkbark UVB bulbs, brumation and Vet Sheet screenshots at 412x915 (a Pixel-size phone), plus the Vet Sheet's pages
// and a sample PDF. Run: node docs/design/corkbark-uvb-vet/capture.js   (run apps/reptile/scripts/configure.js first:
// it copies journal.js into www). Clock fixed to Thu Dec 24 2026 10:00 (Arizona). The "photo" is drawn here (a
// portrait-shaped placeholder) so the sheet shows a photo kept whole.
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..", "..", "..");
const APP = "file://" + path.join(ROOT, "apps", "reptile", "www", "index.html");
const OUT = __dirname;
const NOW = "2026-12-24T10:00:00";
let n = 0;
const it = (o, s) => ({ uid: "u" + ++n, summary: s, status: "needs_action", description: JSON.stringify(o) });
const L = (o, h = 12) => it({ id: "app-" + n, source: "app", sortKey: Date.parse(`${o.date}T${String(h).padStart(2, "0")}:00:00Z`), ts: n, v: 1, ...o }, `${o.date} · ${o.type}`);
const animals = [
  it({ id: "pip", species: "Ball Python", morph: "Pastel Clown", hets: "Het Pied", sex: "Female", stage: "adult", feedDays: 14, prey: "Small Rat", hatched: "2023-07-04", acquired: "2024-01-20", source: "Reptile Expo", enclosure: "Rack A", notes: "Shy when handled. Prefers the warm hide.", tgt: { tDay: [78, 82], bask: [88, 92], rhDay: [55, 65] }, bulbs: [{ id: "b1", kind: "uvb", type: "t5", brand: "Arcadia", strength: "6%", installed: "2026-01-12" }, { id: "h1", kind: "heat", name: "Basking Bulb", installed: "2026-11-01" }] }, "Pip"),
  it({ id: "bowser", species: "Ball Python", sex: "Male", feedDays: 14, prey: "Small Rat", enclosure: "rack a" }, "Bowser"),
  it({ id: "sunny", species: "Bearded Dragon", sex: "Male", feedDays: 2, prey: "Dubia Roaches", enclosure: "4x2 Viv", tgt: { bask: [100, 110] }, bulbs: [{ id: "b2", kind: "uvb", type: "t5", brand: "Zoo Med", strength: "10%", installed: "2026-06-01", months: 8 }] }, "Sunny"),
];
const log = [
  ...["2026-01-15", "2026-03-15", "2026-05-15", "2026-07-15", "2026-09-15", "2026-11-15"].map((d, i) => L({ animalId: "pip", type: "weight", grams: 1180 + i * 22, date: d })),
  ...["2026-06-01", "2026-06-15", "2026-07-01", "2026-07-15", "2026-08-01", "2026-09-01", "2026-10-10"].map((d) => L({ animalId: "pip", type: "feed", prey: "Small Rat", preyG: 70, date: d })),
  L({ animalId: "pip", type: "refuse", prey: "Small Rat", preyG: 70, date: "2026-10-24" }), L({ animalId: "pip", type: "refuse", prey: "Small Rat", preyG: 70, date: "2026-11-07" }),
  L({ animalId: "pip", type: "shed", quality: "clean", date: "2026-04-01" }), L({ animalId: "pip", type: "shed", quality: "stuck", date: "2026-06-10" }), L({ animalId: "pip", type: "shed", quality: "clean", date: "2026-08-20" }),
  L({ animalId: "pip", type: "waste", note: "Normal-looking urate", date: "2026-12-18" }),
  L({ animalId: "pip", type: "reading", tempF: 81, rh: 60, date: "2026-12-20" }),
  L({ animalId: "pip", type: "med", what: "Baytril", doseMl: 0.2, days: 10, date: "2026-09-02" }), L({ animalId: "pip", type: "dose", what: "Baytril", date: "2026-09-03" }),
  L({ animalId: "pip", type: "vet", what: "Checkup, mites ruled out", date: "2026-09-01" }),
  L({ animalId: "pip", type: "brum", phase: "start", what: "Started", date: "2025-11-20" }), L({ animalId: "pip", type: "brum", phase: "end", what: "Ended", date: "2026-02-10" }, 13),
  L({ animalId: "pip", type: "brum", phase: "start", what: "Started", date: "2026-12-01" }), L({ animalId: "bowser", type: "brum", phase: "start", what: "Started", date: "2026-12-01" }),
  L({ animalId: "sunny", type: "feed", prey: "Dubia Roaches", date: "2026-12-23" }),
];
async function main() {
  const browser = await chromium.launch();
  const shoot = async (name, fn, { scale = 1, keep } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, colorScheme: "dark", timezoneId: "America/Phoenix" });
    const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto(APP); await page.waitForTimeout(200);
    await page.evaluate(([a, l]) => {
      localStorage.setItem("reptileroom/animals.json", a); localStorage.setItem("reptileroom/log.json", l);
      localStorage.setItem("reptileroom/settings.json", JSON.stringify({ pro: true }));
      const c = document.createElement("canvas"); c.width = 600; c.height = 800; const g = c.getContext("2d");
      const gr = g.createLinearGradient(0, 0, 600, 800); gr.addColorStop(0, "#5b3a1e"); gr.addColorStop(1, "#c98a3f"); g.fillStyle = gr; g.fillRect(0, 0, 600, 800);
      g.font = "300px serif"; g.textAlign = "center"; g.fillText("🐍", 300, 500); g.fillStyle = "#fff"; g.font = "bold 36px sans-serif"; g.fillText("Portrait Photo (Whole)", 300, 760);
      localStorage.setItem("reptileroom/photo-pip.txt", c.toDataURL("image/jpeg", 0.8));
    }, [JSON.stringify(animals), JSON.stringify(log)]);
    await page.reload(); await page.waitForTimeout(300);
    if (scale !== 1) await page.addStyleTag({ content: `html,body{font-size:${16 * scale}px !important}` });
    const tap = async (s) => { await page.click(s); await page.waitForTimeout(250); };
    const r = await fn(page, tap);
    await page.waitForTimeout(200);
    if (!keep) await page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });
    await page.screenshot({ path: path.join(OUT, name + ".png") });
    if (errs.length) console.log(name, "ERRORS", errs);
    await ctx.close(); console.log("wrote", name); return r;
  };
  const pip = '[data-act="animal"][data-id="pip"]';
  await shoot("01-animal-brumating-bulbs", async (p, tap) => { await tap(pip); await p.evaluate(() => scrollTo(0, 380)); });
  await shoot("02-today", async (p, tap) => { await tap('[data-act="tab"][data-t="today"]'); });
  await shoot("03-add-uvb-bulb", async (p, tap) => { await tap('[data-act="animal"][data-id="sunny"]'); await tap('[data-act="atab"][data-t="details"]'); await tap('[data-act="bulbadd"]'); await tap('[data-act="pickstr"][data-v="12%"]'); });
  await shoot("04-bulb-changed-toast", async (p, tap) => { await tap('[data-act="animal"][data-id="sunny"]'); await p.evaluate(() => scrollTo(0, 400)); await tap('[data-act="bulbchg"]'); }, { keep: true });
  await shoot("05-end-brumation", async (p, tap) => { await tap(pip); await tap('[data-act="brumend"]'); });
  await shoot("06-details-past-brumations", async (p, tap) => { await tap(pip); await tap('[data-act="atab"][data-t="details"]'); await p.evaluate(() => scrollTo(0, 900)); });
  const svgs = await shoot("07-vet-sheet-popup", async (p, tap) => {
    await tap(pip); await tap('[data-act="atab"][data-t="details"]'); await tap('[data-act="vetopen"]'); await p.waitForTimeout(400);
    return p.evaluate(() => { const s = window.__reptile.model.byId.pip; const v = window.CorkbarkVet.make(s, { today: "2026-12-24", months: 12, photos: [localStorage.getItem("reptileroom/photo-pip.txt")], appName: "Corkbark" }); return { pages: [...Array(v.pages).keys()].map((i) => window.CorkbarkVet.svg(v.doc, i, { width: 1224 })), pdf: v.base64 }; });
  });
  await shoot("08-large-text-animal", async (p, tap) => { await tap(pip); }, { scale: 1.3 });
  fs.writeFileSync(path.join(OUT, "vet-sheet-sample.pdf"), Buffer.from(svgs.pdf, "base64"));
  const ctx = await browser.newContext({ viewport: { width: 1224, height: 1584 } }); const page = await ctx.newPage();
  for (let i = 0; i < svgs.pages.length; i++) { await page.setContent(`<body style="margin:0">${svgs.pages[i]}</body>`); await page.waitForTimeout(200); await page.screenshot({ path: path.join(OUT, `vet-page-${i + 1}.png`) }); console.log("wrote vet page", i + 1); }
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
