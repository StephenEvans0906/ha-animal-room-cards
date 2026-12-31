// E14: a keeper's hands on any of the three apps in jsdom. Finds controls the way a person does (by the words on them,
// the accessible name, among what is drawn: look.js's own cascade, 360 px wide), taps them and counts every tap and every
// box filled. screen() = an outline of what is drawn (look.js outline). Works on the composed tree (shadow roots too).
const fs = require("fs"), path = require("path");
const LK = require("./look.js");
const CTRL = "button, a[href], [role=button], [role=tab], [role=menuitem], [role=option], [role=switch], [role=checkbox], [role=radio], input:not([type=hidden]), select, textarea, summary, [data-act], [data-open], [data-k]";
function person(w, { name = "", width = 360 } = {}) {
  const P = { w, taps: 0, fills: 0, scrolls: 0, steps: [], job: null };
  const doc = w.document;
  P.els = () => LK.allEls(doc.body);
  P.drawn = (el) => { try { return LK.rendered(el, width) && !el.closest("[inert]") && !(el.getRootNode().host && el.getRootNode().host.closest && el.getRootNode().host.closest("[inert]")); } catch (e) { return true; } };
  P.controls = () => P.els().filter((e) => { try { return e.matches(CTRL); } catch (x) { return false; } }).filter((e) => P.drawn(e) && !e.disabled);
  P.name = (e) => LK.accName(e).replace(/\s+/g, " ").trim();
  const match = (n, want) => want instanceof RegExp ? want.test(n) : n === want;
  P.find = (want, { within = null, all = false } = {}) => { const list = P.controls().filter((e) => !within || LK.within(e, within)).filter((e) => match(P.name(e), want)); return all ? list : list[0] || null; };
  P.findSel = (sel) => P.els().filter((e) => { try { return e.matches(sel); } catch (x) { return false; } }).filter((e) => P.drawn(e))[0] || null;
  P.start = (job) => { P.job = { job, taps: 0, fills: 0, path: [] }; P.steps.push(P.job); return P.job; };
  P.end = (ok, note = "") => { const j = P.job; if (j) { j.ok = ok; j.note = note; } P.job = null; return j; };
  const rec = (k, what) => { if (P.job) { P.job[k]++; P.job.path.push((k === "taps" ? "tap " : "fill ") + what); } P[k]++; };
  P.tap = async (want, ms = 120, opts = {}) => {
    const el = typeof want === "object" && want && want.nodeType ? want : (typeof want === "string" && /^[#.\[]/.test(want) && opts.sel ? P.findSel(want) : P.find(want, opts));
    if (!el) throw new Error(`no control "${want}" on screen. Drawn: ${P.controls().map(P.name).filter(Boolean).slice(0, 80).join(" | ")}`);
    rec("taps", `[${P.name(el).slice(0, 50) || el.tagName}]`);
    el.click(); await new Promise((r) => setTimeout(r, ms)); return el;
  };
  P.has = (want, opts) => !!P.find(want, opts);
  // a box by its label (or a selector): set it as typing / picking would; counts one fill
  P.fill = async (want, v, ms = 60) => {
    let el = typeof want === "object" && want.nodeType ? want : null;
    if (!el && typeof want === "string" && /^[#.\[]/.test(want)) el = P.findSel(want);
    if (!el) el = P.els().filter((e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && P.drawn(e)).find((e) => match(P.name(e).replace(/^\(placeholder\) /, ""), want));
    if (!el) throw new Error(`no box "${want}". Boxes: ${P.els().filter((e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && P.drawn(e)).map((e) => (e.id ? "#" + e.id + " " : "") + P.name(e)).join(" | ")}`);
    rec("fills", `${P.name(el).slice(0, 40) || el.id}=${String(v).slice(0, 20)}`);
    if (el.type === "checkbox" || el.type === "radio") el.checked = !!v; else if (el.tagName === "SELECT") { const o = [...el.options].find((o) => o.value === v || o.text.trim() === v || (v instanceof RegExp && v.test(o.text))); el.value = o ? o.value : v; } else el.value = v;
    el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true }));
    await new Promise((r) => setTimeout(r, ms)); return el;
  };
  P.screen = (root) => LK.outline(root || doc.body, { max: 900 });
  P.text = () => P.screen().join("\n");
  P.names = () => P.controls().map(P.name).filter(Boolean);
  return P;
}
// write a screen outline to OUT/out/<dir>/<file>.txt
const OUT = path.join(__dirname, "..", "out");
function save(dir, file, lines) { const d = path.join(OUT, dir); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, file + ".txt"), (Array.isArray(lines) ? lines.join("\n") : lines) + "\n"); }
module.exports = { person, save, OUT, CTRL };
