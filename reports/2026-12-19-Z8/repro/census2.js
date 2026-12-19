// Z8 words census: every visible own text node, plus aria-label / placeholder / title / option text, from the page and
// the card's shadow root. Checks: Title Case on short label-like strings, jargon, ids, ISO dates, old names.
// Usage: const C = require("./census2.js"); C.scan(h, "where"); ... C.report() → text.
const seen = new Map(); // key kind|text → {kind, text, where:Set, tag}
const SMALL = new Set("a an the and or of to in on at by for vs x as per is it if from into with nor but via".split(" "));
// units and words that are written lowercase on purpose
const UNIT = /^(ml|mL|g|oz|gal|kg|lb|mg|ppm|dGH|dKH|pH|in|cm|L|d|h|m|mo|y|yr|tsp|tbsp|°F|°C|e\.g\.|incl\.|px|x|×|vs\.?|lbs|qt|ft|mm|µS\/cm|µS|ms)$/;
const EMO = /[\p{Extended_Pictographic}\u2600-\u27BF\uFE0F\u200D\u2190-\u21FF✓✕›‹…•·→←↩⬇➕×≈−—–]/gu;
function visible(el) {
  for (let e = el; e; e = e.parentElement || (e.getRootNode && e.getRootNode() !== e && e.getRootNode().host) || null) {
    if (e.nodeType !== 1) continue;
    if (e.hidden || (e.classList && e.classList.contains("hidden"))) return false;
    if (e.tagName === "TEMPLATE" || e.tagName === "STYLE" || e.tagName === "SCRIPT") return false;
    const st = e.getAttribute && e.getAttribute("style"); if (st && /display\s*:\s*none/.test(st)) return false;
    if (e.tagName === "DETAILS" && !e.open) { /* only the summary of a closed <details> shows */ if (!(el.closest && el.closest("summary"))) { const s = el.closest && el.closest("details"); if (s === e) return false; } }
  }
  return true;
}
function add(kind, text, where, tag) {
  text = (text || "").replace(/\s+/g, " ").trim(); if (!text) return;
  const k = `${kind}|${text}`; if (!seen.has(k)) seen.set(k, { kind, text, where: new Set(), tag }); seen.get(k).where.add(where);
}
function scanRoot(root, where, w) {
  const walker = (root.ownerDocument || root).createTreeWalker(root, 4 /* SHOW_TEXT */);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement; if (!p || !visible(p)) continue;
    if (p.tagName === "OPTION") continue; // options below
    add("text", n.textContent, where, p.tagName.toLowerCase() + (p.className && typeof p.className === "string" ? "." + p.className.split(/\s+/)[0] : ""));
  }
  root.querySelectorAll("option").forEach((o) => { if (visible(o)) add("option", o.textContent, where, "option"); });
  root.querySelectorAll("[aria-label]").forEach((e) => { if (visible(e)) add("aria", e.getAttribute("aria-label"), where, e.tagName.toLowerCase()); });
  root.querySelectorAll("[placeholder]").forEach((e) => { if (visible(e)) add("placeholder", e.getAttribute("placeholder"), where, e.tagName.toLowerCase()); });
  root.querySelectorAll("[title]").forEach((e) => { if (visible(e)) add("title-attr", e.getAttribute("title"), where, e.tagName.toLowerCase()); });
}
function scan(h, where) {
  const d = h.w.document;
  const card = d.querySelector("fish-room-card");
  if (card && card.shadowRoot) scanRoot(card.shadowRoot, where, h.w);
  scanRoot(d.body, where, h.w);
}
function addToast(t, where) { add("toast", t, where, "toast"); }
// a short label-like string: up to 6 words once emoji and numbers are gone, no sentence end
function labelLike(t) {
  const s = t.replace(EMO, " ").replace(/\s+/g, " ").trim();
  if (!s) return null;
  if (/[.!?]$/.test(s) && s.split(" ").length > 3) return null;
  if (s.split(" ").length > 6) return null;
  if (/[.;:] [a-z]/.test(s)) return null; // two sentences
  return s;
}
function lowerWords(s) {
  const bad = [];
  // drop bracketed units "(ppm)", "(0–20 ppm)"
  const t = s.replace(/\((?:[^()]*\b(?:ppm|dGH|dKH|mL|gal|°F|°C|in|cm)\b[^()]*)\)/g, " ");
  const words = t.split(/[\s/]+/);
  words.forEach((wd, i) => {
    const core = wd.replace(/^[("'“‘\[]+|[)"'”’\],:;.!?]+$/g, "");
    if (!core || !/^[a-z]/.test(core)) return;
    if (UNIT.test(core)) return;
    if (/^\d/.test(core)) return;
    if (/^[a-z]+\.[a-z]/.test(core)) return; // e.g. / domain
    if (SMALL.has(core) && i > 0) return;
    if (/^(ago|mo|wk|wks|hr|hrs|min|mins|sec|secs)$/.test(core) && /\d/.test(words[i - 1] || "")) { bad.push(core); return; }
    bad.push(core);
  });
  return bad;
}
const JARGON = [
  [/\bundefined\b|\bnull\b|\bNaN\b|\[object/, "code value"],
  [/\bJSON\b|\bCSV\b/, "file-format jargon"],
  [/\b(entity|todo\.|script\.|fish_log|fish_tank|payload|uid|sortKey|plants2|qSince|stack|TypeError|Error:)\b/, "code word"],
  [/Fish Room|Fishroom|fishroom|Reptile Room|Animal Room/, "old name"],
  [/\b\d{4}-\d{2}-\d{2}(T\d|\b)/, "ISO date"],
  [/\bu-[a-z0-9]{2,}\b|\bha\d+\b|\b[a-f0-9]{16,}\b|\b[a-z0-9]{20,}\b/i, "id"],
];
function jargon(t) { const out = []; for (const [re, why] of JARGON) { const m = t.match(re); if (m) out.push(`${why}: ${m[0]}`); } return out; }
function report({ jargonKinds = ["text", "option", "aria", "placeholder", "toast", "title-attr"], skipJargon = () => false } = {}) {
  const L = [];
  const W = (v) => [...v.where].slice(0, 3).join("; ") + (v.where.size > 3 ? ` (+${v.where.size - 3})` : "");
  L.push(`Distinct strings: ${seen.size}`);
  L.push("\n--- Label-like text not in Title Case (≤ 6 words, not a sentence) ---");
  for (const v of seen.values()) {
    if (!["text", "option", "toast"].includes(v.kind)) continue;
    const s = labelLike(v.text); if (!s) continue;
    const bad = lowerWords(s); if (bad.length) L.push(`  [${v.kind}${v.tag ? " " + v.tag : ""}] "${v.text.slice(0, 140)}" → ${bad.join(", ")}   @ ${W(v)}`);
  }
  L.push("\n--- Spoken names (aria-label) and placeholders not in Title Case ---");
  for (const v of seen.values()) {
    if (!["aria", "placeholder", "title-attr"].includes(v.kind)) continue;
    const s = labelLike(v.text); if (!s) continue;
    const bad = lowerWords(s); if (bad.length) L.push(`  [${v.kind}] "${v.text.slice(0, 140)}" → ${bad.join(", ")}   @ ${W(v)}`);
  }
  L.push("\n--- Jargon, ids, ISO dates, old names ---");
  for (const v of seen.values()) {
    if (!jargonKinds.includes(v.kind)) continue;
    const j = jargon(v.text); if (!j.length || skipJargon(v, j)) continue;
    L.push(`  [${v.kind}] "${v.text.slice(0, 160)}" → ${j.join("; ")}   @ ${W(v)}`);
  }
  return L.join("\n");
}
function all() { return [...seen.values()].map((v) => `${v.kind}\t${v.text}\t${[...v.where].slice(0, 4).join("; ")}${v.where.size > 4 ? ` (+${v.where.size - 4})` : ""}`).join("\n"); }
module.exports = { scan, addToast, report, all, seen, lowerWords, labelLike, jargon };
