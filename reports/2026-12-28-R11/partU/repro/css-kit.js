// R11 part U (new): the Due First colors on the NEW LOOK, read by the CSS cascade (cascade-lib.js; jsdom's getComputedStyle
// ignores specificity). R10's css-cascade.js booted the apps through the repo's rigs (test/app-boot.js, reptile-app-rig.js,
// d9leaf.js), which never load apps/shared/appkit.js, so on c1ebc77 its app lines are the old look. Here each app boots
// with the kit (lib.js, cork-lib.js, iso-kit.js: the kit's CSS is the <style data-appkit> jsdom gets, as an older WebView
// does), with one red, one amber and one plain job, and every due line is checked:
//   detail page: the Due First big line (Corkbark .tdue, Siphon / Leaflitter .duebig) is the app's red / amber for its
//     class, a plain one isn't colored or muted, bold and bigger than its small line;
//   main list: the kit row's status words (.k-row-sub) and dot (.k-dot) are red / amber / plain as the item's status is,
//     and the same red / amber as the detail page (one red, one amber per app).
// Two viewports, container queries both ways. FAIL lines name the rule that set the color.
//   REPO=<checkout> node css-kit.js   (output OUT/out/css-kit.txt)
const fs = require("fs"), path = require("path");
const OUT = path.resolve(__dirname, "..");
const C = require("./cascade-lib.js");
const J = JSON.stringify, sq = (s) => String(s || "").replace(/\s+/g, " ").trim(), tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const ENVS = { phone: { w: 390, h: 844, touch: true, dark: true, unknown: new Set() }, desktop: { w: 1280, h: 900, touch: false, dark: false, unknown: new Set() } };
const out = []; let fails = 0; const say = (s) => { out.push(s); console.log(s); };
const norm = (c) => String(c || "").replace(/\s+/g, "");
// (the kit's sheet is adopted by each card's shadow root in a WebView: app.js:203, isoapp.js:785; jsdom has no
// constructable sheets, and its <style> fallback is wiped by the card's next innerHTML draw, so it is added here after the
// shadow root's own <style> elements, where adopted sheets sit in the cascade)
let KITCSS = null;
function scopesOf(el, readLink) { const s = C.sheetsFor(el, { readLink }); const kit = KITCSS && !s.own.some((x) => x.text === KITCSS) ? [{ text: KITCSS, src: "appkit.js (adopted)" }] : []; return s.root.host ? { shadow: [...s.own, ...kit], document: s.outer } : { document: s.own }; }
function colorOf(R, el, env = ENVS.phone, ca = false) { const v = C.computed(R, el, "color", env, ca); return { value: norm(v.value), from: v.from ? `${v.from.sel} (${v.from.src || ""})` : "?" }; }
function bgOf(R, el, env = ENVS.phone, ca = false) {
  let v = C.cascaded(R, el, "background-color", env, ca); if (v.value == null) v = C.cascaded(R, el, "background", env, ca);
  if (v.value == null) return { value: "", from: "none" };
  const sp = el.ownerDocument.createElement("span"); sp.setAttribute("style", `color: ${v.value}`); el.appendChild(sp); const c = colorOf(R, sp, env, ca).value; sp.remove();
  return { value: c, from: v.from ? `${v.from.sel}` : "?" };
}
const probe = (R, host, cls, tag = "span") => { const d = host.ownerDocument.createElement(tag); d.className = cls; host.appendChild(d); const v = colorOf(R, d); d.remove(); if (process.env.WHY) console.log(`  probe .${cls} in ${host.tagName}.${host.className}: ${v.value} from ${v.from}`); return v.value; };
const want = (cls) => (/\b(neg|late)\b/.test(cls) ? "red" : /\b(warnc|warn|bad)\b/.test(cls) ? "amber" : "plain");
function line(label, R, el, pal, small) {
  for (const [en, env] of Object.entries(ENVS)) for (const ca of [false, true]) {
    const e = C.explain(R, el, env)[ca ? "containersOn" : "containersOff"], col = norm(e.color), w = want(el.className), prob = [];
    if (w === "red" && col !== pal.red) prob.push(`red line is ${e.color}, not ${pal.red}`);
    if (w === "amber" && col !== pal.amber) prob.push(`amber line is ${e.color}, not ${pal.amber}`);
    if (w === "plain" && (col === pal.red || col === pal.amber || pal.muted.includes(col))) prob.push(`plain line is ${e.color}`);
    if (!(e.weight >= 600)) prob.push(`weight ${e.weight}`);
    const sm = small ? C.explain(R, small, env)[ca ? "containersOn" : "containersOff"] : null;
    if (sm && !(e.px > sm.px)) prob.push(`size ${e.px}px not above the small line's ${sm.px}px`);
    if (prob.length) fails++;
    if (prob.length || (en === "phone" && !ca)) say(`${prob.length ? "FAIL" : "ok  "} ${label} [${en}${ca ? ", container queries on" : ""}] "${sq(el.textContent).slice(0, 60)}" .${el.className.trim().replace(/\s+/g, ".")} (${w}) → ${e.color} from ${e.colorFrom} · ${e.px}px${sm ? ` (small ${sm.px}px)` : ""} · ${e.weight}${prob.length ? " · " + prob.join("; ") : ""}`);
  }
}
function rowCheck(label, R, sub, dot, lv, pal) {
  const w = lv === "late" ? "red" : lv === "warn" ? "amber" : "plain", c = colorOf(R, sub), d = dot ? bgOf(R, dot) : null, prob = [];
  if (w === "red" && c.value !== pal.red) prob.push(`words ${c.value} (${c.from}), not the detail page's red ${pal.red}`);
  if (w === "amber" && c.value !== pal.amber) prob.push(`words ${c.value} (${c.from}), not the detail page's amber ${pal.amber}`);
  if (w === "plain" && (c.value === pal.red || c.value === pal.amber)) prob.push(`plain words colored ${c.value}`);
  if (d && w === "red" && d.value !== pal.red) prob.push(`dot ${d.value} (${d.from}), not red ${pal.red}`);
  if (d && w === "amber" && d.value !== pal.amber) prob.push(`dot ${d.value} (${d.from}), not amber ${pal.amber}`);
  if (prob.length) fails++;
  say(`${prob.length ? "FAIL" : "ok  "} ${label} main list "${sq(sub.textContent).slice(0, 50)}" (${w}) → words ${c.value}${d ? `, dot ${d.value}` : ""}${prob.length ? " · " + prob.join("; ") : ""}`);
}
const rec = (s, d, status = "needs_action") => ({ uid: `u-${d.id}`, summary: s, status, description: J({ updated: 1, v: 1, ...d }) });

async function corkbark() {
  const CL = require("./cork-lib.js");
  const animals = [
    rec("Rex", { id: "rex", name: "Rex", group: "lizard", feedMode: "log", care: { mist: 3, water: 30, spot: 1 }, careSet: { mist: "2026-12-01", water: "2026-11-25", spot: "2026-12-23" }, gear: [{ name: "Water Bowl", every: 30, last: "2026-10-28" }, { name: "Cork Hide", last: "2026-12-14" }] }),
    rec("Ada", { id: "ada", name: "Ada", group: "snake", feedDays: 7, care: { water: 3 }, careSet: { water: "2026-12-21" } }),
    rec("Gus", { id: "gus", name: "Gus", group: "lizard", feedMode: "log", care: { water: 30 }, careSet: { water: "2026-12-20" } }),
  ];
  const log = [rec("Ada fed", { id: "l1", animalId: "ada", type: "feed", date: "2026-12-17", sortKey: 1, ts: 1 })];
  const h = await CL.boot(CL.REPO, { "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]" }, Date.parse("2026-12-24T15:00:00"));
  say(`# Corkbark (the kit loaded: ${!!h.w.APPKIT}, <style data-appkit> ${h.$$("style[data-appkit]").length}); errors ${h.errors.length ? h.errors.join(" | ") : "none"}`);
  const readLink = (href) => { try { return fs.readFileSync(path.join(CL.REPO, "apps/reptile/www", href.replace(/^\.\//, "")), "utf8"); } catch (e) { return null; } };
  await h.openAnimal("Rex");
  const due = h.$$(".tdue");
  if (!due.length) { fails++; return say("FAIL Corkbark: no Due First lines on Rex's page"); }
  const R = C.makeResolver(scopesOf(due[0], readLink)), body = h.w.document.body;
  const pal = { red: probe(R, body, "late"), amber: probe(R, body, "warn"), muted: [colorOf(R, due[0].closest(".trow").querySelector(".tx")).value] };
  const kr = probe(R, body, "k-row-sub late"), kw = probe(R, body, "k-row-sub warn");
  say(`palette: .late ${pal.red} · .warn ${pal.amber} · small line ${pal.muted[0]} · the kit's .k-row-sub.late ${kr} / .warn ${kw}`);
  if (kr !== pal.red || kw !== pal.amber) { fails++; say(`FAIL Corkbark: the kit's red / amber (${kr} / ${kw}) aren't the animal page's (${pal.red} / ${pal.amber})`); }
  for (const el of due) line("Corkbark animal page", R, el, pal, el.closest(".trow").querySelector(".tx"));
  await h.tab("animals");
  for (const a of h.R.model.animals) {
    const row = h.$(`.k-row[data-id="${a.id}"]`) || h.$(`[data-act="animal"][data-id="${a.id}"]`); if (!row) { fails++; say(`FAIL Corkbark: no main list row for ${a.name}`); continue; }
    const sub = row.querySelector(".k-row-sub.ast") || row.querySelector(".ast"), dot = row.querySelector(".k-dot");
    const lv = /late/.test(sub.className) ? "late" : /warn/.test(sub.className) ? "warn" : "";
    const st = a.status, wantLv = st === "late" ? "late" : st === "due" ? "warn" : "";
    if (lv !== wantLv && !(st === "ok" && lv === "")) { fails++; say(`FAIL Corkbark ${a.name}: status ${st} but the row's class says "${lv}"`); }
    rowCheck(`Corkbark ${a.name} (${st}: "${a.statusText}")`, R, sub, dot, lv, pal);
  }
}

async function leaflitter() {
  const REPO = path.resolve(process.env.REPO || "/root/w/r11wU");
  const B = require("./iso-kit.js")(REPO);
  const bins = [
    rec("Rubber Ducky", { id: "b1", added: "2026-11-01", last_care: "2026-12-17", protein: "2026-12-02", calcium: "2026-12-21", litter: "2026-12-01", every: { mist: 7, protein: 14, calcium: 30, litter: 30 }, count: 30 }, "completed"),
    rec("Dairy Cow", { id: "b2", added: "2026-11-01", last_care: "2026-12-23", protein: "2026-12-10", calcium: "2026-12-21", every: { mist: 7, protein: 14, calcium: 30 }, count: 40 }, "completed"),
    rec("Powder Blue", { id: "b3", added: "2026-11-01", last_care: "2026-12-23", protein: "2026-12-20", calcium: "2026-12-21", every: { mist: 7, protein: 14, calcium: 30 }, count: 20 }, "completed"),
  ];
  const a = await B.boot({ files: { "fishroom/tanks.json": J(bins), "fishroom/log.json": "[]", "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" }, freeColonies: 99 });
  await tick(200);
  const card = a.card, RT = card.shadowRoot; KITCSS = a.w.APPKIT && a.w.APPKIT.css;
  say(`\n# Leaflitter (the kit loaded: ${!!a.w.APPKIT}, kit styles in the card ${RT.querySelectorAll("style[data-appkit]").length}, document ${a.w.document.querySelectorAll("style[data-appkit]").length})`);
  // main list rows first (read before the colony page opens: the card's next draw replaces them)
  const tile = RT.querySelector('[data-open="Rubber Ducky"]'); if (!tile) { fails++; return say("FAIL Leaflitter: no Rubber Ducky row"); }
  const R0 = C.makeResolver(scopesOf(tile));
  const listInfo = [...RT.querySelectorAll("[data-open]")].filter((r) => r.classList.contains("k-row") || r.classList.contains("k-pcard")).map((r) => {
    const sub = [...r.querySelectorAll(".k-row-sub")].find((x) => /\b(late|warn|ok)\b/.test(x.className)) || r.querySelector(".k-row-sub"), dot = r.querySelector(".k-dot");
    return { name: r.getAttribute("data-open"), text: sub ? sq(sub.textContent) : "", lv: sub ? (/\blate\b/.test(sub.className) ? "late" : /\bwarn\b/.test(sub.className) ? "warn" : "") : null, words: sub ? colorOf(R0, sub) : null, dot: dot ? bgOf(R0, dot) : null };
  });
  const kitRed = probe(R0, RT.firstElementChild, "k-row-sub late"), kitAmber = probe(R0, RT.firstElementChild, "k-row-sub warn");
  tile.click(); await tick(120);
  const due = [...RT.querySelectorAll(".duebig")];
  if (!due.length) { fails++; return say("FAIL Leaflitter: no Due First lines on the colony page"); }
  const R = C.makeResolver(scopesOf(due[0])), base = RT.firstElementChild;
  const pal = { red: probe(R, base, "neg"), amber: probe(R, base, "bad"), muted: [probe(R, base, "muted")] };
  say(`palette (colony page): .neg ${pal.red} · .bad ${pal.amber} · .muted ${pal.muted[0]} · the kit's .k-row-sub.late ${kitRed} / .warn ${kitAmber} (main list)`);
  if (kitRed !== pal.red || kitAmber !== pal.amber) { fails++; say(`FAIL Leaflitter: the main list's red / amber (${kitRed} / ${kitAmber}, the kit's --k-late / --k-warn) aren't the colony page's Due First red / amber (${pal.red} / ${pal.amber})`); }
  for (const el of due) line("Leaflitter colony page", R, el, pal, el.nextElementSibling && el.nextElementSibling.nextElementSibling);
  for (const x of listInfo) {
    if (x.lv == null) { say(`(Leaflitter ${x.name}: the row has no status line)`); continue; }
    const w = x.lv === "late" ? "red" : x.lv === "warn" ? "amber" : "plain", prob = [];
    if (w === "red" && x.words.value !== kitRed) prob.push(`words ${x.words.value}`);
    if (w === "amber" && x.words.value !== kitAmber) prob.push(`words ${x.words.value}`);
    if (w === "plain" && (x.words.value === kitRed || x.words.value === kitAmber)) prob.push(`plain words colored ${x.words.value}`);
    if (x.dot && w === "red" && x.dot.value !== kitRed) prob.push(`dot ${x.dot.value}`);
    if (x.dot && w === "amber" && x.dot.value !== kitAmber) prob.push(`dot ${x.dot.value}`);
    if (prob.length) fails++;
    say(`${prob.length ? "FAIL" : "ok  "} Leaflitter ${x.name} main list "${x.text}" (${w}) → words ${x.words.value}${x.dot ? `, dot ${x.dot.value}` : ""}${prob.length ? " · " + prob.join("; ") : ""}`);
  }
}

async function siphon() {
  const L = require("./lib.js");
  const eq = [{ name: "FX6", kind: "canister", every: 60, last: "2026-11-26" }, { name: "Sponge", kind: "sponge", every: 30, last: "2026-11-18" }, { name: "HOB", kind: "hob", every: 10, last: "2026-12-01" }];
  const files = { "fishroom/tanks.json": J([rec("Planted", { id: "pl", name: "Planted", group: "Fish", wcDays: 7, lastWc: "2026-12-10", started: "2026-01-01", livestock: [], equipmentList: eq }), rec("Shrimp", { id: "sh", name: "Shrimp", group: "Shrimp", wcDays: 7, lastWc: "2026-12-12", started: "2026-01-01", livestock: [] }), rec("Betta", { id: "bt", name: "Betta", group: "Fish", wcDays: 7, lastWc: "2026-12-18", started: "2026-01-01", livestock: [] })]),
    "fishroom/log.json": J([rec("wc1", { id: "w1", type: "wc", date: "2026-12-10", tankId: "pl", pct: 30, sortKey: 1 }), rec("wc2", { id: "w2", type: "wc", date: "2026-12-12", tankId: "sh", pct: 30, sortKey: 2 }), rec("wc3", { id: "w3", type: "wc", date: "2026-12-18", tankId: "bt", pct: 30, sortKey: 3 })]) };
  L.setClock("2026-12-19T09:00:00");
  const h = await L.boot({ read: L.newReader(), files });
  const c = h.card(), RT = c.shadowRoot; KITCSS = h.w.APPKIT && h.w.APPKIT.css;
  Object.assign(c._state, { appTab: "tanks", open: null, modal: null }); await c._render(); await tick(200);
  say(`\n# Siphon (the kit loaded: ${!!h.w.APPKIT}, kit styles in the card ${RT.querySelectorAll("style[data-appkit]").length}); errors ${h.errors.length ? h.errors.join(" | ") : "none"}`);
  const rows = [...RT.querySelectorAll("#tanks [data-open]")];
  if (!rows.length) { fails++; return say("FAIL Siphon: no Tanks rows"); }
  const R0 = C.makeResolver(scopesOf(rows[0]));
  const info = rows.map((r) => ({ name: r.getAttribute("aria-label") || sq(r.textContent).slice(0, 30), sub: r.querySelector(".due, .k-row-sub"), dot: r.querySelector(".due i, .k-dot") }));
  (RT.querySelector('#tanks [data-open="u-pl"]') || rows[0]).click(); await tick(200);
  let due = [...RT.querySelectorAll(".duebig")];
  for (const t of [...RT.querySelectorAll("[data-ttab],[data-tab],.k-tabs button")]) { if (due.length) break; t.click(); await tick(120); due = [...RT.querySelectorAll(".duebig")]; }
  if (!due.length) { fails++; return say("FAIL Siphon: no Due First lines on the tank page"); }
  const R = C.makeResolver(scopesOf(due[0])), base = RT.querySelector(".app, ha-card, div") || RT.firstElementChild;
  const rv = (v) => { const s = base.ownerDocument.createElement("span"); s.setAttribute("style", `color: ${v}`); base.appendChild(s); const x = colorOf(R, s).value; s.remove(); return x; };
  const pal = { red: rv("var(--t-late)"), amber: rv("var(--t-warn)"), muted: [rv("var(--t-soft)"), rv("var(--w-soft)"), rv("var(--a-mu)")].filter(Boolean) };
  say(`palette (tank page): late ${pal.red} · warn ${pal.amber} · muted ${pal.muted.join(" / ")} · kit --k-late ${rv("var(--k-late)")} / --k-warn ${rv("var(--k-warn)")}`);
  for (const el of due) line("Siphon tank page", R, el, pal, el.nextElementSibling && el.nextElementSibling.nextElementSibling);
  for (const x of info) {
    if (!x.sub) { say(`(Siphon ${x.name}: no status line on the row)`); continue; }
    const m = /lv-(\w+)/.exec(x.sub.className) || /\b(late|warn)\b/.exec(x.sub.className);
    const lv = m ? ({ late: "late", over: "late", red: "late", warn: "warn", due: "warn", amber: "warn" }[m[1]] || "") : "";
    rowCheck(`Siphon ${x.name} (class ${x.sub.className})`, R0, x.sub, x.dot, lv, pal);
  }
}

(async () => {
  for (const [n, f] of [["corkbark", corkbark], ["leaflitter", leaflitter], ["siphon", siphon]]) { try { await f(); } catch (e) { fails++; say(`FAIL ${n}: harness error ${e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e}`); } }
  if (C.BAD.size) say(`(selectors jsdom couldn't match, read as not matching: ${[...C.BAD].slice(0, 8).join(" | ")})`);
  say(`\n${fails} FAIL`);
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "css-kit.txt"), out.join("\n") + "\n"); process.exit(0);
})();
