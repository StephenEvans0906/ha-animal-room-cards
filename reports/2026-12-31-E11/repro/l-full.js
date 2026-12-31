// E11 Leaflitter: storage near full. The phone's Filesystem takes writes until the files would pass a cap (what's stored
// now + SLACK), then throws "No space left on device". Every save path is tried: it must fail loudly and keep the data (the
// files unchanged, the screen not showing the change as saved, a restart reading everything back). TORN=1: a refused write
// leaves the part that fitted. The rename is tried last, with room for a few of its saves (RSLACK).
//   REPO=<checkout> node l-full.js
const L = require("./l-lib.js"); const LD = require("./l-data.js");
const { hr, settle, until, recorder, sleep } = require("./s-lib.js");
const R = recorder(process.env.TORN ? "l-full-torn" : "l-full");
const SLACK = +(process.env.SLACK || 2048), RSLACK = +(process.env.RSLACK || 40000);
(async () => {
  const d = LD.data({ lines: 3, gens: 10, care: 56 });
  const files = LD.files(d);
  let a = await L.boot({ files, now: "2026-12-30T19:00:00" }); const w = a.w;
  const lists = ["tanks", "log", "supplies", "deleted"];
  const snap = () => lists.map((n) => files[`fishroom/${n}.json`]).join("\u0001");
  const total = () => Object.values(files).reduce((s, v) => s + String(v).length, 0);
  let cap = Infinity, refused = 0;
  const fsP = w.Capacitor.Plugins.Filesystem, ow = fsP.writeFile;
  fsP.writeFile = async (o) => { if (o.directory === "CACHE") return ow.call(fsP, o); const old = String(files[o.path] || "").length, nw = String(o.data || "").length; if (total() - old + nw > cap) { refused++; if (process.env.TORN) files[o.path] = String(o.data || "").slice(0, Math.max(0, cap - (total() - old))); const e = new Error("No space left on device"); throw e; } return ow.call(fsP, o); };
  let tb = ""; const clr = () => { tb = a.toast(); const t = w.document.getElementById("toast"); if (t) t.classList.add("hidden"); };
  const shown = () => a.card()._model ? a.logs().length : 0;
  const paths = [];
  const tryPath = async (label, setup, go, slack = SLACK) => {
    await L.closeAll(a); await setup(); await settle(w);
    const s0 = snap(), n0 = a.logs().length; refused = 0; cap = total() + slack; clr();
    const t0 = hr(); await go(); await until(() => { const t = a.toast(); return t && t !== tb; }, 20000); await sleep(400); await settle(w);
    const said = a.toast() || a.sheet(); const kept = process.env.TORN ? true : snap() === s0;
    cap = Infinity;
    const r = { label, ms: Math.round(hr() - t0), refused, said: said.slice(0, 160), kept, loud: /⚠️|not saved|couldn|full|space/i.test(said) && !/^✅/.test(said), mem: `${n0} → ${a.logs().length}` };
    paths.push(r); R.rec(label, r.ms, { loud: r.loud, kept, refused, mem: r.mem, said: r.said.slice(0, 100) });
  };
  const bin = "Dairy Cow A-5";
  await tryPath("Count Update → Log", async () => { await L.open(a, bin); a.put("#ev", "Count Update"); await sleep(40); a.put("#qty", "55"); }, async () => a.$("#logbtn").click());
  await tryPath("Split into a new bin → Log", async () => { await L.open(a, bin); a.put("#ev", "Split"); await sleep(40); a.put("#qty", "3"); a.put("#fsplit", [...a.$("#fsplit").options].slice(-1)[0].value); await sleep(40); }, async () => a.$("#logbtn").click());
  await tryPath("Today chip (By Bin)", async () => { await L.today(a); const v = a.$('[data-tview="bin"]'); if (v) { v.click(); await settle(w); } }, async () => { const c = L.chips(a).find((x) => !x.done); c.el.click(); });
  await tryPath("Log All Due", async () => { await L.today(a); }, async () => a.$("#tendall").click());
  await tryPath("Add a colony", async () => { await a.tab("colonies"); a.$("#addbtn").click(); await sleep(100); a.put("#newname", "Full Phone Ducky"); a.put("#newcount", "10"); await sleep(120); }, async () => a.$("#addgo").click());
  await tryPath("Edit Bin → Save (rack)", async () => { await L.open(a, bin); a.$("#editbtn").click(); await settle(w); a.put("#ed_rack", "Rack 9"); }, async () => a.$("#edsave").click());
  await tryPath("Money: Sale → Save", async () => { await L.money(a); const sb = L.find(a, "button", /^\s*Sale Or Trade\s*$/) || L.find(a, "button", /Sale/); sb.click(); await sleep(120); a.put("#sfor", bin); await sleep(80); if (a.$("#swhat")) a.put("#swhat", "Dairy Cow"); a.put("#sqty", "5"); a.put("#sprice", "20"); }, async () => a.$("#ssave").click());
  const text = JSON.stringify(await w.IsoApp.backupFile(), null, 1);
  await tryPath("Restore → Replace Everything", async () => { await w.IsoApp.restore(text.replace("Rack 1", "Rack 1 R")); await until(() => w.document.getElementById("rgo"), 5000); }, async () => w.document.getElementById("rgo").click());
  await tryPath("Import a spreadsheet", async () => { await L.closeAll(a); }, async () => { await w.IsoApp.importBytes("c.csv", new TextEncoder().encode("Name,Count,Species\nImp Zebra 1,20,Zebra\nImp Zebra 2,30,Zebra\n")); await sleep(400); const go = w.document.getElementById("imgo"); if (go) go.click(); });
  // the rename with room for a few saves only: where do the entries end up?
  const from = "Dairy Cow A-3", to = "Dairy Cow A-3 Keepers", n0 = a.logs().filter((x) => x.d.species === from).length;
  await tryPath(`Edit Bin → rename (${n0} entries; room for a few saves)`, async () => { await L.open(a, from); a.$("#editbtn").click(); await settle(w); a.put("#ed_name", to); }, async () => a.$("#edsave").click(), RSLACK);
  R.note(`after the full-phone rename: bin "${to}" ${a.bins().some((b) => b.name === to) ? "exists" : "doesn't exist"}, "${from}" ${a.bins().some((b) => b.name === from) ? "exists" : "doesn't exist"}; entries under the new name ${a.logs().filter((x) => x.d.species === to).length}, under the old ${a.logs().filter((x) => x.d.species === from).length}`);
  // restart from the files
  const s1 = JSON.parse(JSON.stringify(files)); try { w.close(); } catch (e) {}
  a = await L.boot({ files: s1, now: "2026-12-30T19:05:00" });
  R.note(`restart: ${a.bins().length} bins, ${a.logs().length} entries (was ${d.bins.length} / ${d.log.length} before the refused saves); errors ${a.errs.length}; under "${to}" ${a.logs().filter((x) => x.d.species === to).length}, under "${from}" ${a.logs().filter((x) => x.d.species === from).length}`);
  R.note(`files: ${Object.keys(s1).filter((k) => String(s1[k]).length > 1000).map((k) => `${k.replace("fishroom/", "")} ${(String(s1[k]).length / 1024).toFixed(0)}K`).join(", ")}`);
  R.save({ paths });
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
