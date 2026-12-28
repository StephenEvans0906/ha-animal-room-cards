// R8 part L, spec point 2: the colors, size and weight the Due First rows actually get, worked out from the CSS cascade
// (cascade-lib.js: specificity, order, !important, :host, inherit, var()), not from class names, in Leaflitter's colony
// popup (test/iso-boot.js, clock Thu Dec 24 2026, phone width 390px) and on the dashboard card (1024px), for every
// urgency state. Chromium isn't installed, so nothing is rendered.
// Run: REPO=<checkout> node r8L-cascade.js  → out/r8L-cascade.txt   (WIDTH=<px> to change the phone width)
const path = require("path");
const fs = require("fs");
const { REPO, app, tick, show } = require("./lib.js");
const { Cascade, textsOf } = require("./cascade-lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const OUTF = process.env.OUTF || "r8L-cascade.txt";

// colonies, today = 2026-12-24 (mist every 7, protein 14, calcium 30 by default)
const BINS = [
  { summary: "Plain 4d", d: { id: "c1", added: "2026-11-01", count: 30, last_care: "2026-12-21", protein: "2026-12-20", calcium: "2026-12-20", topup: "2026-12-20", every: { topup: 30 } } },
  { summary: "Soon 3d", d: { id: "c2", added: "2026-11-01", count: 30, last_care: "2026-12-20", protein: "2026-12-13", calcium: "2026-11-26" } },
  { summary: "Today", d: { id: "c3", added: "2026-11-01", count: 30, last_care: "2026-12-17", protein: "2026-12-10", calcium: "2026-11-24" } },
  { summary: "Overdue", d: { id: "c4", added: "2026-11-01", count: 30, last_care: "2026-12-10", protein: "2026-11-20", calcium: "2026-10-01" } },
  { summary: "Checked Late", status: "completed", d: { id: "c5", added: "2026-11-01", count: 30, last_care: "2026-12-10" } },
  { summary: "Checked Never", status: "completed", d: { id: "c6", added: "2026-11-01", count: 30 } },
  { summary: "No Added", d: { id: "c7", count: 30 } },
  { summary: "No Schedule", d: { id: "c8", added: "2026-11-01", count: 30, last_care: "2026-12-20", protein: "2026-12-15", every: { mist: 0, protein: 0, calcium: 0 } } },
  { summary: "No Schedule Checked", status: "completed", d: { id: "c9", added: "2026-11-01", count: 30, last_care: "2026-12-24", every: { mist: 0, protein: 0, calcium: 0 } } },
  { summary: "Springs", d: { id: "c10", kind: "springtail", added: "2026-11-01", last_care: "2026-12-22" } },
];
const ROWS = ["Misted + Fed", "Protein", "Calcium", "Litter / Substrate"];

function rowsOf(root, host, doc, width) {
  const T = textsOf(root, doc), C = new Cascade(T.shadow, T.page, width);
  const out = [];
  for (const kv of root.querySelectorAll(".modal .kv")) {
    const k = txt(kv.children[0]); if (!ROWS.includes(k)) continue;
    const label = kv.children[0], val = kv.children[1], big = val.querySelector(".duebig"), small = big ? big.parentNode.querySelector(".muted.small") : null;
    if (!big) { out.push({ k, plain: txt(val) }); continue; }
    const c = C.color(big, host), fs1 = C.fontSize(big, host), fw = C.fontWeight(big, host);
    const lc = C.color(label, host), lfs = C.fontSize(label, host);
    const sc = small ? C.color(small, host) : null, sfs = small ? C.fontSize(small, host) : null, sfw = small ? C.fontWeight(small, host) : null;
    const vc = C.color(val, host);
    out.push({ k, big: txt(big), cls: big.className.replace("duebig", "").trim() || "plain", small: small ? txt(small) : null,
      color: c.value, colorBy: c.chain[c.chain.length - 1], colorChain: c.chain, px: fs1.px, pxBy: fs1.rule, w: fw.w, wBy: fw.rule,
      label: `${lc.value} ${lfs.px.toFixed(2)}px`, smallC: sc ? `${sc.value} ${sfs.px.toFixed(2)}px w${sfw.w}` : null, valColor: vc.value });
  }
  return out;
}
function print(rows, verbose) {
  for (const r of rows) {
    if (r.plain != null) { say(`   ${r.k.padEnd(18)} (no due line) ${show(r.plain)}`); continue; }
    say(`   ${r.k.padEnd(18)} BIG ${show(r.big)} [${r.cls}] → color ${r.color} · ${r.px.toFixed(2)}px · weight ${r.w}`);
    say(`   ${"".padEnd(18)}   small ${show(r.small)} → ${r.smallC} · label ${r.label} · row value ${r.valColor}`);
    if (verbose) { say(`   ${"".padEnd(18)}   color chain: ${r.colorChain.join("  ⟶  ")}`); say(`   ${"".padEnd(18)}   size: ${r.pxBy} · weight: ${r.wBy}`); }
  }
}

(async () => {
  const W = +(process.env.WIDTH || 390);
  const a = await app();
  const seed = async () => a.seed({ tanks: BINS.map((x) => ({ ...x })), log: [], supplies: [] });
  const summary = {};
  const run = async (label, verboseFirst = true) => {
    say(`\n=== ${label} (width ${W}px)`);
    let first = verboseFirst;
    for (const b of BINS) {
      try { await a.open(b.summary); } catch (e) { say(`${b.summary}: ${e.message}`); continue; }
      const rows = rowsOf(a.card.shadowRoot, a.card, a.w.document, W);
      say(`${b.summary}:`); print(rows, first); first = false;
      for (const r of rows) if (r.big != null) { const key = `${label} | [${r.cls}]${/^✅/.test(r.big) ? " ✅" : ""}${/Sitter|Tended|Ago|Never/.test(r.big) ? ` "${r.big.replace(/\d+d/, "Nd")}"` : ""}`; (summary[key] = summary[key] || new Set()).add(`${r.color} ${r.px.toFixed(2)}px w${r.w}`); }
      await a.closeAll();
    }
  };
  await seed(); await run("phone, no trip");
  a.A.maintSave({ days: [1], mode: "closest" }); await tick(100); await seed(); await run("phone, Maintenance Days Mon", false);
  a.A.maintSave({ days: [], mode: "closest" }); await tick(100);
  await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: true, from: "2026-12-22", to: "2026-12-30" }); await tick(100); await seed();
  await run("phone, on a trip", false);
  await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: false }); await tick(100);
  // large text (Android font size): the card gets "bigtext"
  a.card.classList.add("bigtext"); await seed(); await run("phone, bigtext", false); a.card.classList.remove("bigtext");

  // ===== dashboard =====
  const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
  const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {};
  const RD = w.Date, t0 = RD.now(), fixed = new RD("2026-12-24T10:00:00").getTime();
  w.Date = class extends RD { constructor(...x) { if (x.length) super(...x); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  store.lists.tanks = BINS.map((x, i) => ({ uid: `ha-b-${i}`, summary: x.summary, status: x.status || "needs_action", description: JSON.stringify(x.d) }));
  store.lists.log = []; store.lists.supplies = [];
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await tick(250);
  const sr = c.shadowRoot;
  say(`\n=== dashboard (Isopod Grove card, width 1024px)`);
  let first = true;
  for (const b of BINS) {
    for (let i = 0; i < 3 && sr.querySelector("#close"); i++) { sr.querySelector("#close").click(); await tick(60); }
    const tile = [...sr.querySelectorAll("[data-open]")].find((x) => x.dataset.open === b.summary); if (!tile) { say(`no tile ${b.summary}`); continue; }
    tile.click(); await tick(150);
    const rows = rowsOf(sr, c, w.document, 1024);
    say(`${b.summary}:`); print(rows, first); first = false;
    for (const r of rows) if (r.big != null) { const key = `dashboard | [${r.cls}]${/^✅/.test(r.big) ? " ✅" : ""}${/Sitter|Tended|Ago|Never/.test(r.big) ? ` "${r.big.replace(/\d+d/, "Nd")}"` : ""}`; (summary[key] = summary[key] || new Set()).add(`${r.color} ${r.px.toFixed(2)}px w${r.w}`); }
  }
  say("\n=== summary: every state → what the cascade gives the big line");
  for (const [k, v] of Object.entries(summary)) say(`${k} → ${[...v].join(" | ")}`);
  fs.writeFileSync(path.join(__dirname, "..", process.env.OUTDIR || "out", OUTF), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
