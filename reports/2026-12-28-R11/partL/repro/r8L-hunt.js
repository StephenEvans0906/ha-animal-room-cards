// R8 part L, new hunt (the four classes) in Leaflitter on e743c5c:
//  1. trip: a job due later in the trip — popup row vs tile vs Today vs Pet Sitter Sheet (two readers)
//  2. Restore: old voice lines in another case ("sold", "bought") put right — what Money and the count then say
//  3. Restore: names put right that collide ("🐛" and "Colony 🐛"), and a log line for a bin not in the file
//  4. Restore: impossible dates no reader takes ("13/45/2026", "Dec 99", "Feb 30") and where Money puts them
//  5. Restore: supply text values (On Hand "999999999 bags", Low At "1e9"), a reversed trip
//  6. Restore: a Bought / Split In whose What is another line ("Orange Dairy Cow", "Cubaris") in a Dairy Cow bin
//  7. isopod_log copy: text lengths the forms cap (what / buyer / seller / platform 200)
//  8. schedule text the Edit Bin box can't take ("100000 days", "999 months", "0.4", "1.5 weeks"): what each reader says
// Run: REPO=<checkout> node r8L-hunt.js → out/r8L-hunt.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const txt = (el) => { if (!el) return ""; const c = el.cloneNode(true); if (c.querySelectorAll) c.querySelectorAll("style").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
const rec = (summary, d, status) => ({ summary, status: status || "needs_action", description: JSON.stringify(d) });
const cut = (v, n = 160) => { const s = typeof v === "string" ? v : JSON.stringify(v); return s && s.length > n ? `${s.slice(0, n - 30)}… (${s.length} chars)` : s; };
const ev = (id, date, sp, event, extra = {}, summary) => rec(summary || `${date} · ${sp} · ${event}`, { type: "event", id, date, sortKey: Date.parse(`${/^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "2026-12-20"}T12:00:00Z`), species: sp, event, ...extra });
const doc = (bins, log, more = {}) => ({ format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z", lists: { bins, log, supplies: more.supplies || [], deleted: [], notes: [] }, ...(more.sitter ? { sitter: more.sitter } : {}) });

(async () => {
  const a = await app();
  const W = a.w;
  const restore = async (d) => {
    const r = a.A.readBackup(JSON.stringify(d));
    say(`readBackup: ok ${r.ok}${r.ok ? ` · skipped ${show(r.parsed.skipped)} · warn ${cut(show(r.warn), 600)}` : ` · ${r.error}`}`);
    if (!r.ok) return false;
    await a.A.restore(JSON.stringify(d)); await tick(80);
    const go = W.document.getElementById("rgo"); if (go) { go.click(); await tick(500); }
    say(`toast: ${show(a.toast())}`);
    return true;
  };
  const money = () => { const m = a.card._model(); return { sales: m.money.sales.map((e) => [e.entity, e.date, e.price]), spends: (m.money.spends || []).map((e) => [e.entity, e.date, e.price]) }; };
  const moneyTab = async () => { await a.closeAll(); await a.tab("money"); const t = [...a.sr().children].filter((x) => x.tagName !== "STYLE").map(txt).join(" "); const i = t.indexOf("This Month"); return t.slice(i, i + 200); };
  const page = () => [...a.sr().children].filter((x) => x.tagName !== "STYLE").map(txt).join(" ");

  // ---------- 1. trip ----------
  say("== 1. a job due later in the trip (trip Dec 22-30, today Thu Dec 24)");
  await a.seed({ tanks: [{ summary: "Soon", d: { id: "t1", added: "2026-11-01", count: 30, last_care: "2026-12-20", protein: "2026-12-13", calcium: "2026-11-26" } }], log: [], supplies: [] });
  await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: true, from: "2026-12-22", to: "2026-12-30" }); await tick(120);
  await a.closeAll(); await a.tab("colonies");
  say(`tile: ${show(a.$$("[data-open]").filter((x) => x.dataset.open === "Soon").map(txt))}`);
  await a.open("Soon");
  for (const kv of a.$$(".modal .kv")) { const k = txt(kv.children[0]); if (["Misted + Fed", "Protein", "Calcium"].includes(k)) { const big = kv.querySelector(".duebig"); say(`popup ${k}: ${show(txt(big))} [${big.className}] · ${show(txt(kv.querySelector(".muted.small")))}`); } }
  await a.closeAll();
  const plan = a.card.dueSchedule(10).map((d) => [d.date, d.items.filter((x) => x.bin === "Soon").map((x) => x.kind)]).filter((x) => x[1].length);
  say(`dueSchedule (card, 10 days): ${show(plan)}`);
  try { const p = W.IsoRoom && W.IsoRoom.plan ? W.IsoRoom.plan() : null; say(`IsoRoom.plan: ${cut(show(p), 500)}`); } catch (e) { say(`IsoRoom.plan: ${e.message}`); }
  await a.tab("today"); say(`Today tab: ${show(page().slice(0, 400))}`);
  try { const b = a.card._model().bins.find((x) => x.summary === "Soon"); const it = await W.IsoSitter.item(b, { from: "2026-12-22", to: "2026-12-30", photo: false }); say(`Pet Sitter Sheet item: ${cut(show(it.sched || it), 400)}`); } catch (e) { say(`sitter: ${e.message}`); }
  await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: false, from: "", to: "" }); await tick(100);

  // ---------- 2. Restore: lower-case voice lines ----------
  say("\n== 2. Restore: lines an older script.isopod_log saved in lower case (moved nothing when saved)");
  const D2 = doc([rec("Dairy Cow", { id: "b1", added: "2026-12-01", count: 40 })], [
    ev("v1", "2026-12-20", "Dairy Cow", "sold", { qty: 5, price: 10, fx: { bin: "Dairy Cow", at: 1 } }, "Dec 20 · Dairy Cow · sold 5 · $10"),
    ev("v2", "2026-12-21", "Dairy Cow", "bought", { qty: 10, price: 30, what: "Orange Dairy Cow", fx: { bin: "Dairy Cow", at: 2 } }, "Dec 21 · Dairy Cow · bought 10 · $30 · Orange Dairy Cow"),
    ev("v3", "2026-12-22", "Dairy Cow", "loss", { qty: 3, fx: { bin: "Dairy Cow", at: 3 } }, "Dec 22 · Dairy Cow · loss 3"),
    ev("v4", "2026-12-23", "Dairy Cow", "Note", { note: "fine" }),
  ]);
  if (await restore(D2)) {
    for (const x of a.lists().log) say(`log ${show(x.summary)}: event ${show(P(x).event)} what ${show(P(x).what)}`);
    say(`count stored ${show(P(a.lists().tanks[0]).count)} · binCount ${show(a.L.binCount(P(a.lists().tanks[0])).n)}`);
    say(`Money: ${show(money())}`);
    say(`Money tab: ${show(await moneyTab())}`);
    // a delete of the unrelated Note makes the card recount?
    await a.closeAll(); await a.open("Dairy Cow"); const tile = txt(a.$(".modal")); say(`popup count: ${show((tile.match(/Count\s*([^M]{0,40})/) || [])[1])}`);
    const lossLine = a.$$(".modal .logline").find((x) => /loss 3/i.test(x.textContent)); say(`popup history line for "loss 3": ${show(lossLine ? txt(lossLine) : null)}`);
    await a.closeAll();
    // a backdated Count Update (Dec 19, 40) through isopod_log: the entries after it count on top
    const r2 = await W.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "40", date: "2026-12-19" }); await tick(120);
    say(`backdated Count Update 40 on Dec 19 → ${show(r2 && r2.ok)} · count now ${show(P(a.lists().tanks[0]).count)} (the same file on the phone it came from: 40, as those lines moved nothing there)`);
  }
  // the same file before R7's isoLog: what that phone showed (the lines as stored, read by this build's Money without Restore)
  await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: D2.lists.log.map((x) => ({ summary: x.summary, d: JSON.parse(x.description) })), supplies: [] });
  say(`without Restore (the lines as synced from Home Assistant): Money ${show(money())} · count ${show(P(a.lists().tanks[0]).count)}`);

  // ---------- 3. Restore: colliding renames ----------
  say("\n== 3. Restore: a no-letter name put right onto a name the file already has");
  const D3 = doc([rec("🐛", { id: "c1", added: "2026-12-01", count: 10 }), rec("Colony 🐛", { id: "c2", added: "2026-12-01", count: 20 }), rec("0", { id: "c3", added: "2026-12-01", count: 5 }), rec("Colony 0", { id: "c4", added: "2026-12-01", count: 6 })], [
    ev("w1", "2026-12-20", "🐛", "Sold", { qty: 2, price: 4 }, "Dec 20 · 🐛 · Sold 2 · $4"),
    ev("w2", "2026-12-20", "Colony 🐛", "Sold", { qty: 3, price: 6 }, "Dec 20 · Colony 🐛 · Sold 3 · $6"),
    ev("w3", "2026-12-21", "Ghost", "Protein", {}, "Dec 21 · Ghost · Protein"),
  ]);
  if (await restore(D3)) {
    for (const x of a.lists().tanks) say(`bin ${show(x.summary)}: ${cut(P(x))}`);
    for (const x of a.lists().log) say(`log ${show(x.summary)}: species ${show(P(x).species)}`);
    const names = a.lists().tanks.map((x) => x.summary.toLowerCase()); say(`two bins with one name: ${names.length !== new Set(names).size}`);
  }
  say("(the same file without the bin named Colony 🐛 / Colony 0)");
  const D3b = doc(D3.lists.bins.filter((x) => !/^Colony/.test(x.summary)), D3.lists.log.filter((x) => !/Colony/.test(x.summary)));
  if (await restore(D3b)) { for (const x of a.lists().tanks) say(`bin ${show(x.summary)}`); for (const x of a.lists().log) say(`log ${show(x.summary)}: species ${show(P(x).species)}`); }

  // ---------- 4. Restore: impossible dates ----------
  say("\n== 4. Restore: dates no reader takes");
  const D4 = doc([rec("Dairy Cow", { id: "d1", added: "2026-12-01", count: 40, last_care: "Dec 99", protein: "Feb 30", calcium: "Jun 31", mancae: "Dec 0" })], [
    ev("x1", "13/45/2026", "Dairy Cow", "Sold", { qty: 2, price: 50 }, "Dec 21 · Dairy Cow · Sold 2 · $50"),
    ev("x2", "Dec 99", "Dairy Cow", "Sold", { qty: 1, price: 70 }, "Dec 22 · Dairy Cow · Sold 1 · $70"),
    ev("x3", "Feb 30", "Dairy Cow", "Bought", { qty: 4, price: 9, what: "Dairy Cow" }, "Feb 30 · Dairy Cow · Bought 4 · $9"),
    ev("x4", "2026-12-23", "Dairy Cow", "Sold", { qty: 1, price: 5 }, "Dec 23 · Dairy Cow · Sold 1 · $5"),
  ]);
  if (await restore(D4)) {
    say(`bin: ${cut(P(a.lists().tanks[0]), 300)}`);
    for (const x of a.lists().log) say(`log ${show(x.summary)}: date ${show(P(x).date)}`);
    say(`card reads: careIso ${show(["Dec 99", "Feb 30", "Jun 31", "Dec 0", "13/45/2026"].map((v) => [v, a.L.careIso(v)]))}`);
    say(`Money: ${show(money())}`);
    say(`Money tab: ${show(await moneyTab())}`);
    await a.open("Dairy Cow");
    for (const kv of a.$$(".modal .kv")) { const k = txt(kv.children[0]); if (["Misted + Fed", "Protein", "Calcium", "Mancae Seen"].includes(k)) say(`popup ${k}: ${show(txt(kv.children[1]))}`); }
    await a.closeAll(); await a.tab("colonies"); say(`tile: ${show(txt(a.$$("[data-open]")[0]))}`);
    const plan4 = a.card.dueSchedule(3).map((d) => [d.date, d.items.map((x) => `${x.kind}${x.late ? ` ${x.late}d` : ""}`)]); say(`dueSchedule: ${show(plan4)}`);
    await a.tab("log"); const lg = page(); say(`Log tab mentions: ${show(["13/45", "Dec 99", "Feb 30", "Mar 2"].map((k) => [k, lg.includes(k)]))}`);
  }

  // ---------- 5. Restore: supplies and the trip ----------
  say("\n== 5. Restore: supply text values and a reversed trip");
  const D5 = doc([rec("Dairy Cow", { id: "e1", added: "2026-12-01", count: 40 })], [], {
    supplies: [rec("Leaf Litter", { id: "s1", qty: "999999999 bags", low: "1e9" }), rec("Moss", { id: "s2", qty: "-5 bags", low: "-1" }), rec("Coco", { id: "s3", qty: 2, low: "0x10" })],
    sitter: { away: true, from: "2026-12-30", to: "2026-12-01" },
  });
  if (await restore(D5)) {
    for (const x of a.lists().supplies) say(`supply ${show(x.summary)}: ${cut(P(x))}`);
    await a.closeAll(); await a.tab("more"); const sup = a.$$("button, [data-tab], .srow").find((x) => /Supplies/.test(x.textContent));
    try { const s = a.card._supplies ? a.card._supplies() : []; say(`card supply reads: ${show(s.map((x) => [x.summary, a.card._supQty ? a.card._supQty(x._d) : null, x._d.low]))}`); } catch (e) { say(`supplies: ${e.message}`); }
    const st = a.A.sitterLoad() || {}; say(`sitter stored: away ${show(st.away)} from ${show(st.from)} to ${show(st.to)} · IsoRoom.awayNow ${show(W.IsoRoom.awayNow())}`);
    await a.tab("today"); say(`Today: ${show(page().slice(0, 200))}`);
    await a.tab("more"); const sb = a.$$("button").find((x) => /Pet Sitter/.test(x.textContent)); if (sb) { sb.click(); await tick(200); say(`Pet Sitter Sheet trip boxes: from ${show((W.document.getElementById("st_from") || a.$("#st_from") || {}).value)} to ${show((W.document.getElementById("st_to") || a.$("#st_to") || {}).value)} away ${show((W.document.getElementById("st_away") || a.$("#st_away") || {}).checked)}`); }
  }

  // ---------- 6. Restore: another line in a Bought / Split In ----------
  say("\n== 6. Restore: a Bought / Split In naming another line, in a Dairy Cow bin (the forms and isopod_log refuse these)");
  const D6 = doc([rec("Dairy Cow", { id: "f1", added: "2026-12-01", count: 40 }), rec("Cubaris", { id: "f2", added: "2026-12-01", count: 15 })], [
    ev("y1", "2026-12-20", "Dairy Cow", "Bought", { qty: 10, price: 30, what: "Orange Dairy Cow", fx: { bin: "Dairy Cow", at: 1, count: 30, countNote: "" } }, "Dec 20 · Dairy Cow · Bought 10 · $30 · Orange Dairy Cow"),
    ev("y2", "2026-12-21", "Dairy Cow", "Bought", { qty: 5, price: 20, what: "Cubaris", fx: { bin: "Dairy Cow", at: 2, count: 40, countNote: "" } }, "Dec 21 · Dairy Cow · Bought 5 · $20 · Cubaris"),
    ev("y3", "2026-12-22", "Cubaris", "Split", { qty: 3, pair: "p1", fx: { bin: "Cubaris", at: 3, count: 18 } }, "Dec 22 · Cubaris · Split 3"),
    ev("y4", "2026-12-22", "Dairy Cow", "Split In", { qty: 3, pair: "p1", fx: { bin: "Dairy Cow", at: 4, count: 45 } }, "Dec 22 · Dairy Cow · Split In 3"),
  ]);
  if (await restore(D6)) {
    for (const x of a.lists().log) say(`log ${show(x.summary)}: ${cut(P(x), 200)}`);
    say(`counts: ${show(a.lists().tanks.map((x) => [x.summary, P(x).count]))}`);
    say(`card's line check on these: ${show(a.card._lineIssues ? a.card._lineIssues() : "(no _lineIssues)")}`);
    // does a recount (Count Update dated before them) now count them in?
    await a.open("Dairy Cow"); const hist = a.$$(".modal .logline").map(txt).filter((t) => /Bought|Split In/.test(t)); say(`Dairy Cow history: ${show(hist)}`); await a.closeAll();
  }

  // ---------- 7. isopod_log text lengths ----------
  say("\n== 7. isopod_log copy: text the forms cap at 200 (What, Buyer) or 40 (carrier)");
  await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "g1", added: "2026-12-01", count: 40 } }], log: [], supplies: [] });
  const run = (s, d) => W.IsoScripts.runScript(a.A.store, s, d);
  for (const [lbl, data] of [["Sold buyer 300", { event: "Sold", quantity: "1", price: "5", buyer: "B".repeat(300) }], ["Sold platform 300", { event: "Sold", quantity: "1", price: "5", platform: "P".repeat(300) }], ["Bought seller 300", { event: "Bought", quantity: "1", price: "5", seller: "S".repeat(300), cat: "Supplies", what: "leaves" }], ["Protein what 300", { event: "Protein", what: "W".repeat(300) }], ["Sold what 300 (General)", { event: "Sold", quantity: "1", price: "5", what: "X".repeat(300), species: "" }]]) {
    let r; try { r = await run("isopod_log", { species: "Dairy Cow", ...data }); } catch (e) { r = { ok: false, error: e.message }; }
    const last = a.lists().log[a.lists().log.length - 1];
    say(`${lbl} → ${r && r.ok ? `ok · stored ${cut(P(last), 120)}` : `refused ${show(r && r.error)}`}`);
  }
  say(`the forms: Sale What / Buyer maxlength 200 (cards/shared.js:1500, :1508); Purchase What 200 (:1374)`);

  // ---------- 8. schedule text beyond Edit Bin's box ----------
  say("\n== 8. schedule text no box takes (Edit Bin: whole 0-3,650)");
  const SH = [["100000 days", "100000 days"], ["999 months", "999 months"], ["0.4", "0.4"], ["1.5 weeks", "1.5 weeks"], ["2.5", "2.5"], ["1 year", "1 year"]];
  await a.seed({ tanks: SH.map(([n, v], i) => ({ summary: `Every ${n}`, d: { id: `h${i}`, added: "2026-11-01", count: 30, last_care: "2026-12-20", every: { mist: v } } })), log: [], supplies: [] });
  for (const [n] of SH) {
    const b = a.card._model().bins.find((x) => x.summary === `Every ${n}`);
    await a.open(`Every ${n}`);
    const kv = a.$$(".modal .kv").find((x) => txt(x.children[0]) === "Misted + Fed");
    await a.click("#editbtn", 120); const box = a.$("#ev_mist");
    const plan8 = a.card.dueSchedule(14).filter((d) => d.items.some((x) => x.bin === b.summary && x.kind === "Misting")).map((d) => d.date);
    let sit = null; try { const it = await W.IsoSitter.item(b, { from: "2026-12-24", to: "2027-01-02", photo: false }); sit = it.sched || null; } catch (e) { sit = e.message; }
    say(`every.mist ${show(n)}: everyOf ${show(a.L.everyOf(b._d, "mist"))} · popup ${show(kv ? txt(kv.children[1]) : null)} · Edit Bin box ${show(box ? box.value : null)} · Today dates ${show(plan8)} · sitter ${cut(show(sit), 140)}`);
    await a.closeAll();
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r8L-hunt.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r8L-hunt.txt"), lines.join("\n") + `\nERROR ${e.stack}\n`); process.exit(1); });
