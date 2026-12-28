// R7 part L: the new "Due First" rows in Leaflitter's colony popup (cards/isopod-room-card.js dueFirst), on the phone app
// (test/iso-boot.js, clock Thu Dec 24 2026) and on the dashboard (test1201's mount, real clock).
// For each colony shape: every schedule row's big line (text and urgency class), its small line, the colour the big line
// actually gets from the card's style sheets (a specificity cascade worked out here, since jsdom has no layout), and what the
// tile, the Today list (dueSchedule) and the Pet Sitter Sheet say about the same schedule.
// Run: REPO=<checkout> node r7L-duefirst.js   → out/r7L-duefirst.txt
const path = require("path");
const fs = require("fs");
const { REPO, app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");

// --- a small CSS cascade: which rule's `color` wins on an element (specificity, !important, order) ---
function specOf(sel) {
  let s = sel.replace(/::?(before|after|first-line|first-letter|placeholder|selection)\b/g, " ");
  let a = 0, b = 0, c = 0;
  s = s.replace(/:(not|is|where|has)\(([^)]*)\)/g, (m, k, inner) => { if (k !== "where") { const x = specOf(inner); a += x[0]; b += x[1]; c += x[2]; } return " "; });
  a += (s.match(/#[\w-]+/g) || []).length;
  b += (s.match(/\.[\w-]+/g) || []).length + (s.match(/\[[^\]]*\]/g) || []).length + (s.match(/:[\w-]+(\([^)]*\))?/g) || []).length;
  c += (s.replace(/#[\w-]+|\.[\w-]+|\[[^\]]*\]|:[\w-]+(\([^)]*\))?/g, " ").match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) || []).length;
  return [a, b, c];
}
const cmp = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
function colorOf(el, root, prop = "color") {
  const CSSOM = require(path.join(REPO, "node_modules/rrweb-cssom"));
  const sheets = [...root.querySelectorAll("style")].map((s) => { try { return CSSOM.parse(s.textContent); } catch (e) { return null; } }).filter(Boolean);
  let best = null, order = 0;
  const walk = (rules) => { for (const r of rules) {
    order++;
    if (r.cssRules && !r.selectorText) { const mt = r.media ? (r.media.mediaText || [...r.media].join(",")) : ""; if (!/min-width|prefers|hover|print/.test(mt)) walk(r.cssRules); continue; }
    if (!r.selectorText || !r.style) continue;
    const v = r.style.getPropertyValue(prop); if (!v) continue;
    const imp = r.style.getPropertyPriority(prop) === "important";
    for (const sel of r.selectorText.split(",")) {
      let m = false; try { m = el.matches(sel.trim()); } catch (e) { m = false; }
      if (!m) continue;
      const sp = specOf(sel.trim()), cand = { v, imp, sp, order, sel: sel.trim() };
      if (!best || (imp && !best.imp) || (imp === best.imp && (cmp(sp, best.sp) > 0 || (cmp(sp, best.sp) === 0 && order >= best.order)))) best = cand;
    }
  } };
  for (const sh of sheets) { try { walk(sh.cssRules); } catch (e) { /* skip */ } }
  if (el.style && el.style.getPropertyValue(prop)) return { v: el.style.getPropertyValue(prop), sel: "(inline)" };
  return best ? { v: best.v, sel: best.sel } : { v: "(inherited)", sel: "" };
}

// --- the colonies (today on the phone = 2026-12-24) ---
const BINS = [
  { summary: "Fresh", d: { id: "f1", added: "2026-12-21", count: 30 } },
  { summary: "Soon", d: { id: "f2", added: "2026-11-01", count: 30, last_care: "2026-12-20", protein: "2026-12-11", calcium: "2026-11-24", topup: "2026-12-10", every: { topup: 10 } } },
  { summary: "Late", d: { id: "f3", added: "2026-11-01", count: 30, last_care: "2026-12-10", protein: "2026-12-01", calcium: "2026-10-01" } },
  { summary: "No Added", d: { id: "f4", count: 30 } },
  { summary: "No Added Old Text", d: { id: "f4b", count: 30, added: "a while ago" } },
  { summary: "No Schedule", d: { id: "f5", added: "2026-11-01", count: 30, last_care: "2026-12-20", protein: "2026-12-15", every: { mist: 0, protein: 0, calcium: 0 } } },
  { summary: "No Schedule Never", d: { id: "f6", added: "2026-11-01", count: 30, every: { mist: 0, protein: 0, calcium: 0 } } },
  { summary: "Springs", d: { id: "f7", kind: "springtail", added: "2026-11-01", last_care: "2026-12-22" } },
  { summary: "Checked No Record", status: "completed", d: { id: "f8", added: "2026-11-01", count: 30 } },
  { summary: "Checked Old Record", status: "completed", d: { id: "f9", added: "2026-11-01", count: 30, last_care: "2026-12-10" } },
  { summary: "Every 1", d: { id: "f10", added: "2026-11-01", count: 30, last_care: "2026-12-23", every: { mist: 1 } } },
  { summary: "Text Dates", d: { id: "f11", added: "12/01/2026", count: 30, last_care: "Dec 20", protein: "12/20/2026" } },
];
const ROWS = ["Misted + Fed", "Protein", "Calcium", "Litter / Substrate"];

async function popupRows(root, $$) {
  const out = [];
  for (const kv of $$(".modal .kv")) {
    const k = txt(kv.children[0]); if (!ROWS.includes(k)) continue;
    const v = kv.children[1], big = v.querySelector(".duebig"), small = big ? v.querySelector(".muted.small") : null;
    const col = big ? colorOf(big, root) : null;
    out.push({ k, big: big ? txt(big) : null, cls: big ? big.className.replace("duebig", "").trim() : null, small: small ? txt(small) : null, plain: big ? null : txt(v), color: col ? `${col.v} (${col.sel})` : null });
  }
  return out;
}

(async () => {
  // ===== phone =====
  const a = await app();
  const seedAll = async (extra = []) => a.seed({ tanks: [...BINS, ...extra].map((x) => ({ ...x })), log: [], supplies: [] });
  const run = async (label) => {
    say(`\n=== ${label}`);
    await a.closeAll(); await a.tab("colonies");
    const plan = a.card.dueSchedule(1)[0].items;
    for (const b of a.card._model().bins) {
      const n = b.summary;
      const tile = txt(a.$$("[data-open]").find((x) => x.dataset.open === n));
      await a.open(n);
      const rows = await popupRows(a.card.shadowRoot, a.$$);
      let sit = null; try { const it = await a.w.IsoSitter.item(b, { from: "2026-12-24", to: "2027-01-02", photo: false }); sit = it.sched || it.care || null; } catch (e) { sit = `(${e.message})`; }
      say(`${n}: tile ${show(tile.replace(n, "").slice(0, 110))} · Today ${show(plan.filter((x) => x.bin === n).map((x) => `${x.kind}${x.late ? ` ${x.late}d` : ""}`))}`);
      for (const r of rows) say(`   ${r.k.padEnd(18)} ${r.big != null ? `BIG ${show(r.big)} [${r.cls || "plain"}] colour ${r.color} · small ${show(r.small)}` : `(no due line) ${show(r.plain)}`}`);
      await a.closeAll();
    }
  };
  await seedAll(); await run("phone, Maintenance Days off, no trip");
  // Maintenance Days on (Mondays, closest)
  a.A.maintSave({ days: [1], mode: "closest" }); await tick(100);
  await seedAll(); await run("phone, Maintenance Days on (Monday, closest)");
  a.A.maintSave({ days: [], mode: "closest" }); await tick(100);
  // a trip today (Away Dates on the Pet Sitter Sheet)
  try { await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: true, from: "2026-12-22", to: "2026-12-30" }); } catch (e) { say(`sitterSave: ${e.message}`); }
  await tick(100); await seedAll(); say(`\n(IsoRoom.awayNow: ${show(a.w.IsoRoom.awayNow())})`); await run("phone, on a trip (Dec 22-30)");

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
  const sr = c.shadowRoot, $$ = (s) => [...sr.querySelectorAll(s)];
  say("\n=== dashboard (Isopod Grove card, clock Dec 24 2026)");
  const plan = c.dueSchedule(1)[0].items;
  for (const b of BINS) {
    for (let i = 0; i < 3 && sr.querySelector("#close"); i++) { sr.querySelector("#close").click(); await tick(60); }
    const tile = $$("[data-open]").find((x) => x.dataset.open === b.summary); if (!tile) { say(`no tile ${b.summary}`); continue; }
    const tt = txt(tile); tile.click(); await tick(150);
    const rows = await popupRows(sr, $$);
    say(`${b.summary}: tile ${show(tt.replace(b.summary, "").slice(0, 110))} · Today ${show(plan.filter((x) => x.bin === b.summary).map((x) => `${x.kind}${x.late ? ` ${x.late}d` : ""}`))}`);
    for (const r of rows) say(`   ${r.k.padEnd(18)} ${r.big != null ? `BIG ${show(r.big)} [${r.cls || "plain"}] colour ${r.color} · small ${show(r.small)}` : `(no due line) ${show(r.plain)}`}`);
  }
  fs.writeFileSync(path.join(__dirname, "..", process.env.OUTDIR || "out", "r7L-duefirst.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
