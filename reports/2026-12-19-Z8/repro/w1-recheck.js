// Z8: two W1 word/look items the walks above don't reach: an archived tank's popup (W1 #22) and the Move picker
// after a row went to 0 (W1 #7). Run: REPO=<checkout> node w1-recheck.js (needs out/walk1-state.json) → out/w1-recheck.txt
const fs = require("fs"), path = require("path"); const L = require("./lib.js"); const { tick } = L;
(async () => {
  const out = []; const P = (s) => { out.push(s); console.log(s); };
  const h = await L.boot(JSON.parse(fs.readFileSync(path.join(__dirname, "../out/walk1-state.json"), "utf8")).files);
  const open = async (n) => { [...h.R().querySelectorAll("[data-open]")].find((b) => b.textContent.includes(n)).click(); await tick(80); };
  await open("QT 10"); h.$("movebtn").click(); await tick(80);
  P(`#7 Move picker on QT 10 (Harlequin Rasbora is at 0): ${[...h.R().querySelectorAll("#mv_what option")].map((o) => o.textContent).join(" | ")}`);
  h.$("mvcancel").click(); await tick(60);
  h.$("archbtn").click(); await tick(60); P(`#22 armed: "${h.$("archbtn") && h.$("archbtn").textContent}"`); await new Promise((r) => setTimeout(r, 600)); h.$("archbtn").click(); await tick(300);
  for (let i = 0; i < 3 && h.$("ov"); i++) { h.$("close").click(); await tick(40); }
  P(`main after archive: ${h.pageText().slice(0, 400)}`);
  const ar = [...h.R().querySelectorAll("[data-open]")].find((b) => /QT 10/.test(b.textContent));
  if (ar) { ar.click(); await tick(80); P(`#22 archived popup: ${h.modalText().slice(0, 600)}`); P(`  Log Something form shown: ${!!h.$("ev")} · "Tap 📊 Test" hint shown: ${/Tap 📊 Test/.test(h.modalText())}`); }
  else P("archived tank not listed on the main page (look for an Archived section)");
  fs.writeFileSync(path.join(__dirname, "..", "out", "w1-recheck.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
