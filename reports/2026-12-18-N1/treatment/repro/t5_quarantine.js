// Quarantine Tank: switch on/off, rows before and after the switch, Move In, Move Out early / after the date,
// a row with count 0, a backdated Added, a row added in Edit Tank, Quarantine Days 0.
// Run: TZ=America/Phoenix node t5_quarantine.js   (BOOT=dash for the dashboard)
const H = require("./h.js");
const { check, J } = H;
const dash = process.env.BOOT === "dash";
const boot = dash ? H.bootDash : H.bootApp;
(async () => {
  if (dash) H.setNow(Date.UTC(2026, 11, 19, 19, 0)); else H.setNow(H.localMs("2026-12-19T12:00:00"));
  const T = dash ? "2026-12-19" : H.localToday();
  const h = await boot({
    tanks: [H.tk("qt", { livestock: [{ name: "Neon", count: 6 }, { name: "Otto", count: 2 }, { name: "Gone Guppy", count: 0 }, { name: "Edge", count: 3 }] }), H.tk("main", { livestock: [{ name: "Neon", count: 20 }, { name: "Cory", count: 5 }] })],
    log: [
      H.lg("qt", "added", H.addD(T, -40), { what: "Neon", count: 6 }),
      H.lg("qt", "added", H.addD(T, -30), { what: "Otto", count: 2 }),
      H.lg("qt", "added", H.addD(T, -3), { what: "Gone Guppy", count: 2 }), H.lg("qt", "loss", H.addD(T, -1), { what: "Gone Guppy", count: 2 }),
      H.lg("qt", "added", H.addD(T, -28), { what: "Edge", count: 3 }),
    ],
  });
  const modal = () => h.txt(h.modal());
  await h.open("Qt"); h.$("editbtn").click(); await H.tick();
  h.$("ed_quarantine").checked = true; h.$("edsave").click(); await H.tick(200);
  check("switch on toasts", h.last().startsWith("✅ Saved"), h.last());
  check("rows added before the switch: Neon (40 d) done, Otto (30 d) done, Edge exactly 28 d done", (modal().match(/✅ Quarantine Done/g) || []).length === 3, modal());
  check("count-0 row shows its clear date line", modal().includes(`Clear On ${H.pr(H.addD(T, 25))}`), modal());
  await h.close();
  check("tile: no badge when the only unfinished row has 0 animals", !h.txt(h.tile("Qt")).includes("🩺"), h.txt(h.tile("Qt")));
  // ---- Move In from Main: Neon goes into the QT's existing Neon row; that row restarts its quarantine ----
  await h.open("Main"); h.$("movebtn").click(); await H.tick();
  h.set("mv_dest", "qt", "change"); h.set("mv_what", "Neon", "change"); h.set("mv_count", "4");
  h.$("mvsave").click(); await H.tick(250);
  check("Move In toasts", h.last().startsWith("✅ Moved 4 Neon"), h.last());
  await h.close(); await h.open("Qt");
  check("Move In restarts Neon: Clear On today+28", modal().includes(`🩺 Clear On ${H.pr(H.addD(T, 28))}`), modal());
  await h.close();
  check("tile badge 28 days left", h.txt(h.tile("Qt")).includes("🩺 Quarantine: 28 Days Left"), h.txt(h.tile("Qt")));
  // ---- Move Out early asks; after the date doesn't ----
  await h.open("Qt"); h.$("movebtn").click(); await H.tick();
  h.set("mv_dest", "main", "change"); h.set("mv_what", "Neon", "change"); h.set("mv_count", "1");
  h.$("mvsave").click(); await H.tick(120);
  check("Move Out early asks", h.txt(h.$("mvqwarn")).includes("Quarantine Isn't Finished (28 Days Left). Move Anyway?") && h.last().startsWith("⚠️"), h.txt(h.$("mvqwarn")) + " | " + h.last());
  h.$("mvcancel").click(); await H.tick();
  h.$("movebtn") && h.$("movebtn").click(); await H.tick();
  if (h.$("mv_dest")) { h.set("mv_dest", "main", "change"); h.set("mv_what", "Edge", "change"); h.set("mv_count", "1"); h.$("mvsave").click(); await H.tick(250); }
  check("Edge (exactly 28 days) moves without asking", h.last().startsWith("✅ Moved 1 Edge"), h.last());
  // ---- a backdated Added (logged now, dated 50 days ago) doesn't move the clear date back ----
  await h.close(); await h.open("Qt");
  h.set("ev", "added", "change"); await H.tick();
  if (h.$("f_what_sel")) h.set("f_what_sel", "Otto", "change"); else h.set("f_what", "Otto");
  h.set("f_count", "1"); h.set("fdate", H.addD(T, -50));
  h.$("logbtn").click(); await H.tick(250);
  check("backdated Added logged", h.last().startsWith("✅"), h.last());
  const otto = (() => { const i = modal().indexOf("Otto"); return modal().slice(i, i + 80); })();
  check("Otto stays ✅ Quarantine Done after a backdated Added", otto.includes("✅ Quarantine Done"), otto);
  // a backdated Added dated 5 days ago restarts it from that date
  h.set("ev", "added", "change"); await H.tick();
  if (h.$("f_what_sel")) h.set("f_what_sel", "Otto", "change"); else h.set("f_what", "Otto");
  h.set("f_count", "1"); h.set("fdate", H.addD(T, -5));
  h.$("logbtn").click(); await H.tick(250);
  const otto2 = (() => { const i = modal().indexOf("Otto"); return modal().slice(i, i + 80); })();
  check("Added dated 5 days ago: Otto Clear On today+23", otto2.includes(`Clear On ${H.pr(H.addD(T, 23))}`), otto2);
  // ---- a row added after the switch in Edit Tank (the form logs a Count "Set in Edit Tank", not an Added) ----
  h.$("editbtn").click(); await H.tick();
  const addRow = h.R.querySelector('[data-addrow="ls"]');
  check("Edit Tank has an add-row control", !!addRow, addRow ? addRow.outerHTML.slice(0, 80) : [...h.R.querySelectorAll("#ov button")].map((b) => b.id || b.textContent).join("|"));
  if (addRow) {
    addRow.click(); await H.tick();
    const lastRow = [...h.R.querySelectorAll('#rows_ls .erow[data-row="ls"]')].pop();
    const nameIn = lastRow && lastRow.querySelector(".r-name"), cntIn = lastRow && lastRow.querySelector(".r-count");
    if (nameIn && cntIn) {
      nameIn.value = "Pleco"; nameIn.dispatchEvent(new h.w.Event("input", { bubbles: true }));
      cntIn.value = "2"; cntIn.dispatchEvent(new h.w.Event("input", { bubbles: true }));
      h.$("edsave").click(); await H.tick(300);
      check("Edit Tank new row saved", h.last().startsWith("✅ Saved"), h.last());
      const lg = h.logs().filter((x) => x.what === "Pleco").map((x) => `${x.type}:${x.note || ""}`);
      const pl = (() => { const m = modal(); const i = m.indexOf("Pleco"); return m.slice(i, i + 60); })();
      check("a row added after the switch (Edit Tank) shows its quarantine", /Clear On|Quarantine/.test(pl), `log: ${J(lg)} · row: ${pl}`);
      await h.close(); await h.open("Qt"); h.$("movebtn").click(); await H.tick();
      h.set("mv_dest", "main", "change"); h.set("mv_what", "Pleco", "change"); h.set("mv_count", "1");
      h.$("mvsave").click(); await H.tick(250);
      check("moving the just-added Pleco out of the QT asks first", h.last().startsWith("⚠️") && /Quarantine/.test(h.last()), h.last());
    } else check("found Edit Tank name/count inputs", false, String(lastRow && lastRow.outerHTML).slice(0, 300));
  }
  await h.close();
  // ---- switch off ----
  await h.open("Qt"); h.$("editbtn").click(); await H.tick();
  h.$("ed_quarantine").checked = false; h.$("edsave").click(); await H.tick(250);
  check("switch off toasts", h.last().startsWith("✅ Saved"), h.last());
  check("switched off: no lines, no badge", !modal().includes("Clear On") && !modal().includes("Quarantine Tank:"), modal());
  await h.close(); check("no tile badge when off", !h.txt(h.tile("Qt")).includes("🩺"));
  // ---- Quarantine Days 0 typed ----
  await h.open("Qt"); h.$("editbtn").click(); await H.tick();
  h.$("ed_quarantine").checked = true; h.set("ed_qDays", "0"); h.$("edsave").click(); await H.tick(250);
  check("Quarantine Days 0: refused or kept as typed (not silently 28)", h.last().startsWith("⚠️") || h.tankRec("Qt").qDays === 0, `${h.last()} · stored qDays ${h.tankRec("Qt").qDays}`);
  check("counts: Neon QT 6+4-0, Main Neon 16, Edge 2", (() => { const q = h.tankRec("Qt").livestock, m = h.tankRec("Main").livestock; return q.find((x) => x.name === "Neon").count === 10 && m.find((x) => x.name === "Neon").count === 16 && q.find((x) => x.name === "Edge").count === 2; })(), J(h.tankRec("Qt").livestock) + J(h.tankRec("Main").livestock));
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
