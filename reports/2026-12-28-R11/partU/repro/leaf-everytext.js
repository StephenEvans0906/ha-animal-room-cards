// R7 part U (2): Leaflitter, a bin schedule saved as text the reader doesn't take ("2 weeks", "weekly", "monthly", "3 weeks",
// the shapes Siphon and Corkbark read): Edit Bin's box shows the text, while the Status rows, Today / reminders and the
// Pet Sitter Sheet use the default (or no schedule). Run: REPO=<checkout> node leaf-everytext.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wU");
const B = require(path.join(__dirname, "iso-kit.js"))(REPO);
const J = JSON.stringify, sq = (s) => String(s || "").replace(/\s+/g, " ").trim(), tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const bins = [
  { summary: "Spring", status: "completed", d: { id: "sp", species: "Springtails", kind: "springtail", count: 100, added: "2026-11-01", last_care: "2026-12-22", topup: "2026-12-01", every: { topup: "2 weeks" } } },
  { summary: "Texty", status: "completed", d: { id: "tx", species: "Porcellio scaber", kind: "isopod", count: 40, added: "2026-11-01", last_care: "2026-12-22", protein: "2026-12-01", calcium: "2026-12-20", every: { mist: "every other day", protein: "3 weeks", calcium: "weekly" } } },
];
(async () => {
  const files = { "fishroom/tanks.json": J(bins.map((b, i) => ({ uid: "b" + i, summary: b.summary, status: b.status, description: J(b.d) }))), "fishroom/log.json": "[]", "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" };
  const a = await B.boot({ files, freeColonies: 99 });
  const w = a.w, card = w.document.querySelector("isopod-room-card"), R = card.shadowRoot; await tick(200);
  console.log(`# Leaflitter: schedule text, Edit Bin box vs what the app uses; today ${w.ARC.todayStr()}; ${REPO}`);
  const ROW = { mist: "Misted + Fed", protein: "Protein", calcium: "Calcium", topup: "Litter / Substrate" };
  let diffs = 0;
  for (const b of bins) {
    R.querySelector(`[data-open="${b.summary}"]`).click(); await tick(100);
    const kv = [...R.querySelectorAll("#ov .kv")];
    const rows = {}; for (const k of Object.keys(ROW)) { const r = kv.find((x) => sq(x.children[0].textContent) === ROW[k]); if (r) rows[k] = sq(r.children[1].textContent); }
    card._state.editing = b.summary; card._render(); await tick(100);
    for (const k of Object.keys(b.d.every)) {
      const box = R.getElementById(`ev_${k}`), s = w.IsoSitter.sched(card._model().bins.find((x) => x.summary === b.summary), k);
      const used = w.IsopodLogic.schedEvery(b.d, k);
      const diff = box && box.value === b.d.every[k] && w.IsopodLogic.everyOf(b.d, k) == null; if (diff) diffs++;
      console.log(`${diff ? "DIFF" : "SAME"} ${b.summary} ${k}: Edit Bin box "${box && box.value}" (placeholder "${box && box.placeholder}") | the app uses ${used ? `every ${used}` : "no schedule"} | Status row "${rows[k] || "-"}" | sitter ${s ? `every ${s.every}` : "none"}`);
    }
    card._state.editing = null; card._state.open = null; card._render(); await tick(60);
  }
  console.log(`${diffs} DIFF rows`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
