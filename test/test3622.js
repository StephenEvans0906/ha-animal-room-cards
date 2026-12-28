// R11 blocker 5 (part L 3) and finding 11 (part U): with the kit, the main list's rows and Photo Cards say every flag the
// R10 tile said: a colony's problem ("Grain Mites"), mancae, quarantine, an open order, springtails, and Protein / Calcium /
// Top-Up due. The dot follows them: red for a problem or anything overdue, amber for what's due today (the colony page's
// "Due Today", which the row now says too), green when nothing is.
const { app, tick, check, done } = require("./iso-kit.js");
const bins = () => [
  { summary: "Dairy Cow", status: "completed", d: { id: "b1", added: "2026-12-01", count: 40, last_care: "2026-12-23", protein: "2026-12-20", problem: "Grain Mites: on the lid", care: { looks: "Easy" } } },
  { summary: "Rubber Ducky", status: "completed", d: { id: "b2", added: "2026-12-01", count: 12, last_care: "2026-12-23", protein: "2026-12-20", mancae: "2026-12-20", care: { looks: "Hard" } } },
  { summary: "Zebra", status: "completed", d: { id: "b3", added: "2026-12-01", count: 30, last_care: "2026-12-23", protein: "2026-12-01", care: { looks: "Easy" } } },
  { summary: "Magic Potion", status: "completed", d: { id: "b4", added: "2026-12-01", count: 30, last_care: "2026-12-23", protein: "2026-12-23", care: { looks: "Easy" } } },
];
(async () => {
  for (const view of ["list", "tiles"]) {
    const a = await app({ freeColonies: 99, ls: { "isopod/view": view } });
    await a.seed({ tanks: bins() });
    await a.closeAll(); await a.tab("colonies"); await tick(80);
    const sel = view === "list" ? ".k-krow" : ".k-pcard";
    const row = (n) => a.$$(sel).find((r) => (r.querySelector("[data-open]") || r).dataset.open === n);
    const sub = (n) => { const r = row(n); const s = r && r.querySelector(".k-row-sub"); return s ? s.textContent : "(no row)"; };
    const dot = (n) => { const r = row(n); const d = r && r.querySelector(".k-dot"); return d ? [...d.classList].filter((c) => c !== "k-dot").join() : "(no dot)"; };
    const V = view === "list" ? "List" : "Photo Cards";
    check(/Grain Mites/.test(sub("Dairy Cow")) && dot("Dairy Cow") === "late", `${V}: a problem is named, red dot: "${sub("Dairy Cow")}" ${dot("Dairy Cow")}`);
    check(/Mancae Dec 20/.test(sub("Rubber Ducky")) && dot("Rubber Ducky") === "ok", `${V}: mancae is shown: "${sub("Rubber Ducky")}" ${dot("Rubber Ducky")}`);
    check(/Protein Overdue/.test(sub("Zebra")) && dot("Zebra") === "late", `${V}: protein overdue, red: "${sub("Zebra")}" ${dot("Zebra")}`);
    check(/^Tended$/.test(sub("Magic Potion")) && dot("Magic Potion") === "ok", `${V}: nothing due, green: "${sub("Magic Potion")}" ${dot("Magic Potion")}`);
    await a.closeAll();
  }
  // Protein due today (every 14 days from Dec 10: Dec 24): amber "Due Today" in the row, as on the page
  const a = await app({ freeColonies: 99 });
  await a.seed({ tanks: [{ summary: "Dairy Cow", status: "completed", d: { id: "b1", added: "2026-12-01", count: 40, last_care: "2026-12-23", protein: "2026-12-10" } }] });
  await a.closeAll(); await a.tab("colonies"); await tick(80);
  const r = a.$$(".k-krow")[0], s = r.querySelector(".k-row-sub").textContent, d = r.querySelector(".k-dot").className;
  check(/Protein Due Today/.test(s) && /\bwarn\b/.test(d), `protein due today: "${s}" · ${d}`);
  await a.open("Dairy Cow");
  check(/Due Today/.test(a.sr().textContent), "and the colony page says Due Today too");
  done("test3622");
})();
