// R9 part C, release blockers: (a) a gear piece with Replace Every blank / spaces / 0 saves as No Schedule in Corkbark
// Add An Animal, Edit Animal and on the Reptiles card (default stand-in scripts and use_logic); (b) renaming a gear piece
// changes only its name: Last, kind, note and every other stored field are kept, in Corkbark and on the card. Every
// stored field of every gear row is diffed. Run: REPO=<checkout> node r9-blockers.js   (output OUT/out/r9-blockers.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const CR = require("../card-rig.js");
const { item, seedStore, sleep, act, snap, diff, sherr } = L;
const lines = []; let fails = 0; const J = JSON.stringify;
const say = (s) => { lines.push(s); console.log(s); };
const check = (label, ok, detail) => { if (!ok) fails++; say(`${ok ? "ok  " : "FAIL"} ${label}${detail ? " :: " + detail : ""}`); };
const sk = (d, n) => Date.parse(d + "T12:00:00-07:00") + n;
const gearLog = (uid, what, date, n) => item(`${date} · Rex · Gear · ${what}`, { id: uid, animalId: "rex", type: "gear", what, date, sortKey: sk(date, n), ts: 100 + n, updated: 1, v: 1 }, uid);
const rexOf = (gear) => ({ id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", gear, updated: 1, v: 1 });
// field-by-field difference between two gear lists, row by row
const gdiff = (a, b) => {
  const out = []; const n = Math.max((a || []).length, (b || []).length);
  for (let i = 0; i < n; i++) {
    const x = (a || [])[i], y = (b || [])[i];
    if (x === undefined) { out.push(`row ${i} added ${J(y)}`); continue; }
    if (y === undefined) { out.push(`row ${i} removed ${J(x)}`); continue; }
    if (typeof x !== "object" || typeof y !== "object" || !x || !y) { if (J(x) !== J(y)) out.push(`row ${i} ${J(x)} → ${J(y)}`); continue; }
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (J(x[k]) !== J(y[k])) out.push(`row ${i}.${k} ${J(x[k])} → ${J(y[k])}`);
  }
  return out;
};
const pageRow = (g) => g ? `${g.name} · last ${g.last || "-"} · due ${g.due || "-"} · late ${g.late} · ${g.act}` : "(none)";
(async () => {
  say("== (a) Corkbark: Replace Every left blank / spaces / 0 = No Schedule");
  for (const [row, every] of [[0, ""], [0, "   "], [0, "0"], [0, " 0 "], [1, ""], [2, "  "]]) {
    const T = await L.boot({ store: seedStore({ settings: { pro: true } }) });
    await T.tab("animals"); await T.click('[data-act="addanimal"]');
    T.fill("a_name", "Gus"); T.fill("a_species", "Leopard Gecko"); T.fill(`a_gear${row}`, "Cork Hide"); T.fill(`a_gevery${row}`, every);
    await T.click('#sheethost [data-act="save"]'); await sleep(150);
    const a = T.R.db.lists.animals[0] ? JSON.parse(T.R.db.lists.animals[0].description) : null;
    const g = a && (a.gear || [])[0]; const m = a && T.R.model.byId[a.id]; const gl = m && m.gearList[0];
    if (a) { await T.openAnimal(a.id); } const page = a ? T.text("#app") : "";
    check(`Add An Animal, gear in row ${row + 1} "Cork Hide", Every ${J(every)}`, !!(g && (g.every === 0 || g.every == null) && gl && !gl.due && /No Schedule/.test(page)), `toast ${J(T.toast())} · error ${J(sherr(T))} · stored ${J(a && a.gear)} · page ${J(gl && pageRow(gl))}`);
  }
  for (const every of ["", "  ", "0"]) {
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rexOf([{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat" }]), "u-rex")], settings: { pro: true } }) });
    await act(T, "editanimal", { id: "rex" }, 100);
    T.fill("a_gear1", "Cork Hide"); T.fill("a_gevery1", every);
    const s0 = snap(T); await T.click('#sheethost [data-act="save"]'); await sleep(150);
    const ch = diff(s0, snap(T)).filter((c) => c.list === "animals"); const g = ch[0] && ch[0].after.gear;
    check(`Edit Animal: add a second piece "Cork Hide" with Every ${J(every)}`, !!(g && g[1] && g[1].every === 0 && J(g[0]) === J(ch[0].before.gear[0])), `toast ${J(T.toast())} · ${g ? "changes " + J(gdiff(ch[0].before.gear, g)) : "nothing written"}`);
  }
  for (const every of ["", " "]) {
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rexOf([{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat" }]), "u-rex")], settings: { pro: true } }) });
    await act(T, "editanimal", { id: "rex" }, 100);
    T.fill("a_gevery0", every);
    const s0 = snap(T); await T.click('#sheethost [data-act="save"]'); await sleep(150);
    const ch = diff(s0, snap(T)).filter((c) => c.list === "animals"); const g = ch[0] && ch[0].after.gear;
    const d = g ? gdiff(ch[0].before.gear, g) : [];
    check(`Edit Animal: clear Thermostat's Every (180 → ${J(every)})`, d.length === 1 && /row 0\.every 180 → 0/.test(d[0]), `toast ${J(T.toast())} · changes ${J(d)} · page ${J(pageRow(T.R.model.byId.rex.gearList[0]))}`);
  }
  say("== (a) Reptiles card: Every blank / spaces / 0");
  for (const cfg of [{}, { use_logic: true }]) {
    const tag = cfg.use_logic ? "use_logic" : "default";
    for (const [row, every, kind] of [[0, "", null], [0, "", "other"], [0, "  ", "heat"], [1, "", null], [1, " ", null], [1, "0", null]]) {
      const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, gear: row === 1 ? [{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat" }] : [] } }] }, { config: cfg }); await h.ready();
      await h.click("[data-open='a1']"); await h.click("#editbtn");
      const kind0 = h.$(`ed_gkind_${row}`).value;
      h.set(`ed_gname_${row}`, "Cork Hide"); h.set(`ed_gevery_${row}`, every); if (kind) h.set(`ed_gkind_${row}`, kind);
      const n0 = h.toasts.length; await h.click("#edsave", 80);
      const g = (h.animal("Rex").gear || [])[row];
      check(`Card ${tag}: Edit Rex, row ${row + 1} "Cork Hide", Every ${J(every)}, Kind ${kind ? J(kind) : `left as shown (${J(kind0)})`}`, !!(g && (g.every === 0 || g.every == null)), `toast ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · stored ${J(h.animal("Rex").gear)}`);
    }
    // Add An Animal on the card
    for (const [every, kind] of [["", null], ["", "other"]]) {
      const h = CR.make({}, { config: cfg }); await h.ready();
      await h.click("#addanimal");
      const kind0 = h.$("ed_gkind_0").value;
      h.set("ed_name", "Gus"); h.set("ed_gname_0", "Cork Hide"); h.set("ed_gevery_0", every); if (kind) h.set("ed_gkind_0", kind);
      const n0 = h.toasts.length; await h.click("#edsave", 80);
      const a = h.animal("Gus"); const g = a && (a.gear || [])[0];
      check(`Card ${tag}: Add An Animal "Gus", gear "Cork Hide", Every ${J(every)}, Kind ${kind ? J(kind) : `left as shown (${J(kind0)})`}`, !!(g && (g.every === 0 || g.every == null)), `toast ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · stored ${J(a && a.gear)}`);
    }
  }
  say("== (b) Corkbark: rename a gear piece, nothing else touched (every stored field diffed)");
  const base = () => [
    { name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat", brand: "Spyder", id: "g1" },
    { name: "UVB Tube", kind: "uvb", every: 182, last: "06/15/2026", note: "T5 12%" },
    { name: "Cork Hide", every: 0, last: "2026-11-01" },
  ];
  const corkCases = [
    ["row 1 Thermostat → Thermostat 2", base(), { 0: { name: "Thermostat 2" } }, []],
    ["row 1 case only → thermostat", base(), { 0: { name: "thermostat" } }, []],
    ["row 2 UVB Tube (Last 06/15/2026) → Arcadia T5", base(), { 1: { name: "Arcadia T5" } }, []],
    ["row 3 Cork Hide (no kind, every 0) → Cork Bark Hide", base(), { 2: { name: "Cork Bark Hide" } }, []],
    ["row 1 rename + Every 180 → 90", base(), { 0: { name: "Thermostat 2", every: "90" } }, []],
    ["row 1 rename after a ✓ logged Dec 1 under the old name", base(), { 0: { name: "Thermostat 2" } }, [gearLog("lg1", "Thermostat", "2026-12-01", 1)]],
    ["row 1 Every stored as text \"2 weeks\" → rename", [{ name: "Mister Nozzle", kind: "other", every: "2 weeks", last: "2026-12-01", note: "Exo Terra" }], { 0: { name: "Mister Nozzle 2" } }, []],
    ["row 1 Every stored as null (old shape) → rename", [{ name: "Heat Mat", kind: "heat", every: null, last: "2026-10-01" }], { 0: { name: "Heat Mat 2" } }, []],
    ["row 1 Last stored as \"Spring 2026\" → rename", [{ name: "Heat Mat", kind: "heat", every: 365, last: "Spring 2026" }], { 0: { name: "Heat Mat 2" } }, []],
    ["swap names of rows 1 and 2", base(), { 0: { name: "UVB Tube" }, 1: { name: "Thermostat" } }, []],
    ["row 1 renamed to row 3's name (Cork Hide)", base(), { 0: { name: "Cork Hide" } }, []],
  ];
  for (const [label, gear, edits, log] of corkCases) {
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rexOf(gear), "u-rex")], log, settings: { pro: true } }) });
    const before = T.R.model.byId.rex.gearList.map(pageRow);
    await act(T, "editanimal", { id: "rex" }, 100);
    for (const [i, e] of Object.entries(edits)) { if (e.name != null) T.fill(`a_gear${i}`, e.name); if (e.every != null) T.fill(`a_gevery${i}`, e.every); }
    const s0 = snap(T); await T.click('#sheethost [data-act="save"]'); await sleep(150);
    const ch = diff(s0, snap(T)).filter((c) => c.list === "animals");
    const after = T.R.model.byId.rex.gearList.map(pageRow);
    const d = ch[0] ? gdiff(ch[0].before.gear, ch[0].after.gear) : [];
    const other = ch[0] ? Object.keys(ch[0].after).filter((k) => !["gear", "updated", "v"].includes(k) && J(ch[0].after[k]) !== J(ch[0].before[k])) : [];
    // expected: only .name (and .every where Every was typed) changes; the page keeps each row's last date
    const allowed = d.every((x) => /\.name /.test(x) || (/\.every /.test(x) && Object.values(edits).some((e) => e.every != null)));
    const lastKept = before.every((b, i) => { const lb = b.split(" · ")[1], la = (after[i] || "").split(" · ")[1]; return lb === la; });
    const refused = !ch.length;
    say(`${allowed && lastKept && !other.length && !refused ? "ok  " : refused ? "REFUSED" : "FAIL"} Corkbark ${label} :: toast ${J(T.toast())} · error ${J(sherr(T))} · changes ${J(d)}${other.length ? " · other fields " + J(other) : ""}`);
    if (!(allowed && lastKept && !other.length) && !refused) fails++;
    say(`       page before ${J(before)}`); say(`       page after  ${J(after)}`);
  }
  say("== (b) Reptiles card: rename a gear piece, nothing else touched");
  for (const cfg of [{}, { use_logic: true }]) {
    const tag = cfg.use_logic ? "use_logic" : "default";
    for (const [label, gear, edits, log] of corkCases) {
      const logs = log.map((it) => ({ uid: it.uid, summary: it.summary, description: JSON.parse(it.description) }));
      const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: rexOf(gear) }], "todo.reptile_log": logs }, { config: cfg }); await h.ready();
      const model = () => (h.card._model().animals.find((a) => a.id === "rex") || {}).gearList || [];
      const before = model().map(pageRow);
      await h.click("[data-open='a1']"); await h.click("#editbtn");
      for (const [i, e] of Object.entries(edits)) { if (e.name != null) h.set(`ed_gname_${i}`, e.name); if (e.every != null) h.set(`ed_gevery_${i}`, e.every); }
      const g0 = h.animal("Rex").gear; const n0 = h.toasts.length; await h.click("#edsave", 80);
      const g1 = h.animal("Rex").gear; const d = gdiff(g0, g1); const after = model().map(pageRow);
      const allowed = d.every((x) => /\.name /.test(x) || (/\.every /.test(x) && Object.values(edits).some((e) => e.every != null)));
      const lastKept = before.every((b, i) => { const lb = b.split(" · ")[1], la = (after[i] || "").split(" · ")[1]; return lb === la; });
      const refused = !d.length;
      say(`${allowed && lastKept && !refused ? "ok  " : refused ? "REFUSED" : "FAIL"} Card ${tag} ${label} :: toast ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · changes ${J(d)}`);
      if (!(allowed && lastKept) && !refused) fails++;
      say(`       page before ${J(before)}`); say(`       page after  ${J(after)}`);
    }
  }
  say(`\n${fails} FAIL`);
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r9-blockers.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
