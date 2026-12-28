// R9 part L: a Pet Sitter trip saved in an older date shape (R8 sitter.js dayOf, shared by all three apps): does Leaflitter's
// trip (isoroom awayNow), the tile, the popup row and Today agree? Files as an older build left them (sitter.json).
// Run: REPO=<checkout> node r9L-sitter-old.js → out/r9L-sitter-old.txt
const { app, tick, show, filesOf } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const txt = (el) => { if (!el) return ""; const c = el.cloneNode(true); c.querySelectorAll("style").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
const LISTS = { tanks: [{ summary: "Soon", d: { id: "t1", added: "2026-11-01", count: 30, last_care: "2026-12-20", protein: "2026-12-13", calcium: "2026-11-26" } }], log: [], supplies: [] };
(async () => {
  for (const [from, to] of [["2026-12-22", "2026-12-30"], ["12/22/2026", "12/30/2026"], ["Dec 22, 2026", "Dec 30, 2026"], ["2026-12-22", "Dec 99, 2026"], ["Dec 22", "Dec 30"]]) {
    const files = { ...filesOf(LISTS), "fishroom/sitter.json": JSON.stringify({ v: 1, away: true, from, to }) };
    const a = await app({ files }); await tick(200);
    await a.closeAll(); await a.tab("colonies");
    const tile = a.$$("[data-open]").map(txt)[0];
    await a.open("Soon"); const kv = a.$$(".modal .kv").find((x) => txt(x.children[0]).startsWith("Misted")); const big = txt(kv && kv.querySelector(".duebig")); await a.closeAll();
    await a.tab("today"); const today = [...a.sr().children].filter((x) => x.tagName !== "STYLE").map(txt).join(" ").slice(0, 160);
    say(`trip ${show(from)} to ${show(to)}: sitterLoad from/to ${show([a.A.sitterLoad().from, a.A.sitterLoad().to])} · awayNow ${show(a.w.IsoRoom.awayNow())} · tile ${show(tile)} · popup ${show(big)} · Today ${show(today)}`);
    a.dom.window.close();
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r9L-sitter-old.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
