// R10 part L, re-checks of R9's polish fixes and a new hunt (the four classes) in Leaflitter:
//  1. Edit Bin on a colony whose quarantine since is no date ("Dec 99"): what it shows, and a Notes-only save (is the stored
//     quarantine kept?), and one whose since is "12/19/26" (now read)
//  2. Buyer Book "Undated" (R9 22 / L7) and Edit Bin's schedule-text line (R9 22 / L9)
//  3. Pet Sitter Sheet trip dates in the shapes careIso now reads ("12/22/26", "2026-12-22T10:00:00", "22 December 2026",
//     "2026.12.22", "Dec 22nd, 2026"): does the trip read, as the rest of Leaflitter reads those dates?
//  4. careIso against ARC.oldDate and isoLog's date check on a matrix of shapes (two readers for one date)
//  5. A colony's last_care / Added in a two-digit-year or UTC-time shape: what the popup says
//  6. Restore of a purchase / sale whose Category no form or isoLog takes ("Teleporters", look-alikes of "Isopods")
// Run: REPO=<checkout> node r10L-hunt.js   → out/r10L-hunt.txt
const path = require("path"), fs = require("fs");
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const J = JSON.stringify;
const txt = (el) => { if (!el) return ""; const c = el.cloneNode(true); c.querySelectorAll && c.querySelectorAll("style").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };

(async () => {
  const a = await app({ freeColonies: 99 }); const W = a.w, L = W.IsopodLogic;
  const binD = (n) => P(a.lists().tanks.find((x) => x.summary === n) || {});

  say("== 1. Edit Bin on a colony whose quarantine since is no date, then a Notes-only save");
  for (const q of [{ since: "Dec 99", days: 30 }, { since: "sometime", days: 30 }, { since: "12/19/26", days: 30 }, { since: "2026-12-19T10:00:00", days: 30 }]) {
    await a.seed({ tanks: [{ summary: "Q Bin", d: { id: "q1", added: "2026-12-01", count: 10, quarantine: q, notes: "n0" } }], log: [] });
    await a.open("Q Bin");
    const pop = txt(a.$(".modal")); const ql = (pop.match(/(⚠️ Quarantine[^·]*?Edit Bin|🩺 Quarantine[^🧪]*?(Clears [A-Z][a-z]{2} \d+|Edit Bin))/) || [""])[0];
    await a.click("#editbtn", 120);
    const tick1 = a.$("#ed_q") && a.$("#ed_q").checked, days = a.$("#ed_qdays") && a.$("#ed_qdays").value;
    const note = (a.$$(".modal .muted.small").map(txt).find((t) => /Quarantine/.test(t)) || "");
    const before = binD("Q Bin");
    a.type(a.$("#ed_notes"), "n1"); await a.click("#edsave", 300); const t = a.toast();
    const after = binD("Q Bin");
    const ch = Object.keys({ ...before, ...after }).filter((k) => !["updated", "v"].includes(k) && J(before[k]) !== J(after[k])).map((k) => `${k} ${J(before[k])} → ${J(after[k])}`);
    say(`quarantine ${J(q)}: quarOf ${J(L.quarOf({ quarantine: q }))} · quarBad ${J(L.quarBad({ quarantine: q }))}\n   popup ${J(ql)} · Edit Bin: In Quarantine ${tick1} · Quarantine Days box ${J(days)} · line ${J(note)}\n   Notes-only Save → ${J(t)} · changed: ${ch.join(" | ") || "(nothing)"}`);
    await a.closeAll();
  }

  say("\n== 2. R9 polish: Buyer Book Undated, Edit Bin schedule text");
  await a.seed({ tanks: [{ summary: "Zebra", d: { id: "z", added: "2026-12-01", count: 100, every: { mist: "100000 days", protein: "0.4", calcium: "1.5 weeks" } } }], log: [
    { summary: "Dec 20 · Zebra · Sold 10 · $40", d: { type: "event", id: "s1", date: "2026-12-20", species: "Zebra", event: "Sold", qty: 10, price: 40, buyer: "Lee" } },
    { summary: "Dec 99 · Zebra · Sold 5 · $70", d: { type: "event", id: "s2", date: "Dec 99", species: "Zebra", event: "Sold", qty: 5, price: 70, buyer: "Lee" } },
    { summary: "sometime · Zebra · Sold 2 · $9", d: { type: "event", id: "s3", date: "sometime", species: "Zebra", event: "Sold", qty: 2, price: 9, buyer: "Lee" } },
  ] });
  try {
    const S = W.ARC.ISOSELL, c = a.card._model();
    say(`Buyer Book people: ${J(S.people(a.card, c).map((x) => [x.name, x.n, x.amt, x.undated]))}`);
    const h = W.document.createElement("div"); h.innerHTML = S.buyersHtml ? S.buyersHtml(a.card, c) : ""; say(`Buyer Book row: ${J(txt(h).match(/Lee[^$]*\$[\d.,]+/) ? txt(h).match(/Lee[^$]*\$[\d.,]+/)[0] : txt(h).slice(0, 200))}`);
  } catch (e) { say(`Buyer Book: ${e.message}`); }
  await a.open("Zebra"); await a.click("#editbtn", 120);
  say(`Edit Bin schedule lines: ${J(a.$$(".modal .muted.small").map(txt).filter((t) => /isn't read|is read as|means no schedule/.test(t)))}`);
  say(`Edit Bin boxes: mist ${J(a.$("#ev_mist").value)} protein ${J(a.$("#ev_protein").value)} calcium ${J(a.$("#ev_calcium").value)}`);
  await a.closeAll();

  say("\n== 3. Pet Sitter Sheet trip dates in the shapes careIso now reads");
  for (const [f, t] of [["2026-12-22", "2026-12-30"], ["12/22/26", "12/30/26"], ["2026-12-22T10:00:00", "2026-12-30T10:00:00"], ["22 December 2026", "30 December 2026"], ["2026.12.22", "2026.12.30"], ["Dec 22nd, 2026", "Dec 30th, 2026"], ["12-22-2026", "12-30-2026"]]) {
    try {
      const raw = { v: 1, away: true, from: f, to: t, name: "Sam" };
      try { W.localStorage.setItem("isopod/sitter", J(raw)); } catch (e) { /* */ }
      if (a.A.sitterSave) { try { await a.A.sitterSave(raw); } catch (e) { /* */ } }
      const s = a.A.sitterLoad ? a.A.sitterLoad() : null;
      const away = W.IsoRoom && W.IsoRoom.awayNow ? W.IsoRoom.awayNow() : null;
      say(`trip ${J(f)} → ${J(t)}: careIso ${J([L.careIso(f), L.careIso(t)])} · sitterLoad from/to ${J(s ? [s.from, s.to] : null)} · awayNow ${J(away)}`);
    } catch (e) { say(`trip ${f}: ${e.message}`); }
  }

  say("\n== 4. One date, three readers: careIso (Leaflitter), ARC.oldDate (shared), isoLog's date check");
  const shapes = ["2026-12-19", "12/19/2026", "12/19/26", "12-19-26", "12.19.2026", "2026/12/19", "2026.12.19", "2026-12-19T10:00:00", "2026-12-19 10:00", "2026-12-20T02:00:00Z", "2026-12-19T23:30:00-07:00", "2026-12-19T10:00:00.123Z", "19 December 2026", "19 Dec 2026", "19 Dec, 2026", "Dec 19th, 2026", "December 19, 2026", "Dec 19", "Dec. 19", "19 Sept 2026", "Sept 19, 2026", "12/19/99", "1/2/03", "19/12/2026", "2026-12-19T25:00:00", "Dec 19 2026 10:00"];
  for (const s of shapes) {
    let lg = null; try { lg = L.isoLog({ summary: "Z", description: J({ id: "z", count: 10 }) }, { species: "Z", event: "Protein", date: s }, { today: "2026-12-24" }); } catch (e) { lg = { ok: false, error: e.message }; }
    say(`${J(s).padEnd(30)} careIso ${J(L.careIso(s)).padEnd(14)} badDate ${String(L.badDate(s)).padEnd(5)} oldDate ${J(W.ARC.oldDate ? W.ARC.oldDate(s) : "(none)").padEnd(14)} isoLog ${lg.ok ? `ok ${lg.entry.date}` : `refused ${J(lg.error)}`}`);
  }

  say("\n== 5. A colony's last_care in a two-digit-year or UTC-time shape (today Dec 24 2026, Phoenix)");
  for (const lc of ["12/22/26", "12/22/99", "2026-12-22T03:00:00Z", "2026-12-23T05:30:00+00:00"]) {
    await a.seed({ tanks: [{ summary: "Shape", d: { id: "s", added: "2026-12-01", count: 10, last_care: lc } }], log: [] });
    await a.open("Shape");
    const kv = a.$$(".modal .kv").find((x) => /^Misted/.test(txt(x.children[0])));
    say(`last_care ${J(lc)} (careIso ${J(L.careIso(lc))}): popup ${J(kv ? txt(kv).slice(0, 90) : "(none)")}`);
    await a.closeAll();
  }

  say("\n== 6. Restore: a purchase / sale whose Category no form or isoLog takes");
  for (const [ev, cat] of [["Bought", "Teleporters"], ["Bought", "Isopods\u200b"], ["Bought", "Ιsopods"], ["Sold", "Supplies"], ["Sold", "Teleporters"], ["Bought", "x".repeat(5000)]]) {
    const e = { type: "event", id: "e1", date: "2026-12-21", species: "Dairy Cow", event: ev, qty: 2, price: 8, what: "Starter Culture", cat };
    const doc = { format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z", lists: { bins: [{ uid: "b", summary: "Dairy Cow", status: "needs_action", description: J({ id: "b1", added: "2026-12-01", count: 40 }) }], log: [{ uid: "l", summary: `Dec 21 · Dairy Cow · ${ev} 2 · $8`, status: "needs_action", description: J(e) }], supplies: [], deleted: [], notes: [] } };
    const r = a.A.readBackup(J(doc));
    const got = r.ok ? P((r.parsed.lists.log || [])[0] || {}) : {};
    say(`${ev} cat ${J(cat.length > 40 ? `${cat.slice(0, 5)}…(${cat.length})` : cat)}: ${r.ok ? "restorable" : `refused ${r.error}`} · kept cat ${J(got.cat && got.cat.length > 40 ? `(${got.cat.length} chars)` : got.cat)} · warn ${J((r.warn || []).join(" | ")).slice(0, 160)}`);
  }
  say("\n== 7. Restore: a colony whose last_care is ahead of today in a two-digit year (\"12/22/99\")");
  {
    const doc = { format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z", lists: { bins: [{ uid: "b", summary: "Shape", status: "needs_action", description: J({ id: "s", added: "2026-12-01", count: 10, last_care: "12/22/99" }) }, { uid: "c", summary: "Shape2", status: "needs_action", description: J({ id: "s2", added: "2026-12-01", count: 10, last_care: "2099-12-22" }) }], log: [], supplies: [], deleted: [], notes: [] } };
    const r = a.A.readBackup(J(doc));
    say(`readBackup ok ${r.ok} · warn ${J((r.warn || []).join(" | ")).slice(0, 300)} · kept last_care ${J((r.parsed.lists.tanks || r.parsed.lists.bins || []).map((x) => P(x).last_care))}`);
  }
  say("\n== 8. Note-only Edit Entry on entries whose Bin, Category or Event has outer spaces (older HA writes, Restore keeps them)");
  const snapAll = () => Object.fromEntries(["tanks", "log"].flatMap((k) => a.lists()[k].map((x) => [`${k}:${x.uid}`, { s: x.summary, d: P(x) }])));
  for (const [label, e] of [
    ["Sold, Bin \"Dairy Cow \" (trailing space)", { event: "Sold", species: "Dairy Cow ", qty: 5, price: 10, buyer: "Lee" }],
    ["Loss, Bin \" Dairy Cow\"", { event: "Loss", species: " Dairy Cow", qty: 3 }],
    ["Bought, Category \"Supplies \"", { event: "Bought", species: "Dairy Cow", qty: 2, price: 8, what: "Cork Bark", cat: "Supplies " }],
    ["Bought, Category \"Isopods \", What Starter Culture", { event: "Bought", species: "Dairy Cow", qty: 2, price: 8, what: "Starter Culture", cat: "Isopods " }],
    ["Bought, Category \" Supplies\", What Orange Dairy Cow", { event: "Bought", species: "Dairy Cow", qty: 2, price: 8, what: "Orange Dairy Cow", cat: " Supplies" }],
    ["Event \"Sold \" (trailing space)", { event: "Sold ", species: "Dairy Cow", qty: 5, price: 10, seller: "x" }],
  ]) {
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: [{ summary: "Dec 20 · Dairy Cow · entry", d: { type: "event", id: "e1", date: "2026-12-20", sortKey: Date.parse("2026-12-20T19:00:00Z"), ...e } }] });
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log[0], b = a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) { say(`${label}: (no ✏️)`); continue; }
    await a.click(b, 150); a.type(a.$("#le_note"), "checked R10"); const s0 = snapAll(); await a.click("#lesave", 300); const t = a.toast(); await tick(100); const s1 = snapAll();
    const ch = []; for (const k of Object.keys(s1)) { const x = s0[k], y = s1[k]; if (!x) { ch.push(`${k} added`); continue; } for (const f of new Set([...Object.keys(x.d), ...Object.keys(y.d)])) if (!["updated", "v", "note"].includes(f) && J(x.d[f]) !== J(y.d[f])) ch.push(`${k.split(":")[0]} ${f} ${J(x.d[f])} → ${J(y.d[f])}`); }
    say(`${ch.filter((x) => x.startsWith("log ")).length ? "✗ " : "ok"} ${label}: ${J(t).slice(0, 140)}${ch.length ? `\n     changed: ${ch.join(" | ").slice(0, 400)}` : ""}`);
  }
  say("\n== 9. Restore keeps an event with outer spaces as history, as written (the shape section 8 and r10L-blockers edit)");
  {
    const mk = (id, ev) => ({ uid: id, summary: `Dec 20 · Dairy Cow · ${ev} 5`, status: "needs_action", description: J({ type: "event", id, date: "2026-12-20", species: "Dairy Cow", event: ev, qty: 5, price: 10 }) });
    const doc = { format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z", lists: { bins: [{ uid: "b", summary: "Dairy Cow", status: "needs_action", description: J({ id: "b1", added: "2026-12-01", count: 40 }) }], log: [mk("e1", " Sold "), mk("e2", "Sold "), mk("e3", "Bought ")], supplies: [], deleted: [], notes: [] } };
    const r = a.A.readBackup(J(doc));
    say(`readBackup ok ${r.ok} · kept events ${J((r.parsed.lists.log || []).map((x) => P(x).event))} · warn ${J((r.warn || []).join(" | ")).slice(0, 260)}`);
  }
  fs.mkdirSync(path.join(__dirname, "..", process.env.OUTDIR || "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", process.env.OUTDIR || "out", "r10L-hunt.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
