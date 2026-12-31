// test5993 (leaftend2, Dec 30 2026): a colony whose care card says calcium is "always in" (the guide's, for every species)
// has no calcium job unless Edit Bin sets one; a problem reads as words ("Mites Since Dec 20") on the colony's tile, the
// Colonies list, Today and its page, where the banner gives the Watch Out tip and has Problem Cleared.
const { app, check, done, tick } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  const L = a.w.IsopodLogic;
  const always = { care: { protein_calcium: "Medium protein; calcium (cuttlebone, limestone) always in." } };
  check(L.schedEvery(always, "calcium") === 0, "always in: no calcium job");
  check(L.schedEvery({ ...always, every: { calcium: 30 } }, "calcium") === 30, "Edit Bin's Calcium Every still sets one");
  check(L.schedEvery({ care: { protein_calcium: "Calcium weekly." } }, "calcium") === 30 && L.schedEvery({}, "calcium") === 30, "other care cards keep the 30-day default");
  check(L.schedEvery(always, "protein") === 14, "protein is unchanged");
  // a colony added from the guide: no calcium job, nothing calcium on Today
  for (let i = 0; i < 40 && !(a.w.ARC.ISOGUIDE && a.w.ARC.ISOGUIDE.ready); i++) { if (i === 0) { await a.click("#addbtn", 60); a.card._state.modal = null; a.card._render(); } await tick(50); }
  await a.click("#addbtn", 60); a.type("#newname", "Rubber Ducky"); a.type("#newcount", "12"); await a.click("#addgo", 300);
  const rd = a.bin("Rubber Ducky");
  check(rd && /always in/i.test((rd.d.care || {}).protein_calcium || "") && L.schedEvery(rd.d, "calcium") === 0, `Rubber Ducky from the guide: no calcium job (${L.schedEvery(rd.d || {}, "calcium")})`);
  check(!(a.card.dueSchedule(60).some((d) => d.items.some((x) => x.bin === "Rubber Ducky" && x.kind === "Calcium"))), "no Calcium due in the next 60 days");
  // the problem as words
  await a.tab("colonies");
  const tile = a.$$("[data-open]").find((x) => x.dataset.open === "Orange");
  check(tile && /Mites Since Dec 20/.test(tile.closest(".tile, .k-row, .iso-row, button").textContent), `the tile says it (${tile && tile.closest(".tile, .k-row, .iso-row, button").textContent.trim().slice(0, 120)})`);
  check(!/⚠️ Dec 20\b/.test(a.$(".iso-app").textContent), "no bare date");
  await a.tab("today");
  const chip = a.$('[data-qlog="Problem Cleared"][data-bin="Orange"]');
  check(chip && /Mites Since Dec 20/.test(chip.textContent), `Today's chip (${chip && chip.textContent.trim()})`);
  await a.open("Orange");
  const ban = a.$("#ov .probban");
  check(ban && /Mites Since Dec 20/.test(ban.textContent), `the page's banner names it (${ban && ban.textContent.trim().slice(0, 200)})`);
  check(ban && /For mold or mites: take out leftover food/.test(ban.textContent), "with what to do");
  const clr = a.$("#ov #probclr");
  check(clr && /Problem Cleared/.test(clr.textContent), "Problem Cleared on the page");
  await a.click(clr, 400);
  check(!String(a.bin("Orange").d.problem || "").trim() && !a.$("#ov .probban"), `cleared from the page (${a.toast()})`);
  check(/Problem Cleared/.test(a.toast()) && a.w.document.getElementById("toastact").textContent === "Undo", "a toast with Undo");
  // a guide Watch Out tip is shown when the colony has one
  const b = await app();
  const it = b.lists().tanks.find((x) => x.summary === "Orange"), d = JSON.parse(it.description);
  d.care = { watch_out: "May eat molting or weak isopods: keep the species on its own and well fed with protein." };
  await b.seed({ tanks: b.lists().tanks.map((x) => ({ uid: x.uid, summary: x.summary, status: x.status, description: x === it ? JSON.stringify(d) : x.description })) });
  await b.open("Orange");
  check(/Watch out: may eat molting or weak isopods/.test((b.$("#ov .probban") || {}).textContent || "") && /For mold or mites/.test(b.$("#ov .probban").textContent), "the guide's Watch Out tip, then what to do");
  done("test5993");
})().catch((e) => { console.error(e); process.exit(1); });
