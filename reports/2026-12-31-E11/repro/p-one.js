// E11: a CPU profile of one action at scale, written as a .cpuprofile (the same format node --cpu-prof writes) to the temp
// folder and summarised by prof-sum.js into out/prof-<name>.txt. Only the action is profiled (the inspector is started
// after start-up), so the boot doesn't drown it.
//   REPO=<checkout> node p-one.js siphon-wc | siphon-boot | cork-fed | cork-boot | leaf-chip | leaf-tab | leaf-rename | leaf-boot
const fs = require("fs"), path = require("path"), os = require("os");
const { Session } = require("inspector");
const { hr, settle, until, sleep } = require("./s-lib.js");
const which = process.argv[2] || "siphon-wc";
const s = new Session(); s.connect(); const post = (m, p) => new Promise((r, j) => s.post(m, p || {}, (e, x) => (e ? j(e) : r(x))));
async function prof(fn) { await post("Profiler.enable"); await post("Profiler.setSamplingInterval", { interval: +(process.env.PINT || 200) }); await post("Profiler.start"); const t = hr(); await fn(); const ms = hr() - t; const { profile } = await post("Profiler.stop"); return { profile, ms }; }
(async () => {
  let res;
  if (which.startsWith("siphon")) {
    const { boot, setNow } = require("./s-boot.js"); const D = require("./s-data.js");
    const d = D.data({ tanks: 50, years: 10 }); setNow("2026-12-30T18:30:00");
    if (which === "siphon-boot") res = await prof(async () => { await boot({ files: D.files(d), build: { number: 1, store: "play", proForAll: true }, settle: 50 }); });
    else {
      const h = await boot({ files: D.files(d), build: { number: 1, store: "play", proForAll: true }, settle: 1500 }); const w = h.w;
      h.$("nav_tanks").click(); await settle(w); h.R(`[data-open="${h.card()._model().tanks[0].uid}"]`).click(); await settle(w);
      const b = h.R('[data-qjob="wc"]'); b.click(); await settle(w); const it = h.root().getElementById(b.dataset.kqm).querySelector('[role="menuitem"]');
      res = await prof(async () => { it.click(); await until(() => /✅ Logged/.test(h.toast()), 120000); });
    }
  } else if (which.startsWith("cork")) {
    const L = require("./c-boot.js"); const C = require("./c-data.js");
    const d = C.data({ animals: 500, years: 1, sensors: 10 }); const NOW = Date.parse("2026-12-30T18:30:00");
    if (which === "cork-boot") res = await prof(async () => { await L.boot({ store: C.files(d), now: NOW }); });
    else {
      const T = await L.boot({ store: C.files(d), now: NOW }); const w = T.w; const a = T.R.model.active.find((x) => !x.govee);
      w.document.querySelector('[data-act="tab"][data-t="animals"]').click(); await settle(w); w.document.querySelector(`[data-act="animal"][data-id="${a.id}"]`).click(); await settle(w);
      res = await prof(async () => { w.document.querySelector(`[data-act="quickfeed"][data-id="${a.id}"]`).click(); await until(() => /Logged/.test(T.toast()), 300000); await settle(w); });
    }
  } else {
    const L = require("./l-lib.js"); const LD = require("./l-data.js");
    const small = which === "leaf-rename"; const d = LD.data(small ? { lines: 3, gens: 10, care: 14 } : { lines: 30, gens: 10, care: 56 });
    if (which === "leaf-boot") res = await prof(async () => { await L.boot({ files: LD.files(d), now: "2026-12-30T19:00:00" }); });
    else {
      const a = await L.boot({ files: LD.files(d), now: "2026-12-30T19:00:00" }); const w = a.w;
      if (which === "leaf-tab") { await L.closeAll(a); await a.tab("today"); res = await prof(async () => { a.$('.iso-nav [data-tab="colonies"]').click(); await settle(w); }); }
      else if (which === "leaf-rename") {
        const root0 = "Dairy Cow A-1"; await L.open(a, root0); a.$("#editbtn").click(); await settle(w); a.put("#ed_name", "Dairy Cow A-1 Founders");
        res = await prof(async () => { a.$("#edsave").click(); await until(() => /Renamed/.test(a.toast()), 900000); });
      } else {
        await L.today(a); const v = a.$('[data-tview="bin"]'); if (v) { v.click(); await settle(w); }
        const c = L.chips(a).find((x) => !x.done);
        res = await prof(async () => { c.el.click(); await until(() => L.chips(a).some((x) => x.bin === c.bin && x.k === c.k && x.done), 300000); await settle(w); });
      }
    }
  }
  const f = path.join(os.tmpdir(), `e11-${which}.cpuprofile`); fs.writeFileSync(f, JSON.stringify(res.profile));
  const out = require("child_process").execFileSync(process.execPath, [path.join(__dirname, "prof-sum.js"), f, "22"], { encoding: "utf8" });
  const txt = `${which}: the action took ${Math.round(res.ms)} ms (jsdom, relative)\n${out}`;
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "out", `prof-${which}.txt`), txt); console.log(txt);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
