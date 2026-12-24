// Makes the Tank Journal samples in docs/playbook/journal-samples/ from the real app: the store screenshots' made-up data
// and Stephen's tank photos (scripts/store-shots.js seeds them through the app's own scripts; clock fixed to Dec 20 2026,
// Siphon Pro on), then the card's own Tank Journal (card._jnDoc, cards/journal.js) writes the PDFs. Each page is also
// rendered to PNG with pdftoppm (poppler) when it's installed, else from the SVG pages in Chromium.
// Run: node scripts/journal-samples.js
const path = require("path"), fs = require("fs"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const { serve, openApp } = require("./store-shots.js");

const OUT = path.join(__dirname, "..", "docs", "playbook", "journal-samples");
const SAMPLES = [
  { file: "planted-community-this-year", tank: "Planted Community", pref: { period: "year", keptBy: "Stephen" } },
  { file: "all-tanks-all-time", tank: "all", pref: { period: "all", keptBy: "" } },
];

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (/\.(pdf|png)$/.test(f)) fs.unlinkSync(path.join(OUT, f));
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  try {
    const h = await openApp(browser, url);
    for (const s of SAMPLES) {
      const r = await h.page.evaluate(async ({ tank, pref }) => {
        const c = document.querySelector("fish-room-card");
        window.localStorage.setItem("fishroom/pref.journal", JSON.stringify({ ...pref, show: {} }));
        const scope = tank === "all" ? "all" : c._model().tanks.find((t) => t.name === tank).uid;
        c._jnPhFor = null; c._jnPhP = null; c._jnMemo = null;
        await c._jnLoad(scope);
        const doc = c._jnDoc(scope), J = window.ARC.journal;
        return { b64: J.b64(J.pdf(doc)), pages: doc.pages.map((_, i) => J.svg(doc, i)), name: doc.file };
      }, s);
      const pdf = path.join(OUT, s.file + ".pdf");
      fs.writeFileSync(pdf, Buffer.from(r.b64, "base64"));
      const pp = spawnSync("pdftoppm", ["-r", "60", "-png", pdf, path.join(OUT, s.file)], { encoding: "utf8" });
      if (pp.status !== 0) {
        // no poppler here: the SVG pages, drawn by Chromium
        const p = await browser.newPage({ viewport: { width: 510, height: 660 } });
        for (let i = 0; i < r.pages.length; i++) {
          await p.setContent(`<body style="margin:0">${r.pages[i].replace("<svg ", '<svg style="width:510px;height:660px" ')}</body>`);
          await p.screenshot({ path: path.join(OUT, `${s.file}-${String(i + 1).padStart(2, "0")}.png`) });
        }
        await p.close();
      }
      console.log(`wrote ${path.relative(process.cwd(), pdf)} (${r.pages.length} pages, ${Math.round(fs.statSync(pdf).size / 1024)} KB; the app would name it ${r.name})`);
    }
    await h.ctx.close();
  } finally { await browser.close(); srv.close(); }
}
main().catch((e) => { console.error(e); process.exit(1); });
