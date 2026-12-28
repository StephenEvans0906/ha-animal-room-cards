// R8 part C: the Due First lines' color, size and weight worked out from the CSS cascade by hand, not by jsdom's
// getComputedStyle (it doesn't apply specificity here, R7 confirm/css/NOTE.md). For each real due line (Corkbark .tdue,
// the card's .duebig) in every urgency state, every style rule whose selector matches the element (el.matches) is listed
// with its specificity (computed here) and its place in the style text; the winner is the highest specificity, then the
// later rule. Properties nobody sets are inherited from the nearest ancestor that has a winner. Font sizes are multiplied
// down the ancestor chain (em / rem / % / px; 16px root). @media rules are kept only when they match a 1024 x 800 window
// (and, for the card's popup, the rules are the same at 400 px: the same check is run at both widths).
// R11: Corkbark's styles.css no longer parses as one sheet in jsdom (a rule sits inside .fab's block, styles.css:47-49), so
// each top-level rule is parsed on its own (the broken one is named and left out), and the shared kit's CSS (APPKIT.css,
// adopted after the page's sheets on a phone) is added after it. Today's rows (now kit rows) are checked as well.
// Run: REPO=<checkout> node r11-cascade.js   (output OUT/out/r11-cascade.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const CR = require("../card-rig.js");
const { item, seedStore, sleep } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify, sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
// ---- specificity of one complex selector (a, b, c) ----
function spec(sel) {
  let a = 0, b = 0, c = 0; let s = sel;
  // :not(x) / :is(x) / :where(x): :not and :is take their argument's specificity, :where none
  s = s.replace(/:(not|is|matches|where|has)\(((?:[^()]|\([^()]*\))*)\)/g, (m, k, inner) => { if (k !== "where") { const best = inner.split(",").map((x) => spec(x.trim())).sort(cmp).pop(); a += best[0]; b += best[1]; c += best[2]; } return " "; });
  s = s.replace(/\[[^\]]*\]/g, () => { b++; return " "; });
  s = s.replace(/::[\w-]+(\([^)]*\))?/g, () => { c++; return " "; });
  s = s.replace(/:(before|after|first-line|first-letter)\b/g, () => { c++; return " "; });
  s = s.replace(/#[\w-]+/g, () => { a++; return " "; });
  s = s.replace(/\.[\w-]+/g, () => { b++; return " "; });
  s = s.replace(/:[\w-]+(\([^)]*\))?/g, () => { b++; return " "; });
  s.split(/[\s>+~]+/).forEach((t) => { if (t && t !== "*" && /^[a-zA-Z][\w-]*$/.test(t)) c++; });
  return [a, b, c];
}
function cmp(x, y) { for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }
// media: min-width / max-width only, at the given window width
const mediaOk = (txt, W) => { const t = String(txt); let ok = true; t.replace(/\(\s*(min|max)-width\s*:\s*(\d+)px\s*\)/g, (m, k, n) => { if (k === "min" ? W < +n : W > +n) ok = false; }); if (/prefers-color-scheme:\s*light/.test(t)) ok = false; if (/pointer:\s*coarse|hover:\s*none/.test(t)) ok = true; return ok; };
function chunksOf(css) { const out = []; let depth = 0, start = 0, inC = false; for (let i = 0; i < css.length; i++) { const c = css[i]; if (!inC && c === "/" && css[i + 1] === "*") { inC = true; continue; } if (inC) { if (c === "*" && css[i + 1] === "/") { inC = false; i++; } continue; } if (c === "{") depth++; if (c === "}") { depth--; if (depth === 0) { out.push(css.slice(start, i + 1)); start = i + 1; } } } return out; }
function tolerantRules(doc, texts, W) { const all = []; const bad = []; for (const [name, css] of texts) for (const ch of chunksOf(css)) { const st = doc.createElement("style"); st.textContent = ch; let ok = false; try { doc.head.appendChild(st); ok = !!(st.sheet && st.sheet.cssRules.length); } catch (e) { ok = false; } if (ok) { const r = flatRules(st.sheet, W); r.forEach((x) => { x.order = all.length; x.from = name; all.push(x); }); } else bad.push(name + ": " + ch.replace(/\s+/g, " ").trim().slice(0, 140)); st.remove(); } return { rules: all, bad }; }
function flatRules(sheet, W) {
  const out = []; let order = 0;
  const walk = (rules, media) => { for (const r of rules) { if (r.type === 1) out.push({ sel: r.selectorText, style: r.style, order: order++, media }); else if (r.type === 4) { if (mediaOk(r.media.mediaText, W)) walk(r.cssRules, r.media.mediaText); else order++; } else if (r.cssRules) { order++; } } };
  walk(sheet.cssRules, ""); return out;
}
const PROPS = ["color", "font-size", "font-weight"];
function winners(el, rules) {
  const got = {};
  for (const r of rules) {
    const sels = r.sel.split(/,(?![^(]*\))/).map((x) => x.trim());
    let best = null;
    for (const s of sels) { let m = false; try { m = el.matches(s); } catch (e) { m = false; } if (m) { const sp = spec(s); if (!best || cmp(sp, best.sp) > 0) best = { s, sp }; } }
    if (!best) continue;
    for (const p of PROPS) { const v = r.style.getPropertyValue(p); if (!v) continue; const imp = r.style.getPropertyPriority(p) === "important";
      (got[p] = got[p] || []).push({ v, imp, sp: best.sp, order: r.order, sel: best.s, media: r.media }); }
  }
  const win = {};
  for (const p of PROPS) { const l = (got[p] || []).slice().sort((x, y) => (x.imp !== y.imp ? (x.imp ? 1 : -1) : cmp(x.sp, y.sp) || x.order - y.order)); if (l.length) win[p] = { all: l, w: l[l.length - 1] }; }
  return win;
}
// custom properties: the last :root / :host / ha-card / html declaration of the name in the style text
const varVal = (rules, name) => { let v = null; for (const r of rules) if (/(^|,)\s*(:root|:host|ha-card|html|body)\b/.test(r.sel)) { const x = r.style.getPropertyValue(name); if (x) v = x.trim(); } return v; };
const resolve = (rules, v) => String(v).replace(/var\((--[\w-]+)(?:,\s*([^)]+))?\)/g, (m, n, d) => `${m} = ${varVal(rules, n) || d || "(unset)"}`);
function report(label, el, rules, stopAt) {
  // walk up for inherited color / weight, and multiply font sizes
  const chain = []; for (let x = el; x && x !== stopAt; x = x.parentElement || (x.getRootNode && x.getRootNode().host) || null) chain.push(x);
  const W = chain.map((x) => ({ x, w: winners(x, rules) }));
  const pick = (p) => { for (const { x, w } of W) if (w[p] && !/^inherit$/.test(w[p].w.v)) return { from: x === el ? "itself" : `<${x.tagName.toLowerCase()}${x.className ? "." + String(x.className).trim().split(/\s+/).join(".") : ""}>`, ...w[p].w }; return null; };
  let px = 16; for (const { w } of W.slice().reverse()) { const f = w["font-size"] && w["font-size"].w.v; if (!f) continue; const n = parseFloat(f); if (/rem$/.test(f)) px = 16 * n; else if (/em$/.test(f)) px *= n; else if (/%$/.test(f)) px *= n / 100; else if (/px$/.test(f)) px = n; }
  const col = pick("color"), fw = pick("font-weight");
  say(`   ${label}: "${sq(el.textContent)}" class "${el.className}"`);
  const own = W[0].w;
  for (const p of PROPS) if (own[p]) say(`      ${p} rules on it (low → high): ${own[p].all.map((x) => `${x.sel} (${x.sp.join(",")}) #${x.order}${x.media ? " @media " + x.media : ""}: ${x.v}`).join("  <  ")}`);
  say(`      → color ${col ? `${resolve(rules, col.v)} (from ${col.from}: ${col.sel}, ${col.sp.join(",")})` : "(nothing sets it: the browser default)"} · weight ${fw ? `${fw.v} (from ${fw.from})` : "normal"} · size ≈ ${px.toFixed(1)}px`);
  return { col, px, fw };
}
(async () => {
  for (const W of [1024, 400]) {
    // ---------------- Corkbark: the animal page rows of every urgency state (R7 r7-duefirst seed) ----------------
    const care = { mist: 3, water: 7, spot: 30, soak: 2, dust: 7, substrate: 8 };
    const duo = item("Duo", { id: "duo", name: "Duo", species: "Leopard Gecko", group: "lizard", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", care, careSet: { spot: "2026-12-24" },
      gear: [{ name: "Thermostat", every: 180, last: "2026-06-01" }, { name: "Mister Filter", every: 90 }, { name: "Cork Hide", last: "2026-11-01" }],
      bulbs: [{ id: "b1", kind: "uvb", type: "t5", installed: "2026-01-10" }, { id: "b2", kind: "heat", name: "Basking Bulb", installed: "2026-11-01" }, { id: "b3", kind: "uvb", type: "t8", installed: "2025-11-01" }], updated: 1, v: 1 }, "u-duo");
    const sk = (d, n) => Date.parse(d + "T15:00:00Z") + n;
    const ce = (k, date, n) => item(`${date} · Duo · Care`, { id: "c" + n, animalId: "duo", type: "care", care: k, what: k, date, sortKey: sk(date, n), ts: n, updated: 1, v: 1 }, "u-c" + n);
    const log = [ce("mist", "2026-12-22", 1), ce("water", "2026-12-12", 2), ce("soak", "2026-12-22", 3), ce("dust", "2026-12-20", 4), ce("substrate", "2026-12-20", 5)];
    for (const trip of [false, true]) {
      const T = await L.boot({ store: seedStore({ animals: [duo], log, settings: { pro: true, ...(trip ? { sitter: { from: "2026-12-22", to: "2026-12-28" } } : {}) } }) });
      await T.openAnimal("duo"); await sleep(100);
      const d = T.w.document; const TR = tolerantRules(d, [["styles.css", fs.readFileSync(path.join(L.REPO, "apps/reptile/www/styles.css"), "utf8")], ["APPKIT.css", (T.w.APPKIT && T.w.APPKIT.css) || ""]], W);
      const rules = TR.rules; if (!trip && W === 1024) say("   rules that don't parse on their own (left out): " + (TR.bad.join(" || ") || "none"));
      say(`\n== Corkbark (apps/reptile/www/styles.css, ${rules.length} rules), window ${W}px${trip ? ", on a Pet Sitter trip" : ""}`);
      const seen = new Set();
      for (const el of T.$$("#app .trow .tdue")) { const key = el.className + "|" + (/With The Sitter/.test(el.textContent) ? "sitter" : /Never/.test(el.textContent) ? "never" : /Ago/.test(el.textContent) ? "ago" : ""); if (seen.has(key) && !trip) continue; seen.add(key); report(sq(el.closest(".trow").querySelector(".tn").textContent), el, rules, null); }
      if (!trip) { await T.tab("today"); await sleep(80); const seenT = new Set(); for (const el of T.$$("#app .trow .tx")) { const key = el.className + "|" + (el.closest(".trow") || {}).className; if (seenT.has(key)) continue; seenT.add(key); report("Today row " + sq((el.closest(".trow").querySelector(".tn") || {}).textContent), el, rules, null); } for (const el of T.$$("#app .trow .tn").slice(0, 1)) report("Today row name (for scale)", el, rules, null); await T.openAnimal("duo"); await sleep(80); for (const el of T.$$("#app .k-tile .k-tile-v")) report("tile " + sq((el.closest(".k-tile").querySelector(".k-tile-l") || {}).textContent), el, rules, null); }
      const tx = T.$("#app .trow .tx"), tn = T.$("#app .trow .tn"); if (!trip) { report("(the small line, for scale)", tx, rules, null); report("(the row's name, for scale)", tn, rules, null); }
    }
    // ---------------- the card: popup Care rows ----------------
    const seed = { "todo.reptiles": [{ uid: "a1", summary: "Duo", description: { id: "duo", name: "Duo", species: "Leopard Gecko", feedDays: 7, acquired: "2025-01-01", care: { mist: 3, water: 7, spot: 30, soak: 2, dust: 7, substrate: 8 }, careSet: { spot: "2026-12-21" },
      gear: [{ name: "Thermostat", kind: "other", every: 180, last: "2026-06-01" }, { name: "Mister Filter", kind: "other", every: 90 }, { name: "Cork Hide", kind: "other", last: "2026-11-01" }] } }],
      "todo.reptile_log": [["mist", "2026-12-19"], ["water", "2026-12-09"], ["soak", "2026-12-19"], ["dust", "2026-12-17"], ["substrate", "2026-12-17"]].map(([k, d], i) => ({ uid: "l" + i, summary: `${d} · Duo · Care`, description: { id: "l" + i, animalId: "duo", type: "care", care: k, what: k, date: d, sortKey: Date.parse(d + "T12:00:00-07:00") + i, ts: i } })) };
    const h = CR.make(seed); await h.ready(); await h.click("[data-open='a1']");
    // (jsdom doesn't parse a <style> inside a shadow root: the same text is parsed in the main document; el.matches works the same)
    const st0 = h.r().querySelector("style"), st = h.w.document.createElement("style"); st.textContent = st0.textContent; h.w.document.head.appendChild(st); const rules = flatRules(st.sheet, W);
    say(`\n== Reptiles card (shadow <style>: ARC.STYLE + R_THEME, ${rules.length} rules), window ${W}px`);
    const seen = new Set();
    for (const el of h.qa(".modal .kv.care .duebig")) { const key = el.className + "|" + (/Never/.test(el.textContent) ? "never" : /Ago/.test(el.textContent) ? "ago" : ""); if (seen.has(key)) continue; seen.add(key); report(sq(el.closest(".kv").firstElementChild.textContent), el, rules, h.card); }
    const sm = h.q(".modal .kv.care .muted.small"); report("(the small line, for scale)", sm, rules, h.card);
    report("(the row's label, for scale)", h.q(".modal .kv.care > span:first-child"), rules, h.card);
    const dueRow = h.q(".modal .kv.care.due > span:first-child"); if (dueRow) report("(a due row's label)", dueRow, rules, h.card);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r11-cascade.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
