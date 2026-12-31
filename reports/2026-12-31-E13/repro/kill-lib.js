// E13: "the app is killed mid-save", for any of the three apps. An action is run once to count its writes; then, for every
// write k, from the same files: writes before k land, write k either never lands ("stop") or lands cut in half ("torn"),
// and nothing after it lands (the app is gone). Then a cold start from those files. Each run is classed by what the app holds
// after the cold start: BEFORE (as if the action never happened), AFTER (all of it), or MIXED (part of it: the bug class).
// Also kept: what the app said at the cold start.
const clone = (o) => JSON.parse(JSON.stringify(o));
// state: a list of "list|summary|description" strings per list, sorted (uids differ per run and are left out)
// (times and ids made from the clock differ between runs: written as T)
const untime = (s) => String(s).replace(/1[78]\d{11}/g, "T").replace(/\b(local|app|ha|r)-[a-z0-9-]{6,}/gi, "$1-ID");
const canon = (lists, skip = []) => { const o = {}; for (const [k, arr] of Object.entries(lists)) { if (skip.includes(k)) continue; o[k] = (arr || []).map((x) => untime(`${x.summary}|${x.description}|${x.status || ""}`)).sort(); } return JSON.stringify(o); };
async function killMatrix({ label, phone0, open, act, state, said, filter = () => true, modes = ["stop", "torn"], say = console.log }) {
  // phone0: {files, ls} before the action. open(phone) → handle (booted app). act(h) runs the action. state(h) → canon string.
  // said(h) → what the app says at start.
  const cold = async (phone) => { const h = await open(phone); const s = await state(h); const m = await said(h); if (h.close) await h.close(); return { s, m }; };
  const p1 = { files: clone(phone0.files), ls: clone(phone0.ls || {}) };
  const h1 = await open(p1); const writes = [];
  p1.onWrite = (p, d) => { if (filter(p)) writes.push(p); };
  let r1; try { r1 = await act(h1); } catch (e) { r1 = "threw " + e.message; }
  await new Promise((r) => setTimeout(r, 300));
  p1.onWrite = null; if (h1.close) await h1.close();
  const B = await cold({ files: clone(phone0.files), ls: clone(phone0.ls || {}) });
  const A = await cold({ files: clone(p1.files), ls: clone(p1.ls || {}) });
  say(`\n== ${label}: ${writes.length} writes (${[...new Set(writes)].map((p) => p.replace(/^[a-z]+\//, "")).join(", ")}) · result "${String(r1).slice(0, 100)}" · before≠after ${B.s !== A.s}`);
  const out = { label, writes, rows: [] };
  for (let k = 0; k < writes.length; k++) for (const mode of modes) {
    const p = { files: clone(phone0.files), ls: clone(phone0.ls || {}) };
    const h = await open(p); let n = 0, dead = false;
    p.onWrite = (path, data) => {
      if (!filter(path)) { if (dead) throw new Error("killed"); return; }
      if (dead) throw new Error("killed");
      if (n++ === k) { dead = true; if (mode === "torn" && typeof data === "string") { p.files[path] = data.slice(0, Math.floor(data.length / 2)); } throw new Error("killed"); }
    };
    // localStorage writes after the kill must not land either
    const lsSet = h.w && h.w.localStorage ? h.w.Storage.prototype.setItem : null;
    if (lsSet) h.w.Storage.prototype.setItem = function (k2, v) { if (dead) throw new Error("killed"); return lsSet.call(this, k2, v); };
    try { await act(h); } catch (e) { /* the app is gone */ }
    await new Promise((r) => setTimeout(r, 250));
    if (lsSet) h.w.Storage.prototype.setItem = lsSet;
    p.onWrite = null;
    // what the phone keeps: files as they are, localStorage as it was at the kill
    if (h.close) await h.close();
    const C = await cold({ files: p.files, ls: p.ls });
    const cls = C.s === A.s ? "AFTER" : C.s === B.s ? "BEFORE" : "MIXED";
    out.rows.push({ k, mode, path: writes[k], cls, said: C.m });
    say(`  write ${k + 1} (${writes[k].replace(/^[a-z]+\//, "")}) ${mode}: ${cls}${C.m ? ` · says "${String(C.m).slice(0, 160)}"` : ""}${cls === "MIXED" ? `\n      got ${C.s.slice(0, 400)}\n      before ${B.s.slice(0, 200)}\n      after ${A.s.slice(0, 200)}` : ""}`);
  }
  return out;
}
module.exports = { killMatrix, canon, clone, untime };
