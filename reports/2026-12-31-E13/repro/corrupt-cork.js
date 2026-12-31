// E13: Corkbark with a corrupted phone store (rstore.js: <list>.json + <list>.json.bak, journal.json for multi-file saves),
// on the phone's own backend (Capacitor Filesystem, as rstore.js's capBackend uses it). Seeds 2 animals, a feeder and 2 feedings
// through the screens, damages one file (main, .bak or both), cold-starts, and reads what came back, what the app says, and what
// one more save keeps. Also: a read that fails once at start (not "no such file").
//   REPO=<checkout> node corrupt-cork.js
const fs = require("fs"), path = require("path");
const C = require("./cork-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const DAMAGE = {
  truncated: (t) => t.slice(0, Math.floor(t.length / 2)),
  invalid: () => "{not json",
  object: () => '{"animals":[]}',
  numbers: () => "[1,2,3]",
  descObj: (t) => JSON.stringify(JSON.parse(t).map((x) => ({ ...x, description: JSON.parse(x.description) }))),
  descBad: (t) => JSON.stringify(JSON.parse(t).map((x) => ({ ...x, description: x.description.slice(0, 10) }))),
};
const cnt = (f) => { const o = {}; for (const n of ["animals", "log"]) { try { const v = JSON.parse(f[`reptileroom/${n}.json`]); o[n] = Array.isArray(v) ? v.length : "obj"; } catch (e) { o[n] = "×"; } } return `animals ${o.animals} log ${o.log}`; };
const cntBak = (f) => { const o = {}; for (const n of ["animals", "log"]) { try { const v = JSON.parse(f[`reptileroom/${n}.json.bak`]); o[n] = Array.isArray(v) ? v.length : "obj"; } catch (e) { o[n] = "×"; } } return `animals ${o.animals} log ${o.log}`; };
(async () => {
  const seedO = { native: true, files: {} }; const T = await C.boot(seedO);
  await T.addAnimal("Noodle"); await T.addAnimal("Pickles"); await T.addFeeder("Small Mice", 10);
  for (const a of T.recs()) { await T.openAnimal(a.id); await C.act(T, "quickfeed", { id: a.id }, 200); }
  // one more save on animals so .bak differs a little
  const seed = { ...seedO.files };
  say(`seed: main ${cnt(seed)} · .bak ${cntBak(seed)} · toast "${T.toast()}"`);
  for (const list of ["animals", "log"]) for (const [kind, fn] of Object.entries(DAMAGE)) for (const where of ["main", "both"]) {
    const files = { ...seed };
    const main = `reptileroom/${list}.json`, bak = `${main}.bak`;
    if (where !== "bak") files[main] = fn(seed[main]);
    if (where !== "main" && seed[bak]) files[bak] = fn(seed[bak]);
    const o = { native: true, files };
    const a = await C.boot(o); await C.sleep(500);
    const t1 = a.toasts.join(" | ");
    const shown = a.recs().map((x) => x.name);
    const logs = a.R.db.lists.log.length;
    // one more save: Add An Animal "Zed"
    await a.addAnimal("Zed"); const r1 = a.toast();
    await C.sleep(100);
    const after = `main ${cnt(files)} · .bak ${cntBak(files)}`;
    // and a second save (Add "Zed2") to see whether the good copy survives two saves
    await a.addAnimal("Zed2"); await C.sleep(100);
    const after2 = `main ${cnt(files)} · .bak ${cntBak(files)}`;
    say(`\n[${list} · ${kind} · ${where}] start says: "${t1.slice(0, 200)}" · animals shown: ${shown.join(", ") || "(none)"} · log ${logs}\n   save 1 (${r1}): ${after}\n   save 2: ${after2}${a.errors.length ? ` · errors: ${a.errors.join(" | ").slice(0, 300)}` : ""}`);
  }
  // a read that fails once at start-up with an error that isn't "no such file" (storage busy, a permission hiccup)
  {
    const files = { ...seed }; let fails = 2;
    const o = { native: true, files, onRead: (p) => { if (/reptileroom\/animals\.json(\.bak)?$/.test(p) && fails > 0) { fails--; throw new Error("EIO: i/o error"); } } };
    const a = await C.boot(o); await C.sleep(400);
    say(`\n[animals · one failed read of each copy at start] start says: "${a.toasts.join(" | ")}" · animals shown: ${a.recs().map((x) => x.name).join(", ") || "(none)"}`);
    await a.addAnimal("Zed"); say(`   save 1 (${a.toast()}): main ${cnt(files)} · .bak ${cntBak(files)}`);
    await a.addAnimal("Zed2"); say(`   save 2 (${a.toast()}): main ${cnt(files)} · .bak ${cntBak(files)}`);
    const b = await C.boot({ native: true, files }); await C.sleep(300);
    say(`   next start: animals ${b.recs().map((x) => x.name).join(", ")}`);
  }
  fs.writeFileSync(path.join(OUT, "corrupt-cork.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
