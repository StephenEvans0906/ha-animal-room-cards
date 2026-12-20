// Z6 part 2: the 5-tank free limit on every path a tank can be created, in a Play build with proForAll false.
// Run: REPO=<checkout> node z6-limit.js
const L = require("./lib.js");
const { boot, check, tick, J, P, tanksN, tankItem, item, backupText, filesWith, set, click, openTank, addTankUI, closeModal, pasteImport, tap2 } = L;
const FREE = { number: 9, commit: "6c8ebce", date: "2026-12-19", store: "play", proForAll: false };
const out = [];
const note = (s) => { out.push(s); console.log("   " + s); };

(async () => {
  // ---------- 1. Add Tank: 5 fine, the 6th opens the Pro box ----------
  {
    const h = await boot({}, { build: FREE });
    click(h, "firsttank"); await tick(40); set(h, "ed_name", "T1"); h.$("edsave").click(); await tick(250);
    for (let i = 2; i <= 5; i++) await addTankUI(h, `T${i}`);
    check("add: 5 tanks added in a free build", h.active() === 5, `active=${h.active()} toasts=${J(h.toasts.slice(-2))}`);
    const r = await addTankUI(h, "T6");
    check("add: the 6th opens the Pro box, nothing saved", r === "prolimit" && h.active() === 5, `screen=${r} box="${h.modalText().slice(0, 160)}"`);
    const pe = h.proEvents.length; click(h, "getpro"); await tick(60);
    check("add: Get Siphon Pro asks for Pro (siphon-pro event, toast)", h.proEvents.length === pe + 1 && /Siphon Pro/.test(h.lastToast()), `why=${h.proEvents.slice(-1)} toast="${h.lastToast()}"`);
    h.w.close();
  }
  // ---------- 2. limit reached while Add Tank is open ----------
  {
    const h = await boot(filesWith({ tanks: tanksN(4) }), { build: FREE });
    click(h, "addtankbtn"); await tick(40);
    set(h, "ed_name", "Typed Name");
    // a 5th tank arrives (as a sync or another path would add it) while the form is open
    await h.card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_tank_update", service_data: { add: true, tank: "Arrived", changes: { group: "Fish", wcDays: 7 } } });
    await tick(100);
    const still = h.$("ed_name") && h.$("ed_name").value;
    h.$("edsave").click(); await tick(200);
    check("add: limit reached while the form was open → refused with a toast, typing kept", h.active() === 5 && /Not Saved: Siphon Free/.test(h.lastToast()) && h.$("ed_name") && h.$("ed_name").value === "Typed Name", `active=${h.active()} toast="${h.lastToast()}" formKept=${!!h.$("ed_name")} valueBefore="${still}"`);
    h.w.close();
  }
  // ---------- 3. archived don't count, planned do, samples don't ----------
  {
    const tanks = tanksN(4).concat([tankItem("Old A", { archived: true }), tankItem("Old B", { archived: true }), tankItem("Plan", { planned: true })]);
    const h = await boot(filesWith({ tanks }), { build: FREE });
    check("count: 4 active + 1 planned + 2 archived = 5 counted (at the limit)", h.card()._activeTankCount() === 5 && h.card()._atTankLimit(), `counted=${h.card()._activeTankCount()}`);
    // unarchive at the limit: the Pro box, nothing changed
    openTank(h, "Old A"); await tick(60);
    const top = h.R().querySelector("[data-unarch]");
    top.click(); await tick(120);
    const t = h.tanks().find((x) => x.name === "Old A");
    check("unarchive (top ♻️ button) at the limit → Pro box, stays archived", t.archived === true && !!h.$("getpro"), `archived=${t.archived} box=${!!h.$("getpro")} toast="${h.lastToast()}"`);
    await closeModal(h);
    openTank(h, "Old B"); await tick(60);
    h.$("archbtn").click(); await tick(120);
    check("unarchive (footer button) at the limit → Pro box, stays archived", h.tanks().find((x) => x.name === "Old B").archived === true && !!h.$("getpro"), `box=${!!h.$("getpro")}`);
    await closeModal(h);
    // archive one: a slot frees up, Unarchive then works
    openTank(h, "T1"); await tick(60);
    h.$("archbtn").click(); await tick(700); h.$("archbtn").click(); await tick(200);
    check("archive one at the limit works (tap twice)", h.tanks().find((x) => x.name === "T1").archived === true, `toast="${h.lastToast()}"`);
    openTank(h, "Old A"); await tick(60);
    h.R().querySelector("[data-unarch]").click(); await tick(200);
    check("unarchive with a free slot works", h.tanks().find((x) => x.name === "Old A").archived !== true, `toast="${h.lastToast()}"`);
    h.w.close();
  }
  // ---------- 4. import / paste / Replace Everything ----------
  {
    const h = await boot({}, { build: FREE });
    const r = await pasteImport(h, backupText({ tanks: tanksN(8, "Imp") }));
    note(`paste import into an empty free phone: ${h.active()} active tanks; msg: ${r.msg}`);
    check("paste backup into a free phone stays within 5 active tanks", h.active() <= 5, `active=${h.active()}`);
    // and Add Tank is then refused, with the right count in the Pro box
    h.$a("back").click(); await tick(60);
    const s = await addTankUI(h, "Next");
    check("after the import: Add Tank opens the Pro box saying how many are active", s === "prolimit" && /you have 8 active/.test(h.modalText()), `box="${h.modalText().slice(0, 120)}"`);
    await closeModal(h);
    // nothing is locked: log a water change on the 8th and edit it
    openTank(h, "Imp8"); await tick(60);
    const wc = h.R().querySelector('[data-wc="50"]'); if (wc) wc.click(); await tick(200);
    check("over the limit: logging on the 8th tank still works", h.logs().some((l) => l.type === "wc" && l.tankId === "imp8"), `toast="${h.lastToast()}"`);
    h.w.close();
  }
  {
    // Replace Everything over 3 tanks, through the file picker
    const h = await boot(filesWith({ tanks: tanksN(3, "Mine") }), { build: FREE });
    h.$a("dataopen").click(); await tick(20);
    const inp = h.$a("file"); const f = new h.w.File([backupText({ tanks: tanksN(9, "File") })], "siphon-backup.json", { type: "application/json" });
    Object.defineProperty(inp, "files", { value: [f], configurable: true }); inp.dispatchEvent(new h.w.Event("change")); await tick(200);
    const btn = h.at("pgo"); h.$a("pgo").click(); await tick(400);
    note(`file import (Replace Everything over 3) in a free build: button "${btn}", now ${h.active()} active; msg: ${h.at("msg")}`);
    check("file import (Replace Everything) stays within 5 active tanks", h.active() <= 5, `active=${h.active()}`);
    // ---------- 5. Undo Last Import ----------
    // now import a 1-tank file, then Undo Last Import: back to 9
    await pasteImport(h, backupText({ tanks: tanksN(1, "One") }));
    const before = h.active();
    await tap2(h, "restore");
    note(`Undo Last Import: ${before} → ${h.active()} active; msg: ${h.at("msg")}`);
    check("Undo Last Import stays within 5 active tanks", h.active() <= 5, `active=${h.active()}`);
    h.w.close();
  }
  // ---------- 6. restore the automatic backup ----------
  {
    const files = filesWith({ tanks: tanksN(2, "Now") });
    files["fishroom/auto-backup.json"] = J({ format: "fish-room-backup", version: 1, exported: new Date(Date.now() - 86400000).toISOString(), lists: { tanks: tanksN(7, "Auto"), log: [], supplies: [], notes: [], deleted: [] } });
    const h = await boot(files, { build: FREE });
    h.$a("dataopen").click(); await tick(60);
    await tap2(h, "autorestore");
    note(`Restore Automatic Backup (7 tanks) in a free build: now ${h.active()} active; msg: ${h.at("msg")}`);
    check("Restore Automatic Backup stays within 5 active tanks", h.active() <= 5, `active=${h.active()}`);
    h.w.close();
  }
  // ---------- 7. sync from Home Assistant (the dashboard never limits) ----------
  {
    const h = await boot(filesWith({ tanks: tanksN(1, "Phone") }), { build: FREE, ha: { tanks: tanksN(8, "HA") }, wait: 1500 });
    const line = h.at("syncline");
    if (/Waiting For Your OK/.test(line)) { h.$a("syncline").click(); await tick(30); h.$a("sp_go").click(); await tick(800); }
    note(`sync with an HA that has 8 tanks (phone had 1), free build: syncline "${line}" → now ${h.active()} active; msg: ${h.at("msg")}`);
    check("sync from HA stays within 5 active tanks", h.active() <= 5, `active=${h.active()}`);
    h.$a("back").click(); await tick(60);
    const s = await addTankUI(h, "After Sync");
    check("after the sync, Add Tank is refused (Pro box)", s === "prolimit", `screen=${s}`);
    h.w.close();
  }
  // ---------- 8. sample tanks: renamed samples kept by Clear Samples ----------
  {
    const h = await boot({}, { build: FREE });
    h.$("trysamples").click(); await tick(500);
    // rename the three samples (Edit Tank)
    const names = h.tanks().map((t) => t.name);
    let k = 0;
    for (const n of names) {
      openTank(h, n); await tick(60); h.$("editbtn").click(); await tick(60);
      set(h, "ed_name", `Mine ${++k}`); h.$("edsave").click(); await tick(300);
      if (h.$("close")) await closeModal(h);
    }
    const renamed = h.tanks().filter((t) => /^Mine /.test(t.name)).length;
    note(`renamed ${renamed} of 3 sample tanks; they still say sample:${h.tanks().map((t) => t.sample).join(",")}; counted ${h.card()._activeTankCount()}`);
    for (let i = 1; i <= 5; i++) await addTankUI(h, `Real ${i}`);
    const realAdded = h.tanks().filter((t) => /^Real /.test(t.name)).length;
    const cs = h.$("clearsamples"); cs.click(); await tick(700); h.$("clearsamples").click(); await tick(500);
    note(`after adding ${realAdded} real tanks and Clear Samples: ${h.active()} active (toast "${h.lastToast()}")`);
    check("samples: renamed samples + 5 real + Clear Samples stays within 5 active tanks", h.active() <= 5, `active=${h.active()} names=${h.tanks().filter((t) => !t.archived).map((t) => t.name).join(", ")}`);
    h.w.close();
  }
  // ---------- 9. a backup whose tanks are marked sample: they never count ----------
  {
    const h = await boot({}, { build: FREE });
    await pasteImport(h, backupText({ tanks: tanksN(12, "S", { sample: true }) }));
    h.$a("back").click(); await tick(60);
    const before = h.card()._activeTankCount();
    for (let i = 1; i <= 5; i++) await addTankUI(h, `R${i}`);
    const usable = h.tanks().filter((t) => !t.archived).length;
    note(`backup with 12 tanks marked "sample": counted ${before}; then 5 more added; usable tanks: ${usable}`);
    check("a backup's sample flag doesn't give extra free tanks", usable <= 8, `usable=${usable} counted=${h.card()._activeTankCount()}`);
    // can you log on such a "sample" tank? (yes: it is a full tank)
    openTank(h, "S12"); await tick(60);
    const wc = h.R().querySelector('[data-wc="50"]'); if (wc) wc.click(); await tick(200);
    note(`log on an imported "sample" tank: ${h.logs().some((l) => l.tankId === "s12") ? "works" : "refused"}`);
    h.w.close();
  }
  // ---------- 10. scripts that might make a tank (Ask/voice style fish_log to an unknown tank name) ----------
  {
    const h = await boot(filesWith({ tanks: tanksN(5) }), { build: FREE });
    const r = await h.card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { type: "added", tank: "Brand New Tank", what: "Neon", count: 5 } });
    check("fish_log to an unknown tank name never makes a tank", h.tanks().length === 5, `tanks=${h.tanks().length} result=${J(r && r.response)}`);
    // fish_tank_update add straight through the phone's hass (what the card calls): not gated below the card
    const r2 = await h.card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_tank_update", service_data: { add: true, tank: "Direct", changes: {} } });
    note(`script fish_tank_update add on the phone at 5 tanks: ${J(r2 && r2.response)} (the limit lives in the card only)`);
    h.w.close();
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", "..", "out", "z6-limit-notes.txt"), out.join("\n") + "\n");
  const bad = L.results.filter((r) => !r.ok);
  console.log(`\n${L.results.length - bad.length}/${L.results.length} passed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
