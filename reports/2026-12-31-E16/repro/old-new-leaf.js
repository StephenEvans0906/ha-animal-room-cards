// E16 Leaflitter: an older app reading a newer backup, and back. Phone M (main) makes colonies through 🌱 Species, jobs
// with On These Days (the Add A Job save, card._jobWrite), a line and generation (Edit Bin), log lines (isopod_log: misting,
// a sale with fees, a loss), the nightly reminder with One Per Colony, Maintenance Days. Save A Backup File (backupDoc).
// For each store build: a new phone on that build restores it (Replace Everything), Edit Bin with no change on every
// colony and a note on one, a misting; its backup is restored on a new main phone. What survives? And the old build's own
// backup on main. Each build boots with its own test/iso-boot.js (its own scripts, the kit included).
//   REPO=<main> OLDS=<dir>,<dir> node old-new-leaf.js   (default OUT/old-25463a7 (Play 10), OUT/old-ab24e9ea (iPhone 1.0.1))
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/e16w"), OUT = path.resolve(__dirname, "..");
process.env.TZ = process.env.TZ || "America/Phoenix";
process.env.NODE_PATH = path.join(REPO, "node_modules"); require("module").Module._initPaths(); // (old worktrees have no node_modules)
const OLDS = (process.env.OLDS || ["old-25463a7", "old-ab24e9ea"].map((x) => path.join(OUT, x)).join(",")).split(",");
const J = JSON.stringify, P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } }, tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").slice(0, 16).map((x) => "      " + x).join("\n")); } return ok; };
const commit = (root) => { try { return require("child_process").execFileSync("git", ["-C", root, "rev-parse", "--short=8", "HEAD"]).toString().trim(); } catch (e) { return "?"; } };
const LISTS = ["tanks", "log", "supplies"];
const recs = (f, n) => P(f[`fishroom/${n}.json`] || "[]").map((x) => ({ uid: x.uid, s: x.summary, st: x.status, d: P(x.description) }));
const lsOf = (w) => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
async function phone(root, now, o = {}) {
  const IB = require(path.join(root, "test/iso-boot.js"));
  const h = await IB.boot({ now, freeColonies: 50, ...o });
  h.addBin = async (name, count) => { for (let i = 0; i < 3 && h.$("#close"); i++) await h.click("#close"); await h.tab("colonies"); const b = h.$("#addbtn") || h.$('[data-act="add"]'); await h.click(b, 80); h.type("#newname", name); h.type("#newcount", String(count)); await h.click("#addgo", 150); };
  h.log = (sp, ev, extra = {}) => h.card._script("isopod_log", { species: sp, event: ev, ...extra });
  h.editBin = async (name, fn) => { const c = h.card; Object.assign(c._state, { open: name, editing: name, modal: null }); await c._render(); await tick(80); if (fn) await fn(); const s = h.$("#edsave"); if (!s) throw new Error("no #edsave"); s.click(); await tick(250); const t = h.toast(); Object.assign(c._state, { open: null, editing: null, modal: null }); await c._render(); return t; };
  h.restore = async (text) => { await h.w.IsoApp.restore(text); await tick(120); const sheet = ((h.w.document.getElementById("sheetbody") || {}).textContent || "").replace(/\s+/g, " ").trim(); const go = h.w.document.getElementById("rgo"); if (go) { go.click(); await tick(1200); } return { sheet, toast: h.toast() }; };
  return h;
}
const diff = (a, b) => { const r = []; for (const n of LISTS) { const A = recs(a, n), B = new Map(recs(b, n).map((x) => [String(x.d.id || x.s), x])); for (const x of A) { const k = String(x.d.id || x.s), y = B.get(k); if (!y) r.push(`${n} ${x.s} gone`); else if (J(x.d) !== J(y.d) || x.s !== y.s) r.push(`${n} ${x.s}: ${J(x.d).slice(0, 300)}\n   -> ${J(y.d).slice(0, 300)}`); B.delete(k); } for (const y of B.values()) r.push(`${n} new: ${y.s}`); } return r; };
(async () => {
  say(`Main ${commit(REPO)}  TZ=${process.env.TZ}`);
  const M = await phone(REPO, "2026-12-20T09:00:00");
  for (const [n, c] of [["Dairy Cow", 60], ["Rubber Ducky", 30], ["Powder Blue", 40]]) await M.addBin(n, c);
  const bin = (h, n) => h.card._model().bins.find((b) => b.summary === n);
  await M.card._jobWrite(bin(M, "Dairy Cow"), [{ id: "j-moss", name: "Mist Moss Corner", every: 2, unit: "d", start: "2026-12-14", weekdays: [1, 3, 5] }, { id: "j-once", name: "Rehouse", once: true, start: "2026-12-30" }], "✅ Saved"); await tick(120);
  say(`   main: Edit Bin Rubber Ducky line + generation → "${await M.editBin("Rubber Ducky", async () => { if (M.$("#ed_line")) M.type("#ed_line", "Smith Line"); if (M.$("#ed_gen")) M.type("#ed_gen", "F2"); })}"`);
  for (const [sp, ev, extra] of [["Dairy Cow", "Loss", { quantity: "2", note: "Mold" }], ["Rubber Ducky", "Sold", { quantity: "5", price: "45", buyer: "Sam", fee: "4.50" }], ["Powder Blue", "Misted & Fed", { date: "2026-12-18" }]]) { const r = await M.log(sp, ev, extra); if (!r.ok) say("log:", J(r)); }
  M.w.localStorage.setItem("isopod/remind", "on"); M.w.localStorage.setItem("isopod/remindAt", "19:30"); M.w.localStorage.setItem("isopod/remEach", "1");
  M.w.IsoApp.maintSave({ days: [6], mode: "closest" }); await tick(100);
  const F0 = { ...M.files }, doc = M.w.IsoApp.backupDoc(), text = J(doc);
  say(`main's backup: keys ${Object.keys(doc).join(", ")}; ${doc.lists.bins.length} colonies, ${doc.lists.log.length} log; remind ${J(doc.remind)}; maint ${J(doc.maint)}`);
  for (const root of OLDS) {
    const tag = `${path.basename(root)} (${commit(root)})`;
    say(`\n#### ${tag}: restores main's backup`);
    const O = await phone(root, "2026-12-21T09:00:00");
    const r = await O.restore(text);
    say(`   sheet: "${r.sheet.slice(0, 180)}"\n   toast: "${r.toast}"`);
    const d1 = diff(F0, O.files);
    check(!d1.length, `${tag}: every colony and entry comes in byte for byte`, d1.join("\n"));
    const L = lsOf(O.w);
    say(`   reminder on the old build: remind=${L["isopod/remind"]} at=${L["isopod/remindAt"]} each=${L["isopod/remEach"]}; maint ${J(O.w.IsoApp.maint())}`);
    for (const n of ["Dairy Cow", "Rubber Ducky", "Powder Blue"]) { try { say(`   old: Edit Bin ${n}${n === "Dairy Cow" ? " (a note)" : " (no change)"} → "${await O.editBin(n, n === "Dairy Cow" ? async () => O.type("#ed_notes", "Edited on the old build") : null)}"`); } catch (e) { say(`   old: Edit Bin ${n}: ${e.message}`); } }
    { const rr = await O.log("Rubber Ducky", "Misted & Fed", { date: "2026-12-21" }); say(`   old: Rubber Ducky misted → ${rr && rr.ok ? "ok" : J(rr)}`); }
    const back = J(O.w.IsoApp.backupDoc());
    const N = await phone(REPO, "2026-12-21T12:00:00");
    const r2 = await N.restore(back);
    say(`   main restores the old build's backup: "${r2.toast}"`);
    const lost = [];
    for (const x of recs(F0, "tanks")) { const y = recs(N.files, "tanks").find((z) => z.d.id === x.d.id); if (!y) { lost.push(`${x.s} gone`); continue; } for (const k of Object.keys(x.d)) if (!["updated", "notes", "v", "last_care", "lastCare", "count", "careLog"].includes(k) && J(x.d[k]) !== J(y.d[k])) lost.push(`${x.s}.${k}: ${J(x.d[k]).slice(0, 90)} -> ${J(y.d[k]).slice(0, 90)}`); }
    for (const l of ["log", "supplies"]) { const ids = new Set(recs(N.files, l).map((x) => x.d.id)); for (const x of recs(F0, l)) if (!ids.has(x.d.id)) lost.push(`${l} ${x.s} gone`); }
    check(!lost.length, `${tag} → main: nothing main wrote is lost (jobs, On These Days, line, generation, every entry)`, lost.join("\n"));
    const L2 = lsOf(N.w);
    say(`   note: One Reminder Per Colony after the round trip: remEach ${L2["isopod/remEach"]} (the old build's backup has no remind.each: it doesn't know the setting; expected)`);
    check(/Edited on the old build/.test((recs(N.files, "tanks").find((x) => x.s === "Dairy Cow") || { d: {} }).d.notes || ""), `${tag} → main: the old build's note is there`);
    const O2 = await phone(root, "2026-12-20T09:00:00");
    for (const [n, c] of [["Dairy Cow", 60], ["Zebra", 25]]) await O2.addBin(n, c);
    await O2.log("Zebra", "Sold", { quantity: "3", price: "30", buyer: "Al" });
    const F2 = { ...O2.files }, b2 = J(O2.w.IsoApp.backupDoc());
    const N2 = await phone(REPO, "2026-12-20T12:00:00");
    const r3 = await N2.restore(b2);
    const d3 = diff(F2, N2.files);
    check(!d3.length, `${tag}'s own backup restores into main byte for byte ("${r3.toast}")`, d3.join("\n"));
  }
  out.push(`\n${fails.length} FAIL`);
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(OUT, "out/old-new-leaf.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); out.push("CRASH " + (e && e.stack)); fs.writeFileSync(path.join(OUT, "out/old-new-leaf.txt"), out.join("\n") + "\n"); process.exit(1); });
