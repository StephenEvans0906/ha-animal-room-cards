// N1R: try to break the plant merge on sync. Three devices: phone A (Store A), phone B (Store B), and the dashboard
// (a card on Store D, which is what Home Assistant holds). Each phone syncs with HA through the real runSync.
// Edits go through the real card UI (so `upd` is set by Edit Tank / popup Restore exactly as in the app).
const L = require("./lib.js");
const { J, P, tick, rec, boot, makeStore, sync } = L;
const fs = require("fs");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const tankOf = (st, id = "a") => { const x = st.lists.tanks.find((x) => P(x.description).id === id); return x ? P(x.description) : null; };
const short = (id) => (String(id).startsWith("pl-") ? String(id).slice(-4) : String(id));
const plStr = (t) => (t && Array.isArray(t.plants2) ? t.plants2.map((p) => `${short(p.id)}:${p.name}${p.gone ? "(gone)" : ""}[${(p.cells || []).join("")}|${(p.tags || []).join(",")}]${p.ids ? ` ids=${p.ids.map(short)}` : ""}${p.names ? ` names=${J(p.names)}` : ""}${p.note ? ` note=${J(p.note)}` : ""}`).join("  ") : J(t && t.plants2));
async function editTank(h, fn, name = "A") { await h.open(name); await h.click(h.$("editbtn")); await fn(); await h.save(); const t = h.last(); await h.closeModal(); return t; }
async function trim(h, names, name = "A") {
  await h.open(name); await h.click(h.q("[data-trimform]"));
  for (const n of names) { const b = h.qa("[data-trimpl]").find((b) => b.textContent === n); if (!b) throw new Error(`no trim chip ${n}`); b.click(); }
  h.$("logbtn").click(); await tick(120); const t = h.last(); await h.closeModal(); return t;
}
async function hist(h, plantName, name = "A") {
  await h.open(name); const b = h.qa("[data-plhist]").find((b) => b.textContent === plantName);
  if (!b) { await h.closeModal(); return `(no plant ${plantName} on the map)`; }
  await h.click(b); const txt = h.q(".plhist").textContent.replace(/\s+/g, " "); await h.closeModal();
  return txt;
}
const trimsOf = (h, txt) => { const m = /Trims\s*(\d+|None Logged Yet)/.exec(txt); return m ? m[1] : "?"; };
const ok = (c, label, extra = "") => say(`   ${c ? "OK  " : "FAIL"} ${label}${extra ? ` :: ${extra}` : ""}`);
const base = (pl, extra = {}) => rec("A", { id: "a", name: "A", group: "Fish", ...(pl ? { plants2: pl } : {}), ...extra });
async function three(tankRec) {
  const A = await makeStore({ tanks: [tankRec] }), B = await makeStore({}), D = await makeStore({});
  await sync(A, D); await sync(B, D);
  const ha = await boot(A), hb = await boot(B), hd = await boot(D);
  return { A, B, D, ha, hb, hd };
}
const refresh = async (dv) => { for (const h of [dv.ha, dv.hb, dv.hd]) h.local.notify(); await tick(); };
async function syncA(dv) { const r = await sync(dv.A, dv.D, dv.ha.local.hass); await refresh(dv); return r.status; }
async function syncB(dv) { const r = await sync(dv.B, dv.D, dv.hb.local.hass); await refresh(dv); return r.status; }
const allSame = (dv) => J(tankOf(dv.A).plants2) === J(tankOf(dv.D).plants2) && J(tankOf(dv.B).plants2) === J(tankOf(dv.D).plants2);
const orphans = (dv, st) => { const t = tankOf(st); const known = new Set((t.plants2 || []).flatMap((p) => [p.id, ...(p.ids || [])])); return st.lists.log.map((x) => P(x.description)).filter((x) => x.type === "trim").flatMap((x) => (x.plantIds || []).filter((id) => !known.has(id))); };
async function inject(st, h, plant, id = "a") {
  const t = st.lists.tanks.find((x) => P(x.description).id === id), d = P(t.description);
  d.plants2 = [...(d.plants2 || []), plant]; d.updated = Date.now(); t.description = J(d); await st.saveList("tanks"); h.local.notify(); await tick();
}
const PL = () => [{ id: "p1", name: "Rotala", cells: ["bl"], tags: [], added: "2026-11-01" }];

(async () => {
  // M1: all three add "Moss" offline, each logs a trim on its own Moss; A syncs, B syncs, A syncs again
  {
    say("== M1 three devices each add Moss and trim it, then sync A, B, A, B");
    const dv = await three(base(PL()));
    for (const [n, h] of [["A", dv.ha], ["B", dv.hb], ["dash", dv.hd]]) {
      say(`   [${n}] add Moss: ${await editTank(h, async () => { await h.plAdd("Moss", [n === "A" ? "fl" : n === "B" ? "fc" : "fr"]); })}`);
      say(`   [${n}] trim: ${await trim(h, ["Moss"])}`);
      await tick(3);
    }
    for (const f of [syncA, syncB, syncA, syncB]) say(`   sync ${f.name}: ${await f(dv)}`);
    say(`   A : ${plStr(tankOf(dv.A))}`); say(`   B : ${plStr(tankOf(dv.B))}`); say(`   HA: ${plStr(tankOf(dv.D))}`);
    const t = tankOf(dv.D), moss = t.plants2.filter((p) => !p.gone && p.name === "Moss");
    ok(moss.length === 1, "one Moss on HA", `${moss.length}`);
    ok(allSame(dv), "A, B and HA hold the same plants");
    ok(moss[0] && J(moss[0].cells.slice().sort()) === J(["fc", "fl", "fr"]), "cells from all three copies", moss[0] && J(moss[0].cells));
    for (const [n, h] of [["A", dv.ha], ["B", dv.hb], ["dash", dv.hd]]) { const x = await hist(h, "Moss"); ok(trimsOf(h, x) === "3", `${n}: Moss history shows the 3 trims, once each`, x.slice(0, 160)); }
    for (const [n, st] of [["A", dv.A], ["B", dv.B], ["HA", dv.D]]) ok(!orphans(dv, st).length, `${n}: every trim's plantIds is the plant or one of its ids`, J(orphans(dv, st)));
    for (const [n, h] of [["A", dv.ha], ["B", dv.hb], ["dash", dv.hd]]) { const m = await editTank(h, async () => { h.set("ed_notes", `n ${n}`); }); ok(/✅/.test(m), `${n}: Edit Tank saves after`, m); }
  }
  // M2: A and dash add Moss offline and trim; sync (merge); then A renames Moss to "Christmas moss"; sync; history
  {
    say("== M2 merge, then a rename on A");
    const dv = await three(base(PL()));
    for (const [n, h] of [["A", dv.ha], ["dash", dv.hd]]) { await editTank(h, async () => { await h.plAdd("Moss"); }); say(`   [${n}] trim: ${await trim(h, ["Moss"])}`); }
    say(`   sync A: ${await syncA(dv)}`);
    say(`   after merge HA: ${plStr(tankOf(dv.D))}`);
    say(`   [A] rename: ${await editTank(dv.ha, async () => { await dv.ha.plOpen("Moss"); dv.ha.set("pl_name", "Christmas moss"); await dv.ha.click(dv.ha.$("pl_done")); })}`);
    say(`   sync A: ${await syncA(dv)}; sync B: ${await syncB(dv)}`);
    say(`   HA: ${plStr(tankOf(dv.D))}`);
    for (const [n, h] of [["A", dv.ha], ["B", dv.hb], ["dash", dv.hd]]) { const x = await hist(h, "Christmas moss"); ok(trimsOf(h, x) === "2", `${n}: renamed merged plant keeps both trims`, x.slice(0, 160)); }
    // rename back to a new plant with the old name: does the new plant take the old trims too?
    say(`   [dash] add a NEW plant named Moss: ${await editTank(dv.hd, async () => { await dv.hd.plAdd("Moss"); })}`);
    const x = await hist(dv.hd, "Moss"); say(`   new Moss history: ${x.slice(0, 120)}`);
    ok(trimsOf(dv.hd, x) === "None Logged Yet", "the brand-new Moss shows no trims (they were logged with the picker, by id)");
  }
  // M3: merge where one copy was removed and the other edited, while out of sync
  {
    say("== M3 both add Moss; A removes its copy, dash edits its copy (adds Floating), then sync");
    const dv = await three(base(PL()));
    await editTank(dv.ha, async () => { await dv.ha.plAdd("Moss", ["fl"]); });
    await editTank(dv.hd, async () => { await dv.hd.plAdd("Moss", ["fr"]); });
    say(`   [A] remove: ${await editTank(dv.ha, async () => { await dv.ha.plOpen("Moss"); await dv.ha.click(dv.ha.$("pl_rm")); })}`);
    say(`   [dash] tag: ${await editTank(dv.hd, async () => { await dv.hd.plOpen("Moss"); await dv.hd.click(dv.hd.q('[data-pltag="floating"]')); await dv.hd.click(dv.hd.$("pl_done")); })}`);
    say(`   sync A: ${await syncA(dv)}`);
    say(`   A : ${plStr(tankOf(dv.A))}`); say(`   HA: ${plStr(tankOf(dv.D))}`);
    const t = tankOf(dv.D);
    ok(t.plants2.filter((p) => p.name === "Moss" && !p.gone).length === 1, "one active Moss (the dashboard's), A's removed copy listed as Removed");
    ok(allSame(dv) || J(tankOf(dv.A).plants2) === J(tankOf(dv.D).plants2), "A and HA equal");
    // the merged plant: A removes it after the merge, dash edits it later
    say("   -- then: merged first, A removes Moss, dash later adds a cell; sync");
  }
  // M4: merged on A+HA (kept = the dashboard's older plant); phone B got that plant before the merge (a stale copy without
  //     ids) and edits it later, so B's copy is newer by upd; B syncs
  {
    say("== M4 stale copy of the kept plant on B wins by upd: are the merged ids kept?");
    const dv = await three(base(PL()));
    await inject(dv.D, dv.hd, { id: "dm", name: "Moss", cells: ["fc"], tags: [], added: "2026-12-01", upd: Date.now() });
    say(`   sync B (B gets the dashboard's Moss): ${await syncB(dv)}  B: ${plStr(tankOf(dv.B))}`);
    await editTank(dv.ha, async () => { await dv.ha.plAdd("moss", ["fl"]); }); // the same plant, typed on A while offline
    say(`   [A] trim its moss: ${await trim(dv.ha, ["moss"])}`);
    say(`   sync A: ${await syncA(dv)}`);
    say(`   HA after merge: ${plStr(tankOf(dv.D))}`);
    await tick(5);
    say(`   [B] edit Moss (adds Middle Center): ${await editTank(dv.hb, async () => { await dv.hb.plOpen("Moss"); await dv.hb.click(dv.hb.q('[data-plcell="mc"]')); await dv.hb.click(dv.hb.$("pl_done")); })}`);
    say(`   sync B: ${await syncB(dv)}; sync A: ${await syncA(dv)}`);
    say(`   A : ${plStr(tankOf(dv.A))}`); say(`   B : ${plStr(tankOf(dv.B))}`); say(`   HA: ${plStr(tankOf(dv.D))}`);
    for (const [n, h] of [["A", dv.ha], ["B", dv.hb], ["dash", dv.hd]]) { const x = await hist(h, "Moss"); ok(trimsOf(h, x) === "1", `${n}: Moss still shows A's trim (logged on the copy merged into it)`, x.slice(0, 150)); }
    for (const [n, st] of [["A", dv.A], ["B", dv.B], ["HA", dv.D]]) ok(!orphans(dv, st).length, `${n}: no trim points at a plant id the tank no longer knows`, J(orphans(dv, st)));
    const m = tankOf(dv.D).plants2.find((p) => p.id === "dm");
    ok(m && (m.cells || []).includes("fl"), "A's copy's cell (fl) still in the merged plant", m && J(m.cells));
    ok(m && (m.cells || []).includes("mc"), "B's newer cell (mc) kept", m && J(m.cells));
  }
  // M5: after a merge (kept = dash's), A edits the copy it still holds? A gets the merge at once, so instead: B holds
  //     the merged-away copy. Dash adds Moss (dm), A adds Moss (am) and syncs (merge, kept older). B got dm? no: B got am
  {
    say("== M5 the copy that was merged away is edited (renamed / removed) on a device that hasn't synced since");
    for (const act of ["rename", "remove", "cell"]) {
      // A adds Moss and syncs (HA gets am), B syncs (B gets am). Dash then... can't add Moss (taken). So: B adds Moss
      // offline (bm, added earlier date via older clock? no). Use: dash adds Moss (dm, added Dec 1 in the record), B syncs
      // and gets dm. A adds Moss offline (am). A syncs: merge -> kept dm (older), am dropped (in dm.ids).
      // B (has dm) is fine. Reverse: make A's copy the older one so dm is merged away while B holds dm.
      const dv = await three(base(PL()));
      await editTank(dv.hd, async () => { await dv.hd.plAdd("Moss", ["fr"]); });
      await syncB(dv); // B gets dash's Moss (dm)
      // A's Moss is older: put it in A's store directly with added Nov 1 (as if added long ago and never synced)
      await inject(dv.A, dv.ha, { id: "am", name: "Moss", cells: ["fl"], tags: [], added: "2026-11-01", upd: Date.now() });
      say(`   [${act}] sync A: ${await syncA(dv)}  HA: ${plStr(tankOf(dv.D))}`);
      await tick(5);
      const h = dv.hb;
      const msg = await editTank(h, async () => {
        await h.plOpen("Moss");
        if (act === "rename") h.set("pl_name", "Java moss"); else if (act === "remove") { await h.click(h.$("pl_rm")); return; } else await h.click(h.q('[data-plcell="mc"]'));
        await h.click(h.$("pl_done"));
      });
      say(`   [${act}] B ${act}s its Moss (dm): ${msg}`);
      say(`   [${act}] sync B: ${await syncB(dv)}`);
      const t = tankOf(dv.D); say(`   [${act}] HA: ${plStr(t)}`); say(`   [${act}] B : ${plStr(tankOf(dv.B))}`);
      const moss = t.plants2.find((p) => p.id === "am");
      if (act === "rename") ok(t.plants2.some((p) => p.name === "Java moss"), "B's rename (made after the merge, by upd newer) is kept", moss && moss.name);
      if (act === "remove") ok(!t.plants2.some((p) => p.name === "Moss" && !p.gone), "B's removal (newer) is kept", moss && J(moss.gone));
      if (act === "cell") ok(moss && moss.cells.includes("mc"), "B's new cell (newer) is kept", moss && J(moss.cells));
    }
  }
  fs.writeFileSync(__dirname + "/out/out-sync3.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(__dirname + "/out/out-sync3.txt", out.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
