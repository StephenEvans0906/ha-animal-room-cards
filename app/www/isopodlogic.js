// Isopod rules, one copy for the dashboard card and (later) the phone app: how a bin's count, dates, tended check and
// problem follow its log (IsoLogic), the count rule shared with Home Assistant's script.isopod_log (countParse), and isoLog,
// a JavaScript copy of what script.isopod_log does with one new entry (test258 keeps it in step with the script's results
// recorded on Home Assistant). Plain functions only: no DOM, no Home Assistant calls. Loaded before the isopod card in dist;
// `require("./isopodlogic.js")` in Node.
(function (root) {
"use strict";
const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
const DAY = 86400000;
const dnum = (s) => Date.parse(s + "T00:00:00Z");
const dstr = (n) => (typeof n === "number" && isFinite(n) ? new Date(n).toISOString().slice(0, 10) : null);
const addDays = (s, n) => (typeof s === "string" && s ? dstr(dnum(s) + n * DAY) : null);
const realDate = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && dstr(dnum(x)) === x;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const prettyShort = (s) => (realDate(s) ? `${MON[+s.slice(5, 7) - 1]} ${+s.slice(8, 10)}` : "");
// today: the dashboard's own rule when it is loaded (Phoenix, or the phone's clock in the app), else Phoenix (UTC-7)
const todayStr = () => (root && root.ARC && root.ARC.todayStr ? root.ARC.todayStr() : new Date(Date.now() - 7 * 3600000).toISOString().slice(0, 10));
// A colony count as typed: "40", "~40", "About 40", "1,500", "1.5k", "20-30" (→ 25), "25 to 34"; anything else ("lots") has no
// number. → {n: whole number or null, text: what was typed when it wasn't a plain number}. script.isopod_log reads counts the
// same way (keep the two in step).
const countParse = (v) => {
  if (typeof v === "number") return isFinite(v) ? { n: Math.max(0, Math.round(v)), text: "" } : { n: null, text: "" };
  const raw = String(v == null ? "" : v).trim();
  if (!raw) return { n: null, text: "" };
  const t = raw.toLowerCase().replace(/,/g, "").replace(/^(~|≈|about\s*|approx\.?\s*|\+)/, "").replace(/\+$/, "").trim();
  let n = null;
  if (/^\d+$/.test(t)) n = +t;
  else if (/^\d+(\.\d+)?k$/.test(t)) n = Math.round(parseFloat(t) * 1000);
  else { const m = t.match(/^(\d+)\s*(?:-|–|to)\s*(\d+)$/); if (m) n = Math.round((+m[1] + +m[2]) / 2); }
  return { n, text: n != null && /^[\d,]+$/.test(raw) ? "" : raw };
};
// a bin's count: the number (count) and, when it was typed as a range or text, that text (countNote)
const binCount = (d) => {
  const c = countParse(d && d.count), note = d && d.countNote != null ? String(d.countNote).trim() : "";
  return { n: c.n, text: note || c.text };
};
// "last_care" is YYYY-MM-DD or "Dec 10" (script.isopod_log, no year: this year, or last year when that would be in the future)
const careIso = (v) => {
  const t = String(v || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = t.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2})(?:,? (\d{4}))?$/);
  if (!m) return "";
  const mo = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m[1].toLowerCase());
  if (mo < 0) return "";
  const today = todayStr(), md = `${String(mo + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  const y = m[3] || (`${today.slice(0, 4)}-${md}` > today ? String(+today.slice(0, 4) - 1) : today.slice(0, 4));
  return `${y}-${md}`;
};
// ---------- the bin rules: what the log says a bin's dates, tended check, problem and count are ----------
// script.isopod_log does the same for each new entry (dates only move forward and are YYYY-MM-DD; a Misted & Fed checks the
// bin off only when dated this week; each entry keeps fx, the bin's values it replaced). The card uses these rules after a
// save, a delete, an Undo or an edit, so a backdated, deleted or edited entry leaves the bin as its log says.
const DATE_EV = { "Misted & Fed": "last_care", Protein: "protein", Calcium: "calcium", "Mancae Spotted": "mancae", "Litter / Substrate Top-Up": "topup" };
const PROB_EV = ["Mold / Mites", "Problem Cleared"];
const CNT_EV = ["Count Update", "Sold", "Traded", "Loss", "Bought", "Split", "Split In", "Arrived"];
// Split / Split In / Arrived move a count only when script.isopod_log counted them (fx has the count; older Splits were notes)
const fxCounted = (d) => !!d.fx && typeof d.fx === "object" && "count" in d.fx;
// a Bought adds to the bin's count only when script.isopod_log counted it (its fx has the count it replaced); older Bought
// entries never changed a count, and a new bin's starter culture is noCount
const buyCounts = (d) => d.event === "Bought" && !d.noCount && !!d.fx && typeof d.fx === "object" && "count" in d.fx;
// a Count Update dated before the bin was added says nothing about this bin: it stays in the log and the count is left alone
const preAdded = (d, added) => d.event === "Count Update" && String(d.date || "") < careIso(added);
const evSk = (d) => (isFinite(+d.sortKey) && +d.sortKey ? +d.sortKey : d.date ? dnum(d.date) : 0);
const subQty = (d) => { const t = String(d.qty ?? "").trim(); return /^\d+$/.test(t) ? +t : null; };
const IsoLogic = {
  // the bin's JSON entries, oldest first
  ents(items, name) {
    return (items || []).map((it) => ({ it, d: parse(it && it.description) })).filter((x) => x.d.type === "event" && x.d.species === name)
      .sort((a, b) => evSk(a.d) - evSk(b.d) || String(a.d.id || "").localeCompare(String(b.d.id || "")));
  },
  // one entry's effect on a count {n, text}: a Count Update sets it, a Sold / Traded / Loss takes from it (never below 0)
  step(c, d) {
    if (d.event === "Count Update") { if (String(d.qty ?? "").trim() === "") return c; const x = countParse(d.qty); return { n: x.n, text: x.text }; }
    if (["Sold", "Traded", "Loss"].includes(d.event)) { const q = subQty(d); return q == null || c.n == null ? c : { n: Math.max(0, c.n - q), text: "" }; }
    if (buyCounts(d) || (["Split In", "Arrived"].includes(d.event) && fxCounted(d))) { const q = subQty(d); return q == null ? c : { n: (c.n == null ? 0 : c.n) + q, text: "" }; }
    if (d.event === "Split" && fxCounted(d)) { const q = subQty(d); return q == null || c.n == null ? c : { n: Math.max(0, c.n - q), text: "" }; }
    return c;
  },
  // the count: the bin's baseline (countBase {n, text, at}: what the count was at that moment) and every entry after it, in date order
  recount(base, ents) { return ents.filter((x) => evSk(x.d) > base.at).reduce((c, x) => IsoLogic.step(c, x.d), { n: base.n, text: base.text || "" }); },
  // an entry dated at or before the baseline (old, or backdated) changes the baseline itself, unless a Count Update after it
  // and before the baseline already set the number (sign 1: added, -1: removed)
  adjust(base, d, ents, sign) {
    if (!CNT_EV.includes(d.event) || evSk(d) > base.at) return { base };
    const between = ents.filter((x) => x.d.id !== d.id && evSk(x.d) > evSk(d) && evSk(x.d) <= base.at);
    // (the bin's "Added" entry with a rough count is a count too: a Count Update dated before the bin was added is older news)
    if (between.some((x) => (x.d.event === "Count Update" || x.d.event === "Added") && String(x.d.qty ?? "").trim() !== "")) return { base, covered: true };
    if (d.event === "Count Update") {
      if (sign < 0) return { base, kept: true }; // the number before an old count isn't known: the count stays
      const c = between.reduce((acc, x) => IsoLogic.step(acc, x.d), IsoLogic.step({ n: null, text: "" }, d));
      return { base: { ...base, n: c.n, text: c.text } };
    }
    const q = subQty(d);
    if (["Split", "Split In", "Arrived"].includes(d.event) && !fxCounted(d)) return { base };
    // taking back the entry that gave an uncounted bin its first number: the bin is uncounted again (not 0)
    // (an arrival of 0 alive is saved with no How Many: it gave the bin its 0)
    if (sign < 0 && ["Bought", "Split In", "Arrived"].includes(d.event) && d.fx && "count" in d.fx && String(d.fx.count ?? "") === "" && (q != null || d.event === "Arrived") && (base.n || 0) - (q || 0) <= 0) return { base: { ...base, n: null, text: "" } };
    if (["Split In", "Arrived"].includes(d.event)) {
      if (q == null) return { base };
      return { base: { ...base, n: sign > 0 ? (base.n == null ? 0 : base.n) + q : Math.max(0, (base.n || 0) - q), text: "" } };
    }
    if (d.event === "Bought") {
      if (!buyCounts(d) || q == null) return { base };
      return { base: { ...base, n: sign > 0 ? (base.n == null ? 0 : base.n) + q : Math.max(0, (base.n || 0) - q), text: "" } };
    }
    if (q == null || base.n == null) return { base };
    return { base: { ...base, n: sign > 0 ? Math.max(0, base.n - q) : base.n + q, text: "" } };
  },
  // a deleted entry's later entries that recorded its values as "what they replaced" get its own fx instead, so deleting
  // an older entry and then a newer one gives back what was there before both. → [{it, d}] to save
  repairFx(r, ents) {
    if (!r || !r.fx) return [];
    const F = DATE_EV[r.event], prob = PROB_EV.includes(r.event), at = +r.fx.at || 0;
    const said = r.event === "Problem Cleared" ? "" : `${prettyShort(r.date) || r.date}${r.note ? `: ${r.note}` : ""}`;
    const out = [];
    for (const x of ents) {
      const f = x.d.fx; if (!f || !(+f.at > at) || x.d.id === r.id) continue;
      let nf = null;
      if (F && F in f && careIso(f[F]) === r.date && x.d.event === r.event) {
        nf = { ...f, [F]: r.fx[F] ?? "" };
        if (r.event === "Misted & Fed" && "status" in f && "status" in r.fx) nf.status = r.fx.status;
      } else if (prob && PROB_EV.includes(x.d.event) && "problem" in f && f.problem === said && "problem" in r.fx) nf = { ...f, problem: r.fx.problem };
      if (nf) out.push({ it: x.it, d: { ...x.d, fx: nf } });
    }
    return out;
  },
  // the bin after entries were removed and/or added (ents: the bin's entries as they are now). pre / t0: the bin before a new
  // entry was saved and when (the baseline for its count, the first time one is needed). → {next, status, kept}
  fix(binItem, ents, { removed = [], added = [], pre = null, t0 = Date.now() } = {}) {
    const b = parse(binItem.description), next = { ...b };
    let status = binItem.status, kept = false;
    const all = [...removed, ...added];
    for (const [ev, F] of Object.entries(DATE_EV)) {
      if (!all.some((x) => x.event === ev)) continue;
      const cur = careIso(b[F]);
      let v = cur;
      const rem = removed.filter((r) => r.event === ev);
      // the bin's date came from a removed entry: the newest of what it replaced and the entries left
      if (rem.some((r) => r.date === cur)) {
        const prev = rem.map((r) => careIso(r.fx && r.fx[F])).filter(Boolean);
        const left = ents.filter((x) => x.d.event === ev && realDate(x.d.date)).map((x) => x.d.date);
        v = [...prev, ...left].sort().pop() || "";
      }
      added.filter((a) => a.event === ev && realDate(a.date)).forEach((a) => { if (a.date > v) v = a.date; });
      if (v !== cur) { if (v) next[F] = v; else delete next[F]; }
    }
    const wk = weekStartOf(todayStr());
    if (!b.archived && all.some((x) => x.event === "Misted & Fed" && x.date >= wk)) {
      const done = ents.some((x) => x.d.event === "Misted & Fed" && x.d.date >= wk && x.d.date <= todayStr())
        || removed.some((r) => r.event === "Misted & Fed" && r.fx && r.fx.status === "completed" && +r.fx.at >= dnum(wk) + 7 * 3600000);
      status = done ? "completed" : "needs_action";
    }
    if (all.some((x) => PROB_EV.includes(x.event))) {
      const probs = ents.filter((x) => PROB_EV.includes(x.d.event)), latest = probs.length ? probs[probs.length - 1].d : null;
      const remLast = removed.filter((r) => PROB_EV.includes(r.event)).sort((x, y) => evSk(y) - evSk(x))[0];
      const said = (d) => (d.event === "Problem Cleared" ? "" : `${prettyShort(d.date) || d.date}${d.note ? `: ${d.note}` : ""}`);
      // (an edited entry is in both lists: its new text counts)
      if (latest && (!remLast || evSk(latest) > evSk(remLast) || latest.id === remLast.id)) next.problem = said(latest);
      // the newest one went: an older problem entry left says it (its text as it is now, after an edit); none left: what it replaced
      else if (latest && remLast) next.problem = said(latest);
      else if (remLast && remLast.fx && "problem" in remLast.fx) next.problem = remLast.fx.problem;
    }
    const counts = (d) => CNT_EV.includes(d.event) && !preAdded(d, b.added);
    if (all.some(counts)) {
      ents = ents.filter((x) => !preAdded(x.d, b.added)); removed = removed.filter(counts); added = added.filter(counts);
      const cb = b.countBase;
      let base = cb && typeof cb === "object" && isFinite(+cb.at) ? { n: cb.n == null ? null : +cb.n, text: cb.text || "", at: +cb.at, seen: Array.isArray(cb.seen) ? cb.seen.slice(-50) : [] } : null;
      if (!base) { const c = binCount(pre || b); base = { n: c.n, text: c.n == null ? c.text : "", at: (pre ? t0 : Date.now()) - 1, seen: [] }; }
      // in the baseline: an entry dated before it that was logged before it, or one already put into it (seen)
      const inBase = (d) => base.seen.includes(d.id) || !(d.fx && +d.fx.at > base.at);
      const addedIds = new Set(added.map((a) => a.id));
      for (const r of removed) {
        if (evSk(r) <= base.at && !inBase(r)) continue; // never put into the baseline: nothing to take out
        const x = IsoLogic.adjust(base, r, ents, -1); base = x.base;
        if (x.kept && !addedIds.has(r.id)) kept = true;
        base = { ...base, seen: base.seen.filter((id) => id !== r.id) };
      }
      // entries dated before the baseline but logged after it (backdated, here or by voice) go into it once
      const late = ents.map((x) => x.d).filter((d) => CNT_EV.includes(d.event) && evSk(d) <= base.at && !inBase(d) && !addedIds.has(d.id));
      for (const a of [...added, ...late]) {
        if (evSk(a) > base.at) continue;
        base = { ...IsoLogic.adjust(base, a, ents, 1).base, seen: [...base.seen, a.id].filter(Boolean).slice(-50) };
      }
      const c = IsoLogic.recount(base, ents);
      next.countBase = base;
      if (c.n != null) { next.count = c.n; if (c.text && c.text !== String(c.n)) next.countNote = c.text; else delete next.countNote; }
      else if (c.text) { next.count = c.text; next.countNote = c.text; }
      else { delete next.count; delete next.countNote; } // no count any more (its only Count Update was taken back)
    }
    if (!next.id) next.id = binId(binItem.summary);
    return { next, status, kept };
  },
};
const weekStartOf = (t) => addDays(t, -((new Date(dnum(t)).getUTCDay() + 6) % 7));
// a bin's own id (names are still how the log points at a bin; the id stays when a bin is renamed)
const binId = (name) => `bin-${Date.now().toString(36)}-${String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30)}`;

// ---------- isoLog: what script.isopod_log does with one entry ----------
// Home Assistant stores a rendered value as its native type: "5" → 5, "1.50" → 1.5, "20-30" stays text
const native = (v) => { const t = String(v); return /^-?(0|[1-9]\d*)(\.\d+)?$/.test(t) ? +t : t; };
// bin: {description, status} (or null for a General purchase / sale), input: the script's fields, opts {now (ms), today, tz}
// → {ok, entry, summary, next (the bin's JSON after), status} or {ok:false, error}
const isoLog = (bin, input, opts = {}) => {
  const now = opts.now != null ? opts.now : Date.now(), today = opts.today || todayStr();
  const tr = (v) => (v == null ? "" : String(v).trim());
  // the script's variables are typed by Home Assistant ("12.50" → 12.5, "5" → 5) and a 0 counts as empty in its `if`s
  const typed = (v) => { const x = native(v); return x === 0 ? "" : String(x); };
  const sp = tr(input.species), ev = String(input.event || ""), n = tr(input.note), p = typed(tr(input.price).replace("$", "")), q = tr(input.quantity);
  const w = tr(input.what), c = tr(input.cat), by = tr(input.buyer), pl = tr(input.platform), fe = tr(input.fee).replace("$", ""), se = tr(input.seller);
  const nc = [true, "true", "on", 1, "1"].includes(input.no_count), pr = tr(input.pair), od = tr(input.order).toLowerCase();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(input.date || "")) ? input.date : today;
  if ((sp && !bin) || (!sp && !["Bought", "Sold", "Traded"].includes(ev))) return { ok: false, error: sp ? `No bin named ${sp}` : `Pick a bin for ${ev}` };
  // the time of day where it was logged (opts.tz: minutes ahead of UTC; Phoenix, the scripts' zone, when not given), on
  // the entry's day: the phone app gives its own, so a day's entries keep their order wherever the phone is
  const tz = Number.isFinite(opts.tz) ? opts.tz : -420;
  const sortKey = Date.parse(`${d}T00:00:00Z`) - tz * 60000 + ((((now + tz * 60000) % DAY) + DAY) % DAY), id = `ha-${now}`;
  const said = prettyShort(d);
  const summary = `${said} · ${sp || "General"} · ${ev}${q && native(q) !== 0 ? ` ${native(q)}` : ""}${p ? ` · $${p}` : ""}${[w, by ? `→ ${by}` : "", n].filter(Boolean).map((x) => ` · ${x}`).join("")}`;
  const e = { type: "event", id, date: d, sortKey, species: sp, event: ev };
  if (q && native(q) !== 0) e.qty = native(q); if (p) e.price = native(p); if (w) e.what = w; if (c) e.cat = c; if (by) e.buyer = by; if (n) e.note = n;
  if (pl) e.platform = pl; if (fe) e.fee = native(fe); if (se) e.seller = se; if (nc && ev === "Bought") e.noCount = true;
  if (pr) e.pair = pr; if (["open", "arrived", "cancelled"].includes(od)) e.order = od;
  const stamp = () => { e.updated = now; e.v = 1; };
  if (!bin) { stamp(); return { ok: true, entry: e, summary, next: null, status: null }; }
  const old = parse(bin.description), next = { ...old };
  const buy = ev === "Bought" && /^\d+$/.test(q) && ["", "Isopods"].includes(c) && !nc && od !== "open";
  const have = countParse(old.count ?? "").n, nq = countParse(q).n;
  const f = { bin: sp, at: now };
  if (ev === "Misted & Fed") Object.assign(f, { last_care: old.last_care ?? "", status: bin.status });
  else if (ev === "Protein") f.protein = old.protein ?? ""; else if (ev === "Calcium") f.calcium = old.calcium ?? "";
  else if (ev === "Mancae Spotted") f.mancae = old.mancae ?? ""; else if (ev === "Litter / Substrate Top-Up") f.topup = old.topup ?? "";
  else if (PROB_EV.includes(ev)) f.problem = old.problem ?? "";
  else if (["Count Update", "Sold", "Traded", "Loss", "Split", "Split In", "Arrived"].includes(ev) || buy) Object.assign(f, { count: old.count ?? "", countNote: old.countNote ?? "" });
  e.fx = f; stamp();
  const bare = () => { const o = { ...next }; delete o.countNote; return o; };
  let out = next;
  const fwd = (k) => { if (d > (careIso(old[k]) || "")) out = { ...out, [k]: d }; };
  if (ev === "Misted & Fed") fwd("last_care"); else if (ev === "Protein") fwd("protein"); else if (ev === "Calcium") fwd("calcium");
  else if (ev === "Count Update" && q !== "" && !preAdded({ event: ev, date: d }, old.added)) { out = nq != null ? { ...bare(), count: nq, ...(/^[\d,]+$/.test(q) ? {} : { countNote: q }) } : { ...bare(), count: q, countNote: q }; }
  else if (["Sold", "Traded", "Loss"].includes(ev) && /^\d+$/.test(q) && have != null) out = { ...bare(), count: Math.max(0, have - +q) };
  else if (buy) out = { ...bare(), count: (have != null ? have : 0) + +q };
  else if (["Split In", "Arrived"].includes(ev) && /^\d+$/.test(q)) out = { ...bare(), count: (have != null ? have : 0) + +q };
  else if (ev === "Split" && /^\d+$/.test(q) && have != null) out = { ...bare(), count: Math.max(0, have - +q) };
  else if (ev === "Mancae Spotted") fwd("mancae");
  else if (ev === "Litter / Substrate Top-Up") fwd("topup");
  else if (ev === "Mold / Mites") out = { ...out, problem: `${said}${n ? `: ${n}` : ""}` };
  else if (ev === "Problem Cleared") out = { ...out, problem: "" };
  const status = ev === "Misted & Fed" && d >= weekStartOf(today) ? "completed" : bin.status;
  // a bin it changed is stamped too
  if (JSON.stringify(out) !== JSON.stringify(old)) out = { ...out, updated: now, v: out.v || 1 };
  return { ok: true, entry: e, summary, next: out, status };
};

const api = { countParse, binCount, careIso, IsoLogic, DATE_EV, PROB_EV, CNT_EV, weekStartOf, binId, isoLog, evSk };
if (typeof module !== "undefined" && module.exports) module.exports = api;
if (root) root.IsopodLogic = api;
})(typeof window !== "undefined" ? window : null);
