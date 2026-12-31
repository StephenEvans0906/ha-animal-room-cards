// E10 (all three apps): backups that are hostile or wrong, through each app's own backup reader (the same one Restore From
// A File, Automatic Backup's Restore and Cloud Backup's restore use): another app's backup, a backup from a newer
// version, cut off half way, two records with one id, two with one uid, a UTF-16 text file, script in names (shown in the
// Restore sheet), a 50 MB backup. REPO=<checkout> node r-restore.js
const fs = require("fs"), path = require("path");
const S = require("./sip-boot.js");
const C = require("./cork-lib.js");
const Lf = require("./leaf-boot.js");
const H = require("./hostile.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const J = JSON.stringify;
const item = (summary, d, uid) => ({ uid: uid || `u-${d.id}`, summary, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
// one small backup of each app's own format
const SIP = (lists, extra = {}) => J({ format: "fish-room-backup", version: 1, exported: "2026-12-30T10:00:00.000Z", lists: { tanks: [], log: [], deleted: [], supplies: [], ...lists }, ...extra });
const COR = (lists, extra = {}) => J({ format: "reptile-room-backup", version: 1, exported: "2026-12-30T10:00:00.000Z", lists: { animals: [], log: [], freezer: [], supplies: [], deleted: [], ...lists }, ...extra });
const ISO = (lists, extra = {}) => J({ format: "isopod-backup", v: 1, made: "2026-12-30T10:00:00.000Z", lists: { bins: [], log: [], supplies: [], deleted: [], ...lists }, ...extra });
const tk = (id, nm) => item(nm, { id, name: nm, group: "Fish", wcDays: 7, livestock: [] }, `u-${id}-${nm.length}`);
const an = (id, nm) => item(nm, { id, name: nm, species: "Ball Python", group: "snake", feedDays: 7, acquired: "2026-10-01", added: "2026-10-01", archived: false }, `u-${id}-${nm.length}`);
const bn = (id, nm) => item(nm, { id, species: nm, count: "40", added: "Oct 1, 2026" }, `u-${id}-${nm.length}`);
const own = { sip: SIP({ tanks: [tk("t1", "Reef")] }), cor: COR({ animals: [an("a1", "Pip")] }), iso: ISO({ bins: [bn("b1", "Dairy Cow")] }) };
(async () => {
  S.setNow("2026-12-31T10:00:00");
  const sip = await S.boot({ build: { number: 1, commit: "9be7746", date: "2026-12-31" }, forcePro: true });
  const cor = await C.boot({ now: Date.parse("2026-12-31T10:00:00") });
  const iso = await Lf.boot({ now: "2026-12-31T10:00:00" });
  const P = {
    Siphon: (t) => { const r = sip.w.FishStore.parseBackup(t); return r.ok ? `ok ${J(r.counts)}${r.skipped && r.skipped.length ? " skipped " + J(r.skipped).slice(0, 120) : ""}` : `refused: ${r.error}`; },
    Corkbark: (t) => { const r = cor.w.ReptileStore.readBackup(t); return r.ok ? `ok ${J(r.counts)}` : `refused: ${r.error}`; },
    Leaflitter: (t) => { const r = iso.w.IsoApp.readBackup(t); return r.ok ? `ok ${J(r.parsed ? r.parsed.counts : r.counts)}${r.junk && r.junk.length ? " junk " + J(r.junk).slice(0, 100) : ""}` : `refused: ${r.error}`; },
  };
  const ownOf = { Siphon: own.sip, Corkbark: own.cor, Leaflitter: own.iso };
  const cases = {
    "Siphon's backup": () => own.sip, "Corkbark's backup": () => own.cor, "Leaflitter's backup": () => own.iso,
    // the Reptiles dashboard card's own Full Backup (cards/reptile-room-card.js:1009): same format name, "v" and "made", lists by entity
    "the Reptiles dashboard card's backup": () => J({ format: "reptile-room-backup", v: 1, made: "2026-12-30T10:00:00.000Z", lists: { "todo.reptiles": [an("a1", "Pip")], "todo.reptile_log": [], "todo.reptile_freezer": [], "todo.reptile_supplies": [], "todo.reptile_briefing": [] } }),
    "own, version 2": (a) => ownOf[a].replace(/"version":1|"v":1/, (m) => m.replace("1", "2")),
    "own, version \"1\" (text)": (a) => ownOf[a].replace(/"version":1|"v":1/, (m) => m.replace("1", '"1"')),
    "own, version 99.5": (a) => ownOf[a].replace(/"version":1|"v":1/, (m) => m.replace("1", "99.5")),
    "own, no version": (a) => ownOf[a].replace(/,?"version":1|,?"v":1/, ""),
    "own, cut off half way": (a) => ownOf[a].slice(0, Math.floor(ownOf[a].length / 2)),
    "own, last byte gone": (a) => ownOf[a].slice(0, -1),
    "own, BOM": (a) => "\uFEFF" + ownOf[a],
    "own, read as UTF-16 (a file saved as Unicode)": (a) => Buffer.from(Buffer.from("\uFEFF" + ownOf[a], "utf16le")).toString("latin1"),
    "own, trailing junk": (a) => ownOf[a] + "\n<html>",
    "empty file": () => "", "null": () => "null", "[]": () => "[]", "a number": () => "42",
  };
  for (const [label, f] of Object.entries(cases)) say(`${label.padEnd(46)} | Siphon: ${P.Siphon(f("Siphon"))} | Corkbark: ${P.Corkbark(f("Corkbark"))} | Leaflitter: ${P.Leaflitter(f("Leaflitter"))}`);

  // ---- duplicate ids and uids, restored, then used ----
  say("\n-- two records with one id / one uid --");
  {
    // Siphon: two tanks with id t1 (different uids), and two with one uid
    const txt = SIP({ tanks: [tk("t1", "Reef"), tk("t1", "Shrimp Rack")], log: [item("wc", { id: "l1", tankId: "t1", type: "wc", pct: 30, date: "2026-12-20", sortKey: 1 }), item("wc", { id: "l1", tankId: "t1", type: "wc", pct: 50, date: "2026-12-21", sortKey: 2 }, "u-l1-b")] });
    const r = sip.w.FishStore.parseBackup(txt);
    say(`Siphon, 2 tanks with id t1 + 2 log entries with id l1: ${r.ok ? `ok, tanks ${r.lists.tanks.map((t) => t.summary).join(" / ")}, log ${r.lists.log.length}; skipped ${J(r.skipped || [])}` : r.error}`);
    const txt2 = SIP({ tanks: [{ ...tk("t1", "Reef"), uid: "same" }, { ...tk("t2", "Shrimp"), uid: "same" }] });
    const r2 = sip.w.FishStore.parseBackup(txt2);
    say(`Siphon, 2 tanks with one uid: ${r2.ok ? `ok, tanks ${r2.lists.tanks.map((t) => `${t.summary}(${t.uid})`).join(" / ")}` : r2.error}`);
  }
  {
    const txt = COR({ animals: [an("pip", "Pip"), an("pip", "Pippa")], log: [item("feed", { id: "e1", animalId: "pip", type: "feed", date: "2026-12-20", sortKey: 1 })] });
    const r = cor.w.ReptileStore.readBackup(txt);
    say(`Corkbark, 2 animals with id pip: ${r.ok ? `ok, ${r.lists.animals.map((t) => t.summary).join(" / ")} (ids ${r.lists.animals.map((t) => JSON.parse(t.description).id).join(", ")})` : r.error}`);
    if (r.ok) {
      // restore it for real and look at the app
      const T = await C.boot({ store: C.seedStore({ animals: r.lists.animals, log: r.lists.log }) });
      await C.act(T, "tab", { t: "animals" });
      const tiles = T.$$('#app [data-act="animal"]').map((b) => `${b.dataset.id}:${b.textContent.replace(/\s+/g, " ").trim().slice(0, 30)}`);
      say(`   on the phone: ${T.R.model.animals.length} animals in the model; tiles ${J(tiles)}; errors ${T.errors.length}`);
      // edit Pippa (the second) through its tile: which record changes?
      const second = T.$$('#app [data-act="animal"]')[1];
      const h1 = () => (T.$("#app h1") || { textContent: "" }).textContent.trim();
      for (const i of [0, 1]) { await C.act(T, "tab", { t: "animals" }); const b = T.$$('#app [data-act="animal"]')[i]; if (b) { const nm = b.textContent.replace(/\s+/g, " ").trim().slice(2, 8); b.click(); await C.sleep(40); say(`   tapping the tile "${nm}…" opens: "${h1()}"`); } }
      say(`   model.byId.pip is ${T.R.model.byId.pip ? T.R.model.byId.pip.name : "-"} (one of the two); Pip's feed shows on: ${T.R.model.animals.map((a) => `${a.name} ${a.lastFeed ? "fed " + a.lastFeed.d.date : "never fed"}`).join(", ")}`);
      if (second) 0;
    }
  }
  {
    const txt = ISO({ bins: [bn("b1", "Dairy Cow"), bn("b1", "Rubber Ducky")], log: [item("x", { id: "e1", type: "event", species: "Dairy Cow", event: "Sold", qty: 5, price: 20, date: "2026-12-20", sortKey: 1 })] });
    const r = iso.w.IsoApp.readBackup(txt);
    const tl = r.ok ? (r.parsed || r).lists || {} : {};
    say(`Leaflitter, 2 bins with id b1: ${r.ok ? `ok, ${(tl.tanks || []).map((t) => t.summary).join(" / ")} (ids ${(tl.tanks || []).map((t) => JSON.parse(t.description).id).join(", ")})` : r.error}`);
  }
  // ---- script in names: the Restore sheets ----
  say("\n-- script in names, on each app's Restore sheet --");
  {
    await cor.R.importText(COR({ animals: [an("x1", `${H.XSS[0]} Pip`), an("x2", H.XSS[1])] }));
    await C.sleep(60);
    say(`Corkbark Restore sheet: markup ${H.scan(cor.w.document, "restore").length}; text "${(cor.$("#sheethost") || { textContent: "" }).textContent.replace(/\s+/g, " ").slice(0, 160)}"`);
    const rr = await iso.w.IsoApp.restore(ISO({ bins: [bn("x1", `${H.XSS[0]} Cow`), bn("x2", `${H.XSS[1]} Ducky`)] }), { label: H.XSS[2] }); await Lf.tick(80);
    say(`Leaflitter Restore: markup ${H.scan(iso.w.document, "restore").length}; sheet "${iso.sheet().replace(/\s+/g, " ").slice(0, 160)}"`);
  }
  // ---- a 50 MB backup ----
  say("\n-- 50 MB backups (time and memory to read) --");
  for (const [app, mk, read] of [["Siphon", (n) => SIP({ log: Array.from({ length: n }, (_, i) => item(`2026-12-01 · Reef · Note`, { id: `l${i}`, tankId: "t1", type: "note", note: "x".repeat(200), date: "2026-12-01", sortKey: i })) , tanks: [tk("t1", "Reef")] }), P.Siphon], ["Corkbark", (n) => COR({ animals: [an("a1", "Pip")], log: Array.from({ length: n }, (_, i) => item("Pip Fed", { id: `e${i}`, animalId: "a1", type: "feed", note: "x".repeat(200), date: "2026-12-01", sortKey: i })) }), P.Corkbark], ["Leaflitter", (n) => ISO({ bins: [bn("b1", "Dairy Cow")], log: Array.from({ length: n }, (_, i) => item("Dairy Cow · Note", { id: `e${i}`, type: "event", species: "Dairy Cow", event: "Note", note: "x".repeat(200), date: "2026-12-01", sortKey: i })) }), P.Leaflitter]]) {
    const n = 150000; const txt = mk(n); const m0 = process.memoryUsage().heapUsed, t0 = Date.now();
    let res; try { res = read(txt); } catch (e) { res = "THREW " + e.message; }
    say(`${app}: ${(txt.length / 1048576).toFixed(1)} MB (${n.toLocaleString()} log entries) read in ${Date.now() - t0} ms, heap +${Math.round((process.memoryUsage().heapUsed - m0) / 1048576)} MB: ${String(res).slice(0, 140)}`);
  }
  fs.writeFileSync(path.join(__dirname, "../out/r-restore.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "../out/r-restore.txt"), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(2); });
