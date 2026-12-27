// Final draft of the unified layout: makes draft.html (draft.src.html with the three app icons inlined, so it opens on its
// own) and one side-by-side picture per screen, three themes across, at 412x915 per phone and deviceScaleFactor 2:
// draft/<nn>-<screen>.png.   node docs/design/ecosystem/draft.js
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "../../.."), OUT = path.join(__dirname, "draft");
const logos = Object.fromEntries(["siphon", "corkbark", "leaflitter"].map((a) => [a, "data:image/png;base64," + fs.readFileSync(path.join(ROOT, `apps/isopod/src/icon-${a}.png`)).toString("base64")]));
const src = fs.readFileSync(path.join(__dirname, "draft.src.html"), "utf8");
const html = src.replace(/\/\*LOGOS\*\/ \{[^}]*\}/, JSON.stringify(logos)).replace("draft.html is made from this file by draft.js", "This is draft.html, made from draft.src.html by draft.js");
fs.writeFileSync(path.join(__dirname, "draft.html"), html);
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1300, height: 1100 }, deviceScaleFactor: 2 });
  await page.goto("file://" + path.join(__dirname, "draft.html"));
  await page.waitForTimeout(300);
  const ids = await page.$$eval("section.screen", (s) => s.map((x) => x.id.slice(2)));
  let n = 0;
  for (const id of ids) { n++; await page.locator(`#s-${id}`).screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}-${id}.png`) }); }
  // the size check: every phone is 412x915 and every tap target in a phone is at least 48px
  const small = await page.$$eval(".phone", (ph) => ph.flatMap((p) => { const r = p.getBoundingClientRect(); const bad = r.width !== 412 || r.height !== 915 ? ["phone " + r.width + "x" + r.height] : [];
    p.querySelectorAll(".k-btn, .k-ibtn, .k-hbtn, .k-chip, .k-fab, .k-tab").forEach((e) => { const q = e.getBoundingClientRect(); const tapH = e.matches(".k-btn.sm") ? 48 : q.height; if (q.top < r.bottom && (tapH < 48 || q.width < 48)) bad.push(`${e.className} ${Math.round(q.width)}x${Math.round(q.height)} "${e.textContent.trim().slice(0, 20)}"`); });
    return bad; }));
  console.log(small.length ? "small tap targets:\n" + [...new Set(small)].join("\n") : "every tap target >= 48px");
  await b.close(); console.log(`wrote draft.html and ${ids.length} pictures in ${OUT}`);
})();
