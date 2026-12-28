// R7 part U (3): Due first, Leaflitter. The same bins (older shapes: schedules as text, dates as "12/20/2026" / "Dec 10, 2026",
// Added missing or unreadable, a misting with no date) read by every place that says whether a job is due:
//   popup  = the bin's Status row (the new Due first big line, dueFirst -> dueWordM -> dueOf .late)
//   tile   = the Colonies tile flag ("🍤 Protein Due" / "Overdue": dueOf .due)
//   now    = _dueNow (Tend All / header counts: dueOf .due)
//   sched  = dueSchedule (Today, reminders, widget: the day it is listed on)
//   sitter = the Pet Sitter Sheet (IsoSitter.sched .next)
// A row is SAME when all of them agree on whether it is due now. Run: REPO=<checkout> node leaf-duefirst.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wU");
const B = require(path.join(__dirname, "iso-kit.js"))(REPO);
const J = JSON.stringify, sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const bins = [
  { summary: "No Added", status: "completed", d: { id: "na", species: "Porcellio scaber", kind: "isopod", count: 30, last_care: "2026-12-22", every: { protein: 14, calcium: 30 } } },
  { summary: "Odd Added", status: "completed", d: { id: "oa", species: "Porcellio laevis", kind: "isopod", count: 30, added: "last spring", last_care: "2026-12-22", every: { protein: 14 } } },
  { summary: "Old Dates", status: "completed", d: { id: "od", species: "Armadillidium vulgare", kind: "isopod", count: 40, added: "2026-11-01", last_care: "12/20/2026", protein: "Dec 10, 2026", calcium: "2026/11/20", every: { mist: "every 3 days", protein: "10 days", calcium: "monthly" } } },
  { summary: "Spring", status: "completed", d: { id: "sp", species: "Springtails", kind: "springtail", count: 100, added: "Dec 7", topup: "12/10/2026", every: { topup: "2 weeks" } } },
  { summary: "Untended", status: "needs_action", d: { id: "un", species: "Cubaris murina", kind: "isopod", count: 12, added: "2026-12-01" } },
  { summary: "Tended No Date", status: "completed", d: { id: "tn", species: "Cubaris sp. Panda King", kind: "isopod", count: 12, added: "2026-12-01" } },
  { summary: "Junk Every", status: "completed", d: { id: "je", species: "Porcellionides pruinosus", kind: "isopod", count: 50, added: "2026-12-01", last_care: "2026-12-23", every: { protein: "0", calcium: -5, mist: "abc", topup: "6 weeks" } } },
  { summary: "Future Last", status: "completed", d: { id: "fl", species: "Armadillidium maculatum", kind: "isopod", count: 8, added: "2026-12-01", last_care: "2026-12-23", protein: "2027-01-05" } },
];
(async () => {
  const files = { "fishroom/tanks.json": J(bins.map((b, i) => ({ uid: "b" + i, summary: b.summary, status: b.status, description: J(b.d) }))), "fishroom/log.json": "[]", "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" };
  // STATE=<out/state-leaf-*.json>: an old phone's carried-over files instead
  if (process.env.STATE) { const st = JSON.parse(require("fs").readFileSync(process.env.STATE, "utf8")); for (const k of Object.keys(files)) delete files[k]; Object.assign(files, st.files); }
  const a = await B.boot({ files, freeColonies: 99 });
  const w = a.w, card = w.document.querySelector("isopod-room-card"), R = card.shadowRoot;
  await new Promise((r) => setTimeout(r, 200));
  const today = w.ARC.todayStr(), sched = card.dueSchedule(90), now = card._dueNow(card._model().bins);
  const WORD = { mist: "Misting", protein: "Protein", calcium: "Calcium", topup: "Top-Up" }, ROW = { mist: "Misted + Fed", protein: "Protein", calcium: "Calcium", topup: "Litter / Substrate" };
  const firstDue = (bin, word) => { for (const d of sched) if ((d.items || []).some((it) => it.bin === bin && it.kind === word)) return d.date; return "-"; };
  console.log(`# Leaflitter Due first: popup vs tile vs _dueNow vs dueSchedule vs Pet Sitter Sheet; today ${today}; ${REPO}`);
  let diffs = 0;
  for (const b of card._model().bins) {
    // the tile flags (Colonies list)
    const tile = R.querySelector(`[data-open="${b.summary}"]`);
    const flags = tile ? sq(tile.textContent) : "(no tile)";
    // the popup's Status rows
    tile && tile.click(); await new Promise((r) => setTimeout(r, 80));
    const kv = [...R.querySelectorAll("#ov .kv")];
    for (const k of Object.keys(WORD)) {
      const row = kv.find((x) => sq(x.children[0].textContent) === ROW[k]);
      if (!row) continue;
      const big = row.querySelector(".duebig"), small = big && big.nextElementSibling && big.nextElementSibling.nextElementSibling;
      const pop = big ? sq(big.textContent) : sq(row.children[1].textContent);
      const popDue = big ? /Overdue|Due Today/.test(pop) : /⏳/.test(pop);
      const s = w.IsoSitter.sched(b, k), sitDue = s ? s.next <= today : null;
      const sd = firstDue(b.summary, WORD[k]), schedDue = sd === today;
      const nowDue = now[k].includes(b.summary);
      const tileDue = k === "mist" ? null : new RegExp(`${WORD[k] === "Top-Up" ? "Top-Up" : WORD[k]} (Due|Overdue)`).test(flags);
      const vals = [popDue, nowDue, schedDue, ...(s ? [sitDue] : []), ...(tileDue == null ? [] : [tileDue])];
      // (R8: a row with no schedule now has a big line too, "Never Logged" or its last date, with "No Schedule" under it: AGENTS.md rule 10)
      const hasSched = !!big && !(small && /No Schedule/.test(small.textContent));
      const same = vals.every((v) => v === vals[0]) && (!!s === hasSched || !big);
      if (!same) diffs++;
      console.log(`${same ? "SAME" : "DIFF"} ${b.summary} ${k}: popup "${pop}"${small ? ` / "${sq(small.textContent)}"` : ""} [${big ? big.className.replace("duebig", "").trim() || "plain" : "-"}] | tile ${tileDue == null ? "-" : tileDue ? "Due" : "no flag"} | _dueNow ${nowDue} | dueSchedule ${sd} | sitter ${s ? `every ${s.every} next ${s.next}` : "none"}`);
    }
    const close = R.querySelector("#ov [data-close], #ov .x, [data-act='close']"); if (close) close.click(); else card._state && (card._state.open = null);
    card._render && card._render(); await new Promise((r) => setTimeout(r, 40));
  }
  console.log(`${diffs} DIFF rows`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
