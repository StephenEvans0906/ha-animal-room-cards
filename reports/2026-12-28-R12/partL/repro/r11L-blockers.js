// (R12 copy: only 1f's check changed, see the comment there.)
// R11 part L: the two R10 Leaflitter blockers, every route again on c1ebc77, plus the routes next to them.
//  1. Owner's rule: an online order (or a counted purchase) changed to Supplies / Other with What "Cubaris" or
//     "Orange Dairy Cow" must never count into the Dairy Cow bin: Edit Entry (one save, two saves), isopod_log (the JS
//     copy), a real Restore (readBackup + restore), a real supply ("Cork Bark"), look-alike / lower-case Categories,
//     an order that arrived and was then edited and reopened, and a counted (non-order) purchase.
//  2. Edit Entry Note-only saves on Event " Sold ", "Bought ", "", missing, Bin "Dairy Cow ": only the note changes.
// Each case in a fresh app (lib.js: KIT=1 boots the new look with apps/shared/appkit.js) and the main ones on the dashboard.
// Run: REPO=<checkout> [KIT=1] node r11L-blockers.js   → out/r11L-blockers[-kit].txt
const path = require("path"), fs = require("fs");
const { app, tick, show, REPO } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const J = JSON.stringify;
const sk = (date) => Date.parse(`${date}T19:00:00Z`);
const BB = () => [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }, { summary: "Cubaris Rubber Ducky", d: { id: "b2", added: "2026-12-01", count: 20 } }];
const order = (what, cat, extra = {}) => ({ summary: `Dec 21 · Dairy Cow · Bought 10 · $30 · ${what}`, d: { type: "event", id: "o1", date: "2026-12-21", sortKey: sk("2026-12-21"), species: "Dairy Cow", event: "Bought", qty: 10, price: 30, what, cat, order: "open", ...extra } });
const counted = (what, cat) => ({ summary: `Dec 21 · Dairy Cow · Bought 10 · $30 · ${what}`, d: { type: "event", id: "o1", date: "2026-12-21", sortKey: sk("2026-12-21"), species: "Dairy Cow", event: "Bought", qty: 10, price: 30, what, cat, fx: { bin: "Dairy Cow", at: sk("2026-12-21"), count: 40, countNote: "" } } });
let fails = 0;

async function fresh(log, bins = BB()) {
  const a = await app({ freeColonies: 99 });
  await a.seed({ tanks: bins, log });
  a.cnt = () => P(a.lists().tanks.find((x) => x.summary === "Dairy Cow")).count;
  a.editEntry = async (id, set) => {
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === id), b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) return "(no ✏️)";
    await a.click(b, 150);
    for (const [k, v] of Object.entries(set)) { const el = a.$(`#le_${k}`); if (!el) return `(no box ${k})`; a.type(el, v); await tick(30); }
    await a.click("#lesave", 300); const t = a.toast(); await tick(100); return t;
  };
  a.arrive = async (id, n = "10") => {
    await a.open("Dairy Cow"); const it = a.lists().log.find((y) => P(y).id === id);
    const b = it && a.$$("[data-arrive]").find((el) => el.dataset.arrive === it.uid);
    if (!b) { await a.closeAll(); return "(no 📦 Arrived button)"; }
    await a.click(b, 120); a.type(a.$("#oalive"), n); await a.click("#oarrsave", 600); const t = a.toast(); await a.closeAll(); return t;
  };
  a.issues = () => (a.A.lineIssues(a.lists().tanks, a.lists().log) || []).map((x) => `${x.kind}:${x.what || ""}`);
  a.restoreWarn = () => { try { const r = a.A.readBackup(J(a.A.backupDoc())); return (r.warn || []).join(" | "); } catch (e) { return `(backup: ${e.message})`; } };
  return a;
}
const mark = (ok) => { if (!ok) fails++; return ok ? "ok " : "✗  "; };
const rec = (a) => { const o = a.lists().log.map(P).find((x) => x.id === "o1") || {}; return show({ what: o.what, cat: o.cat, order: o.order, fx: o.fx ? Object.keys(o.fx).join(",") : undefined }); };

(async () => {
  say(`R11 part L blockers on ${process.env.KIT ? "the new look (kit boot)" : "iso-boot (no kit)"} · REPO ${REPO}`);
  say("\n== 1a. Purchase-form order (Isopods 'Starter Culture', open) → Edit Entry → 📦 Arrived 10 into Dairy Cow (count 40)");
  for (const [label, edits] of [
    ["one save: Category Supplies + What Cubaris", [{ cat: "Supplies", what: "Cubaris" }]],
    ["one save: Category Other + What Orange Dairy Cow", [{ cat: "Other", what: "Orange Dairy Cow" }]],
    ["one save: Category Food + What Cubaris", [{ cat: "Food", what: "Cubaris" }]],
    ["two saves: Category Supplies, then What Cubaris", [{ cat: "Supplies" }, { what: "Cubaris" }]],
    ["two saves: What 'Orange Dairy Cow', then Category Other", [{ what: "Orange Dairy Cow" }, { cat: "Other" }]],
    ["control: What 'Dairy Cow' (its own species) stays Isopods", [{ what: "Dairy Cow" }]],
  ]) {
    const a = await fresh([order("Starter Culture", "Isopods")]);
    const ts = []; for (const e of edits) ts.push(await a.editEntry("o1", e));
    const t = await a.arrive("o1"); const c = a.cnt(); const r = a.lists().log.map(P).find((x) => x.id === "o1") || {};
    const bad = c !== 40 && !(/^(starter culture|dairy cow)$/i.test(r.what || "") && a.w.IsopodLogic.isoCat(r.cat));
    say(`${mark(!bad)} ${label}\n      edits: ${ts.map((x) => show(x).slice(0, 120)).join(" ‖ ")}\n      order ${rec(a)} · 📦 Arrived → ${show(t).slice(0, 140)} · count 40 → ${c} · lineIssues ${show(a.issues())}`);
  }

  say("\n== 1b. isopod_log (JS copy of the HA script)");
  for (const [label, args] of [
    ["open order, Supplies, 'Cubaris'", { what: "Cubaris", cat: "Supplies", order: "open" }],
    ["open order, Other, 'Orange Dairy Cow'", { what: "Orange Dairy Cow", cat: "Other", order: "open" }],
    ["open order, Supplies, 'Cork Bark'", { what: "Cork Bark", cat: "Supplies", order: "open" }],
    ["open order, Isopods, 'Cubaris'", { what: "Cubaris", cat: "Isopods", order: "open" }],
    ["open order, isopods (lower), 'Orange Dairy Cow'", { what: "Orange Dairy Cow", cat: "isopods", order: "open" }],
    ["open order, no Category, 'Cubaris'", { what: "Cubaris", order: "open" }],
    ["control: open order, Isopods, 'Starter Culture'", { what: "Starter Culture", cat: "Isopods", order: "open" }],
  ]) {
    const a = await fresh([]);
    const r = await a.w.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", date: "2026-12-21", ...args }); await tick(100); a.A.local.notify(); await tick(150);
    const o = a.lists().log.map(P).find((x) => x.event === "Bought");
    let t = "(nothing stored)"; if (o) { o.id && (await a.arrive(o.id)) && (t = a.toast() || t); }
    // isoLog's own Arrived for that order (as the HA chat would send it)
    let r2 = null; if (o) r2 = await a.w.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Arrived", quantity: "10", pair: o.id, date: "2026-12-22" });
    const c = a.cnt(), ok = /Starter Culture/.test(label) ? (r && r.ok) : !(c > 40);
    say(`${mark(ok)} ${label}: ${show(r && (r.ok ? "stored" : r.error)).slice(0, 130)} · count now ${c}${r2 ? ` · isopod_log Arrived: ${show(r2.ok ? "ok" : r2.error).slice(0, 110)}` : ""}`);
  }

  say("\n== 1c. A real Restore (readBackup + restore) of a backup holding the entry, then 📦 Arrived / the count");
  for (const [label, entry] of [
    ["open order Supplies 'Cubaris'", order("Cubaris", "Supplies")],
    ["open order Other 'Orange Dairy Cow'", order("Orange Dairy Cow", "Other")],
    ["open order Supplies 'Cork Bark' (a real supply)", order("Cork Bark", "Supplies")],
    ["open order isopods (lower) 'Cubaris'", order("Cubaris", "isopods")],
    ["open order 'Isopods\\u200b' (look-alike) 'Cubaris'", order("Cubaris", "Isopods\u200b")],
    ["open order no Category 'Orange Dairy Cow'", order("Orange Dairy Cow", undefined)],
    ["counted Bought (fx.count) Supplies 'Cubaris'", counted("Cubaris", "Supplies")],
    ["counted Bought (fx.count) Other 'Orange Dairy Cow'", counted("Orange Dairy Cow", "Other")],
    ["counted Bought (fx.count) Supplies 'Cork Bark'", counted("Cork Bark", "Supplies")],
    ["control: counted Bought Isopods 'Starter Culture'", counted("Starter Culture", "Isopods")],
  ]) {
    const a = await fresh([]);
    const doc = a.A.backupDoc();
    const L = doc.lists || doc;
    const put = { uid: "r-o1", summary: entry.summary, status: "needs_action", description: J(entry.d) };
    if (Array.isArray(L.log)) L.log.push(put); else if (doc.lists) doc.lists.log = [put];
    doc.lists.bins = BB().map((b, i) => ({ uid: `r-b${i}`, summary: b.summary, status: "needs_action", description: J(b.d) }));
    const rb = a.A.readBackup(J(doc));
    let rest = ""; try { await a.A.restore(J(doc)); const go = a.w.document.getElementById("rgo"); if (go) { go.click(); await tick(500); rest = "Replace Everything tapped"; } else rest = "(no Replace Everything)"; } catch (e) { rest = `threw ${e.message}`; }
    await tick(150);
    const stored = a.lists().log.map(P).find((x) => x.id === "o1");
    const c0 = a.cnt();
    let t = "(not an open order)"; if (stored && stored.order === "open") t = await a.arrive("o1");
    const c = a.cnt();
    const ctrl = /control/.test(label), okc = ctrl ? true : !(c > 40);
    say(`${mark(okc)} ${label}\n      readBackup ${rb.ok ? "ok" : rb.error} · warn ${show((rb.warn || []).join(" | ")).slice(0, 170)} · restore ${rest.slice(0, 60)} · stored ${stored ? show({ cat: stored.cat, order: stored.order, fx: !!stored.fx }) : "(dropped)"}\n      count after restore ${c0} · 📦 Arrived → ${show(t).slice(0, 130)} · count ${c} · lineIssues ${show(a.issues())}`);
  }

  say("\n== 1d. A counted purchase (not an order: isopod_log Bought 10 'Starter Culture' Isopods into Dairy Cow, 40 → 50), then Edit Entry");
  for (const [label, edits] of [
    ["one save: Category Supplies + What Cubaris", [{ cat: "Supplies", what: "Cubaris" }]],
    ["one save: Category Other + What Orange Dairy Cow", [{ cat: "Other", what: "Orange Dairy Cow" }]],
    ["two saves: Category Supplies, then What Cubaris", [{ cat: "Supplies" }, { what: "Cubaris" }]],
    ["control: What Cubaris alone (Isopods kept)", [{ what: "Cubaris" }]],
  ]) {
    const a = await fresh([]);
    const r = await a.w.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: "Isopods", date: "2026-12-21" }); await tick(100); a.A.local.notify(); await tick(150);
    const id = r && r.id; const c0 = a.cnt();
    const ts = []; for (const e of edits) ts.push(await a.editEntry(id, e));
    const o = a.lists().log.map(P).find((x) => x.id === id) || {};
    const iss = a.issues(), warn = a.restoreWarn();
    const mixedName = !/^starter culture$/i.test(o.what || "");
    const ok = !(mixedName && a.cnt() > 40 && !iss.length);
    say(`${mark(ok)} ${label}\n      edits: ${ts.map((x) => show(x).slice(0, 120)).join(" ‖ ")}\n      entry ${show({ what: o.what, cat: o.cat, fxCount: !!(o.fx && "count" in o.fx) })} · count ${c0} → ${a.cnt()} · lineIssues ${show(iss)} · Restore warns ${show(warn).slice(0, 140)}`);
  }

  say("\n== 1f. That counted purchase, now Supplies 'Cubaris' (1d), then only How Many changed 10 → 30 in Edit Entry, and Delete + Undo");
  {
    const a = await fresh([]);
    const r = await a.w.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: "Isopods", date: "2026-12-21" }); await tick(100); a.A.local.notify(); await tick(150);
    const id = r && r.id;
    const t1 = await a.editEntry(id, { cat: "Supplies", what: "Cubaris" }); const c1 = a.cnt();
    const t2 = await a.editEntry(id, { qty: "30" }); const c2 = a.cnt();
    const o = a.lists().log.map(P).find((x) => x.id === id) || {};
    // (R12: the rename is now refused, so How Many changes a still-"Starter Culture" Isopods purchase: counting the 20 more is
    // right then. Broken only if the entry took the other line's name or left Isopods and still counted more.)
    const ok = !(c2 > c1) || (o.what === "Starter Culture" && o.cat === "Isopods");
    say(`${mark(ok)} counted 'Starter Culture' → Supplies 'Cubaris' (${show(t1).slice(0, 70)}, count ${c1}) → How Many 30: ${show(t2).slice(0, 120)} · count ${c1} → ${c2} · entry ${show({ what: o.what, cat: o.cat, qty: o.qty })} · lineIssues ${show(a.issues())}`);
    // and the same on a Supplies purchase that was never counted (control: How Many is only a number there)
    const b = await fresh([]);
    const r2 = await b.w.IsoScripts.runScript(b.A.store, "isopod_log", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Cork Bark", cat: "Supplies", date: "2026-12-21" }); await tick(100); b.A.local.notify(); await tick(150);
    const t3 = await b.editEntry(r2.id, { qty: "30" });
    say(`ok  control: Supplies 'Cork Bark' never counted → How Many 30: ${show(t3).slice(0, 100)} · count ${b.cnt()}`);
  }

  say("\n== 1e. An order that arrived (counted as 'Starter Culture'), edited afterwards, then its Arrived deleted (the order reopens) and 📦 Arrived again");
  for (const [label, edits] of [
    ["Category Supplies + What Cubaris", [{ cat: "Supplies", what: "Cubaris" }]],
    ["Category Supplies, then What Cubaris", [{ cat: "Supplies" }, { what: "Cubaris" }]],
  ]) {
    const a = await fresh([order("Starter Culture", "Isopods")]);
    const t0 = await a.arrive("o1"); const c1 = a.cnt();
    const ts = []; for (const e of edits) ts.push(await a.editEntry("o1", e));
    const iss1 = a.issues();
    // delete the Arrived entry (tap twice on ✕ in the Log tab)
    await a.closeAll(); await a.tab("log");
    const arr = a.lists().log.find((y) => P(y).event === "Arrived");
    let del = "(no Arrived)";
    if (arr) { const b = () => a.$$("[data-del]").find((el) => el.dataset.del === arr.uid); if (b()) { await a.click(b(), 80); if (b()) await a.click(b(), 400); del = a.toast(); } else del = "(no ✕)"; }
    const o = a.lists().log.map(P).find((x) => x.id === "o1") || {};
    const t2 = o.order === "open" ? await a.arrive("o1") : "(order not reopened)";
    const c = a.cnt();
    const ok = !(c > 40 && !/^starter culture$/i.test(o.what || ""));
    say(`${mark(ok)} ${label}\n      arrived ${show(t0).slice(0, 70)} (count ${c1}) · edits ${ts.map((x) => show(x).slice(0, 90)).join(" ‖ ")} · lineIssues after edit ${show(iss1)}\n      delete Arrived ${show(del).slice(0, 90)} · order now ${show({ what: o.what, cat: o.cat, order: o.order })} · 📦 Arrived again → ${show(t2).slice(0, 110)} · count ${c}`);
  }

  say("\n== 2. Edit Entry Note-only (and Date-only) saves on the stored shapes R10 blocker 3 named: only the note (date) may change");
  const hist = (ev, extra = {}) => ({ summary: `Dec 20 · Dairy Cow · ${String(ev ?? "").trim() || "?"} 5`, d: { type: "event", id: "h1", date: "2026-12-20", sortKey: sk("2026-12-20"), species: "Dairy Cow", qty: 5, price: 10, what: "carrot", buyer: "Lee", seller: "Bug Shop", fee: 1.5, ...(ev === undefined ? {} : { event: ev }), ...extra } });
  for (const [label, entry] of [
    ['Event " Sold "', hist(" Sold ")], ['Event "Bought "', hist("Bought ")], ['Event "Sold " (trailing)', hist("Sold ")], ['Event "  Loss"', hist("  Loss")],
    ['Event ""', hist("")], ["no Event key", hist(undefined)], ['Event " sold " (lower, spaced)', hist(" sold ")], ['Event "Sold\\u00a0" (no-break space)', hist("Sold\u00a0")],
    ['Event "\\tTraded"', hist("\tTraded")],
    ['Bin "Dairy Cow " (Sold 5)', hist("Sold", { species: "Dairy Cow " })], ['Bin " Dairy Cow" (Loss 3)', hist("Loss", { species: " Dairy Cow", qty: 3 })],
    ['Category "Supplies " (Bought)', hist("Bought", { cat: "Supplies " })], ['Category " Isopods" (Sold)', hist("Sold", { cat: " Isopods" })],
    ['Platform " eBay " (Sold)', hist("Sold", { platform: " eBay " })],
  ]) {
    for (const [what, set, allow] of [["Note", { note: "checked R11" }, ["note"]], ["Date", { date: "2026-12-22" }, ["date", "sortKey"]]]) {
      const a = await fresh([entry]);
      const before = a.lists().log.map(P).find((x) => x.id === "h1"), c0 = a.cnt(), bins0 = J(a.lists().tanks.map(P));
      const t = await a.editEntry("h1", set);
      const after = a.lists().log.map(P).find((x) => x.id === "h1") || {};
      const ch = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => !["updated", "v"].includes(k) && J(before[k]) !== J(after[k]));
      const binsCh = J(a.lists().tanks.map(P)) !== bins0;
      const bad = ch.filter((k) => !allow.includes(k));
      const ok = !bad.length && a.cnt() === c0;
      say(`${mark(ok)} ${what}-only · ${label}: ${show(t).slice(0, 110)} · changed ${show(ch)}${bad.length ? ` · UNTOUCHED CHANGED ${bad.map((k) => `${k} ${J(before[k])} → ${J(after[k])}`).join(", ")}` : ""} · count ${c0} → ${a.cnt()}${binsCh ? " · bins written" : ""}`);
    }
  }
  say(`\n${fails ? `✗ ${fails} case(s) broken` : "all cases held"}`);
  const OUTD = path.join(__dirname, "..", process.env.OUTDIR || "out"); fs.mkdirSync(OUTD, { recursive: true });
  fs.writeFileSync(path.join(OUTD, process.env.OUTF || `r11L-blockers${process.env.KIT ? "-kit" : ""}.txt`), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); say(`CRASH ${e.stack}`); process.exit(1); });
