// N1R: names/ids history after merges with trims logged by name (before the plant list), esc() on merged/new text,
// the Edit Tank merge toast, the new refusals, and per-plant newer-wins with one device's clock an hour ahead.
const L = require("./lib.js");
const { J, P, tick, rec, boot, makeStore, sync } = L;
const fs = require("fs");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const ok = (c, label, extra = "") => say(`   ${c ? "OK  " : "FAIL"} ${label}${extra ? ` :: ${extra}` : ""}`);
const tankOf = (st, id = "a") => { const x = st.lists.tanks.find((x) => P(x.description).id === id); return x ? P(x.description) : null; };
async function editTank(h, fn, name = "A") { await h.open(name); await h.click(h.$("editbtn")); await fn(); await h.save(); const t = h.last(); await h.closeModal(); return t; }
async function hist(h, plantName, name = "A") {
  await h.open(name); const b = h.qa("[data-plhist]").find((b) => b.textContent === plantName);
  if (!b) { await h.closeModal(); return `(no plant ${plantName})`; }
  await h.click(b); const txt = h.q(".plhist").textContent.replace(/\s+/g, " "); await h.closeModal(); return txt;
}
const trimsOf = (x) => { const m = /Trims\s*(\d+|None Logged Yet)/.exec(x); return m ? m[1] : "?"; };
const logRec = (id, d) => ({ uid: `u-${id}`, summary: `Trim ${id}`, status: "needs_action", description: J({ id, v: 1, updated: 1, source: "app", ts: 1, sortKey: Date.parse(d.date), tankId: "a", type: "trim", ...d }) });
(async () => {
  // H1: two old trims logged by name before the plant list; both devices read the note (both "Use These"), one types the
  //     name in other case on its side... then sync (merge), rename on the dashboard, sync, check each history once
  {
    say("== H1 trims by name from before the plant list survive a merge and a rename, counted once");
    const tank = rec("A", { id: "a", name: "A", group: "Fish", plants: "Back: Moss, Rotala" });
    const logs = [logRec("o1", { date: "2026-11-01", what: "Moss" }), logRec("o2", { date: "2026-11-20", what: "moss, Rotala" }), logRec("o3", { date: "2026-11-25", what: "Java moss" })];
    const A = await makeStore({ tanks: [tank], log: logs }), D = await makeStore({});
    await sync(A, D);
    const ha = await boot(A), hd = await boot(D);
    // A: Use These, then renames Moss -> "Java moss" (an earlier name? no: a new name) before syncing; dash: Use These
    say(`   [A] use: ${await editTank(ha, async () => { await ha.click(ha.$("pl_use")); })}`);
    say(`   [dash] use: ${await editTank(hd, async () => { await hd.click(hd.$("pl_use")); })}`);
    await sync(A, D, ha.local.hass); ha.local.notify(); hd.local.notify(); await tick();
    const t = tankOf(D); say(`   HA: ${J(t.plants2.map((p) => [p.name, p.ids, p.names]))}`);
    ok(t.plants2.filter((p) => !p.gone).length === 2, "2 plants after the merge");
    let x = await hist(hd, "Moss"); ok(trimsOf(x) === "2", "Moss shows its 2 old trims once each", x.slice(0, 150));
    say(`   [dash] rename Moss -> Christmas moss: ${await editTank(hd, async () => { await hd.plOpen("Moss"); hd.set("pl_name", "Christmas moss"); await hd.click(hd.$("pl_done")); })}`);
    await sync(A, D, ha.local.hass); ha.local.notify(); hd.local.notify(); await tick();
    for (const [n, h] of [["A", ha], ["dash", hd]]) { x = await hist(h, "Christmas moss"); ok(trimsOf(x) === "2", `${n}: renamed plant keeps the 2 old trims (not "Java moss")`, x.slice(0, 170)); }
    // rename again to "Java moss": the old trim o3 "Java moss" (another plant once?) now counts too
    say(`   [dash] rename -> Java moss: ${await editTank(hd, async () => { await hd.plOpen("Christmas moss"); hd.set("pl_name", "Java moss"); await hd.click(hd.$("pl_done")); })}`);
    x = await hist(hd, "Java moss"); say(`   history after a rename to a name an old trim used: Trims ${trimsOf(x)} (2 own + o3 by name)`);
    // a NEW plant named Moss (the old name): do the old trims show twice (on both plants)?
    say(`   [dash] add a new plant Moss: ${await editTank(hd, async () => { await hd.plAdd("Moss"); })}`);
    x = await hist(hd, "Moss"); const y = await hist(hd, "Java moss");
    say(`   new Moss: Trims ${trimsOf(x)}; Java moss: Trims ${trimsOf(y)}`);
    ok(!(trimsOf(x) !== "None Logged Yet" && trimsOf(y) !== "None Logged Yet" && trimsOf(x) === "2"), "an old trim counts for one plant only", `new Moss ${trimsOf(x)}, Java moss ${trimsOf(y)}`);
  }
  // E1: esc() on merged names/notes and the new toasts
  {
    say("== E1 esc() on merged plants and new texts");
    const evil = "<img src=x onerror=alert(1)>";
    const tank = rec("A", { id: "a", name: "A", group: "Fish", plants2: [
      { id: "x1", name: `Moss ${evil}`, cells: ["fl"], tags: [], note: `<script>alert(2)</script>`, added: "2026-11-01" },
      { id: "x2", name: `moss  ${evil}`, cells: ["fr"], tags: [], note: `"><svg onload=alert(3)>`, added: "2026-11-02", names: [`<b onmouseover=alert(4)>old</b>`] },
      { id: "x3", name: "Rotala", cells: [], tags: [] }, { id: "x4", name: "Rotala", cells: [], tags: [], gone: "2026-12-01" },
    ] });
    const h = await boot({ tanks: [tank] });
    await h.open("A");
    const imgs = () => h.qa("img, script, svg").filter((e) => !e.closest("[data-thumb]")).length + h.qa("*").filter((e) => [...e.attributes].some((a) => /^on/i.test(a.name))).length;
    ok(imgs() === 0, "popup with saved same-name duplicates: no element from data", `${imgs()}`);
    const msg = await editTank(h, async () => { h.set("ed_notes", "only notes"); });
    ok(/Merged 2 /.test(msg), "Edit Tank Save merges the saved duplicates (only notes changed) and says so", msg);
    const t = h.tankRaw("A"); say(`   saved: ${J(t.plants2.map((p) => [p.id, p.name, p.ids, p.names, p.note, p.cells]))}`);
    await h.open("A"); const b = h.qa("[data-plhist]").find((b) => b.textContent.startsWith("Moss")); await h.click(b);
    ok(imgs() === 0, "merged plant history: no element from data", `${imgs()}`);
    ok(h.w.__xss.length === 0 && !h.errs.length, "nothing ran, no page errors", J([h.w.__xss, h.errs]));
    await h.closeModal();
    // new refusals
    const r1 = await editTank(h, async () => { await h.plAdd("Ludwigia, Red"); }); say(`   comma name: ${r1}`); await h.closeModal();
    const h2 = await boot({ tanks: [rec("B", { id: "b", name: "B", group: "Fish", plants2: [{ id: "q1", name: "Moss", cells: [], tags: [] }] })] });
    const r2 = await editTank(h2, async () => { await h2.plAdd("MOSS"); }, "B"); say(`   duplicate made here: ${r2}`);
    const r3 = await editTank(h2, async () => { await h2.plAdd("M o s s"); }, "B"); say(`   duplicate ignoring spaces: ${r3}`);
    say(`   toasts: ${J([msg, r1, r2, r3])}`);
  }
  // K1: per-plant newer-wins with A's clock an hour ahead (KNOWN_ISSUES: clocks that disagree)
  {
    say("== K1 clock skew: A's clock 1 hour ahead");
    const tank = rec("A", { id: "a", name: "A", group: "Fish", plants2: [{ id: "p1", name: "Rotala", cells: ["bl"], tags: [] }, { id: "p2", name: "Ludwigia", cells: [], tags: [] }] });
    const A = await makeStore({ tanks: [tank] }), D = await makeStore({});
    await sync(A, D);
    const ha = await boot(A), hd = await boot(D);
    const realNow = Date.now; const ahead = () => realNow() + 3600e3;
    Date.now = ahead; ha.w.Date.now = ahead;
    say(`   [A, +1h] Rotala +bc: ${await editTank(ha, async () => { await ha.plOpen("Rotala"); await ha.click(ha.q('[data-plcell="bc"]')); await ha.click(ha.$("pl_done")); })}`);
    Date.now = realNow; ha.w.Date.now = realNow; await tick(20);
    say(`   [dash, later in real time] Rotala +br, Ludwigia +ml: ${await editTank(hd, async () => { await hd.plOpen("Rotala"); await hd.click(hd.q('[data-plcell="br"]')); await hd.click(hd.$("pl_done")); await hd.plOpen("Ludwigia"); await hd.click(hd.q('[data-plcell="ml"]')); await hd.click(hd.$("pl_done")); })}`);
    await sync(A, D, ha.local.hass);
    const t = tankOf(D); say(`   HA: ${J(t.plants2.map((p) => [p.name, p.cells]))}`);
    say(`   (Rotala: A's earlier edit wins over the dashboard's later one because A's clock is ahead; Ludwigia: only the dashboard touched it, so its edit stays)`);
    ok(t.plants2.find((p) => p.id === "p2").cells.includes("ml"), "a plant only the other device changed keeps that change, whichever tank record won");
  }
  fs.writeFileSync(__dirname + "/out/out-more.txt", out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(__dirname + "/out/out-more.txt", out.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
