// R11 part C: a step recorder for walking Corkbark flows in jsdom. Each step prints one line:
//   [scenario] label → toast(s) | sheet error | sheet open | thrown | the stored records it changed
// so the same walk on two builds can be diffed (data and toasts in one file, how each tap was made in another).
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const { sleep, diff } = L;
// the lists plus the settings (cultures, sitter, away live there) as one pseudo-list
const snap = (T) => ({ ...L.snap(T), settings: Object.entries(JSON.parse(JSON.stringify(T.R.db.settings || {}))).map(([k, v]) => ({ uid: "settings." + k, summary: k, description: JSON.stringify(v && typeof v === "object" && !Array.isArray(v) ? v : { value: v }) })) });
const SKIP = new Set(["updated", "ts", "v", "sortKey"]);
const short = (v) => { const s = typeof v === "string" ? v : JSON.stringify(v); return s == null ? String(s) : s.length > 70 ? s.slice(0, 67) + "…" : s; };
function delta(a, b) {
  return diff(a, b).map((x) => {
    const mark = !x.before ? "+" : !x.after ? "-" : "~";
    const src = x.after || x.before;
    let keys;
    if (mark === "~") keys = [...new Set(Object.keys(x.before).concat(Object.keys(x.after)))].filter((k) => !SKIP.has(k) && JSON.stringify(x.before[k]) !== JSON.stringify(x.after[k])).map((k) => `${k}=${short(x.after[k])}`);
    else keys = Object.keys(src).filter((k) => !SKIP.has(k) && !/^(id|uid|source)$/.test(k)).map((k) => `${k}=${short(src[k])}`);
    return `${x.list}${mark}${x.summary ? "(" + short(x.summary) + ")" : ""}{${keys.join(", ")}}`;
  });
}
function walker(T, name, out, how) {
  let scen = "";
  const $ = T.$;
  const sel = (a, data = {}) => `[data-act="${a}"]` + Object.entries(data).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}="${v}"]`).join("");
  // tap a data-act: the real button on screen when there is one (in the sheet first), else a synthetic one (noted in how)
  async function tap(a, data = {}, ms = 60) {
    const s = sel(a, data);
    const el = T.w.document.querySelector("#sheethost " + s) || T.w.document.querySelector("#app " + s) || T.w.document.querySelector(s);
    if (el && !el.disabled) { el.click(); how.push(`[${name}/${scen}] ${s}: real`); }
    else { how.push(`[${name}/${scen}] ${s}: ${el ? "DISABLED" : "NOT ON SCREEN"} (synthetic tap)`); await L.act(T, a, data, 0); }
    await sleep(ms);
  }
  const fill = (id, v) => { const el = T.w.document.getElementById(id); if (!el) { how.push(`[${name}/${scen}] #${id}: NO FIELD`); return false; } el.value = v; el.dispatchEvent(new T.w.Event("input", { bubbles: true })); el.dispatchEvent(new T.w.Event("change", { bubbles: true })); return true; };
  async function step(label, fn) {
    const tm = T.w.document.getElementById("toastmsg"); if (tm) tm.textContent = ""; // (so a toast with the same words as the last one is still seen)
    T.toasts.push("\u0001"); await sleep(0); // (a marker: the lib drops a toast with the same words as the last one seen)
    const before = snap(T), nt = T.toasts.length, ne = T.errors.length;
    let thrown = "";
    try { await fn(); } catch (e) { thrown = String(e && e.message || e).slice(0, 120); }
    await sleep(40);
    const ts = T.toasts.slice(nt).filter((x) => x !== "\u0001"), er = L.sherr(T), open = L.sheetOpen(T), d = delta(before, snap(T)), errs = T.errors.slice(ne);
    const parts = [];
    if (ts.length) parts.push("toast: " + ts.join(" ⟫ "));
    if (er) parts.push("sheet error: " + er);
    if (open) parts.push("sheet open: " + (T.w.document.querySelector("#shtitle") || {}).textContent);
    if (thrown) parts.push("THREW: " + thrown);
    if (errs.length) parts.push("ERRORS: " + errs.join(" | ").slice(0, 300));
    parts.push(d.length ? "data: " + d.join(" ; ") : "data: none");
    out.push(`[${name}/${scen}] ${label} → ${parts.join(" · ")}`);
  }
  const note = (s) => out.push(`[${name}/${scen}]   ${s}`);
  const scene = (s) => { scen = s; };
  const undo = async () => { const b = T.w.document.getElementById("toastact"); if (b && !b.classList.contains("hidden")) { b.click(); await sleep(80); return true; } how.push(`[${name}/${scen}] toast Undo: NOT SHOWN`); return false; };
  const close = async () => { const b = T.w.document.querySelector('#sheethost [data-act="close"]'); if (b) { b.click(); await sleep(50); } };
  return { tap, fill, step, note, scene, undo, close, sel };
}
module.exports = { walker, delta, short };
