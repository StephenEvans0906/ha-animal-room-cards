// Step 4 of J: every row and every livestock entry of the old data set, through the NEW rules (pure fishlogic, nothing
// saved): the first touch of each row (Added 1, Loss 1, a Count of the same number, Edit Tank with nothing changed),
// and for each old livestock entry: Delete (new vs old rules), Edit Entry count +1, Edit Entry date +1 day.
// Run: node sweep.js   (needs out/ from build-old.js)
const L = require("./lib.js");
const { OUT, J, P, req, numbers, diffNumbers } = L;
const fs = require("fs"), path = require("path");
const NFL = req(L.NEW, "app/www/fishlogic.js"), OFL = req(L.OLD, "app/www/fishlogic.js");
const files = P(fs.readFileSync(path.join(OUT, "old-phone-files.json"), "utf8"));
const lists = { tanks: P(files["tanks.json"]), log: P(files["log.json"]), supplies: P(files["supplies.json"]), deleted: P(files["deleted.json"]) };
const apply = (ls, ops) => { const c = { tanks: ls.tanks.slice(), log: ls.log.slice(), supplies: ls.supplies, deleted: ls.deleted.slice() }; L.applyOps(c, ops, "s"); return c; };
const now = Date.now(), base = numbers(lists);
const out = { firstTouch: [], editTankNoop: null, deletes: { total: 0, sameAsOld: 0, differ: [], refused: [] }, editCount: { total: 0, ok: 0, refused: {} , moved: [] }, editDate: { total: 0, ok: 0, refused: {} } };

// first touch of each row
for (const it of lists.tanks) {
  const t = P(it.description);
  for (const row of t.livestock || []) {
    const was = row.count, key = `${it.summary} / ${row.name}`;
    const tryIt = (args, want) => { const r = NFL.fishLog(lists, { tank: t.id, what: row.name, ...args }, { now }); if (!r.result.ok) return `${args.type}: refused (${r.result.error})`; const n = numbers(apply(lists, r.ops)); const moved = diffNumbers(base, n); const exp = want(was); return J(n[key]) === J(exp) && moved.length <= 1 ? null : `${args.type} ${args.count}: expected ${J(exp)}, got ${J(n[key])}; moved ${J(moved)}${r.result.note ? " note: " + r.result.note : ""}`; };
    const probs = [tryIt({ type: "added", count: 1 }, (w) => (typeof w === "number" ? w + 1 : typeof w === "string" && w.trim() !== "" && !Number.isFinite(Number(w)) ? w : 1)) /* R5: text ("lots") stays text until a Count (AGENTS.md) */,
      typeof was === "number" && was > 0 ? tryIt({ type: "loss", count: 1 }, (w) => w - 1) : null,
      typeof was === "number" ? tryIt({ type: "count", count: was }, (w) => w) : null].filter(Boolean);
    if (probs.length) out.firstTouch.push({ row: key, was, probs });
  }
  // Edit Tank with nothing changed (the form sends every row back as it is)
  const r = NFL.fishTankUpdate(lists, { tank: t.id, changes: { livestock: (t.livestock || []).map((x) => ({ ...x })) } }, { now });
  const m = diffNumbers(base, numbers(apply(lists, r.ops)));
  if (m.length) (out.editTankNoop = out.editTankNoop || []).push(...m);
}
// every old livestock entry
const LIVE = ["added", "birth", "loss", "sale", "count"];
for (const it of lists.log) {
  const e = P(it.description);
  if (!LIVE.includes(e.type) || !e.tankId) continue;
  // delete: new vs old rules
  out.deletes.total++;
  const rn = NFL.fishLogRemove(lists, { id: e.id }, { now }), ro = OFL.fishLogRemove(lists, { id: e.id }, { now });
  if (!rn.result.ok) out.deletes.refused.push(`${it.summary}: ${rn.result.error}`);
  else {
    const nn = numbers(apply(lists, rn.ops)), no = numbers(apply(lists, ro.ops));
    const dn = diffNumbers(base, nn), dold = diffNumbers(base, no);
    if (J(dn) === J(dold)) out.deletes.sameAsOld++;
    else out.deletes.differ.push({ entry: `${it.summary}${e.fx ? "" : " (no fx)"}${e.source === "ha" ? " (voice)" : ""}`, newRules: dn, oldRules: dold, oldKept: ro.result.kept || null });
  }
  // Edit Entry: count + 1
  if (typeof e.count === "number") {
    out.editCount.total++;
    const r = NFL.fishEdit(lists, { id: e.id, changes: { count: e.count + 1 } }, { now });
    if (!r.result.ok) { const k = r.result.error.replace(/^No (.+) In (.+)$/, "No <what> In <tank>").replace(/^Only \d+ .+ On .+$/, "Only N <row> On <date>"); (out.editCount.refused[k] = out.editCount.refused[k] || []).push(`${it.summary}${e.source === "ha" ? " (voice)" : ""}`); }
    else { out.editCount.ok++; const m = diffNumbers(base, numbers(apply(lists, r.ops))); if (m.length > 1) out.editCount.moved.push({ entry: it.summary, moved: m }); }
  }
  // Edit Entry: date + 1 day (only the date)
  out.editDate.total++;
  const nd = new Date(Date.parse(e.date) + 864e5).toISOString().slice(0, 10);
  if (nd <= new Date(now).toISOString().slice(0, 10)) {
    const r = NFL.fishEdit(lists, { id: e.id, changes: { date: nd } }, { now });
    if (!r.result.ok) { const k = r.result.error.replace(/^No (.+) In (.+)$/, "No <what> In <tank>").replace(/^Only \d+ .+ On .+$/, "Only N <row> On <date>"); (out.editDate.refused[k] = out.editDate.refused[k] || []).push(`${it.summary}${e.source === "ha" ? " (voice)" : ""}`); }
    else out.editDate.ok++;
  }
}
// summarise
const sumRef = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { n: v.length, examples: v.slice(0, 6) }]));
console.log(J({ rows: Object.keys(base).length, firstTouch: out.firstTouch, editTankNoop: out.editTankNoop,
  deletes: { total: out.deletes.total, sameAsOld: out.deletes.sameAsOld, refused: out.deletes.refused, differCount: out.deletes.differ.length, differ: out.deletes.differ },
  editCount: { total: out.editCount.total, ok: out.editCount.ok, refused: sumRef(out.editCount.refused), movedOtherRows: out.editCount.moved },
  editDate: { total: out.editDate.total, ok: out.editDate.ok, refused: sumRef(out.editDate.refused) } }, null, 1));
