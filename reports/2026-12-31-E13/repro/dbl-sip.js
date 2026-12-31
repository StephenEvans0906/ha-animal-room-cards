// E13: Siphon, rapid double taps (two trusted taps on the same spot): a log entry's ✕ (tap twice, guarded by _armFresh), the
// tank photo viewer's 🗑️ Delete (tap twice: _phDelete, no guard and no Undo), a quick Water Change, Buy Pro.
//   REPO=<checkout> node dbl-sip.js
const fs = require("fs"), path = require("path");
const { boot, tick, setNow } = require("./sip-boot");
const { tapT, doubleTap, sleep } = require("./trusted");
const PR = require(path.join(process.env.REPO || "/root/w/e13w", "test/photo-rig.js"));
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  setNow("2027-01-04T08:00:00");
  const idb = PR.fakeIDB();
  const base = { setup: (w) => { w.indexedDB = idb; } }; const h = await boot(base);
  await h.send("fish_tank_update", { add: true, tank: "Alpha", changes: { group: "Fish", wcDays: 7, livestock: [] } });
  await h.send("fish_log", { tank: "Alpha", type: "wc", pct: 25, date: "2027-01-03" });
  const tid = JSON.parse(JSON.parse(base.files["fishroom/tanks.json"])[0].description).id;
  for (let i = 0; i < 2; i++) await h.w.ARC.photos.add(`tank:${tid}`, PR.photo(i + 1, 2000));
  await tick(100); await h.close();
  const fresh = async () => boot({ files: JSON.parse(JSON.stringify(base.files)), ls: { ...base.ls }, setup: (w) => { w.indexedDB = idb; } });
  const nlog = (a) => a.recs("log").length;
  // 1. the tank photo viewer: 🗑️ Delete, double tap (the in-card viewer, _phOpen / _phDelete)
  { const a = await fresh(); const n0 = (await a.w.ARC.photos.list(`tank:${tid}`)).length;
    await a.card()._phOpen(`tank:${tid}`); await tick(200);
    const del = () => a.R('[data-pv="del"]');
    if (!del()) say("viewer: no 🗑️ Delete button"); else { await doubleTap(del(), 120, del); await tick(300);
      const n1 = (await a.w.ARC.photos.list(`tank:${tid}`)).length; say(`Tank photo viewer › 🗑️ Delete, double tap: photos ${n0} → ${n1} · toast "${a.toast()}" · Undo offered: ${!!(a.$("toastact") && !a.$("toastact").classList.contains("hidden"))}`); }
    await a.close(); }
  // 1b. control: one tap only arms
  { const a = await fresh(); const n0 = (await a.w.ARC.photos.list(`tank:${tid}`)).length; await a.card()._phOpen(`tank:${tid}`); await tick(200);
    tapT(a.R('[data-pv="del"]')); await tick(300); say(`… one tap (control): photos ${n0} → ${(await a.w.ARC.photos.list(`tank:${tid}`)).length} · button "${a.R('[data-pv="del"]') && a.R('[data-pv="del"]').textContent}"`); await a.close(); }
  // 2. a log entry's ✕ in the tank's Recent list
  { const a = await fresh(); const c = a.card(); c._state.open = JSON.parse(a.list("tanks")[0].description).name; c._render(); await tick(150);
    const all = a.RA("[data-del]"); const n0 = nlog(a);
    if (!all.length) say("✕: no log entry button on the tank page"); else { const id = all[0].dataset.del; await doubleTap(all[0], 120, () => a.RA("[data-del]").find((x) => x.dataset.del === id)); say(`Tank page › ✕ on a log entry, double tap: log ${n0} → ${nlog(a)} · toast "${a.toast()}"`); }
    await a.close(); }
  // 3. Buy Pro on a Play store build (Free), double tap on a plan
  { const p = { files: JSON.parse(JSON.stringify(base.files)), ls: { ...base.ls }, build: { number: 2412, commit: "9be7746", date: "2026-12-31", store: "play" }, setup: (w) => { w.indexedDB = idb; } };
    const a = await boot(p); let buys = 0; const pp = a.w.Capacitor.Plugins.NativePurchases; const orig = pp.purchaseProduct; pp.purchaseProduct = async (o) => { buys++; await sleep(300); return orig(o); };
    a.card()._getPro && a.card()._getPro("test"); await tick(400);
    const btn = () => [...a.root().querySelectorAll("button"), ...a.w.document.querySelectorAll("button")].find((b) => /Year|Lifetime|Month/.test(b.textContent) && !b.disabled && !b.closest(".hidden"));
    const b = btn(); if (!b) say(`Buy: no plan button (${a.screen().slice(0, 160)})`); else { await doubleTap(b, 80, btn); await tick(800); say(`Buy Siphon Pro › "${b.textContent.trim().slice(0, 40)}", double tap: purchaseProduct called ${buys} time(s) · toast "${a.toast()}"`); }
    await a.close(); }
  fs.writeFileSync(path.join(OUT, "dbl-sip.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
