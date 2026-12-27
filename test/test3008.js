// test3008 (Stephen, 26 Dec 2026: Mixed Bin (Cleanup Crew)) in the app: Add A Colony's "Mixed Bin (Cleanup Crew)" switch
// (hint "Any species can go in. Animals from here never go back into a pure bin."), a free name, no guide link; any
// Purchase or Split In goes in; a split out goes only to another Mixed bin or a new bin, made Mixed; the colony's Lineage row
// says Mixed; Edit Bin turns it on any time (Line and Generation go) and off only while one kind came in; Mixed bins are
// never on the Available List or the waitlist chip; a "Mixed …" name on a pure bin points at the switch.
const { boot, tick, check, done } = require("./iso-boot.js");
const { seed } = require("./test1350.js");
(async () => {
  const t = await boot({ freeColonies: 50 }), D = "2026-12-01";
  await seed(t, [["isopod_add", { species: "Dairy Cow", count: "100", guide: "laevis-dairy-cow" }, D], ["isopod_add", { species: "Kim", count: "30" }, D], ["isopod_add", { species: "Zebra", count: "40" }, D]]);
  const card = t.card, bin = (n) => t.bins().find((x) => x.name === n), cnt = (n) => String((bin(n) || { d: {} }).d.count);
  const close = async () => { if (t.$("#close")) await t.click("#close"); };
  const add = async (nm, mixed) => {
    await close(); await t.tab("colonies"); await t.click("#addbtn", 60);
    if (mixed) { const el = t.$("#newmixed"); el.checked = true; el.dispatchEvent(new t.w.Event("change", { bubbles: true })); await tick(30); }
    t.type("#newname", nm); await t.click("#addgo", 300); return t.toast();
  };
  // ---- Add ----
  let m = await add("Mixed Isopods", false);
  check(m === "⚠️ One Line Per Bin: Turn On Mixed Bin (Cleanup Crew) For A Mixed Bin" && !bin("Mixed Isopods"), `a pure bin can't be named Mixed Isopods, and the toast points at the switch (${m})`);
  await close(); await t.tab("colonies"); await t.click("#addbtn", 60);
  check(t.$("#newmixed") && /Mixed Bin \(Cleanup Crew\)/.test(t.$("#newmixed").parentElement.textContent) && /Any species can go in\. Animals from here never go back into a pure bin\./.test(t.$("#ov").textContent), "Add A Colony has the switch and its hint");
  const lbl = t.$("#newmixed").closest("label"); check(lbl && /min-height:48px/.test(lbl.getAttribute("style") || ""), "the switch is a 48px row");
  m = await add("Mixed Isopods", true);
  check(bin("Mixed Isopods") && bin("Mixed Isopods").d.mixed === true && !bin("Mixed Isopods").d.guide, `with the switch on it is added Mixed, no guide link (${m})`);
  // ---- going in ----
  const buy = async (into, what) => { await close(); const cfg = card._purchaseCfg(card._model().bins.filter((b) => !b._d.archived)); const ok = await cfg.onSubmit({ what, price: "10", cat: "Isopods", forVal: into, qty: 3, note: "", date: "2026-12-24", seller: "", platform: "" }); await tick(120); return { ok, toast: t.toast() }; };
  for (const w of ["Cubaris", "Rubber Ducky", "Orange Dairy Cow"]) { const r = await buy("Mixed Isopods", w); check(r.ok && /^✅ Logged/.test(r.toast), `Purchase of ${w} into the Mixed bin is logged (${r.toast})`); }
  const split = async (from, n, into, name) => { await close(); const b = card._model().bins.find((x) => x.summary === from); const ok = await card._split(b, n, into, name || "", "", ""); await tick(200); return { ok, toast: t.toast() }; };
  let s = await split("Dairy Cow", "5", "Mixed Isopods");
  check(s.ok && cnt("Dairy Cow") === "95", `a pure bin splits into the Mixed bin (${s.toast})`);
  // ---- coming out ----
  s = await split("Mixed Isopods", "2", "Kim");
  check(!s.ok && s.toast === "⚠️ Lines Stay Separate: Mixed Isopods Can't Go Into Kim" && cnt("Kim") === "30", `the Mixed bin can't split into a pure bin (${s.toast})`);
  check(/is a Mixed Bin, so its animals go only into another Mixed Bin or a new one\./.test(card._lineCheck("Mixed Isopods", "Zebra").why || ""), "and the why says so");
  s = await split("Mixed Isopods", "2", "\u0001new", "Mutt Bin");
  check(s.ok && bin("Mutt Bin") && bin("Mutt Bin").d.mixed === true && bin("Mutt Bin").d.parent === "Mixed Isopods", `a new bin from it starts out Mixed (${s.toast})`);
  s = await split("Mutt Bin", "1", "Mixed Isopods"); check(s.ok, `Mixed into Mixed is fine (${s.toast})`);
  const row = card._lineRow(card._model().bins.find((x) => x.summary === "Mutt Bin"));
  check(row.length && row[0][0] === "Lineage" && /^Mixed · Split From Mixed Isopods$/.test(row[0][1]), `Lineage shows Mixed (${JSON.stringify(row)})`);
  // ---- Edit Bin ----
  const edit = async (name, on, line) => {
    await close(); await t.tab("colonies"); await t.click(`[data-open="${name}"]`, 80);
    const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80);
    if (line != null) t.type("#ed_line", line);
    if (on != null) { const el = t.$("#ed_mixed"); el.checked = on; el.dispatchEvent(new t.w.Event("change", { bubbles: true })); await tick(60); }
    await t.click("#edsave", 250); return t.toast();
  };
  m = await edit("Mixed Isopods", false);
  check(/^⚠️ Mixed Bin Stays On: Mixed Isopods took in more than one kind \(/.test(m) && bin("Mixed Isopods").d.mixed === true, `it can't be turned off with several kinds in it (${m})`);
  m = await edit("Kim", null, "Line A"); check(bin("Kim").d.line === "Line A", `Kim gets Line A (${m})`);
  m = await edit("Kim", true);
  check(bin("Kim").d.mixed === true && !("line" in bin("Kim").d) && /Mixed Bin On/.test(m), `turned on any time: its Line goes (${m})`);
  m = await edit("Kim", false);
  check(!bin("Kim").d.mixed && /Mixed Bin Off/.test(m), `with nothing come in yet, it can be turned off again (${m})`);
  // ---- selling ----
  const L = t.w.ARC.ISOSELL;
  const names = L.lines(card, card._model()).map((x) => x.line);
  check(!names.some((n) => /Mixed Isopods|Mutt Bin/.test(n)) && names.includes("Dairy Cow"), `Mixed bins are never on the Available List (${names.join(", ")})`);
  check(L.chipHtml(card, card._model().bins.find((x) => x.summary === "Mixed Isopods")) === "", "and get no waitlist chip");
  done("test3008");
})().catch((e) => { console.log("FAIL", e && e.stack); process.exit(1); });
