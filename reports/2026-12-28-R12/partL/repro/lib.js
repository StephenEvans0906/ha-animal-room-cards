// D9 part L (Leaflitter) shared helpers: the app boot (REPO/test/iso-boot.js), a downstream health scan, and the junk list.
// Run any repro as: REPO=<checkout> node <this folder>/<file>.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wL";
const B = process.env.KIT ? require("./kitboot.js") : require(path.join(REPO, "test/iso-boot.js"));
const { tick } = B;

// the D9 junk list (step 1)
const JUNK = ["abc", "75g", "1,5", "½", "-5", "0", "999999999", "🐛", "   ", "12/26", "10\n20"];
const show = (v) => JSON.stringify(v);
const BAD = /\bNaN\b|\bundefined\b|\bInfinity\b|\[object Object\]|\bnull\b/;

const item = (k, x, i) => ({ uid: x.uid || `seed-${k}-${i}`, summary: x.summary, status: x.status || "needs_action", description: typeof x.description === "string" ? x.description : JSON.stringify(x.d || {}) });
// the phone files an older build left (Capacitor DATA folder, fishroom/<list>.json)
const filesOf = (lists) => Object.fromEntries(["tanks", "log", "supplies", "deleted"].map((k) => [`fishroom/${k}.json`, JSON.stringify((lists[k] || []).map((x, i) => item(k, x, i)))]));
async function app(opts = {}) {
  const a = await B.boot(opts);
  a.L = a.w.IsopodLogic; a.A = a.w.IsoApp;
  a.bin = (n) => a.bins().find((x) => x.name === n);
  a.logs = () => a.lists().log.map((x) => { let d = {}; try { d = JSON.parse(x.description || "{}"); } catch (e) { d = { _raw: x.description }; } return { summary: x.summary, d }; });
  a.toastNow = () => a.toast();
  a.closeAll = async () => { for (let i = 0; i < 4 && a.$("#close"); i++) await a.click("#close", 50); const sx = a.w.document.getElementById("sheetx"); if (sx) { sx.click(); await tick(40); } };
  a.open = async (name) => { await a.closeAll(); await a.tab("colonies"); const el = a.$$("[data-open]").find((x) => x.dataset.open === name); if (!el) throw new Error(`no tile for ${name}`); el.click(); await tick(100); };
  a.seed = async (lists) => { // replace the phone's lists (as an older build left them) and tell the card
    const st = a.A.store, next = {};
    for (const k of ["tanks", "log", "supplies", "deleted"]) next[k] = (lists[k] || []).map((x, i) => item(k, x, i));
    await st.restoreLists(next); a.A.local.notify(); await tick(120);
  };
  return a;
}

// everything downstream of the data, scanned for NaN / undefined / null / [object Object] and failures.
// → [problem strings]
async function health(a, { skipBackup = false, names = null } = {}) {
  const out = [];
  const scan = (where, text) => { const m = String(text).match(BAD); if (m) { const i = String(text).indexOf(m[0]); out.push(`${where}: "${String(text).slice(Math.max(0, i - 60), i + 40).replace(/\s+/g, " ")}"`); } };
  try {
    await a.closeAll();
    for (const t of ["colonies", "today", "log", "money", "more"]) { await a.tab(t); scan(`tab ${t}`, a.sr().textContent); }
    await a.tab("colonies");
    for (const b of a.bins()) {
      if (names && !names.includes(b.name)) continue;
      try { await a.open(b.name); scan(`popup ${b.name}`, (a.$(".modal") || a.sr()).textContent); await a.click("#editbtn", 80); scan(`edit ${b.name}`, [...a.$$(".modal input, .modal textarea")].map((x) => x.value).join(" | ")); } catch (e) { out.push(`popup ${b.name}: ${e.message}`); }
      await a.closeAll();
    }
  } catch (e) { out.push(`render: ${e.message}`); }
  try { const d = a.card.dueSchedule(14); scan("dueSchedule", JSON.stringify(d)); } catch (e) { out.push(`dueSchedule threw: ${e.message}`); }
  try { const p = a.A.remPlan(); scan("reminders", JSON.stringify(p)); } catch (e) { out.push(`remPlan threw: ${e.message}`); }
  try { const w = a.widget[a.widget.length - 1]; if (w) scan("widget", JSON.stringify(w)); } catch (e) { out.push(`widget: ${e.message}`); }
  for (const k of ["bins", "log", "money"]) { try { const x = a.card._exportData(k); scan(`csv ${k}`, x.text); } catch (e) { out.push(`csv ${k} threw: ${e.message}`); } }
  if (!skipBackup) {
    try {
      const doc = a.A.backupDoc();
      const r = a.A.readBackup(JSON.stringify(doc));
      if (!r.ok) out.push(`backup refused: ${r.error}`);
      else {
        const P = (x) => { try { return JSON.parse(x.description); } catch (e) { return null; } };
        for (const [k, n] of [["tanks", "tanks"], ["log", "log"], ["supplies", "supplies"]]) {
          const had = a.lists()[k].filter((x) => { const d = P(x); return !(d && d.sample); });
          const got = r.parsed.lists[n];
          if (got.length !== doc.lists[k === "tanks" ? "bins" : k].length) out.push(`backup ${k}: ${doc.lists[k === "tanks" ? "bins" : k].length} saved, ${got.length} read back (skipped: ${(r.parsed.skipped || []).join("; ")})`);
          const byId = new Map(got.map((x) => [String((P(x) || {}).id), x]));
          for (const x of had) {
            const d = P(x); if (!d) continue; const y = byId.get(String(d.id)); if (!y) continue;
            const e = P(y);
            for (const f of Object.keys(d)) if (JSON.stringify(d[f]) !== JSON.stringify(e[f])) out.push(`backup ${k} "${x.summary}": ${f} ${show(d[f])} → ${show(e[f])}`);
            if (y.summary !== x.summary) out.push(`backup ${k}: name ${show(x.summary)} → ${show(y.summary)}`);
          }
        }
      }
    } catch (e) { out.push(`backup threw: ${e.message}`); }
  }
  return out;
}

module.exports = { filesOf, item, B, REPO, JUNK, app, health, tick, show, BAD };
