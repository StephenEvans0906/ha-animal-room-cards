// R10 part L, the two Leaflitter blockers, on every event shape and every route:
//  A. Edit Entry never deletes (or changes) a field that wasn't touched. One-box edits (Note only, Date only, How Many only)
//     on every event the log can hold: each form event, "Added", lower-case / upper-case / spaced history events, events no
//     form offers ("Fed", "Misted", "Teleported", ""), entries written by the JS copy of script.isopod_log (Home Assistant's
//     shape), and older Home Assistant shapes (numbers as text, "12/19/2026" dates, Category "isopods", fx, pair, order, doa,
//     ship). Each save is diffed field by field over all four lists; the line's text is compared part by part.
//     Run in the app (test/iso-boot.js) and on the dashboard card (the Isopod Grove card on HA lists, test1201's mount).
//  B. A Category change can't bypass the Purchase line check (owner's rule: "Orange Dairy Cow" / "Cubaris" never go into a
//     Dairy Cow bin): Edit Entry Category-only (every stored category, into Isopods and into None), Category + What,
//     Event + Category, isopod_log with every spelling of Isopods (and look-alikes), Restore, Money → Rename, Purchase form,
//     📦 Arrived on a Supplies order, and a counted purchase whose Category changes away from Isopods.
// Run: REPO=<checkout> node r10L-blockers.js   → out/r10L-blockers.txt
const path = require("path"), fs = require("fs");
const { app, tick, show, REPO } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return { _raw: x.description }; } };
const J = JSON.stringify;
const STAMP = ["updated", "v"];

function snapL(lists) { const o = {}; for (const k of ["tanks", "log", "supplies", "deleted"]) for (const x of lists[k] || []) o[`${k}:${x.uid}`] = { summary: x.summary, status: x.status, d: P(x) }; return { o }; }
function diff(p, q) {
  const out = [];
  for (const k of new Set([...Object.keys(p.o), ...Object.keys(q.o)])) {
    const x = p.o[k], y = q.o[k];
    if (!x) { out.push(`${k} ADDED ${show(y.summary)}`); continue; }
    if (!y) { out.push(`${k} REMOVED ${show(x.summary)}`); continue; }
    if (x.summary !== y.summary) out.push(`${k} summary ${show(x.summary)} → ${show(y.summary)}`);
    if (x.status !== y.status) out.push(`${k} status ${show(x.status)} → ${show(y.status)}`);
    for (const f of new Set([...Object.keys(x.d), ...Object.keys(y.d)])) if (!STAMP.includes(f) && J(x.d[f]) !== J(y.d[f])) out.push(`${k} ${f} ${String(show(x.d[f])).slice(0, 90)} → ${String(show(y.d[f])).slice(0, 90)}`);
  }
  return out;
}
const sk = (date, n = 0) => Date.parse(`${date}T19:00:00Z`) + n;

// ---- the event shapes (log entries in Dairy Cow, count 40) ----
const BAG = { qty: 5, price: 10, what: "Starter Culture", cat: "Isopods", buyer: "Lee", seller: "Bug Shop", platform: "eBay", fee: 1.5, note: "old note" };
const FORM_EV = ["Misted & Fed", "Protein", "Calcium", "Count Update", "Sold", "Bought", "Traded", "Mancae Spotted", "Mold / Mites", "Problem Cleared", "Litter / Substrate Top-Up", "Treatment", "Selected", "Loss", "Note", "Added"];
function shapes() {
  const S = [];
  let n = 0;
  const add = (label, d, summary) => { n++; S.push({ label, d: { type: "event", id: `s${n}`, date: "2026-12-20", sortKey: sk("2026-12-20", n), species: "Dairy Cow", ...d }, summary: summary || `Dec 20 · Dairy Cow · ${d.event}` }); };
  for (const ev of FORM_EV) add(`form event "${ev}" with every box`, { event: ev, ...BAG });
  for (const ev of ["sold", "bought", "loss", "count update", "traded", "misted & fed", "protein", "SOLD", " Sold ", "Bought "]) add(`history "${ev}" with every box`, { event: ev, ...BAG });
  for (const ev of ["Fed", "Misted", "Teleported", "Watered"]) add(`no form offers "${ev}"`, { event: ev, ...BAG });
  add(`event "" (empty)`, { event: "", qty: 5, what: "carrot", note: "old note" }, "Dec 20 · Dairy Cow · ?");
  add(`no event key`, { qty: 5, what: "carrot", note: "old note" }, "Dec 20 · Dairy Cow · ?");
  // older Home Assistant shapes (the HA chat and older script.isopod_log)
  add(`HA Sold, numbers as text`, { event: "Sold", qty: "5", price: "10.00", fee: "1.50", buyer: "Lee", cat: "isopods", platform: "FB", note: "old note", fx: { bin: "Dairy Cow", count: 45, countNote: "", at: 1 } });
  add(`HA Bought, cat "isopods", date 12/19/2026`, { event: "Bought", date: "12/19/2026", qty: "10", price: "30", what: "Starter Culture", cat: "isopods", seller: "Bug Shop", fx: { bin: "Dairy Cow", count: 30, countNote: "", at: 1 } });
  add(`HA Count Update "40 adults"`, { event: "Count Update", qty: "40 adults", note: "old note", fx: { bin: "Dairy Cow", count: 40, countNote: "", at: 1 } });
  add(`HA Misted & Fed with what "carrot"`, { event: "Misted & Fed", what: "carrot", note: "old note", fx: { bin: "Dairy Cow", last_care: "2026-12-10", status: "needs_action", at: 1 } });
  add(`HA Loss with a price`, { event: "Loss", qty: 3, price: 6, note: "old note" });
  add(`HA Protein with qty`, { event: "Protein", what: "fish food", qty: 2, note: "old note" });
  add(`HA Sold with seller (no such box)`, { event: "Sold", qty: 2, price: 8, seller: "x", buyer: "Kim" });
  add(`HA Sold, Category "Teleporters"`, { event: "Sold", qty: 2, price: 8, cat: "Teleporters", buyer: "Kim" });
  add(`HA Sold, price "$1,250.50", qty "14 adults"`, { event: "Sold", qty: "14 adults", price: "$1,250.50", buyer: "Kim" });
  add(`HA Sold, date "2026-12-19T10:00:00"`, { event: "Sold", date: "2026-12-19T10:00:00", qty: 2, price: 8, buyer: "Kim" });
  add(`HA Bought open order, shipped`, { event: "Bought", qty: 10, price: 30, what: "Starter Culture", cat: "Isopods", order: "open", ship: { date: "2026-12-19", track: "1Z", carrier: "UPS" } });
  add(`HA Bought arrived, alive / doa`, { event: "Bought", qty: 10, price: 30, what: "Starter Culture", cat: "Isopods", order: "arrived", alive: 9, doa: 1, arrived: "2026-12-21" });
  add(`HA Sold with DOA report`, { event: "Sold", qty: 2, price: 8, buyer: "Kim", doa: { n: 1, refund: 4, date: "2026-12-21", note: "x" } });
  add(`HA Bought noCount`, { event: "Bought", qty: 10, price: 30, what: "Starter Culture", cat: "Isopods", noCount: true });
  add(`HA Treatment 7 days`, { event: "Treatment", qty: 7, what: "mite treatment", note: "old note" });
  add(`HA extra keys (source, who, ts)`, { event: "Protein", what: "fish food", note: "old note", source: "assist", who: "Stephen", ts: 1766000000000 });
  return S;
}
const parts = (s) => String(s).split(" · ").map((x) => x.trim()).filter(Boolean);

async function appMount() {
  const a = await app({ freeColonies: 99 });
  return {
    kind: "app", lists: () => a.lists(), $: a.$, $$: a.$$, type: a.type, toast: () => a.toast(),
    seed: async (bins, log) => { await a.seed({ tanks: bins, log }); },
    openLog: async () => { await a.closeAll(); await a.tab("log"); },
    close: () => a.closeAll(),
    click: (el, ms) => a.click(el, ms), a,
  };
}
async function dashMount() {
  const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
  const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {};
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const toasts = []; w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await tick(200);
  const sr = c.shadowRoot, $ = (s) => sr.querySelector(s), $$ = (s) => [...sr.querySelectorAll(s)];
  const click = async (el, ms = 120) => { (typeof el === "string" ? $(el) : el).click(); await tick(ms); };
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const it = (k, x, i) => ({ uid: `ha-${k}-${i}-${Math.random().toString(36).slice(2, 7)}`, summary: x.summary, status: "needs_action", description: J(x.d) });
  return {
    kind: "dashboard", w, c, store, lists: () => store.lists, $, $$, type, toast: () => toasts[toasts.length - 1] || "",
    seed: async (bins, log) => { store.lists.tanks = bins.map((x, i) => it("b", x, i)); store.lists.log = log.map((x, i) => it("l", x, i)); store.lists.deleted = []; local.notify(); await tick(150); },
    openLog: async () => { for (let i = 0; i < 4 && $("#close"); i++) await click("#close", 50); const lb = $$("button, [data-tab]").find((b) => /^(📜\s*)?Log\b/.test((b.textContent || "").trim()) || b.dataset.tab === "log"); if (lb) await click(lb, 150); },
    close: async () => { for (let i = 0; i < 4 && $("#close"); i++) await click("#close", 50); },
    click,
  };
}
// open ✏️ on the entry with that id; findBtn falls back to any data-editlog button for the uid
async function editEntry(M, id, set) {
  if (M.kind !== "dashboard") await M.openLog(); else await M.close();
  const it = M.lists().log.find((y) => P(y).id === id);
  let b = M.kind !== "dashboard" && it && M.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
  if (!b && M.kind === "dashboard" && it) {
    // the dashboard shows the log in the bin's popup: open Dairy Cow's tile, then its log
    await M.close(); const tile = M.$$("[data-open]").find((x) => x.dataset.open === (P(it).species || "")); if (tile) await M.click(tile, 150);
    b = M.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) { const more = M.$$("button").find((x) => /Log|History|All Entries/i.test(x.textContent)); if (more) { await M.click(more, 150); b = M.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid); } }
  }
  if (!it) return { err: "(entry missing)" };
  if (!b) return { err: "(no ✏️)" };
  await M.click(b, 150);
  const boxes = Object.fromEntries(M.$$("[id^=le_]").filter((el) => !/_l$/.test(el.id)).map((el) => [el.id.slice(3), el.value]));
  for (const [k, v] of Object.entries(set)) { const el = M.$(`#le_${k}`); if (!el) return { err: `(no box ${k})`, boxes }; M.type(el, v); await tick(30); }
  const s0 = snapL(M.lists()); const sum0 = it.summary;
  await M.click("#lesave", 300); const t = M.toast(); await tick(100);
  const now = M.lists().log.find((y) => P(y).id === id);
  return { boxes, toast: t, diff: diff(s0, snapL(M.lists())), sum0, sum1: now ? now.summary : "(gone)" };
}

const B0 = () => [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }, { summary: "Rubber Ducky", d: { id: "b2", added: "2026-12-01", count: 20 } }];

async function matrixA(M) {
  say(`\n==== A (${M.kind}). One-box Edit Entry saves on every event shape: only that box may change`);
  let bad = 0, runs = 0;
  for (const [label, set, allow] of [["Note only", { note: "checked R10" }, ["note"]], ["Date only", { date: "2026-12-22" }, ["date", "sortKey"]], ["How Many only", { qty: "4" }, ["qty"]]]) {
    say(`\n-- ${label}`);
    for (const sh of shapes()) {
      await M.seed(B0(), [{ summary: sh.summary, d: sh.d }]);
      const r = await editEntry(M, sh.d.id, set); runs++;
      if (r.err) { say(`   ${r.err === "(no box qty)" ? "·" : "?"} ${sh.label}: ${r.err}`); continue; }
      const mine = r.diff.filter((x) => x.startsWith("log:"));
      const other = r.diff.filter((x) => !x.startsWith("log:"));
      const fieldCh = mine.filter((x) => !/ summary /.test(x)).map((x) => x.split(" ")[1]);
      const wrong = fieldCh.filter((f) => !allow.includes(f));
      const lost = parts(r.sum0).filter((p) => !/^Dec \d+$/.test(p) && p !== "old note" && !parts(r.sum1).some((q) => q === p || q.startsWith(p + " ") || (p.startsWith(q.split(" ")[0]) && q.split(" ")[0] === p.split(" ")[0])));
      const ok = !wrong.length && (/^✅/.test(r.toast) || /No Changes/.test(r.toast));
      if (!ok || lost.length) bad++;
      say(`   ${ok && !lost.length ? "ok " : "✗  "} ${sh.label}: ${show(r.toast).slice(0, 150)}${wrong.length ? `\n        UNTOUCHED FIELDS CHANGED: ${mine.filter((x) => wrong.includes(x.split(" ")[1])).join(" | ")}` : ""}${lost.length ? `\n        line lost ${show(lost)}: ${show(r.sum0)} → ${show(r.sum1)}` : ""}${other.length ? `\n        other lists: ${other.slice(0, 4).join(" | ")}` : ""}`);
    }
  }
  say(`\n   A (${M.kind}): ${runs} saves, ${bad} with an untouched field or line part changed or a refusal`);
}

async function haShapes(M) {
  // entries written by the JS copy of script.isopod_log (what Home Assistant writes today), then a Note-only edit
  say(`\n==== A2 (app). Entries written by isopod_log (the HA script copy), then a Note-only Edit Entry`);
  const W = M.a.w;
  const calls = [
    { species: "Dairy Cow", event: "Misted & Fed" }, { species: "Dairy Cow", event: "Protein", what: "fish food" }, { species: "Dairy Cow", event: "Calcium", what: "cuttlebone" },
    { species: "Dairy Cow", event: "Count Update", quantity: "40" }, { species: "Dairy Cow", event: "Count Update", quantity: "40ish" },
    { species: "Dairy Cow", event: "Sold", quantity: "2", price: "8", buyer: "Kim", platform: "FB", fee: "1", cat: "isopods" },
    { species: "Dairy Cow", event: "Traded", quantity: "2", buyer: "Kim", what: "Rubber Ducky", cat: "Isopods" },
    { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: "isopods", seller: "Bug Shop", platform: "eBay" },
    { species: "Dairy Cow", event: "Bought", quantity: "2", price: "8", what: "Cork Bark", cat: "supply" },
    { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", order: "open" },
    { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", no_count: "true" },
    { species: "Dairy Cow", event: "Loss", quantity: "3" }, { species: "Dairy Cow", event: "Treatment", quantity: "7", what: "mite treatment" },
    { species: "Dairy Cow", event: "Selected", quantity: "4" }, { species: "Dairy Cow", event: "Mancae Spotted" }, { species: "Dairy Cow", event: "Mold / Mites", note: "mites" },
    { species: "Dairy Cow", event: "Problem Cleared" }, { species: "Dairy Cow", event: "Litter / Substrate Top-Up" }, { species: "Dairy Cow", event: "Note", note: "hello" },
    { event: "Sold", price: "5", buyer: "Kim", what: "Leaf Litter", cat: "Other" }, { event: "Bought", price: "5", what: "Leaves", cat: "Food" },
    { species: "dairy cow", event: "sold", quantity: "1", price: "3" },
  ];
  let bad = 0;
  for (const c of calls) {
    await M.seed(B0(), []);
    const r = await W.IsoScripts.runScript(M.a.A.store, "isopod_log", { date: "2026-12-20", ...c }); await tick(100); M.a.A.local.notify(); await tick(120);
    const e = M.lists().log.map(P).find((x) => x.type === "event");
    if (!e) { say(`   · isopod_log ${show(c).slice(0, 110)} → ${show(r).slice(0, 120)} (nothing written)`); continue; }
    const x = await editEntry(M, e.id, { note: "checked R10" });
    const mine = (x.diff || []).filter((y) => y.startsWith("log:") && !/ summary /.test(y)).map((y) => y.split(" ")[1]);
    const wrong = mine.filter((f) => f !== "note");
    if (x.err || wrong.length || !/^✅/.test(x.toast)) bad++;
    say(`   ${x.err || wrong.length || !/^✅/.test(x.toast) ? "✗  " : "ok "} ${c.event}${c.what ? ` ${c.what}` : ""}${c.cat ? ` [${c.cat}]` : ""}: stored ${show(Object.keys(e).filter((k) => !["type", "id", "sortKey", "updated", "v"].includes(k)))} · ${x.err || show(x.toast).slice(0, 120)}${wrong.length ? `\n        UNTOUCHED FIELDS CHANGED: ${(x.diff || []).filter((y) => wrong.includes(y.split(" ")[1])).join(" | ")}` : ""}${x.sum0 !== x.sum1 ? `\n        line ${show(x.sum0)} → ${show(x.sum1)}` : ""}`);
  }
  say(`   A2: ${calls.length} isopod_log shapes, ${bad} bad`);
}

async function matrixB(M) {
  const a = M.a, W = a.w;
  say(`\n==== B (${M.kind}). A Category change can't bypass the Purchase line check`);
  const cnt = () => { const b = M.lists().tanks.find((x) => x.summary === "Dairy Cow"); return b ? show(P(b).count) : "(none)"; };
  const lineIss = () => (a.A.lineIssues(M.lists().tanks, M.lists().log) || []).map((x) => `${x.kind}:${x.what || x.key || ""}`).join(",");
  const BB = () => [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }, { summary: "Cubaris Rubber Ducky", d: { id: "b2", added: "2026-12-01", count: 20 } }];
  const buy = (id, what, cat, extra = {}) => ({ summary: `Dec 21 · Dairy Cow · Bought 5 · $20 · ${what}`, d: { type: "event", id, date: "2026-12-21", sortKey: sk("2026-12-21"), species: "Dairy Cow", event: "Bought", qty: 5, price: 20, what, ...(cat === undefined ? {} : { cat }), ...extra } });
  say("\n-- B1. Edit Entry, only the Category box changed");
  for (const what of ["Cubaris", "Orange Dairy Cow"]) for (const from of ["Supplies", "Food", "Substrate", "Enclosure", "Other", "supplies", "Teleporters", "Isopods\u200b", "Ιsopods"]) for (const to of ["Isopods", ""]) {
    await M.seed(BB(), [buy("p1", what, from)]);
    const r = await editEntry(M, "p1", { cat: to });
    const st = P(M.lists().log.find((y) => P(y).id === "p1"));
    const refused = /Lines Stay Separate/.test(r.toast);
    say(`   ${refused ? "ok " : "✗  "} "${what}" ${show(from)} → ${show(to)}: ${r.err || show(r.toast).slice(0, 110)} · stored cat ${show(st.cat)} · count ${cnt()} · lineIssues [${lineIss()}]`);
  }
  say("\n-- B2. Edit Entry, Category and What, Event and Category, Bin and Category");
  const B2 = [
    ["Supplies 'Cork Bark' → What Cubaris + cat Isopods", buy("p1", "Cork Bark", "Supplies"), { what: "Cubaris", cat: "Isopods" }],
    ["Supplies 'Cork Bark' → What Orange Dairy Cow + cat None", buy("p1", "Cork Bark", "Supplies"), { what: "Orange Dairy Cow", cat: "" }],
    ["Note (what Cubaris, cat Isopods) → Event Bought, price typed", { summary: "Dec 21 · Dairy Cow · Note", d: { type: "event", id: "p1", date: "2026-12-21", sortKey: sk("2026-12-21"), species: "Dairy Cow", event: "Note", note: "x", what: "Cubaris", cat: "Isopods" } }, { event: "Bought" }],
    ["history 'bought' Cubaris cat Supplies → Event Bought (a supply: allowed)", { summary: "Dec 21 · Dairy Cow · bought 5", d: { type: "event", id: "p1", date: "2026-12-21", sortKey: sk("2026-12-21"), species: "Dairy Cow", event: "bought", qty: 5, price: 20, what: "Cubaris", cat: "Supplies" } }, { event: "Bought" }],
    ["Traded Orange Dairy Cow (cat Isopods, General) → Event Bought, Bin Dairy Cow, price typed", { summary: "Dec 21 · General · Traded 5", d: { type: "event", id: "p1", date: "2026-12-21", sortKey: sk("2026-12-21"), species: "", event: "Traded", qty: 5, what: "Orange Dairy Cow", cat: "Isopods" } }, { event: "Bought", species: "Dairy Cow" }],
    ["General Bought Cubaris (Supplies) → Bin Dairy Cow + cat Isopods", { summary: "Dec 21 · General · Bought 5", d: { type: "event", id: "p1", date: "2026-12-21", sortKey: sk("2026-12-21"), species: "", event: "Bought", qty: 5, price: 20, what: "Cubaris", cat: "Supplies" } }, { species: "Dairy Cow", cat: "Isopods" }],
    ["Rubber Ducky bin Bought 'Cubaris' (Supplies) → Bin Dairy Cow, cat Isopods", { summary: "Dec 21 · Cubaris Rubber Ducky · Bought 5", d: { type: "event", id: "p1", date: "2026-12-21", sortKey: sk("2026-12-21"), species: "Cubaris Rubber Ducky", event: "Bought", qty: 5, price: 20, what: "Cubaris", cat: "Supplies" } }, { species: "Dairy Cow", cat: "Isopods" }],
  ];
  for (const [label, e, set] of B2) {
    await M.seed(BB(), [e]);
    // a select that redraws the form (Event) goes first, then the rest
    let r;
    if (set.event) {
      await M.openLog(); const it = M.lists().log.find((y) => P(y).id === "p1"); const b = M.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
      await M.click(b, 150); M.type(M.$("#le_event"), set.event); await tick(150);
      for (const [k, v] of Object.entries(set)) if (k !== "event") { const el = M.$(`#le_${k}`); if (el) { M.type(el, v); await tick(40); } }
      if (M.$("#le_price") && M.$("#le_price").value === "") { M.type(M.$("#le_price"), "20"); await tick(40); }
      const boxes = M.$$("[id^=le_]").filter((el) => !/_l$/.test(el.id)).map((el) => `${el.id.slice(3)}=${show(el.value)}`).join(" ");
      if (set.event === "Bought" && M.$("#le_cat") && !set.cat) { /* leave the Category as the form shows it */ }
      const s0 = snapL(M.lists()); await M.click("#lesave", 300); r = { toast: M.toast(), diff: diff(s0, snapL(M.lists())), boxes };
    } else r = await editEntry(M, "p1", set);
    const st = P(M.lists().log.find((y) => P(y).id === "p1"));
    say(`   ${/Lines Stay Separate/.test(r.toast) || !W.IsopodLogic.isoCat(st.cat) ? "ok " : "✗  "} ${label}: ${r.err || show(r.toast).slice(0, 120)} · stored ${show({ event: st.event, species: st.species, what: st.what, cat: st.cat })} · count ${cnt()} · lineIssues [${lineIss()}]${r.boxes && typeof r.boxes === "string" ? `\n        form: ${r.boxes}` : ""}`);
  }
  say("\n-- B3. isopod_log (script copy): Bought 10 into Dairy Cow, every Category spelling");
  for (const what of ["Orange Dairy Cow", "Cubaris"]) for (const cat of [undefined, "", "Isopods", "isopods", "ISOPODS", "Isopod", " isopods ", "IsoPods", "isopod", "Isopods\u200b", "\u200bIsopods", "Ιsopods", "Ｉｓｏｐｏｄｓ", "Isopods.", "Isopod's", "Isopodss", "Isopodes", "isopodies", "Supplies", "supply", "Other", "Teleporters", "None", "Livestock"]) {
    await M.seed(BB(), []);
    const r = await W.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what, ...(cat === undefined ? {} : { cat }) }); await tick(80); a.A.local.notify(); await tick(100);
    const e = M.lists().log.map(P).find((x) => x.type === "event");
    const iso = W.IsopodLogic.isoCat(cat);
    const verdict = !e ? "refused" : iso ? "STORED AS ISOPODS" : "stored (not isopods)";
    say(`   ${!e || !iso ? "ok " : "✗  "} ${show(what)} cat ${show(cat)}: ${verdict} · ${show(r && (r.error || r.ok)).slice(0, 110)}${e ? ` · stored cat ${show(e.cat)} · count ${cnt()} · lineIssues [${lineIss()}]` : ""}`);
  }
  say("\n-- B4. Restore a backup holding Bought 5 'Cubaris' / 'Orange Dairy Cow' in Dairy Cow, every Category spelling");
  for (const what of ["Cubaris", "Orange Dairy Cow"]) for (const cat of [undefined, "Isopods", "isopods", "ISOPODS", "Isopod", "Isopods\u200b", "Ιsopods", "Isopods.", "Teleporters", "Supplies"]) {
    const log = [buy("p1", what, cat)];
    const doc = { format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z", lists: { bins: BB().map((x, i) => ({ uid: `b${i}`, summary: x.summary, status: "needs_action", description: J(x.d) })), log: log.map((x, i) => ({ uid: `l${i}`, summary: x.summary, status: "needs_action", description: J(x.d) })), supplies: [], deleted: [], notes: [] } };
    const r = a.A.readBackup(J(doc));
    const warn = r.ok ? (r.warn || []).join(" | ") : r.error;
    const named = /Purchase|Category/.test(warn);
    say(`   ${named ? "ok " : (W.IsopodLogic.isoCat(cat) ? "✗  " : "?  ")} ${show(what)} cat ${show(cat)}: ${r.ok ? "restorable" : "refused"} · warn ${show(warn).slice(0, 200)}`);
  }
  say("\n-- B5. Money → Rename of a purchase in Dairy Cow to another line's name");
  for (const [cat, what0] of [["Isopods", "Starter Culture"], ["isopods", "Starter Culture"], [undefined, "Starter Culture"], ["Supplies", "Cork Bark"], ["Isopods\u200b", "Starter Culture"]]) for (const to of ["Cubaris", "Orange Dairy Cow"]) {
    await M.seed(BB(), [buy("p1", what0, cat)]);
    let toast = "(no Money entry)";
    try {
      const MONEY = W.ARC.MONEY; const key = MONEY.itemKey({ what: what0 });
      a.card._moneyEid = "todo.isopod_log"; { const m = a.card._model().money; a.card._moneyCtx = { sales: m.sales, spends: m.spends, unpriced: m.unpriced || [] }; }
      const n = a.card._moneyRenameList(key).length;
      await a.card._moneyRename(key, to, "todo.isopod_log"); await tick(300); toast = `(${n} entries) ${a.toast()}`;
    } catch (e) { toast = `threw ${e.message}`; }
    const st = P(M.lists().log.find((y) => P(y).id === "p1"));
    say(`   ${/Lines Stay Separate/.test(toast) || (cat === "Supplies") ? "ok " : "✗  "} ${show(what0)} cat ${show(cat)} → ${show(to)}: ${show(toast).slice(0, 120)} · stored what ${show(st.what)} cat ${show(st.cat)} · lineIssues [${lineIss()}]`);
  }
  say("\n-- B6. A counted purchase whose Category changes away from Isopods (and back)");
  {
    await M.seed(BB(), []);
    await W.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: "Isopods", date: "2026-12-21" }); await tick(80); a.A.local.notify(); await tick(120);
    const e = M.lists().log.map(P).find((x) => x.type === "event");
    say(`   isopod_log Bought 10 Starter Culture Isopods → count ${cnt()} · fx ${show(e && e.fx)}`);
    let r = await editEntry(M, e.id, { cat: "Supplies" });
    say(`   Edit Entry cat → Supplies: ${show(r.toast).slice(0, 120)} · count ${cnt()} · ${r.diff.filter((x) => !/ summary /.test(x)).join(" | ")}`);
    r = await editEntry(M, e.id, { cat: "Isopods" });
    say(`   Edit Entry cat → Isopods: ${show(r.toast).slice(0, 120)} · count ${cnt()} · ${r.diff.filter((x) => !/ summary /.test(x)).join(" | ")}`);
    await M.seed(BB(), [buy("p2", "Starter Culture", "Supplies")]);
    r = await editEntry(M, "p2", { cat: "Isopods" });
    say(`   Supplies 'Starter Culture' (never counted) → Isopods: ${show(r.toast).slice(0, 120)} · count ${cnt()}`);
  }
  // (B7, open orders that arrive: r10L-order.js, each case in a fresh app)
}

(async () => {
  if (!process.env.DASH_ONLY) {
    const M = await appMount();
    await matrixA(M);
    await haShapes(M);
    await matrixB(M);
  }
  let D = null;
  try { D = await dashMount(); await matrixA(D); } catch (e) { say(`dashboard mount failed: ${e.stack}`); }
  if (D) {
    say(`\n==== B1 (dashboard). Edit Entry, only the Category box changed`);
    for (const what of ["Cubaris", "Orange Dairy Cow"]) for (const from of ["Supplies", "Other", "supplies"]) {
      await D.seed([{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], [{ summary: `Dec 21 · Dairy Cow · Bought 5 · $20 · ${what}`, d: { type: "event", id: "p1", date: "2026-12-21", sortKey: sk("2026-12-21"), species: "Dairy Cow", event: "Bought", qty: 5, price: 20, what, cat: from } }]);
      const r = await editEntry(D, "p1", { cat: "Isopods" });
      const st = P(D.lists().log.find((y) => P(y).id === "p1"));
      say(`   ${/Lines Stay Separate/.test(r.toast) ? "ok " : "✗  "} "${what}" ${show(from)} → Isopods: ${r.err || show(r.toast).slice(0, 110)} · stored cat ${show(st.cat)}`);
    }
  }
  fs.mkdirSync(path.join(__dirname, "..", process.env.OUTDIR || "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", process.env.OUTDIR || "out", process.env.OUTF || "r10L-blockers.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
