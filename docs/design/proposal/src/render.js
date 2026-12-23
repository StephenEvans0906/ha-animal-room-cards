const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const want = process.argv.slice(2);
const DPR = +(process.env.DPR || 3);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: DPR });
  for (const d of ["A", "B", "C"]) {
    if (want.length && !want.includes(d)) continue;
    delete require.cache[require.resolve("./" + d.toLowerCase() + ".js")];
    const { screens } = require("./" + d.toLowerCase() + ".js");
    const out = path.join(__dirname, "..", d); fs.mkdirSync(out, { recursive: true });
    for (const s of screens) {
      if (process.env.ONLY && !s.file.startsWith(process.env.ONLY)) continue;
      await p.setContent(s.html, { waitUntil: "load" }); await p.waitForTimeout(80);
      await p.screenshot({ path: path.join(out, s.file) });
      console.log(d, s.file);
    }
  }
  await b.close();
})();
