// E11 Siphon: storage near full. The phone's Filesystem takes writes until the files would pass a cap (what's stored now
// plus SLACK bytes), then every bigger write throws "No space left on device" as Android's does. Each save path is tried:
// it must fail loudly (a toast or message that says it wasn't saved) and keep the data (the files on the phone unchanged,
// the screen not showing the change as saved, a restart reading everything back). Then the cap goes and a save works.
//   REPO=<checkout> node s-full.js            (out/s-full.json)
const { boot, tick, setNow } = require("./s-boot.js");
const D = require("./s-data.js");
const { hr, until, recorder, settle, sleep } = require("./s-lib.js");
const R = recorder(process.env.TORN ? "s-full-torn" : "s-full"); // TORN=1: a refused write leaves the part that fitted (a torn file), as a full disk can
const SLACK = +(process.env.SLACK || 2048);
(async () => {
  const d = D.data({ tanks: 5, years: 1 });
  setNow("2026-12-30T18:30:00");
  const phone = { files: D.files(d), build: { number: 1, store: "play", proForAll: true }, settle: 300 };
  let h = await boot(phone);
  const lists = ["tanks", "log", "supplies", "deleted"];
  const snap = () => lists.map((n) => h.files[`fishroom/${n}.json`]).join("\u0001");
  const total = () => Object.values(h.files).reduce((a, v) => a + String(v).length, 0);
  let cap = Infinity, refused = 0;
  const fsP = h.w.Capacitor.Plugins.Filesystem, ow = fsP.writeFile;
  fsP.writeFile = async (o) => { const old = String(h.files[o.path] || "").length, nw = String(o.data || "").length; if (total() - old + nw > cap) { refused++; if (process.env.TORN) h.files[o.path] = String(o.data || "").slice(0, Math.max(0, cap - (total() - old))); const e = new Error("No space left on device"); e.code = "ENOSPC"; throw e; } return ow.call(fsP, o); };
  const { w } = h, root = h.root();
  const nav = (n) => h.$("nav_" + n);
  let tb = "";
  const clear = () => { tb = h.toast(); const t = h.$("toast"); if (t) t.classList.add("hidden"); };
  const newToast = () => { const t = h.toast(); return t && t !== tb ? t : ""; };
  const msgs = () => [h.toast(), (h.$("msg") || {}).textContent || "", (h.$("si_warn") || {}).textContent || ""].join(" | ");
  const closeAll = async () => { for (let i = 0; i < 4 && h.R("#close"); i++) { h.R("#close").click(); await settle(w); } };
  const tk = () => h.card()._model().tanks[0];
  const shown = () => h.card()._model().logs.length;
  // one save path: setup() puts the screen where the save is, act() taps save. expectChange: the files should change once storage is free
  const paths = [];
  const tryPath = async (label, setup, act) => {
    await closeAll(); await settle(w);
    await setup(); await settle(w);
    const s0 = process.env.TORN ? h.card()._model().logs.length + '|' + h.card()._model().tanks.length : snap(), n0 = shown(); refused = 0; cap = total() + SLACK; clear();
    const t0 = hr(); await act(); await until(() => newToast() || /⚠️|Not |Couldn/.test(msgs()), 15000); await sleep(400); await settle(w);
    const said = [newToast(), (h.$("msg") && !h.$("msg").classList.contains("hidden") ? h.$("msg").textContent : ""), (h.$("si_warn") || {}).textContent || ""].filter(Boolean).join(" | "); const kept = process.env.TORN ? true : snap() === s0; const n1 = shown();
    cap = Infinity;
    const r = { label, ms: Math.round(hr() - t0), refusedWrites: refused, said: said.slice(0, 140), filesKept: kept, screenEntries: `${n0} → ${n1}` };
    r.loud = /⚠️|not saved|couldn|no space|full|storage/i.test(said) && !/^✅/.test(said);
    paths.push(r); R.rec(label, r.ms, { loud: r.loud, kept, refused, screen: r.screenEntries, said: r.said.slice(0, 90) });
  };
  await tryPath("💧 Water Change quick log", async () => { nav("tanks").click(); await settle(w); h.R(`[data-open="${tk().uid}"]`).click(); await settle(w); h.R('[data-qjob="wc"]').click(); await settle(w); }, async () => { const b = h.R('[data-qjob="wc"]'); root.getElementById(b.dataset.kqm).querySelector('[role="menuitem"]').click(); });
  await tryPath("Fed", async () => { nav("tanks").click(); await settle(w); h.R(`[data-open="${tk().uid}"]`).click(); await settle(w); }, async () => h.R("[data-feed]").click());
  await tryPath("Water test form → Log", async () => { nav("tanks").click(); await settle(w); h.R(`[data-open="${tk().uid}"]`).click(); await settle(w); h.R("[data-test]").click(); await settle(w); h.type("#f_p_ph", "6.9"); h.type("#f_p_no3", "20"); }, async () => h.R("#logbtn").click());
  await tryPath("Edit Tank → Save", async () => { nav("tanks").click(); await settle(w); h.R(`[data-open="${tk().uid}"]`).click(); await settle(w); h.R("#editbtn").click(); await settle(w); const n = h.R("#ed_notes"); if (n) h.type(n, "Full storage note"); }, async () => h.R("#edsave").click());
  await tryPath("Add A Tank → Save", async () => { nav("tanks").click(); await settle(w); h.R("#addtankbtn").click(); await settle(w); h.type("#ed_name", "Full Tank"); h.type("#ed_volume", "10"); }, async () => h.R("#edsave").click());
  await tryPath("Today: Log All (2 taps)", async () => { nav("today").click(); await settle(w); }, async () => { const b = h.R("[data-todaygcheck]"); b.click(); await sleep(400); const b2 = h.R(`[data-todaygcheck="${b.dataset.todaygcheck}"]`) || b; b2.click(); });
  await tryPath("Log tab: Delete an entry (2 taps)", async () => { nav("log").click(); await settle(w); }, async () => { const b = h.R("[data-del]"); b.click(); await sleep(500); const b2 = h.R(`[data-del="${b.dataset.del}"]`) || b; b2.click(); });
  // Money: Purchase form
  await tryPath("Money: Purchase → Save", async () => { nav("money").click(); await settle(w); const b = [...root.querySelectorAll("button"), ...w.document.querySelectorAll("button")].find((x) => /Purchase/.test(h.nameOf(x)) && !h.hidden(x)); if (b) { b.click(); await settle(w); } const what = h.R("#bwhat") || h.R("#pwhat"); if (what) h.type(what, "Filter Floss"); const pr = h.R("#bprice") || h.R("#pprice"); if (pr) h.type(pr, "9"); }, async () => { const s = h.R("#bsave") || h.R("#psave") || [...root.querySelectorAll("button")].find((x) => /^Save/.test(h.nameOf(x)) && !h.hidden(x)); s.click(); });
  // Restore a backup (Replace Everything)
  const backup = (await h.card()._exportData("json")).text;
  await tryPath("Restore: Replace Everything", async () => { nav("more").click(); await settle(w); h.$("dataopen").click(); await settle(w); const f = h.$("file"); Object.defineProperty(f, "files", { value: [new w.File([backup.replace("Tank 01", "Tank 01 Restored")], "b.json")], configurable: true }); f.dispatchEvent(new w.Event("change")); await until(() => !h.$("preview").classList.contains("hidden"), 5000); }, async () => h.$("pgo").click());
  // Import a spreadsheet
  await tryPath("Import: spreadsheet → Import", async () => {
    nav("more").click(); await settle(w); h.$("dataopen").click(); await settle(w);
    const text = "Date,Tank,pH,Nitrate\n" + Array.from({ length: 50 }, (_, i) => `2019-0${1 + (i % 9)}-1${i % 9},${tk().name},6.${i % 9},${i}`).join("\n");
    const f = h.$("sheetfile"); Object.defineProperty(f, "files", { value: [{ name: "x.csv", arrayBuffer: async () => new TextEncoder().encode(text).buffer }], configurable: true }); f.dispatchEvent(new w.Event("change"));
    await until(() => h.$("si_check"), 5000); h.$("si_check").click(); await until(() => h.$("si_go"), 5000);
  }, async () => h.$("si_go").click());
  // after all that: storage free again, a restart reads back what was there before the first refused save (plus nothing)
  const before = process.env.TORN ? null : snap(); const beforeN = h.card()._model().logs.length, beforeT = h.card()._model().tanks.map((t) => t.name).join(',');
  h.pause(); await sleep(200); await h.close();
  h = await boot(phone);
  const sameAfter = process.env.TORN ? h.card()._model().logs.length === beforeN && h.card()._model().tanks.map((t) => t.name).join(',') === beforeT : snap() === before;
  R.note(`restart after the refused saves: lists read back ${sameAfter ? "unchanged" : "CHANGED"}; ${h.card()._model().logs.length} entries; errors ${h.errors.length}; first toast "${h.toast().slice(0, 80)}"`);
  // a save works again
  h.$("nav_tanks").click(); await settle(h.w); h.R(`[data-open="${h.card()._model().tanks[0].uid}"]`).click(); await settle(h.w);
  const n0 = JSON.parse(h.files["fishroom/log.json"]).length; h.R("[data-feed]").click(); await until(() => /✅/.test(h.toast()), 5000); await sleep(300);
  R.note(`a Fed once storage is free: "${h.toast().slice(0, 60)}", log ${n0} → ${JSON.parse(h.files["fishroom/log.json"]).length}`);
  R.note(`files on the phone: ${Object.keys(h.files).sort().map((k) => `${k.replace("fishroom/", "")} ${(h.files[k].length / 1024).toFixed(0)}K`).join(", ")}`);
  R.save({ paths });
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
