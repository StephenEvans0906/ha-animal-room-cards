// E13: Leaflitter with a corrupted phone store (it uses Siphon's FishStore: <list>.json + <list>.json.new + journal.json).
// Seeds 2 colonies and 4 log entries through the screens, damages one list file (main, spare or both), cold-starts, and reads
// what came back, what the app says at start and on More → Backup, and what one more save keeps.
//   REPO=<checkout> node corrupt-leaf.js
const fs = require("fs"), path = require("path");
const L = require("./leaf-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const DAMAGE = {
  truncated: (t) => t.slice(0, Math.floor(t.length / 2)),
  invalid: () => "{not json",
  object: () => '{"tanks":[]}',
  numbers: () => "[1,2,3]",
  descObj: (t) => JSON.stringify(JSON.parse(t).map((x) => ({ ...x, description: JSON.parse(x.description) }))),
  descBad: (t) => JSON.stringify(JSON.parse(t).map((x) => ({ ...x, description: x.description.slice(0, 10) }))),
};
(async () => {
  const base = {}; const a0 = await L.boot(base);
  await L.addColony(a0, { name: "Dairy Cow", count: 20 }); await L.addColony(a0, { name: "Rubber Ducky", count: 10 });
  await L.logEv(a0, "Dairy Cow", "Count Update", { qty: 25 }); await L.logEv(a0, "Rubber Ducky", "Count Update", { qty: 12 });
  await L.closeAll(a0); await a0.close();
  const seed = { ...base.files };
  const cnt = (f) => { const o = {}; for (const n of ["tanks", "log"]) { try { o[n] = JSON.parse(f[`fishroom/${n}.json`]).length; } catch (e) { o[n] = "×"; } } return `colonies ${o.tanks} log ${o.log}`; };
  say(`seed: ${cnt(seed)}`);
  const res = [];
  for (const list of ["tanks", "log"]) for (const [kind, fn] of Object.entries(DAMAGE)) for (const where of ["main", "both"]) {
    const phone = { files: { ...seed }, ls: { ...base.ls } };
    const main = `fishroom/${list}.json`, spare = `${main}.new`;
    if (where !== "spare") phone.files[main] = fn(seed[main]);
    if (where !== "main") phone.files[spare] = fn(seed[spare] || seed[main]);
    const a = await L.boot(phone); await L.tick(300);
    const t1 = a.toast();
    const shownBins = a.bins().map((b) => b.name);
    const probs = a.w.IsoApp.store.problems.slice();
    // More → Backup & Phone Data (where Leaflitter says damaged files)
    let morep = "";
    try { await a.tab("more"); const b = a.$$("button, [data-more], [data-act]").find((x) => /Backup/.test(x.textContent)); if (b) { b.click(); await L.tick(150); } morep = (a.sheet() || a.sq(a.sr().textContent)).match(/⚠️ At start-up[^.]*\.?/); morep = morep ? morep[0] : "(no note)"; } catch (e) { morep = "(" + e.message + ")"; }
    await L.closeAll(a);
    let r1 = ""; try { r1 = shownBins.includes("Dairy Cow") ? await L.logEv(a, "Dairy Cow", "Count Update", { qty: 30 }) : "(no Dairy Cow to log on)"; } catch (e) { r1 = "threw " + e.message; }
    await L.closeAll(a); await a.close();
    const after1 = cnt(phone.files);
    const dmg = Object.keys(phone.files).filter((k) => /damaged/.test(k));
    const row = { list, kind, where, toast: t1, problems: probs, more: morep, shownBins, save: r1, after1, dmg, errors: a.errors };
    res.push(row);
    say(`\n[${list} · ${kind} · ${where}] start toast: "${t1.slice(0, 200)}" · store.problems: ${JSON.stringify(probs).slice(0, 200)}\n   shown: ${shownBins.join(", ") || "(none)"} · More says: ${String(morep).slice(0, 200)}\n   one save: "${String(r1).slice(0, 80)}" → ${after1}${dmg.length ? ` · kept: ${dmg.join(", ")}` : ""}${a.errors.length ? ` · errors: ${a.errors.join(" | ").slice(0, 200)}` : ""}`);
  }
  fs.writeFileSync(path.join(OUT, "corrupt-leaf.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
