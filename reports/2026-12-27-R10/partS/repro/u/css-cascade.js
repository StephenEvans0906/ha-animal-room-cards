// R8 part U (3): do the shared styles (cards/shared.js ARC.STYLE / FIT_RULES, the app layouts, page settings accents and
// compact density) override the Due First colors or size anywhere? Boots each card and app in jsdom with schedules that
// give a plain, an amber and a red due line, then reads the cascade itself (cascade-lib.js: every matching declaration
// sorted by origin, !important, specificity and order; var() resolved; inherited properties walked up), since jsdom's
// getComputedStyle ignores specificity. Two viewports (a 390x844 phone, a 1280x900 desktop); container queries both ways.
// Prints one line per due line: text, classes, color (and the rule that set it), size in px against the row's label and
// its small line, weight. FAIL when a red / amber line isn't the theme's late / warn color, a plain line is the muted
// label color, or the due line isn't bigger and bold. Run: REPO=<checkout> node css-cascade.js
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r10wS");
const C = require("./cascade-lib.js");
const J = JSON.stringify;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const ENVS = { phone: { w: 390, h: 844, touch: true, dark: true, unknown: new Set() }, desktop: { w: 1280, h: 900, touch: false, dark: false, unknown: new Set() } };
const SRC = ["cards/shared.js", "cards/animal-room-cards.js", "cards/reptile-room-card.js", "cards/isopod-room-card.js", "cards/applayout.js", "apps/isopod/src/isolayout.js", "apps/reptile/www/styles.css", "app/www/index.html", "apps/isopod/src/index.html"];
const out = []; let fails = 0;
const say = (s) => { out.push(s); console.log(s); };

// expected classes → which theme variable
const want = (cls) => /\b(neg|late)\b/.test(cls) ? "red" : /\b(warnc|warn|bad)\b/.test(cls) ? "amber" : "plain";
function check(label, R, els, themeVals, opts = {}) {
  for (const [envName, env] of Object.entries(ENVS)) {
    for (const el of els) {
      const row = el.closest(opts.row || ".kv, .trow, .rgrow"), lab = opts.labelOf ? opts.labelOf(el) : row && row.firstElementChild;
      const small = opts.smallOf ? opts.smallOf(el) : null;
      const e = C.explain(R, el, env), el2 = lab ? C.explain(R, lab, env) : null, sm = small ? C.explain(R, small, env) : null;
      for (const k of ["containersOff", "containersOn"]) {
        const x = e[k]; if (k === "containersOn" && J(x) === J(e.containersOff)) continue;
        const w = want(el.className), col = String(x.color).replace(/\s+/g, "");
        const muted = themeVals.muted.map((v) => v.replace(/\s+/g, "")), red = themeVals.red.replace(/\s+/g, ""), amber = themeVals.amber.replace(/\s+/g, "");
        const prob = [];
        if (w === "red" && col !== red) prob.push(`red line is ${x.color}, not ${themeVals.red}`);
        if (w === "amber" && col !== amber) prob.push(`amber line is ${x.color}, not ${themeVals.amber}`);
        if (w === "plain" && muted.includes(col)) prob.push(`plain line is the muted color ${x.color}`);
        if (w === "plain" && (col === red || col === amber)) prob.push(`plain line is colored ${x.color}`);
        const labPx = el2 ? el2[k].px : null, smPx = sm ? sm[k].px : null;
        if (!(x.weight >= 700)) prob.push(`weight ${x.weight}`);
        if (smPx != null && !(x.px > smPx)) prob.push(`size ${x.px}px not above the small line's ${smPx}px`);
        if (labPx != null && !(x.px >= labPx)) prob.push(`size ${x.px}px below the row label's ${labPx}px`);
        if (prob.length) fails++;
        say(`${prob.length ? "FAIL" : "ok  "} ${label} [${envName}${k === "containersOn" ? ", container queries on" : ""}] "${sq(el.textContent)}" .${el.className.trim().replace(/\s+/g, ".")} (${w}) → color ${x.color} from ${x.colorFrom} · ${x.px}px (label ${labPx}px, small ${smPx}px) from ${x.sizeFrom} · weight ${x.weight}${prob.length ? " · " + prob.join("; ") : ""}`);
      }
    }
  }
}
// every rule in scope that could set color / size / weight on the due line and matches it, with where it is in the repo
function rulesOn(label, R, el, files = SRC) {
  const lines = new Set();
  for (const [envName, env] of Object.entries(ENVS)) for (const ca of [false, true]) for (const p of ["color", "font-size", "font-weight"]) for (const d of R.declsFor(el, p, env, ca)) if (!d.ua) lines.add(`   ${p}: ${d.value}${d.important ? " !important" : ""}  ←  ${d.sel}  (${d.spec.join(",")}) ${d.src}${d.conds ? " " + d.conds : ""} @ ${C.locate(REPO, files, d.sel, d.value)}`);
  say(`  rules matching ${label} "${sq(el.textContent)}":`); for (const l of lines) say(l);
}
const varOf = (R, el, name) => { const c = C.cascaded(R, el, name, ENVS.phone, false); return c.value == null ? null : c.value; };
function scopesOf(el, readLink) {
  const s = C.sheetsFor(el, { readLink });
  return s.root.host ? { shadow: s.own, document: s.outer } : { document: s.own };
}

async function fishDash(variant) {
  const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
  const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
  const LocalHass = require(path.join(REPO, "app/www/localhass.js")), FishLogic = require(path.join(REPO, "app/www/fishlogic.js"));
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = function () {}; w.scrollTo = () => {}; w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD("2026-12-22T12:00:00").getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(fs.readFileSync(path.join(REPO, f), "utf8"));
  w.FishLogic = FishLogic; w.customElements.define("ha-card", class extends w.HTMLElement {});
  const eq = [{ name: "FX6", kind: "canister", every: 60, last: "2026-11-26" }, { name: "Sponge", kind: "sponge", every: 30, last: "2026-11-24" }, { name: "HOB", kind: "hob", every: 10, last: "2026-12-01" }, { name: "Heater", kind: "heater", last: "2026-12-19" }];
  const lists = { tanks: [rec("Planted", { id: "pl", name: "Planted", group: "Fish", wcDays: 0, started: "2026-01-01", livestock: [], equipmentList: eq, doses: [{ what: "Easy Green", amount: 2, unit: "mL", every: 7 }, { what: "Excel" }] })],
    log: [rec("x", { id: "d1", type: "dose", date: "2026-12-15", tankId: "pl", what: "Easy Green", amount: 2, unit: "mL", sortKey: 5 })],
    supplies: [rec("Air Pump", { id: "g1", kind: "gear", gk: "air", every: 30, last: "2026-11-01" }), rec("RO Filter", { id: "g2", kind: "gear", gk: "rodi", every: 30, last: "2026-11-24" }), rec("UV Lamp", { id: "g5", kind: "gear", gk: "uv", every: 90, last: "2026-12-01" }), rec("UPS", { id: "g3", kind: "gear", gk: "ups", last: "2026-12-19" })] };
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const card = w.document.createElement("fish-room-card"); card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = local.hass; await tick(80);
  const RT = card.shadowRoot;
  if (variant) { const sty = RT.querySelector("style"); sty.textContent += card._accentCss("#ff00ff") + `.grid { gap: 7px; } .tile { padding: 7px 9px; } .tname { font-size: .95em; } .tstat { font-size: .85em; } .tsub { font-size: .74em; } .badge { font-size: .7em; }`; }
  // Room Equipment rows sit on the main page (Supplies section)
  const rg = [...RT.querySelectorAll(".rgrow .duebig")];
  const R1 = C.makeResolver(scopesOf(rg[0] || RT.firstElementChild));
  const themeVals = { red: resolveV(R1, RT.querySelector("ha-card"), "var(--t-late)"), amber: resolveV(R1, RT.querySelector("ha-card"), "var(--t-warn)"), muted: [resolveV(R1, RT.querySelector("ha-card"), "var(--t-soft)"), resolveV(R1, RT.querySelector("ha-card"), "var(--w-soft)")].filter(Boolean) };
  say(`# Fish Room card (dashboard)${variant ? " with page settings accent + compact density" : ""}: theme late ${themeVals.red}, warn ${themeVals.amber}, muted ${themeVals.muted.join(" / ")}`);
  say(`## Room Equipment rows (main page): ${rg.length}`);
  check("Fish card Room Equipment", R1, rg, themeVals, { row: ".rgrow", labelOf: (el) => el.closest(".supinfo").querySelector("b"), smallOf: (el) => el.closest(".supinfo").lastElementChild });
  if (!variant && rg[0]) rulesOn("Room Equipment", R1, rg.find((x) => /neg/.test(x.className)) || rg[0], ["cards/animal-room-cards.js", "cards/shared.js", "cards/applayout.js"]);
  RT.querySelector("[data-open]").click(); await tick(120);
  const due = [...RT.querySelectorAll("#ov .duebig")];
  const R2 = C.makeResolver(scopesOf(due[0]));
  say(`## tank popup Equipment + Regular Doses: ${due.length}`);
  check("Fish card tank popup", R2, due, themeVals, { smallOf: (el) => el.nextElementSibling && el.nextElementSibling.nextElementSibling });
  if (!variant) rulesOn("tank popup", R2, due.find((x) => /neg/.test(x.className)) || due[0], ["cards/animal-room-cards.js", "cards/shared.js", "cards/applayout.js"]);
}
function resolveV(R, el, v) { const s = el.ownerDocument.createElement("span"); s.setAttribute("style", `color: ${v}`); el.appendChild(s); const c = C.computed(R, s, "color", ENVS.phone, false).value; s.remove(); return c; }

async function siphonApp() {
  const A = require(path.join(REPO, "test/app-boot.js"));
  const files = {}, eq = [{ name: "FX6", kind: "canister", every: 60, last: "2026-11-26" }, { name: "Sponge", kind: "sponge", every: 30, last: "2026-11-18" }, { name: "HOB", kind: "hob", every: 10, last: "2026-12-01" }, { name: "Heater", kind: "heater", last: "2026-12-19" }];
  files["fishroom/tanks.json"] = J([rec("Planted", { id: "pl", name: "Planted", group: "Fish", wcDays: 0, started: "2026-01-01", livestock: [], equipmentList: eq, doses: [{ what: "Easy Green", amount: 2, unit: "mL", every: 7 }] })]);
  files["fishroom/supplies.json"] = J([rec("Air Pump", { id: "g1", kind: "gear", gk: "air", every: 30, last: "2026-11-01" }), rec("RO Filter", { id: "g2", kind: "gear", gk: "rodi", every: 30, last: "2026-11-20" }), rec("UV Lamp", { id: "g5", kind: "gear", gk: "uv", every: 90, last: "2026-12-01" })]);
  files["fishroom/log.json"] = J([rec("x", { id: "d1", type: "dose", date: "2026-12-13", tankId: "pl", what: "Easy Green", amount: 2, unit: "mL", sortKey: 5 })]);
  const h = await A.boot({ files });
  const card = h.card(), RT = card.shadowRoot;
  // the tank page
  const tile = RT.querySelector("[data-open]") || RT.querySelector("[data-tank]"); if (tile) { tile.click(); await tick(150); }
  let due = [...RT.querySelectorAll(".duebig")];
  for (const t of [...RT.querySelectorAll("[data-ttab],[data-tab]")]) { if (due.length) break; t.click(); await tick(100); due = [...RT.querySelectorAll(".duebig")]; }
  const anyEl = due[0] || RT.firstElementChild;
  const R = C.makeResolver(scopesOf(anyEl));
  const base = RT.querySelector(".app, ha-card, div") || RT.firstElementChild;
  const themeVals = { red: resolveV(R, base, "var(--t-late)"), amber: resolveV(R, base, "var(--t-warn)"), muted: [resolveV(R, base, "var(--t-soft)"), resolveV(R, base, "var(--w-soft)"), resolveV(R, base, "var(--a-mu)")].filter(Boolean) };
  say(`# Siphon app (layout: app, cards/applayout.js): theme late ${themeVals.red}, warn ${themeVals.amber}, muted ${themeVals.muted.join(" / ")}`);
  say(`## tank page due lines: ${due.length}`);
  check("Siphon app tank page", R, due, themeVals, { smallOf: (el) => el.nextElementSibling && el.nextElementSibling.nextElementSibling });
  if (due[0]) { rulesOn("Siphon app tank page", R, due.find((x) => /neg/.test(x.className)) || due[0], ["cards/animal-room-cards.js", "cards/shared.js", "cards/applayout.js"]); const pl = due.find((x) => !/neg|warnc/.test(x.className)); if (pl) rulesOn("Siphon app tank page (plain)", R, pl, ["cards/animal-room-cards.js", "cards/shared.js", "cards/applayout.js"]); }
  // Room Equipment: More → Room Equipment, or the Tanks filter chip "Supplies"
  const back = async () => { await h.back(); await tick(80); };
  await back(); await back();
  let rg = [...RT.querySelectorAll(".rgrow .duebig")];
  const chips = [...RT.querySelectorAll("button")].filter((b) => /Supplies|Equipment/.test(b.textContent));
  for (const b of chips) { if (rg.length) break; b.click(); await tick(150); rg = [...RT.querySelectorAll(".rgrow .duebig")]; }
  if (!rg.length) {
    const more = [...h.w.document.querySelectorAll("[data-nav],[data-tab],button")].filter((b) => /More/.test(b.textContent));
    for (const b of more) { b.click(); await tick(150); }
    for (const b of [...RT.querySelectorAll("button, [data-grp]")].filter((b) => /Room Equipment|Supplies/.test(b.textContent))) { if (rg.length) break; b.click(); await tick(150); rg = [...RT.querySelectorAll(".rgrow .duebig")]; }
  }
  say(`## Room Equipment rows in the app: ${rg.length}${rg.length ? "" : " (not reached in this harness)"}`);
  if (rg.length) { const R3 = C.makeResolver(scopesOf(rg[0])); check("Siphon app Room Equipment", R3, rg, themeVals, { row: ".rgrow", labelOf: (el) => el.closest(".supinfo").querySelector("b"), smallOf: (el) => el.closest(".supinfo").lastElementChild }); rulesOn("Siphon app Room Equipment", R3, rg.find((x) => /neg/.test(x.className)) || rg[0], ["cards/animal-room-cards.js", "cards/shared.js", "cards/applayout.js"]); }
}

async function reptileDash(variant) {
  const RR = require(path.join(REPO, "test/reptile-rig.js"));
  const seed = RR.SEED();
  Object.assign(seed["todo.reptiles"][0].description, { care: { mist: 3, water: 7, spot: 30 }, careSet: { spot: "2026-12-11" }, gear: [{ name: "Arcadia T5", kind: "uvb", every: 182, last: "2026-12-01" }, { name: "Cork Hide", kind: "other", last: "2026-12-11" }, { name: "Mat", kind: "heat", every: 10, last: "2026-12-01" }] });
  const ts = Date.parse("2026-12-19T08:00:00-07:00");
  seed["todo.reptile_log"].push({ uid: "c1", summary: "Misted", description: { id: "c1", animalId: "gtp", type: "care", care: "mist", what: "Misted", date: "2026-12-19", sortKey: ts, ts } });
  seed["todo.reptile_log"].push({ uid: "c2", summary: "Water", description: { id: "c2", animalId: "gtp", type: "care", care: "water", what: "Water Changed", date: "2026-12-10", sortKey: ts - 9 * 864e5, ts: ts - 9 * 864e5 } });
  const h = RR.make(seed); await h.ready();
  const card = h.w.document.querySelector("reptile-room-card"), RT = card.shadowRoot;
  if (variant) { const sty = RT.querySelector("style"); sty.textContent += card._accentCss("#ff00ff") + `.grid { gap: 7px; } .tile { padding: 7px 9px; } .tname { font-size: .95em; } .tstat { font-size: .85em; } .tsub { font-size: .74em; }`; }
  await h.click("[data-open='a1']");
  const due = [...RT.querySelectorAll(".modal .kv.care .duebig")];
  const R = C.makeResolver(scopesOf(due[0]));
  const base = RT.querySelector("ha-card");
  const themeVals = { red: resolveV(R, base, "var(--t-late)"), amber: resolveV(R, base, "var(--t-warn)"), muted: [resolveV(R, base, "var(--t-soft)"), resolveV(R, base, "var(--w-soft)")].filter(Boolean) };
  say(`# Reptiles card (dashboard)${variant ? " with page settings accent + compact density" : ""}: theme late ${themeVals.red}, warn ${themeVals.amber}, muted ${themeVals.muted.join(" / ")}`);
  say(`## animal popup Care / Gear: ${due.length}`);
  check("Reptiles card", R, due, themeVals, { smallOf: (el) => el.nextElementSibling && el.nextElementSibling.tagName === "DIV" ? el.nextElementSibling : null });
  if (!variant) rulesOn("Reptiles card", R, due.find((x) => /late/.test(x.className)) || due[0], ["cards/reptile-room-card.js", "cards/shared.js"]);
}

async function corkbarkApp() {
  const { boot } = require(path.join(REPO, "test/reptile-app-rig.js"));
  const T = await boot({}, Date.parse("2026-12-24T15:00:00"));
  const R0 = T.R;
  R0.db.lists.animals.push({ uid: "u-rex", summary: "Rex", status: "needs_action", description: J({ id: "rex", name: "Rex", group: "lizard", feedMode: "log", care: { mist: 3, water: 30, spot: 1 }, careSet: { mist: "2026-12-01", water: "2026-12-01", spot: "2026-12-23" },
    gear: [{ name: "Water Bowl", every: 30, last: "2026-10-28" }, { name: "Cork Hide", last: "2026-12-14" }], bulbs: [{ id: "b1", kind: "uvb", type: "t5", installed: "2025-11-01", months: 12 }, { id: "b2", kind: "uvb", type: "t5", installed: "2026-01-23", months: 12 }] }) });
  R0.refresh(); R0.render(); await T.click('[data-act="tab"][data-t="animals"]'); await T.click('[data-act="animal"][data-id="rex"]');
  const due = T.$$(".tdue");
  const readLink = (href) => { try { return fs.readFileSync(path.join(REPO, "apps/reptile/www", href.replace(/^\.\//, "")), "utf8"); } catch (e) { return null; } };
  const R = C.makeResolver(scopesOf(due[0], readLink));
  const rootEl = T.w.document.documentElement;
  const themeVals = { red: resolveV(R, T.w.document.body, "var(--late, var(--bad))"), amber: resolveV(R, T.w.document.body, "var(--warn)"), muted: [resolveV(R, T.w.document.body, "var(--muted)")] };
  // Corkbark's own classes: read what .late / .warn and .tx say on their own
  const probe = (cls) => { const s = T.w.document.createElement("div"); s.className = cls; T.w.document.body.appendChild(s); const v = C.computed(R, s, "color", ENVS.phone, false); s.remove(); return v; };
  const pl = probe("late"), pw = probe("warn"), pm = C.computed(R, due[0].closest(".trow").querySelector(".tx"), "color", ENVS.phone, false);
  themeVals.red = pl.value; themeVals.amber = pw.value; themeVals.muted = [pm.value];
  say(`# Corkbark app (apps/reptile/www/styles.css): .late ${pl.value} (${pl.from && pl.from.sel}), .warn ${pw.value} (${pw.from && pw.from.sel}), the row's small line (.trow .tx) ${pm.value} (${pm.from && pm.from.sel})`);
  say(`## animal page Care / Gear / UVB rows: ${due.length}`);
  check("Corkbark app", R, due, themeVals, { row: ".trow", labelOf: (el) => el.closest(".trow").querySelector(".tn"), smallOf: (el) => el.closest(".trow").querySelector(".tx") });
  rulesOn("Corkbark app", R, due.find((x) => /late/.test(x.className)) || due[0], ["apps/reptile/www/styles.css"]);
}

async function isopodDash(variant) {
  const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
  const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window, RealDate = w.Date, t0 = RealDate.now(), fixed = RealDate.parse("2026-12-22T19:00:00Z");
  w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed + RealDate.now() - t0); } static now() { return fixed + RealDate.now() - t0; } };
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js"]) w.eval(fs.readFileSync(path.join(REPO, f), "utf8"));
  const data = { "todo.isopods": [{ uid: "b1", summary: "Rubber Ducky", status: "needs_action", description: J({ added: "2026-11-01", last_care: "2026-12-17", protein: "2026-12-02", calcium: "2026-12-21", litter: "2026-12-01", every: { mist: 7, protein: 14, calcium: 30, litter: 30 }, count: 30 }) }], "todo.isopod_log": [], "todo.isopod_notes": [] };
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c);
  c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async (m) => ({ response: { [m.target && m.target.entity_id]: { items: data[m.target && m.target.entity_id] || [] } } }) }, callService: async () => ({}) };
  await tick(80);
  const RT = c.shadowRoot;
  if (variant) { const sty = RT.querySelector("style"); sty.textContent += c._accentCss("#ff00ff") + `.grid { gap: 7px; } .tile { padding: 7px 9px; } .tname { font-size: .95em; } .tstat { font-size: .85em; } .tsub { font-size: .74em; }`; }
  RT.querySelector("[data-open='Rubber Ducky']").click(); await tick(80);
  const due = [...RT.querySelectorAll("#ov .duebig")];
  const R = C.makeResolver(scopesOf(due[0]));
  const base = RT.querySelector("ha-card") || RT.firstElementChild;
  const probe = (cls) => { const s = w.document.createElement("span"); s.className = cls; base.appendChild(s); const v = C.computed(R, s, "color", ENVS.phone, false).value; s.remove(); return v; };
  const themeVals = { red: probe("neg"), amber: probe("bad"), muted: [probe("muted")] };
  say(`# Isopods card (dashboard)${variant ? " with page settings accent + compact density" : ""}: .neg ${themeVals.red}, .bad ${themeVals.amber}, .muted ${themeVals.muted}`);
  say(`## colony popup Status rows: ${due.length}`);
  check("Isopods card", R, due, themeVals, { smallOf: (el) => el.nextElementSibling && el.nextElementSibling.nextElementSibling });
  if (!variant) rulesOn("Isopods card", R, due.find((x) => /neg/.test(x.className)) || due[0], ["cards/isopod-room-card.js", "cards/shared.js"]);
}

async function leafApp() {
  const D = require(path.join(REPO, "test/d9leaf.js"));
  const a = await D.app({ freeColonies: 99 });
  await a.seed({ tanks: [{ summary: "Rubber Ducky", d: { id: "b1", added: "2026-11-01", last_care: "2026-12-17", protein: "2026-12-02", calcium: "2026-12-21", litter: "2026-12-01", every: { mist: 7, protein: 14, calcium: 30, litter: 30 }, count: 30 } }] });
  await a.open("Rubber Ducky");
  const due = a.$$(".duebig");
  const R = C.makeResolver(scopesOf(due[0]));
  const base = a.sr().querySelector("ha-card") || a.sr().firstElementChild;
  const probe = (cls) => { const s = a.w.document.createElement("span"); s.className = cls; base.appendChild(s); const v = C.computed(R, s, "color", ENVS.phone, false).value; s.remove(); return v; };
  const themeVals = { red: probe("neg"), amber: probe("bad"), muted: [probe("muted")] };
  say(`# Leaflitter app (isolayout.js APP.css): .neg ${themeVals.red}, .bad ${themeVals.amber}, .muted ${themeVals.muted}`);
  say(`## colony page Status rows: ${due.length}`);
  check("Leaflitter app", R, due, themeVals, { smallOf: (el) => el.nextElementSibling && el.nextElementSibling.nextElementSibling });
  if (due[0]) rulesOn("Leaflitter app", R, due.find((x) => /neg/.test(x.className)) || due[0], ["apps/isopod/src/isolayout.js", "cards/isopod-room-card.js", "cards/shared.js"]);
}

(async () => {
  for (const [n, f] of [["fish dashboard", () => fishDash(false)], ["fish dashboard accent", () => fishDash(true)], ["siphon app", siphonApp], ["reptile dashboard", () => reptileDash(false)], ["reptile dashboard accent", () => reptileDash(true)], ["corkbark app", corkbarkApp], ["isopod dashboard", () => isopodDash(false)], ["isopod dashboard accent", () => isopodDash(true)], ["leaflitter app", leafApp]]) {
    try { await f(); } catch (e) { fails++; say(`FAIL ${n}: harness error ${e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e}`); }
    say("");
  }
  const unk = new Set([...ENVS.phone.unknown, ...ENVS.desktop.unknown]);
  if (unk.size) say(`(media features read as false: ${[...unk].join(", ")})`);
  if (C.BAD.size) say(`(selectors jsdom couldn't match, read as not matching: ${[...C.BAD].join(" | ")})`);
  say(`${fails} FAIL`);
  fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "css-cascade.txt"), out.join("\n") + "\n");
  process.exit(0);
})();
