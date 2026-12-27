// R8 part S: the Due First rows' color and size, worked out by the CSS cascade itself (selector specificity and order),
// because jsdom's getComputedStyle doesn't apply specificity (R7 confirm/css/spec.js). Boots the Siphon app (and with
// DASH=1 the dashboard card without the app layout), draws a tank page and the Room Equipment list, takes every <style>
// in the card's shadow root in document order (the order the browser uses), and for each Due First line finds every rule
// that sets color / font-size / font-weight on it, with its specificity and place; the winner is the !important one, else
// the highest specificity, else the later one. A line with no winning color inherits from its parent (followed up).
// Selector matching is jsdom's element.matches() (right); only the ranking is ours. @media blocks are checked at the
// width given (WIDTH, default 390 for the app, 1000 for the dashboard); @container blocks are listed, not applied.
// Run: REPO=<checkout> node repro/r8s-cascade.js        (DASH=1 for the dashboard card)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const DASH = !!process.env.DASH, WIDTH = +process.env.WIDTH || (DASH ? 1000 : 390);
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });

// ---- specificity [ids, classes/attrs/pseudo-classes, types/pseudo-elements] ----
function spec(sel) {
  let a = 0, b = 0, c = 0, s = sel;
  // functional pseudo-classes: :not/:is/:has take their most specific argument; :where counts 0
  const takeFn = () => {
    const re = /:(not|is|has|where|matches|-webkit-any)\(/i; let m;
    while ((m = re.exec(s))) {
      let i = m.index + m[0].length, depth = 1; while (i < s.length && depth) { if (s[i] === "(") depth++; else if (s[i] === ")") depth--; i++; }
      const inner = s.slice(m.index + m[0].length, i - 1);
      if (!/where/i.test(m[1])) { const best = splitSel(inner).map(spec).sort(cmpSpec).pop() || [0, 0, 0]; a += best[0]; b += best[1]; c += best[2]; }
      s = s.slice(0, m.index) + " " + s.slice(i);
    }
  };
  takeFn();
  s = s.replace(/\[[^\]]*\]/g, () => { b++; return " "; });
  s = s.replace(/::[\w-]+(\([^)]*\))?/g, () => { c++; return " "; });
  s = s.replace(/:(before|after|first-line|first-letter)\b/g, () => { c++; return " "; });
  s = s.replace(/:[\w-]+(\([^)]*\))?/g, () => { b++; return " "; });
  s = s.replace(/#[\w-]+/g, () => { a++; return " "; });
  s = s.replace(/\.[\w-]+/g, () => { b++; return " "; });
  s.replace(/(^|[\s>+~(])([a-zA-Z][\w-]*)/g, (m0, p, t) => { c++; return m0; });
  return [a, b, c];
}
function splitSel(t) { const out = []; let d = 0, cur = ""; for (const ch of t) { if (ch === "(" || ch === "[") d++; if (ch === ")" || ch === "]") d--; if (ch === "," && !d) { out.push(cur.trim()); cur = ""; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; }
const cmpSpec = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
// ---- a small CSS reader (the CSSOM jsdom uses drops at-rules it doesn't know, like @container) ----
function rulesOf(css, ctx = "", out = []) {
  let i = 0; css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  while (i < css.length) {
    const open = css.indexOf("{", i); if (open < 0) break;
    const head = css.slice(i, open).trim();
    let d = 1, j = open + 1; while (j < css.length && d) { if (css[j] === "{") d++; else if (css[j] === "}") d--; j++; }
    const body = css.slice(open + 1, j - 1);
    if (/^@(media|supports|container|layer)/.test(head)) rulesOf(body, (ctx ? ctx + " " : "") + head, out);
    else if (!/^@/.test(head) && head) out.push({ sel: head.replace(/\s+/g, " "), body, ctx });
    i = j;
  }
  return out;
}
const decls = (body) => body.split(";").map((x) => x.trim()).filter(Boolean).map((x) => { const k = x.indexOf(":"); return k < 0 ? null : { p: x.slice(0, k).trim().toLowerCase(), v: x.slice(k + 1).trim() }; }).filter(Boolean);
const mediaOk = (ctx) => {
  if (!ctx) return true; if (/@container/.test(ctx)) return "container";
  if (/@supports \(-webkit-touch-callout/.test(ctx)) return false;
  let ok = true;
  for (const m of ctx.matchAll(/@media([^@]*)/g)) {
    const q = m[1];
    for (const x of q.matchAll(/\(max-width:\s*(\d+)px\)/g)) if (WIDTH > +x[1]) ok = false;
    for (const x of q.matchAll(/\(min-width:\s*(\d+)px\)/g)) if (WIDTH < +x[1]) ok = false;
    if (/prefers-reduced-motion|print|prefers-color-scheme: light|forced-colors/.test(q)) ok = false;
  }
  return ok;
};
function cascade(root, el, prop) {
  const styles = [...root.querySelectorAll("style")]; let order = 0; const hits = [], cont = [];
  for (const st of styles) for (const r of rulesOf(st.textContent)) {
    const ds = decls(r.body).filter((d) => d.p === prop); order++;
    if (!ds.length) continue;
    const mo = mediaOk(r.ctx);
    for (const s0 of splitSel(r.sel)) {
      let m = false; try { m = el.matches(s0); } catch (e) { m = false; }
      if (!m) continue;
      for (const d of ds) { const imp = /!important\s*$/.test(d.v); const h = { sel: s0, spec: spec(s0), order, v: d.v.replace(/\s*!important\s*$/, ""), imp, ctx: r.ctx }; if (mo === "container") cont.push(h); else if (mo) hits.push(h); }
    }
  }
  hits.sort((x, y) => (x.imp - y.imp) || cmpSpec(x.spec, y.spec) || x.order - y.order);
  return { win: hits[hits.length - 1] || null, all: hits, cont };
}
// custom properties from :host rules and from rules matching an ancestor (enough for this card's tokens)
function vars(root, el) {
  const v = {}; const styles = [...root.querySelectorAll("style")];
  const chain = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) chain.unshift(e);
  for (const st of styles) for (const r of rulesOf(st.textContent)) {
    if (!mediaOk(r.ctx) || mediaOk(r.ctx) === "container") continue;
    const sels = splitSel(r.sel); const host = sels.some((s) => /^:host\b(?!\()/.test(s));
    const any = host || chain.some((e) => sels.some((s) => { try { return e.matches(s); } catch (x) { return false; } }));
    if (!any) continue;
    for (const d of decls(r.body)) if (d.p.startsWith("--")) v[d.p] = d.v;
  }
  return v;
}
const resolve = (val, V, n = 0) => (n > 8 ? val : String(val).replace(/var\((--[\w-]+)(?:,\s*([^)]+))?\)/g, (m, k, fb) => (V[k] != null ? resolve(V[k], V, n + 1) : fb != null ? resolve(fb, V, n + 1) : `?${k}`)));
function colorOf(root, el, V) {
  const steps = [];
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
    const c = cascade(root, e, "color");
    const tag = `${e.tagName.toLowerCase()}${e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : ""}`;
    if (c.win && c.win.v !== "inherit") { steps.push(`${tag}: ${c.win.sel} {${c.win.v}} spec ${c.win.spec.join(",")} #${c.win.order}${c.win.imp ? " !important" : ""}`); return { color: resolve(c.win.v, V), steps, beat: c.all.slice(0, -1).filter((h) => h.v !== c.win.v).map((h) => `${h.sel} {${h.v}} ${h.spec.join(",")} #${h.order}`), cont: c.cont }; }
    steps.push(`${tag}: ${c.win ? `${c.win.sel} {inherit} spec ${c.win.spec.join(",")} #${c.win.order}` : "(no rule)"} → parent`);
  }
  return { color: "(host default)", steps, beat: [], cont: [] };
}
function sizeOf(root, el, V) {
  // font-size from the element up to ha-card, multiplied out (em / %), stopping at the first absolute size
  let k = 1, parts = [];
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
    const c = cascade(root, e, "font-size"); if (!c.win) continue;
    const v = resolve(c.win.v, V).trim(); parts.push(`${e.tagName.toLowerCase()}${e.className ? "." + String(e.className).trim().split(/\s+/)[0] : ""} ${c.win.sel} {${c.win.v}${v !== c.win.v ? ` = ${v}` : ""}}`);
    let m;
    if ((m = /^([\d.]+)em$/.exec(v))) k *= +m[1];
    else if ((m = /^([\d.]+)%$/.exec(v))) k *= +m[1] / 100;
    else if ((m = /^([\d.]+)px$/.exec(v))) return { px: Math.round(k * +m[1] * 100) / 100, parts };
  }
  return { px: null, em: Math.round(k * 1000) / 1000, parts };
}
const weightOf = (root, el) => { const c = cascade(root, el, "font-weight"); return c.win ? `${c.win.v} (${c.win.sel} ${c.win.spec.join(",")} #${c.win.order})` : "(inherited)"; };

(async () => {
  const eq = [
    { name: "Canister", kind: "canister", every: 30 }, { name: "Sponge", kind: "sponge", every: 30, last: "2026-11-22" },
    { name: "Old HOB", kind: "hob", every: 7, last: "2026-12-01" }, { name: "Heater", kind: "heater", last: "2026-12-15" },
    { name: "Summer Chiller", kind: "chiller", every: 14, last: "2026-09-20" },
  ];
  const doses = [{ what: "Easy Green", amount: 2, unit: "mL", every: 7 }, { what: "Excel", amount: 1, unit: "mL" }, { what: "Potassium", amount: 1, unit: "mL", every: 7 }];
  const tank = mk("u-t1", "Planted", { id: "t1", name: "Planted", group: "Fish", wcDays: 7, started: "2026-01-01", livestock: [], equipmentList: eq, doses, seasons: { "gear:summer chiller": { on: [4, 5, 6, 7, 8, 9, 10] } } });
  const L = (id, d) => mk(id, "x", { id, tankId: "t1", sortKey: Date.parse(d.date), ...d });
  const log = [L("l1", { type: "wc", date: "2026-12-18", pct: 30 }), L("l2", { type: "filter", date: "2026-12-10", what: "Canister", act: "Cleaned" }), L("l8", { type: "dose", date: "2026-12-15", what: "Easy Green", amount: 2, unit: "mL" }), L("l9", { type: "dose", date: "2026-12-19", what: "Excel", amount: 1, unit: "mL" })];
  const sup = [mk("u-rg1", "RO Filter", { kind: "gear", gk: "rodi", every: 3, everyU: "mo", last: "2026-09-01", act: "Replaced" }), mk("u-rg2", "Air Pump", { kind: "gear", gk: "air", every: 30, everyU: "d", last: "2026-12-18", act: "Checked" }), mk("u-rg4", "Sump Pump", { kind: "gear", gk: "air", every: 30, everyU: "d", last: "2026-11-21", act: "Checked" })];
  const h = await boot({ layout: !DASH, files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J(log), "fishroom/supplies.json": J(sup) } });
  const c = h.card(), root = c.shadowRoot, sq = h.sq, out = [`# ${DASH ? "Dashboard card" : "Siphon app"} (viewport ${WIDTH}px for @media)`];
  const report = (label, el) => {
    const V = vars(root, el), col = colorOf(root, el, V), sz = sizeOf(root, el, V);
    out.push(`${label}: "${sq(el.textContent)}" class="${el.className}"`);
    out.push(`   color → ${col.color}`); col.steps.forEach((s) => out.push(`      ${s}`));
    if (col.beat.length) out.push(`      outranked: ${col.beat.join(" | ")}`);
    if (col.cont.length) out.push(`      @container (not applied): ${col.cont.map((x) => `${x.sel} {${x.v}} ${x.ctx}`).join(" | ")}`);
    out.push(`   font-size → ${sz.px != null ? `${sz.px}px` : `${sz.em}em of the page`} (${sz.parts.join(" ← ")})`);
    out.push(`   font-weight → ${weightOf(root, el)}`);
  };
  Object.assign(c._state, { open: "u-t1", ttab: "overview", modal: null }); await h.render();
  // the tank's own Equipment and Regular Doses rows (in the app the tank opens as a page; the dashboard as a popup)
  for (const row of [...root.querySelectorAll(".kv.gear"), ...[...root.querySelectorAll(".kv")].filter((r) => /^🧪/.test(sq(r.firstElementChild && r.firstElementChild.textContent)))]) {
    const name = sq(row.firstElementChild.textContent), big = row.querySelector(".duebig");
    if (!big) { out.push(`${name}: no .duebig`); continue; }
    report(`${name} big`, big);
    const small = big.nextElementSibling && big.nextElementSibling.nextElementSibling; if (small && /small/.test(small.className)) report(`${name} small`, small);
    // the row's own label, for comparison
    report(`${name} label`, row.firstElementChild);
  }
  Object.assign(c._state, { open: null, modal: null }); await h.render();
  if (!DASH) { c._state.tab = "tanks"; await h.render(); }
  const rg = [...root.querySelectorAll(".rgrow")];
  if (!rg.length) { const box = h.w.document.createElement("div"); box.innerHTML = c._rgHtml(); root.querySelector("ha-card").appendChild(box); rg.push(...box.querySelectorAll(".rgrow")); out.push("(Room Equipment drawn from _rgHtml into the card)"); }
  for (const r of rg) { const big = r.querySelector(".duebig"); report(`Room ${sq(r.querySelector("b").textContent)} big`, big); const small = big.nextElementSibling && big.nextElementSibling.nextElementSibling; if (small) report(`Room ${sq(r.querySelector("b").textContent)} small`, small); }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
