// R11 part U (new, two readers on the new look): Leaflitter's kit main list row (isolayout.js kBin / kRowBin: the status
// dot and words) against the colony page's Due First rows, Today and _dueNow, for the same colonies. A colony whose
// Protein / Calcium / Top-Up is due TODAY (misting not due) gets which dot?
//   REPO=<checkout> node leaf-row-level.js   (output OUT/out/leaf-row-level.txt)
const path = require("path"), fs = require("fs");
const OUT = path.resolve(__dirname, ".."), REPO = path.resolve(process.env.REPO || "/root/w/r11wU");
const B = require("./iso-kit.js")(REPO);
const J = JSON.stringify, sq = (s) => String(s || "").replace(/\s+/g, " ").trim(), tick = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d, status) => ({ uid: `u-${d.id}`, summary: s, status, description: J({ updated: 1, v: 1, ...d }) });
// iso-boot's clock: Thu Dec 24 2026
const bins = [
  rec("Protein Today", { id: "p0", added: "2026-11-01", last_care: "2026-12-23", protein: "2026-12-10", calcium: "2026-12-21", every: { mist: 7, protein: 14, calcium: 30 }, count: 40 }, "completed"),
  rec("Protein Late", { id: "p1", added: "2026-11-01", last_care: "2026-12-23", protein: "2026-12-02", calcium: "2026-12-21", every: { mist: 7, protein: 14, calcium: 30 }, count: 40 }, "completed"),
  rec("Mist Due", { id: "m0", added: "2026-11-01", last_care: "2026-12-17", protein: "2026-12-20", calcium: "2026-12-21", every: { mist: 7, protein: 14, calcium: 30 }, count: 40 }, "needs_action"),
  rec("All Fine", { id: "f0", added: "2026-11-01", last_care: "2026-12-23", protein: "2026-12-20", calcium: "2026-12-21", every: { mist: 7, protein: 14, calcium: 30 }, count: 40 }, "completed"),
];
const out = []; const say = (s) => { out.push(s); console.log(s); };
(async () => {
  const a = await B.boot({ files: { "fishroom/tanks.json": J(bins), "fishroom/log.json": "[]", "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" }, freeColonies: 99 });
  await tick(200);
  const card = a.card, RT = card.shadowRoot, today = a.w.ARC.todayStr();
  say(`# Leaflitter on the new look (kit ${!!a.w.APPKIT}): main list row level vs the colony page's Due First rows; today ${today}; ${REPO}`);
  const sched = card.dueSchedule(3), now = card._dueNow(card._model().bins);
  const rows = {};
  for (const b of bins) {
    const r = RT.querySelector(`[data-open="${b.summary}"]`);
    const sub = r && [...r.querySelectorAll(".k-row-sub")].find((x) => x.querySelector(".k-dot")), dot = r && r.querySelector(".k-dot");
    rows[b.summary] = { words: sub ? sq(sub.textContent) : "(no row)", subCls: sub ? sub.className : "", dot: dot ? dot.className : "" };
  }
  let bad = 0;
  for (const b of bins) {
    const r = RT.querySelector(`[data-open="${b.summary}"]`); r.click(); await tick();
    const page = [...RT.querySelectorAll(".kv")].map((k) => { const big = k.querySelector(".duebig"); return big ? `${sq(k.children[0].textContent)}: ${sq(big.textContent)}${/neg/.test(big.className) ? " [red]" : /bad/.test(big.className) ? " [amber]" : ""}` : null; }).filter(Boolean);
    const todayItems = ((sched.find((d) => d.date === today) || {}).items || []).filter((x) => x.bin === b.summary).map((x) => x.kind);
    const pageLv = page.some((x) => /\[red\]/.test(x)) ? "late" : page.some((x) => /\[amber\]/.test(x)) ? "warn" : "ok";
    const rowLv = /\blate\b/.test(rows[b.summary].dot) ? "late" : /\bwarn\b/.test(rows[b.summary].dot) ? "warn" : /\bok\b/.test(rows[b.summary].dot) ? "ok" : "plain";
    const same = pageLv === rowLv || (pageLv === "ok" && rowLv === "plain");
    if (!same) bad++;
    say(`${same ? "SAME" : "DIFF"} ${b.summary}: main list "${rows[b.summary].words}" dot .${rows[b.summary].dot.replace(/\s+/g, ".")} (${rowLv}) | colony page ${page.join(" · ")} (${pageLv}) | Today ${J(todayItems)} | _dueNow ${J((now || []).filter ? now.filter((x) => (x.bin || x.summary || x) === b.summary).length : "-")}`);
    const x = RT.querySelector("#close, [data-kback], .k-back"); if (x) { x.click(); await tick(); } else { card._state.open = null; card._render(); await tick(); }
  }
  say(`${bad} DIFF rows`);
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "leaf-row-level.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
