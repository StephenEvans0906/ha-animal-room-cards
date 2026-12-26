// D4 shared helpers: the Siphon importer pipeline as the app runs it (readFile → analyze → questions → plan → build),
// the lists after the ops, and timing. REPO=<checkout> (default /root/w/dw4).
const path = require("path");
const REPO = process.env.REPO || "/root/w/r5wB";
const req = (p) => require(path.join(REPO, p));
const I = req("app/www/importer.js");
const FL = req("app/www/fishlogic.js");
const NOW = Date.UTC(2026, 11, 24, 18);
const enc = (s) => new TextEncoder().encode(s);
// apply ops to plain lists the way store.applyOps does (add / update / remove)
let uidN = 0;
function applyOps(lists, ops) {
  for (const op of ops) {
    const arr = lists[op.list] || (lists[op.list] = []);
    if (op.op === "add") arr.push({ uid: `u${++uidN}`, summary: op.summary, status: op.status || "needs_action", description: op.description });
    else if (op.op === "update") { const i = arr.findIndex((x) => x.uid === op.uid); if (i < 0) throw new Error("update: no " + op.uid); arr[i] = { ...arr[i], ...(op.description != null ? { description: op.description } : {}), ...(op.rename != null ? { summary: op.rename } : {}) }; }
    else if (op.op === "remove") { const i = arr.findIndex((x) => x.uid === op.uid); if (i >= 0) arr.splice(i, 1); }
  }
  return lists;
}
const keysOf = (lists) => { const k = new Set(); for (const it of lists.log || []) { try { const d = JSON.parse(it.description); if (d.importKey) k.add(d.importKey); (d.importParts || []).forEach((x) => k.add(x)); } catch (e) {} } return k; };
const tanksOf = (lists) => (lists.tanks || []).map((it) => { const d = JSON.parse(it.description); return { id: d.id, name: it.summary, volume: d.volume, volumeUnit: d.volumeUnit }; });
// one import, start to end. file: {name, text} | {name, bytes}; o: {answers, lists, tank, thin, map}
async function runImport(file, o = {}) {
  const t0 = Date.now();
  const lists = o.lists || { tanks: [], log: [], supplies: [], deleted: [] };
  const bytes = file.bytes || enc(file.text);
  const r = await I.readFile({ name: file.name, bytes });
  if (!r.ok) return { ok: false, stage: "read", error: r.error, ms: Date.now() - t0 };
  const parts = r.sheets.map((sheet) => { const an = I.analyze(sheet); return { sheet, an, mapping: o.mapping || an.mapping, delim: r.delim }; });
  const an = parts[0].an;
  const qs = I.questions(an, parts[0].mapping, o.answers || {}, { rows: parts[0].sheet.rows, fileName: file.name, tanks: tanksOf(lists), now: NOW });
  const answers = { tank: o.tank || "Reef 40", ...(o.answers || {}) }; for (const q of qs) if (q.id !== "tank" && answers[q.id] == null) answers[q.id] = q.value;
  if (o.thin) answers.thin = o.thin;
  // R5: pass each tank's earlier import labels as app.js does (app.js 2820-2827, D4 #3 fix: plan's ctx.labels)
  const labelsOf = (ls) => { const m = new Map(); for (const it of ls.log || []) { let d = {}; try { d = JSON.parse(it.description || "{}"); } catch (e) { d = {}; } if (d.importKey && typeof d.importTank === "string" && d.tankId) { if (!m.has(d.tankId)) m.set(d.tankId, new Set()); m.get(d.tankId).add(d.importTank); } } return m; };
  const p = await I.plan(parts, answers, { tanks: tanksOf(lists), keys: keysOf(lists), labels: labelsOf(lists), now: NOW });
  const map = o.map || {};
  const b = await I.build(lists, p, map, FL, { now: NOW });
  if (!b.ok) return { ok: false, stage: "build", error: b.error, an, qs, p, ms: Date.now() - t0 };
  applyOps(lists, b.ops);
  const log = b.ops.filter((x) => x.list === "log" && x.op === "add").map((x) => JSON.parse(x.description));
  const cmap = Object.fromEntries(an.cols.map((c, k) => [c.heading, parts[0].mapping[k] + (c.name ? `:${c.name}` : "")]));
  return { ok: true, r, an, qs, answers, p, b, log, lists, map: cmap, ms: Date.now() - t0 };
}
// a test's comparable form: date, time, its values (rounded)
const sig = (e) => `${e.date} ${e.time || "--:--"} ${Object.keys(e).filter((k) => /^p_/.test(k)).sort().map((k) => `${k.slice(2)}=${Math.round(e[k] * 100) / 100}`).join(",")}`;
async function timed(fn) { const t0 = process.hrtime.bigint(); let res, err; try { res = await fn(); } catch (e) { err = e; } return { ms: Number(process.hrtime.bigint() - t0) / 1e6, res, err }; }
module.exports = { REPO, req, I, FL, NOW, enc, applyOps, keysOf, tanksOf, runImport, sig, timed };
