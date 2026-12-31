// E4 repro: what one tap costs as a collection's log grows (test build, Pro). 60 animals, then their history imported in
// steps (2,000 → 4,000 → 8,000 entries). At each step: a cold start, Today's render, and one Fed on Today with how many
// characters the save writes (every save writes the whole log file and its .bak: rstore.js). On a phone the backend is
// files (Capacitor Filesystem), so this is write volume per tap, not a quota.
// Run: REPO=<checkout> node r-scale.js   (writes ../out/r-scale.txt)
const fs = require("fs"), path = require("path");
const { keeper, sleep } = require("./keeper.js");
const out = [];
(async () => {
  const W = { chars: 0, writes: 0 };
  const setup = null;
  const K = await keeper("r-scale-run", { start: "2026-10-01", hour: 18, setup, store: { "reptileroom/settings.json": JSON.stringify({ pro: true }) } });
  const SP = ["Ball Python", "Corn Snake", "Leopard Gecko"];
  const animals = "Name,Species,Feed Every,Last Fed\n" + Array.from({ length: 60 }, (_, i) => `A${String(i).padStart(3, "0")},${SP[i % 3]},7,2026-09-27`).join("\n") + "\n";
  const imp = async (text) => { await K.R.addFileBytes("f.csv", new TextEncoder().encode(text)); await sleep(150); const t0 = Date.now(); await K.save(); await sleep(150); return Date.now() - t0; };
  await imp(animals);
  let start = Date.parse("2023-01-01");
  for (const n of [2000, 2000, 4000]) {
    const rows = ["Date,Animal,Event,Prey"];
    for (let i = 0; i < n; i++) { const d = new Date(start + Math.floor(i / 60) * 86400000).toISOString().slice(0, 10); rows.push(`${d},A${String(i % 60).padStart(3, "0")},${i % 9 ? "Fed" : "Shed"},Small Mouse`); }
    start += Math.ceil(n / 60) * 86400000;
    const ms = await imp(rows.join("\n") + "\n");
    await K.reopen(); const cold = K.times["cold start"].slice(-1)[0];
    await K.tab("today"); const tr = K.timeRender("today");
    const aid = K.model().active[0].id; await K.openAnimal(aid);
    const be = K.R.db.backend, ow = be.write.bind(be), orr = be.read.bind(be); let rd = 0; W.chars = 0; W.writes = 0;
    be.write = async (n, t) => { W.chars += String(t).length; W.writes++; return ow(n, t); }; be.read = async (n) => { const v = await orr(n); rd += v ? v.length : 0; return v; };
    const M = K.w.ReptileModel, ob = M.build; let nb = 0, bms = 0; M.build = function (...a) { const t = Date.now(); const r = ob.apply(this, a); bms += Date.now() - t; nb++; return r; };
    const tr0 = Date.now(); K.R.refresh(); const refreshMs = Date.now() - tr0; nb = 0; bms = 0;
    const t0 = Date.now();
    await K.tap("quickfeed", { id: aid }, "Fed"); await sleep(300); const fedToast = K.toast();
    const sizes = Object.entries(K.dump()).filter(([k]) => /^reptileroom\//.test(k)).map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    out.push(`${K.allLogs().length} entries: import step ${ms} ms · cold start ${cold.toFixed(0)} ms · Today render ${tr.toFixed(0)} ms · one Fed on an animal page (${fedToast}): ${Date.now() - t0 - 300} ms, wrote ${(W.chars / 1e6).toFixed(2)} M chars in ${W.writes} writes and read ${(rd / 1e6).toFixed(2)} M; the model was built ${nb} times for it (${bms} ms; one refresh() ${refreshMs} ms) · biggest files: ${sizes.map(([k, n]) => `${k.replace("reptileroom/", "")} ${(n / 1e6).toFixed(2)}M`).join(", ")}`);
  }
  const txt = out.join("\n"); console.log(txt); fs.writeFileSync(path.join(__dirname, "..", "out", "r-scale.txt"), txt + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
