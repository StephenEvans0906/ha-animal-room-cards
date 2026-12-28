// R9 part L, new hunt (the four classes) in Leaflitter on 558c103:
//  1. Edit Entry on the older lower-case lines R8 keeps as history ("sold 5", "loss 3", "bought 10"): change only the Note
//  2. Edit Entry and Money's Rename on a purchase: another line's name into a Dairy Cow bin (owner's rule: refused)
//  3. isopod_log copy: a purchase with Category "isopods" / "ISOPODS" / "Isopod" (not exactly "Isopods")
//  4. dates in shapes ARC.oldDate reads but careIso doesn't ("12/19/26", "2026-12-19T10:00:00", "19 December 2026",
//     "Dec 19th, 2026", "2026.12.19") on a colony and on a sale: what each reader says, isopod_log, Restore
//  5. a Pet Sitter trip's last day: a job due on the trip's last day, the day after, and an open-ended trip
//  6. Restore: two no-letter colonies "🐛" and "🐛 " (outer space), and a Waitlist want for the old name
//  7. the impossible dates R8 fixed, in place (not restored): every reader and the sale sheet
// Every write is diffed field by field (all four lists and the phone's page storage).
// Run: REPO=<checkout> node r9L-hunt.js → out/r9L-hunt.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return { _raw: x.description }; } };
const txt = (el) => { if (!el) return ""; const c = el.cloneNode(true); if (c.querySelectorAll) c.querySelectorAll("style").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
const rec = (summary, d, status) => ({ summary, status: status || "needs_action", description: JSON.stringify(d) });
const cut = (v, n = 200) => { const s = typeof v === "string" ? v : JSON.stringify(v); return s && s.length > n ? `${s.slice(0, n - 30)}… (${s.length} chars)` : s; };
const doc = (bins, log, more = {}) => ({ format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z", lists: { bins, log, supplies: [], deleted: [], notes: [] }, ...(more.sitter ? { sitter: more.sitter } : {}), ...(more.buyers ? { buyers: more.buyers } : {}) });
function snap(a) {
  const o = {};
  for (const k of ["tanks", "log", "supplies", "deleted"]) for (const x of a.lists()[k] || []) o[`${k}:${x.uid}`] = { summary: x.summary, status: x.status, d: P(x) };
  return { o };
}
function diff(p, q) {
  const out = [];
  for (const k of new Set([...Object.keys(p.o), ...Object.keys(q.o)])) {
    const x = p.o[k], y = q.o[k];
    if (!x) { out.push(`${k} ADDED ${show(y.summary)}`); continue; }
    if (!y) { out.push(`${k} REMOVED ${show(x.summary)}`); continue; }
    if (x.summary !== y.summary) out.push(`${k} summary ${show(x.summary)} → ${show(y.summary)}`);
    if (x.status !== y.status) out.push(`${k} status ${show(x.status)} → ${show(y.status)}`);
    for (const f of new Set([...Object.keys(x.d), ...Object.keys(y.d)])) if (!["updated", "v"].includes(f) && JSON.stringify(x.d[f]) !== JSON.stringify(y.d[f])) out.push(`${k} ${f} ${String(show(x.d[f])).slice(0, 100)} → ${String(show(y.d[f])).slice(0, 100)}`);
  }
  return out;
}
const L1 = (id, date, sp, ev, extra = {}, summary) => ({ summary: summary || `${date} · ${sp} · ${ev}`, d: { type: "event", id, date, species: sp, event: ev, ...extra } });

(async () => {
  const a = await app();
  const W = a.w;
  const money = () => { const m = a.card._model(); return { sales: m.money.sales.map((e) => [e.entity, e.date, e.price]), spends: (m.money.spends || []).map((e) => [e.entity, e.date, e.price, e.cat]) }; };
  const page = () => [...a.sr().children].filter((x) => x.tagName !== "STYLE").map(txt).join(" ");
  const cnt = (n) => { const b = a.lists().tanks.find((x) => x.summary === n); return b ? show(P(b).count) : "(none)"; };
  const editEntry = async (id, set) => {
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === id);
    const b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) return { err: "(no ✏️ on the Log tab)" };
    await a.click(b, 150);
    const boxes = Object.fromEntries(a.$$("[id^=le_]").filter((el) => !/_l$/.test(el.id)).map((el) => [el.id.slice(3), el.value]));
    for (const [k, v] of Object.entries(set)) { const el = a.$(`#le_${k}`); if (!el) return { err: `(no box ${k})`, boxes }; a.type(el, v); }
    const s0 = snap(a); await a.click("#lesave", 300); const t = a.toast(); await tick(100);
    return { boxes, toast: t, diff: diff(s0, snap(a)) };
  };
  const restore = async (d) => {
    const r = a.A.readBackup(JSON.stringify(d));
    say(`readBackup: ok ${r.ok}${r.ok ? ` · skipped ${show(r.parsed.skipped)} · warn ${cut(show(r.warn), 700)}` : ` · ${r.error}`}`);
    if (!r.ok) return false;
    await a.A.restore(JSON.stringify(d)); await tick(80);
    const go = W.document.getElementById("rgo"); if (go) { go.click(); await tick(500); }
    say(`toast: ${show(a.toast())}`);
    return true;
  };
  const popupRows = async (name, keys = ["Misted + Fed", "Protein", "Calcium", "Litter / Substrate"]) => {
    await a.open(name); const out = [];
    for (const kv of a.$$(".modal .kv")) { const k = txt(kv.children[0]); if (keys.some((x) => k.startsWith(x))) { const big = kv.querySelector(".duebig"); out.push(`${k}: ${show(txt(big))}${big ? ` [${big.className}]` : ""} · ${show(txt(kv.querySelector(".muted.small")))}`); } }
    await a.closeAll(); return out;
  };

  // ---------- 1. Edit Entry on history lines ----------
  say("== 1. Edit Entry on older lower-case lines kept as history: change only the Note");
  const B1 = [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }];
  const LOG1 = [
    L1("h1", "2026-12-20", "Dairy Cow", "sold", { qty: 5, price: 10 }, "Dec 20 · Dairy Cow · sold 5 · $10"),
    L1("h2", "2026-12-21", "Dairy Cow", "bought", { qty: 10, price: 30, what: "Orange Dairy Cow" }, "Dec 21 · Dairy Cow · bought 10 · $30 · Orange Dairy Cow"),
    L1("h3", "2026-12-22", "Dairy Cow", "loss", { qty: 3 }, "Dec 22 · Dairy Cow · loss 3"),
    L1("h4", "2026-12-22", "Dairy Cow", "bought", { qty: 12, price: 20, what: "Starter Culture" }, "Dec 22 · Dairy Cow · bought 12 · $20 · Starter Culture"),
    L1("h5", "2026-12-23", "Dairy Cow", "count update", { qty: 55 }, "Dec 23 · Dairy Cow · count update 55"),
    L1("h6", "2026-12-10", "Dairy Cow", "Fed", { what: "carrot" }, "Dec 10 · Dairy Cow · Fed · carrot"),
    L1("h7", "2026-12-11", "Dairy Cow", "Teleported", { qty: 5 }, "Dec 11 · Dairy Cow · Teleported 5"),
    L1("h8", "2026-12-12", "Dairy Cow", "Sold", { qty: 4, price: 12, buyer: "Kim", platform: "Facebook", fee: 1 }, "Dec 12 · Dairy Cow · Sold 4 · $12 · → Kim"),
  ];
  for (const x of LOG1) {
    await a.seed({ tanks: B1, log: LOG1, supplies: [] });
    const m0 = money(), c0 = cnt("Dairy Cow");
    const r = await editEntry(x.d.id, { note: "checked in R9" });
    if (r.err) { say(`${show(x.summary)}: ${r.err} ${show(r.boxes || "")}`); continue; }
    say(`${r.diff.length ? "WROTE" : "KEPT "} ${show(x.summary)} (boxes ${show(r.boxes)}) → ${show(r.toast)}`);
    for (const d of r.diff) say(`         ${d}`);
    say(`         count ${c0} → ${cnt("Dairy Cow")} · Money ${show(m0)} → ${show(money())}`);
  }
  // with nothing changed
  for (const x of LOG1) {
    await a.seed({ tanks: B1, log: LOG1, supplies: [] });
    const r = await editEntry(x.d.id, {});
    if (r.err) continue;
    say(`${r.diff.length ? "WROTE" : "KEPT "} ${show(x.summary)} nothing changed → ${show(r.toast)}${r.diff.length ? `\n         ${r.diff.join("\n         ")}` : ""}`);
  }

  // ---------- 2. Edit Entry / Money Rename to another line ----------
  say("\n== 2. A purchase in Dairy Cow renamed to another line (owner's rule: refused)");
  const B2 = [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }, { summary: "Cubaris", d: { id: "b2", added: "2026-12-01", count: 15 } }];
  const LOG2 = [
    L1("p1", "2026-12-20", "Dairy Cow", "Bought", { qty: 10, price: 30, what: "Starter Culture", cat: "Isopods" }, "Dec 20 · Dairy Cow · Bought 10 · $30 · Starter Culture"),
    L1("p2", "2026-12-21", "Dairy Cow", "Bought", { qty: 2, price: 8, what: "Cork Bark", cat: "Supplies" }, "Dec 21 · Dairy Cow · Bought 2 · $8 · Cork Bark"),
    L1("p3", "2026-12-22", "Dairy Cow", "Bought", { qty: 5, price: 20, what: "Dairy Cow", cat: "Isopods", noCount: true }, "Dec 22 · Dairy Cow · Bought 5 · $20 · Dairy Cow"),
  ];
  const tries2 = [["p1", { what: "Orange Dairy Cow" }], ["p1", { what: "Cubaris" }], ["p2", { what: "Cubaris", cat: "Isopods" }], ["p2", { what: "Cubaris" }], ["p3", { what: "Cubaris" }], ["p1", { what: "Dairy Cow" }]];
  for (const [id, set] of tries2) {
    await a.seed({ tanks: B2, log: LOG2, supplies: [] });
    const x = LOG2.find((y) => y.d.id === id);
    const r = await editEntry(id, set);
    if (r.err) { say(`${show(x.summary)} ${show(set)}: ${r.err}`); continue; }
    say(`${r.diff.length ? "WROTE" : "HELD "} Edit Entry ${show(x.summary)} set ${show(set)} → ${show(r.toast)}${r.diff.length ? `\n         ${r.diff.join("\n         ")}` : ""}`);
  }
  // only the Category changed, on a purchase whose What already names another line (cat Supplies / "isopods")
  const LOG2b = [
    L1("p4", "2026-12-21", "Dairy Cow", "Bought", { qty: 5, price: 20, what: "Cubaris", cat: "Supplies" }, "Dec 21 · Dairy Cow · Bought 5 · $20 · Cubaris"),
    L1("p5", "2026-12-22", "Dairy Cow", "Bought", { qty: 10, price: 30, what: "Orange Dairy Cow", cat: "isopods" }, "Dec 22 · Dairy Cow · Bought 10 · $30 · Orange Dairy Cow"),
  ];
  for (const id of ["p4", "p5"]) {
    await a.seed({ tanks: B2, log: LOG2b, supplies: [] });
    const x = LOG2b.find((y) => y.d.id === id), c0 = cnt("Dairy Cow");
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === id); await a.click(a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid), 150);
    const opts = a.$("#le_cat") ? [...a.$("#le_cat").options].map((o) => o.value) : null;
    const r = await editEntry(id, { cat: "Isopods" });
    say(`${r.diff && r.diff.length ? "WROTE" : "HELD "} Edit Entry ${show(x.summary)} only Category → "Isopods" (choices ${show(opts)}) → ${show(r.toast || r.err)}${r.diff && r.diff.length ? `\n         ${r.diff.join("\n         ")}` : ""} · Dairy Cow count ${c0} → ${cnt("Dairy Cow")}`);
    await a.open("Dairy Cow"); const iss = a.$$(".modal .lwarn").map(txt); await a.closeAll(); say(`         Dairy Cow line warning on the popup: ${show(iss)} · app lineIssues ${cut(show(a.A.lineIssues(a.lists().tanks, a.lists().log)), 200)}`);
    const rb = a.A.readBackup(JSON.stringify(a.A.backupDoc())); say(`         this phone's backup, Restore warns: ${show(rb.warn)}`);
    const r3 = await W.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "40", date: "2026-12-19" }); await tick(120); a.A.local.notify(); await tick(120);
    say(`         then a backdated Count Update 40 on Dec 19 → ${show(r3 && r3.ok)} · Dairy Cow count ${cnt("Dairy Cow")}`);
  }
  // Money → Group By Item → Rename ("Starter Culture" → "Cubaris"), through the card's own rename
  for (const to of ["Cubaris", "Orange Dairy Cow", "Cork Bark Cubaris"]) {
    for (const what of ["Starter Culture", "Cork Bark"]) {
      await a.seed({ tanks: B2, log: LOG2, supplies: [] }); await a.closeAll();
      try {
        const MONEY = W.ARC.MONEY; const key = MONEY.itemKey({ what });
        a.card._moneyEid = "todo.isopod_log"; { const m = a.card._model().money; a.card._moneyCtx = { sales: m.sales, spends: m.spends, unpriced: m.unpriced || [] }; }
        const n = a.card._moneyRenameList(key).length;
        const s0 = snap(a); await a.card._moneyRename(key, to, "todo.isopod_log"); await tick(300);
        const d = diff(s0, snap(a));
        say(`${d.length ? "WROTE" : "HELD "} Money Rename ${show(what)} (${n} entries) → ${show(to)} → ${show(a.toast())}${d.length ? `\n         ${d.join("\n         ")}` : ""}`);
      } catch (e) { say(`Money Rename ${show(what)} → ${show(to)}: threw ${e.message}`); }
    }
  }

  // ---------- 3. isopod_log copy: category not exactly "Isopods" ----------
  say("\n== 3. isopod_log copy: Bought another line into Dairy Cow with Category spelled another way");
  for (const cat of ["Isopods", "isopods", "ISOPODS", "Isopods ", "Isopod", "Livestock", "Supplies"]) {
    await a.seed({ tanks: B2, log: [], supplies: [] });
    const s0 = snap(a);
    const r = await W.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Orange Dairy Cow", cat }); await tick(120); a.A.local.notify(); await tick(150);
    const d = diff(s0, snap(a));
    let more = "";
    if (r && r.ok) {
      const m = money(); more = ` · count ${cnt("Dairy Cow")} · Money spends ${show(m.spends)}`;
      await a.open("Dairy Cow"); const h = a.$$(".modal .logline").map(txt).filter((t) => /Orange/.test(t)); await a.closeAll(); more += ` · history ${show(h)}`;
      // what a restore of this phone's backup says
      const bk = a.A.backupDoc ? a.A.backupDoc() : null; if (bk) { const rb = a.A.readBackup(JSON.stringify(bk)); more += ` · its backup's Restore warns ${show(rb.warn)}`; }
      // Edit Entry on it: change only the category box to the form's own choice
      const id = P(a.lists().log[0]).id; const box = await editEntry(id, {}); more += `\n         Edit Entry, nothing changed: cat box ${show(box.boxes && box.boxes.cat)} → ${show(box.toast)}${box.diff && box.diff.length ? ` WROTE ${box.diff.join("; ")}` : ""}`;
    }
    say(`cat ${show(cat)} → ${r && r.ok ? "ok" : `refused ${show(r && r.error)}`}${d.length ? ` · wrote ${d.length} fields` : ""}${more}`);
  }

  // ---------- 4. other date shapes ----------
  say("\n== 4. Dates ARC.oldDate reads but careIso doesn't (today Thu Dec 24)");
  const SH = ["12/19/26", "2026-12-19T10:00:00", "19 December 2026", "Dec 19th, 2026", "2026.12.19", "December 19 2026", "12-19-2026"];
  say(`careIso / badDate / ARC.oldDate: ${show(SH.map((s) => [s, a.L.careIso(s), a.L.badDate(s), W.ARC.oldDate(s)]))}`);
  for (const s of SH) {
    await a.seed({ tanks: [{ summary: "Shape", d: { id: "s1", added: "2026-11-01", count: 30, last_care: s, protein: s } }], log: [L1("s2", s, "Shape", "Sold", { qty: 2, price: 50 }, `Dec 19 · Shape · Sold 2 · $50`)], supplies: [] });
    const rows = await popupRows("Shape", ["Misted + Fed", "Protein"]);
    const m = money();
    await a.tab("log"); const lg = page(); const onLog = /Sold 2/.test(lg);
    const plan = a.card.dueSchedule(10).map((d) => [d.date, d.items.filter((x) => x.bin === "Shape").map((x) => x.kind)]).filter((x) => x[1].length);
    const v = await W.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Shape", event: "Protein", date: s }); await tick(80); a.A.local.notify(); await tick(100);
    const rb = a.A.readBackup(JSON.stringify(doc([rec("Shape", { id: "s1", added: "2026-11-01", count: 30, last_care: s })], [rec("Dec 19 · Shape · Sold 2 · $50", { type: "event", id: "s2", date: s, species: "Shape", event: "Sold", qty: 2, price: 50 })])));
    say(`${show(s)}: popup ${show(rows)} · Money sales ${show(m.sales)} · on Log tab ${onLog} · Today plan ${show(plan)} · isopod_log Protein date → ${v && v.ok ? `ok, stored date ${show(P(a.lists().log.find((x) => P(x).event === "Protein")).date)}` : `refused ${show(v && v.error)}`} · Restore warn ${cut(show(rb.ok ? rb.warn : rb.error), 260)}`);
  }

  // ---------- 5. trip edges ----------
  say("\n== 5. Pet Sitter trip edges (today Thu Dec 24)");
  const trip = async (from, to, label) => {
    // misting due Dec 29 / Dec 30 / Dec 31 / Jan 3
    const bins = [["Due 29", "2026-12-22"], ["Due 30", "2026-12-23"], ["Due 31", "2026-12-24"], ["Due Jan 3", "2026-12-27"]].map(([n, lc], i) => ({ summary: n, d: { id: `t${i}`, added: "2026-11-01", count: 30, last_care: lc, protein: "2026-12-20", calcium: "2026-12-20" } }));
    // (Due Jan 3: misted Dec 27 is in the future, so use every.mist to put it there instead)
    bins[3].d = { id: "t3", added: "2026-11-01", count: 30, last_care: "2026-12-24", every: { mist: 10 }, protein: "2026-12-20", calcium: "2026-12-20" };
    await a.seed({ tanks: bins, log: [], supplies: [] });
    await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: true, from, to }); await tick(150);
    say(`-- ${label}: from ${show(from)} to ${show(to)} · awayNow ${show(W.IsoRoom.awayNow && W.IsoRoom.awayNow())}`);
    await a.closeAll(); await a.tab("today"); say(`   Today: ${show(page().slice(0, 260))}`);
    await a.tab("colonies");
    for (const b of bins) {
      const tile = a.$$("[data-open]").filter((x) => x.dataset.open === b.summary).map(txt)[0];
      const rows = await popupRows(b.summary, ["Misted + Fed"]);
      let sit = ""; try { const bb = a.card._model().bins.find((x) => x.summary === b.summary); const it = await W.IsoSitter.item(bb, { from, to, photo: false }); const t = (it.tasks || []).find((x) => x.key === "mist"); sit = t ? `${t.next}` : "none"; } catch (e) { sit = e.message; }
      say(`   ${b.summary}: tile ${show(tile)} · popup ${show(rows[0])} · sitter mist next ${show(sit)}`);
    }
    await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: false, from: "", to: "" }); await tick(100);
  };
  await trip("2026-12-22", "2026-12-30", "trip Dec 22-30");
  await trip("2026-12-22", "", "open-ended trip");

  // ---------- 6. Restore: two no-letter names that differ by a space, a waitlist want ----------
  say("\n== 6. Restore: colonies \"🐛\" and \"🐛 \", with their logs, and a Waitlist want for \"🐛\"");
  const D6 = doc([rec("🐛", { id: "c1", added: "2026-12-01", count: 10 }), rec("🐛 ", { id: "c2", added: "2026-12-01", count: 20 })], [
    rec("Dec 20 · 🐛 · Sold 2 · $4", { type: "event", id: "w1", date: "2026-12-20", species: "🐛", event: "Sold", qty: 2, price: 4, buyer: "Kim" }),
    rec("Dec 20 · 🐛  · Sold 3 · $6", { type: "event", id: "w2", date: "2026-12-20", species: "🐛 ", event: "Sold", qty: 3, price: 6 }),
  ], { buyers: { v: 1, b: { kim: { name: "Kim", wants: [{ id: "w9", what: "🐛", n: 2, at: "2026-12-20" }] } } } });
  if (await restore(D6)) {
    for (const b of a.lists().tanks) say(`bin ${show(b.summary)}: ${show(P(b))}`);
    for (const x of a.lists().log) say(`log ${show(x.summary)}: species ${show(P(x).species)}`);
    say(`buyers: ${show(a.A.buyersLoad && a.A.buyersLoad())}`);
  }

  // ---------- 7. impossible dates in place ----------
  say("\n== 7. Impossible dates stored in place (synced from HA / older data): every reader");
  await a.seed({ tanks: [{ summary: "Bad Dates", d: { id: "d1", added: "2026-12-01", count: 40, last_care: "Dec 99", protein: "Feb 30", calcium: "2026-02-30", mancae: "Dec 0", topup: "13/45/2026", every: { topup: 14 } } }],
    log: [L1("q1", "Dec 99", "Bad Dates", "Sold", { qty: 2, price: 70, buyer: "Lee" }, "Dec 22 · Bad Dates · Sold 2 · $70 · → Lee"), L1("q2", "2026-12-20", "Bad Dates", "Sold", { qty: 1, price: 5 })], supplies: [] });
  say(`popup: ${show(await popupRows("Bad Dates"))}`);
  await a.open("Bad Dates"); const mc = a.$$(".modal .kv").map(txt).filter((t) => /Mancae/.test(t)); await a.closeAll(); say(`popup Mancae: ${show(mc)}`);
  await a.tab("colonies"); say(`tile: ${show(a.$$("[data-open]").map(txt))}`);
  await a.tab("today"); say(`Today: ${show(page().slice(0, 300))}`);
  say(`Money: ${show(money())}`);
  await a.tab("log"); const lg7 = page(); say(`Log tab: "Dec 99" shown ${/Dec 99/.test(lg7)} · "Isn't A Real Date" ${/Isn't A Real Date/.test(lg7)}`);
  try { const bb = a.card._model().bins[0]; const it = await W.IsoSitter.item(bb, { from: "2026-12-26", to: "2026-12-30", photo: false }); say(`sitter: ${cut(show((it.tasks || []).map((t) => [t.key, t.next])), 300)}`); } catch (e) { say(`sitter: ${e.message}`); }
  try { const p = a.A.remPlan(); say(`reminders: ${cut(show(p), 300)}`); } catch (e) { say(`reminders threw ${e.message}`); }
  try { const x = a.card._exportData("log"); say(`log CSV row: ${show(x.text.split("\n").find((l) => /70/.test(l)))}`); const y = a.card._exportData("bins"); say(`bins CSV: ${show(y.text.split("\n")[1])}`); } catch (e) { say(`csv: ${e.message}`); }
  // the sale's sheet (Sales Log → tap the sale)
  try {
    const S = W.ARC.ISOSELL; const it = a.lists().log.find((x) => P(x).id === "q1");
    await a.closeAll(); S.go(a.card, "saled", { isoSaleUid: it.uid }); await tick(150);
    say(`sale sheet: ${show(txt(a.$("#isotoolov")).slice(0, 260))}`);
  } catch (e) { say(`sale sheet: ${e.message}`); }
  const w = a.widget[a.widget.length - 1]; say(`widget: ${cut(show(w), 300)}`);

  // ---------- 8. Available List, Sales Log and Buyer Book ----------
  say("\n== 8. Available List, Sales Log and Buyer Book on older shapes");
  await a.seed({ tanks: [
    { summary: "Dairy Cow", d: { id: "a1", added: "2026-10-01", count: 200, line: "A", sell: { price: 25, size: 10 } } },
    { summary: "Dairy Cow #2", d: { id: "a2", added: "2026-10-01", count: 150, line: "Line A" } },
    { summary: "Dairy Cow #3", d: { id: "a3", added: "2026-10-01", count: 120, line: "B" } },
    { summary: "Dairy Cow (Line B)", d: { id: "a4", added: "2026-10-01", count: 90 } },
    { summary: "Zebra", d: { id: "a5", added: "2026-10-01", count: "1.5k" } },
    { summary: "Rubber Ducky", d: { id: "a6", added: "2026-10-01", count: "lots", sell: { price: "1e3", size: "0x10" } } },
    { summary: "Magic Potion", d: { id: "a7", added: "2026-10-01", count: "20-30" } },
    { summary: "Cleanup", d: { id: "a8", added: "2026-10-01", count: 500, mixed: true } },
    { summary: "Q Bin", d: { id: "a9", added: "2026-10-01", count: 300, quarantine: { since: "Dec 99", days: 30 } } },
  ], log: [
    L1("s1", "2026-12-20", "Zebra", "Sold", { qty: 10, price: 40, buyer: "Lee" }),
    L1("s2", "Dec 99", "Zebra", "Sold", { qty: 10, price: 70, buyer: "Lee" }, "Dec 22 · Zebra · Sold 10 · $70 · → Lee"),
    L1("s3", "12/19/26", "Zebra", "Sold", { qty: 5, price: 30, buyer: "Lee" }, "Dec 19 · Zebra · Sold 5 · $30 · → Lee"),
    L1("s4", "2026-12-18", "Zebra", "sold", { qty: 5, price: 20, buyer: "Lee" }, "Dec 18 · Zebra · sold 5 · $20 · → Lee"),
  ], supplies: [] });
  try {
    const S = W.ARC.ISOSELL, c = a.card._model();
    say(`Available List text:\n${S.availText(a.card, c)}`);
    say(`Available List rows: ${show(S.rowsNow(a.card, c).map((x) => [x.line, x.bins.map((b) => b.summary), x.n, x.ready, x.on, x.price, x.size]))}`);
    const ppl = S.people(a.card, c).map((x) => [x.name, x.n, x.amt, x.qty]); say(`Buyer Book: ${show(ppl)}`);
    const rows = W.ARC.ISOBREED.salesRows ? W.ARC.ISOBREED.salesRows(c) : null;
    say(`Sales Log rows: ${show(rows && rows.map((p) => [p.date, p.price, p.buyer]))}`);
    await a.closeAll(); W.ARC.ISOBREED.open(a.card, "sales"); await tick(150); say(`Sales Log sheet: ${show(txt(a.$("#isotoolov")).slice(0, 300))}`);
    say(`Money: ${show(money())}`);
    await a.open("Q Bin"); const qt = txt(a.$(".modal")); await a.closeAll();
    say(`Q Bin (quarantine since "Dec 99") popup mentions quarantine: ${/quarantin/i.test(qt)} · "Isn't A Real Date": ${/Isn't A Real Date/.test(qt)} · tile ${show(a.$$("[data-open]").filter((x) => x.dataset.open === "Q Bin").map(txt))}`);
    await a.open("Q Bin"); await a.click("#editbtn", 120); say(`Q Bin Edit Bin: In Quarantine ticked ${a.$("#ed_q") && a.$("#ed_q").checked}`); await a.closeAll();
    say(`restoreJunk on Q Bin: ${show(a.L.restoreJunk("tanks", { quarantine: { since: "Dec 99", days: 30 } }))} · since "2026-02-30": ${show(a.L.restoreJunk("tanks", { quarantine: { since: "2026-02-30", days: 30 } }))}`);
    for (const k of [["log", { type: "event", event: "Sold", date: "2026-12-20", species: "Zebra", qty: 1, price: 5, ship: { date: "Dec 99" } }], ["log", { type: "event", event: "Bought", date: "2026-12-20", species: "Zebra", qty: 1, price: 5, order: "arrived", arrived: "Feb 30" }], ["log", { type: "event", event: "Treatment", date: "2026-12-20", species: "Zebra", qty: 14, start: "Dec 99" }], ["tanks", { added: "Dec 99" }]]) say(`restoreJunk ${show(k[1])}: ${show(a.L.restoreJunk(k[0], k[1]))}`);
  } catch (e) { say(`section 8 threw: ${e.stack.split("\n").slice(0, 2).join(" ")}`); }

  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", process.env.OUTF || "r9L-hunt.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", process.env.OUTF || "r9L-hunt.txt"), lines.join("\n") + `\nTHREW ${e.stack}\n`); process.exit(1); });
