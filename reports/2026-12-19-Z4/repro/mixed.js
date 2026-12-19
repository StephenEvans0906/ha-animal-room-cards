// Z4 step 7: the mixed period. The phone has this build, but the Home Assistant dashboard still runs an older card (it is
// served from a pinned CDN commit and updates on its own schedule). For B in 82, 83: build B's phone data synced to HA,
// phone upgraded to this build: plant review (82) / plant rename (83), a Loss, a photo; synced. Then build B's DASHBOARD
// card on HA: Edit Tank (Otocinclus 5 → 7, a new row "Amano Shrimp" 2), a Loss 1 Neon, Edit Entry on the phone's Loss
// (count 1 → 2). Phone syncs. Expected: plants2 and row data kept (old card keeps fields it doesn't know), every number
// right on phone, HA and both dashboards, nothing counted twice, no prompt left open.
// Run: REPO=<checkout> node OUT/repro/mixed.js      (needs out/state-b82.json, out/state-b83.json: make.js 82 / 83)
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { act, click, set, tick, say, P, J, text, clone } = L;
const { problems, flag, listsOf, prompts, photoKeys } = require("./z4");
const closeAll = async (R) => { for (let i = 0; i < 3 && R.getElementById("close"); i++) { R.getElementById("close").click(); await tick(30); } };
const tankOf = (lists, n) => P(lists.tanks.find((x) => x.summary === n).description);
const pl = (t) => (t.plants2 || []).filter((p) => !p.gone).map((p) => p.name).sort();
async function settle(h) { await h.idle(); await tick(4500); await h.idle(); }

(async () => {
  for (const B of [82, 83]) {
    say(`\n===== dashboard still on build ${B}, phone on this build =====`);
    const stf = path.join(L.OUT, "out", `state-b${B}.json`);
    if (!fs.existsSync(stf)) require("child_process").execFileSync(process.execPath, [path.join(__dirname, "make.js"), String(B)], { stdio: "ignore", env: process.env });
    const ST = P(fs.readFileSync(stf, "utf8"));
    L.setClock("2026-12-13T12:00:00");
    const ha = L.fakeHA({}), files = clone(ST.files);
    const o = await L.boot({ read: L.buildReader(B), files, idb: clone(ST.idb), label: `b${B} phone`, ha });
    await o.idle(); if (!o.w.document.getElementById("sync_plan").classList.contains("hidden")) { o.$a("sp_go").click(); await o.idle(); }
    L.setClock("2026-12-13T13:00:00");
    const h = await L.boot({ read: L.buildReader("new"), files, idb: o.idbs, label: "phone new", ha });
    await settle(h);
    // phone work on this build
    L.openTank(h, "Planted 40"); await tick(120);
    if (h.$("plreview")) { click(h, "plreview"); await tick(80); click(h, "pl_use"); await tick(80); click(h, "edsave"); await tick(600); }
    else { click(h, "editbtn"); await tick(100); const b = [...h.R().querySelectorAll("[data-plopen]")].find((x) => /Java Fern/.test(x.textContent)); b.click(); await tick(40); set(h, "pl_name", "Java Fern Windelov"); click(h, "pl_done"); await tick(40); click(h, "edsave"); await tick(600); }
    await closeAll(h.R()); L.openTank(h, "Planted 40"); await tick(120);
    await act(h, "phone: Loss 1 Neon Tetra", async () => { set(h, "ev", "loss", "change"); await tick(); if (h.$("f_what_sel")) set(h, "f_what_sel", "Neon Tetra", "change"); await tick(); set(h, "f_count", "1"); click(h, "logbtn"); }, { wait: 400 });
    await closeAll(h.R());
    await settle(h); click(h, "ha_check", h.w.document); await settle(h);
    const t0 = tankOf(listsOf(files), "Planted 40"), n0 = L.numbers(listsOf(files));
    say(`phone after its work: ${h.syncline()} | plants ${J(pl(t0))} | ${J(n0)}`);
    // build B's dashboard
    const d = await L.dashboard(L.buildReader(B), ha);
    const dn = {}; for (const t of d.c._model().tanks) for (const r of t.livestock || []) dn[`${t.name} / ${r.name}`] = r.count;
    say(`build ${B} dashboard shows: ${L.diffNumbers(n0, dn).join("; ") || "same numbers as the phone"} | errors ${J(d.errors)}`);
    if (L.diffNumbers(n0, dn).length) flag("DATA", `b${B} dashboard reads this build's data differently: ${L.diffNumbers(n0, dn).join("; ")}`);
    const R = d.R, ev = (id, v, e = "change") => { const el = R.getElementById(id); el.value = v; el.dispatchEvent(new d.w.Event(e, { bubbles: true })); if (e !== "change") el.dispatchEvent(new d.w.Event("change", { bubbles: true })); };
    const openD = (n) => [...R.querySelectorAll("[data-open]")].find((x) => x.textContent.includes(n)).click();
    openD("Planted 40"); await tick(100);
    R.getElementById("editbtn").click(); await tick(100);
    const row = [...R.querySelectorAll("#rows_ls .erow")].find((x) => x.querySelector(".r-name").value === "Otocinclus"); row.querySelector(".r-count").value = "7";
    R.querySelector('[data-addrow="ls"]').click(); await tick(30); const nr = [...R.querySelectorAll("#rows_ls .erow")].pop(); nr.querySelector(".r-name").value = "Amano Shrimp"; nr.querySelector(".r-count").value = "2";
    R.getElementById("edsave").click(); await tick(600);
    say(`build ${B} dashboard Edit Tank: ${J(d.toasts.slice(-2))}`);
    await closeAll(R); openD("Planted 40"); await tick(100);
    ev("ev", "loss"); await tick(50); if (R.getElementById("f_what_sel")) { ev("f_what_sel", "Neon Tetra"); await tick(30); } ev("f_count", "1", "input"); R.getElementById("logbtn").click(); await tick(500);
    say(`build ${B} dashboard Loss 1 Neon: ${J(d.toasts.slice(-1))}`);
    await closeAll(R); openD("Planted 40"); await tick(100);
    // Edit Entry on the phone's Loss (count 1 → 2): the newest Loss line in Recent
    const lossLines = [...R.querySelectorAll("[data-editlog]")].filter((b) => /Loss/.test(b.closest(".logline").textContent) && /Neon/.test(b.closest(".logline").textContent));
    const ph = lossLines.find((b) => /Dec 13/.test(b.closest(".logline").textContent)) || lossLines[0];
    if (ph) { ph.click(); await tick(100); ev("le_count", "2", "input"); R.getElementById("lesave").click(); await tick(500); say(`build ${B} dashboard Edit Entry (phone's Loss 1 → 2): ${J(d.toasts.slice(-1))}`); }
    await closeAll(R);
    const tH = tankOf(ha.lists, "Planted 40");
    say(`HA after build ${B}'s dashboard: plants ${J(pl(tH))} | keys kept: plants2=${"plants2" in tH} added=${"added" in tH} | rows ${J((tH.livestock || []).map((r) => [r.name, r.count, r.base ? "base" : "-"]))}`);
    if (J(pl(tH)) !== J(pl(t0))) flag("DATA", `b${B} dashboard Edit Tank changed the plant list: ${J(pl(t0))} → ${J(pl(tH))}`);
    // phone syncs
    L.setClock("2026-12-13T15:00:00");
    click(h, "ha_check", h.w.document); await settle(h); const pr = prompts(h, `b${B} mixed`);
    if (!h.w.document.getElementById("sync_plan").classList.contains("hidden")) { h.$a("sp_go").click(); await settle(h); }
    const nP = L.numbers(listsOf(files)), nH = L.numbers(ha.lists);
    const d2 = await L.dashboard(L.buildReader("new"), ha); const nD = {}; for (const t of d2.c._model().tanks) for (const r of t.livestock || []) nD[`${t.name} / ${r.name}`] = r.count;
    const want = { ...n0, "Planted 40 / Neon Tetra": n0["Planted 40 / Neon Tetra"] - 2, "Planted 40 / Otocinclus": 7, "Planted 40 / Amano Shrimp": 2 };
    say(`phone synced: ${h.syncline()} | prompts ${J(pr)} | toasts ${J(h.toasts.slice(-3))}`);
    say(`  phone ${L.diffNumbers(want, nP).join("; ") || "as expected"} | HA ${L.diffNumbers(want, nH).join("; ") || "as expected"} | dashboard (this build) ${L.diffNumbers(want, nD).join("; ") || "as expected"}`);
    say(`  expected: Neon ${want["Planted 40 / Neon Tetra"]}, Otocinclus 7, Amano 2 | phone plants ${J(pl(tankOf(listsOf(files), "Planted 40")))} | photos ${(await photoKeys(h)).length}`);
    for (const [k, x] of [["phone", nP], ["HA", nH], ["this build's dashboard", nD]]) { const df = L.diffNumbers(want, x); if (df.length) flag("DATA", `b${B} mixed: ${k}: ${df.join("; ")}`); }
    if (J(pl(tankOf(listsOf(files), "Planted 40"))) !== J(pl(t0))) flag("DATA", `b${B} mixed: phone plant list changed`);
  }
  say(`\nflagged (${problems.length}):\n  ${problems.join("\n  ") || "none"}`);
  fs.writeFileSync(path.join(L.OUT, "out", "mixed.txt"), L.log.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); fs.writeFileSync(path.join(L.OUT, "out", "mixed.txt"), L.log.join("\n") + "\nFAILED " + (e.stack || e) + "\n"); process.exit(1); });
