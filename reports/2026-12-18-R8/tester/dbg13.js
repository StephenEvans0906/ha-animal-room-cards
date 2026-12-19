// replay one seed step by step, print oracle vs code for each row after each step (and entries of a row)
const { gen, play, shrink } = require("./run13.js");
const { Sim } = require("./lib13.js");
const seed = +process.argv[2], N = +(process.argv[3] || 300), upto = +(process.argv[4] || 1e9);
const acts0 = gen(seed, N); const acts = process.env.FULL ? acts0 : play(acts0) ? shrink(acts0) : acts0; const m = play(acts); const last = Math.min(m ? m.step : acts.length - 1, upto);
const s = new Sim(); s.setup(Date.UTC(2026, 10, 1, 15), acts[0].legacy);
for (let i = 1; i <= last; i++) { const r = s.act(acts[i]); const a = acts[i];
  console.log(i, JSON.stringify({ k: a.k, type: a.type, op: a.op, what: a.what, count: a.count, off: a.off, f: a.f, v: a.v, ref: a.ref, tank: a.tank }), r.done, r.res && (r.res.error || r.res.note || ""));
  for (const row of s.rows.filter((x) => x.alive)) console.log("   ", "AB"[row.ti], row.name, "oracle", s.textShown(row) ?? s.oracleRow(row), "code", JSON.stringify(s.codeRaw(row.ti, row.name)), row.off ? `off ${row.off} at ${row.at.date}` : "", "base", row.base);
  const bad = s.check(); if (bad.length) { console.log("BAD", JSON.stringify(bad)); break; } }
if (process.env.SHOW) { const t = s.tanks(); console.log(JSON.stringify(t.map((x) => x.livestock), null, 1)); for (const e of s.entries().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ts - b.ts))) console.log(e.id, e.date, e.ts, e.type, e.what, e.count, JSON.stringify(e.fx || null), e.row || ""); }
