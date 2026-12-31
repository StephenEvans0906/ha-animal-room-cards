// E13: Siphon with a corrupted phone store. Seeds 2 tanks + 6 log entries through the app's own scripts, then for each list
// file and each kind of damage (truncated, invalid JSON, wrong types), damages the main file only, the spare (.new) only, or
// both, cold-starts, and checks: what came back, what the app says, and whether one more save keeps the good data.
//   REPO=<checkout> node corrupt-sip.js
const fs = require("fs"), path = require("path");
const { boot, tick, setNow } = require("./sip-boot");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const DAMAGE = {
  truncated: (t) => t.slice(0, Math.floor(t.length / 2)),
  invalid: () => "{not json",
  empty: () => "",
  object: () => '{"tanks":[]}',
  numbers: () => "[1,2,3]",
  descObj: (t) => JSON.stringify(JSON.parse(t).map((x) => ({ ...x, description: JSON.parse(x.description) }))),
  descBad: (t) => JSON.stringify(JSON.parse(t).map((x) => ({ ...x, description: x.description.slice(0, 10) }))),
};
(async () => {
  setNow("2027-01-04T08:00:00");
  const base = {}; let h = await boot(base);
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  ok(await h.send("fish_tank_update", { add: true, tank: "Alpha", changes: { group: "Fish", wcDays: 7, livestock: [] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Beta", changes: { group: "Fish", wcDays: 7, livestock: [] } }));
  for (let i = 0; i < 3; i++) { ok(await h.send("fish_log", { tank: "Alpha", type: "wc", pct: 20 + i, date: `2027-01-0${i + 1}` })); ok(await h.send("fish_log", { tank: "Beta", type: "added", what: "Neon", count: 5, date: `2027-01-0${i + 1}`, extra: { cat: "Fish" } })); }
  await tick(200); await h.close();
  const seedFiles = { ...base.files };
  const cnt = (f) => { const o = {}; for (const n of ["tanks", "log"]) { try { o[n] = JSON.parse(f[`fishroom/${n}.json`]).length; } catch (e) { o[n] = "×"; } } return `tanks ${o.tanks} log ${o.log}`; };
  say(`seed: ${cnt(seedFiles)} · files ${Object.keys(seedFiles).filter((k) => /\.json(\.new)?$/.test(k)).join(" ")}`);
  const res = [];
  for (const list of ["tanks", "log"]) for (const [kind, fn] of Object.entries(DAMAGE)) for (const where of ["main", "spare", "both"]) {
    const phone = { files: { ...seedFiles }, ls: { ...base.ls } };
    const main = `fishroom/${list}.json`, spare = `${main}.new`;
    if (where !== "spare") phone.files[main] = fn(seedFiles[main]);
    if (where !== "main") phone.files[spare] = fn(seedFiles[spare] || seedFiles[main]);
    const a = await boot(phone); await tick(300);
    const st = a.w.FishStore ? null : null;
    const store = a.w.__siphonStore || null;
    const shown = { tanks: a.RA(".tile, [data-open], [data-tank]").length };
    const mem = (() => { try { const c = a.card(); const it = (e) => (c._hass.states[e] && c._hass.states[e].attributes && c._hass.states[e].attributes.items) || null; return null; } catch (e) { return null; } })();
    const t1 = a.toast(); const msg = a.$("msg") ? a.sq(a.$("msg").textContent) : "";
    const errs = a.errors.slice();
    // what the app holds now (one save later): log a water change on Alpha, then restart and count
    let r1 = ""; try { const r = await a.send("fish_log", { tank: "Alpha", type: "wc", pct: 33, date: "2027-01-04" }); r1 = r && r.ok === false ? `refused ${r.error}` : "saved"; } catch (e) { r1 = "threw " + e.message; }
    await tick(150); await a.close();
    const after1 = cnt(phone.files);
    const b = await boot(phone); await tick(200); const after2 = cnt(phone.files); await b.close();
    const dmg = Object.keys(phone.files).filter((k) => /damaged/.test(k));
    const row = { list, kind, where, toast: t1.slice(0, 220), msg: msg.slice(0, 220), save: r1, after1, after2, dmg, errs };
    res.push(row);
    const expectLog = list === "log" ? (where === "both" ? "?" : 7) : 7;
    say(`\n[${list} · ${kind} · ${where}] start toast: "${row.toast}"${msg && msg !== row.toast ? ` · Phone Data says: "${row.msg}"` : ""}\n   one save: ${r1} → ${after1}; next start → ${after2}${dmg.length ? ` · kept: ${dmg.join(", ")}` : ""}${errs.length ? ` · errors: ${errs.join(" | ").slice(0, 200)}` : ""}`);
  }
  fs.writeFileSync(path.join(OUT, "corrupt-sip.json"), JSON.stringify(res, null, 1));
  fs.writeFileSync(path.join(OUT, "corrupt-sip.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
