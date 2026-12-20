// N1R: the General (no tank) entry editor inside the Search popup, and from-search Back for each kind of result.
const { boot, rec, lg, tick, J, P } = require("./harness");
const out = []; const say = (k, v) => out.push(`${k}: ${typeof v === "string" ? v : J(v)}`);
const errs = []; process.on("unhandledRejection", (e) => errs.push(String(e && e.message || e)));
(async () => {
  const tanks = [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", livestock: [{ name: "Neon Tetra", count: 6 }], plants2: [{ id: "p1", name: "Java Fern" }] })];
  const NASTY = `<b>gravel</b> "q" 'a' & </div><img src=x onerror=window.__p=1>`;
  const log = [
    lg("g1", null, "note", 30, { note: NASTY, summary: "Note: " + NASTY }), // old: 7th+ General entry
    ...[1, 2, 3, 4, 5, 6, 7].map((k) => lg(`gn${k}`, null, "note", k, { note: `newer general ${k}`, summary: `Note: newer general ${k}` })),
    lg("gs", null, "sale", 3, { what: "gravel shrimp", count: 10, price: 25, summary: "Sale gravel shrimp 10 $25" }),
    lg("ge", null, "expense", 3, { what: "gravel bag", price: 12, cat: "Supplies", summary: "Expense gravel bag $12" }),
    lg("t1", "ta", "note", 2, { note: "gravel vac in main", summary: "Main 40 note gravel vac in main" }),
  ];
  const h = await boot({ tanks, log });
  const st = () => ({ title: h.$("mtitle") ? h.$("mtitle").textContent : "(none)", q: h.$("sq") ? h.$("sq").value : null, editor: !!h.R.querySelector(".logedit"), sedit: !!h.$("sedit"), results: h.$("sres") ? h.$("sres").querySelectorAll("[data-sopen]").length : null });
  const pick = async (q, pred) => { const b = await h.search(q); const el = [...b.querySelectorAll("button")].find(pred); if (!el) throw new Error("no result for " + q); el.click(); await tick(); };
  // app.js goBack: presses the first of these with card._viaBack = true
  const back = async () => { const b = ["lecancel", "edcancel", "mvcancel", "close"].map((id) => h.$(id)).find(Boolean); if (!b) return "nothing to press"; const id = b.id; h.card._viaBack = true; try { b.click(); } finally { h.card._viaBack = false; } await tick(); return id; };
  const esc = async () => { const t = h.R.activeElement || h.$("ov"); if (!t) return; t.dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true })); await tick(); };
  const T = () => h.toasts.length; const since = (n) => h.toasts.slice(n).map((x) => x.message);
  // 1. open the old General note
  await pick("gravel", (el) => el.textContent.includes("onerror"));
  say("1 open General note", st());
  say("1 injected elements in popup (img/b)", h.$("ov").querySelectorAll("img,b:not(.offrow b)").length + " | window.__p=" + h.w.__p);
  say("1 le_note value equals raw note", h.$("le_note") && h.$("le_note").value === NASTY);
  say("1 editor fields", [...h.R.querySelectorAll(".logedit [id^=le_]")].map((e) => e.id));
  say("1 delete button anywhere in Search popup", h.$("ov").querySelectorAll("[data-del]").length);
  say("1 main page lists this entry (behind)", !!h.R.querySelector(`.grid ~ * [data-del="ul-g1"], [data-del="ul-g1"]`));
  // typing in the search box while the editor is open
  h.set("sq", "gravel shrimp"); await tick();
  say("1b typing in the box keeps the editor", st());
  // 1c. a fresh editor, nothing typed anywhere: Cancel
  { h.$("lecancel").click(); await tick(); await pick("gravel", (el) => el.textContent.includes("onerror")); const n0 = T(); h.$("lecancel").click(); await tick(); say("1c untouched editor, Cancel", { ...st(), toasts: since(n0) }); }
  // 1d. editor open, only the search box changed, then Esc (focus in the box)
  { await pick("gravel", (el) => el.textContent.includes("onerror")); h.set("sq", "gravel s"); h.$("sq").focus(); const n0 = T(); await esc(); say("1d only the query changed, Esc", { ...st(), toasts: since(n0) }); await esc(); say("1d ...Esc again", { ...st(), toasts: since(n0) });
    await pick("gravel", (el) => el.textContent.includes("onerror")); h.set("sq", "gravel"); h.set("sq", "gravel s"); const n1 = T(); await back(); say("1d only the query changed, app Back", { ...st(), toasts: since(n1) }); }
  await pick("gravel", (el) => el.textContent.includes("onerror")); h.set("sq", "gravel shrimp"); await tick();
  // 2. Cancel
  let n = T(); h.$("lecancel").click(); await tick();
  say("2 Cancel", { ...st(), toasts: since(n) });
  // 3. edit + Save
  await pick("gravel", (el) => el.textContent.includes("onerror"));
  n = T(); h.set("le_note", NASTY + " edited"); h.$("lesave").click(); await tick(120);
  say("3 Save", { ...st(), toasts: since(n) });
  say("3 stored note", P(h.st.lists.log.find((x) => x.uid === "ul-g1").description).note);
  say("3 results show the new text", h.$("sres") && h.$("sres").textContent.includes("edited"));
  // 4. empty note -> refused
  await pick("edited", (el) => el.textContent.includes("edited"));
  n = T(); h.set("le_note", ""); h.$("lesave").click(); await tick(120);
  say("4 empty note Save", { ...st(), toasts: since(n) });
  // 5. dirty, then Back (app) twice
  n = T(); h.set("le_note", "dirty change"); let b1 = await back(); const s1 = st(); let b2 = await back(); const s2 = st();
  say("5 dirty + Back, Back", { b1, s1, b2, s2, toasts: since(n), stored: P(h.st.lists.log.find((x) => x.uid === "ul-g1").description).note.slice(-6) });
  // 6. Esc twice from inside the editor
  await pick("edited", (el) => el.textContent.includes("edited"));
  h.$("le_note").focus(); n = T(); h.set("le_note", "esc change"); await esc(); const e1 = st(); await esc(); const e2 = st(); await esc(); const e3 = st();
  say("6 dirty + Esc x3 (focus in le_note)", { e1, e2, e3, toasts: since(n) });
  // 7. move it to a tank in the editor
  await pick("edited", (el) => el.textContent.includes("edited"));
  n = T(); const sel = h.$("le_tankId"); say("7 tank options", sel ? [...sel.options].map((o) => o.textContent) : "no tank select");
  if (sel) { sel.value = [...sel.options].find((o) => /Main/.test(o.textContent)).value; sel.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(); h.$("lesave") && h.$("lesave").click(); await tick(120); }
  say("7 after moving to Main 40", { ...st(), toasts: since(n), tankId: P(h.st.lists.log.find((x) => x.uid === "ul-g1").description).tankId });
  if (h.$("close")) { await back(); }
  // 8. a General sale and a General purchase: Money popup, Back twice
  for (const [lab, pred] of [["sale", (el) => el.textContent.includes("gravel shrimp") && el.dataset.sle], ["purchase", (el) => el.textContent.includes("gravel bag") && el.dataset.sle]]) {
    await pick("gravel", pred); const a = st(); const ba = await back(); const b = st(); const bb = await back(); const c = st();
    say(`8 General ${lab}: open / Back / Back`, { a, ba, b, bb, c });
    // save from Money
    await pick("gravel", pred); n = T(); h.set("le_note", `money note ${lab}`); h.$("lesave").click(); await tick(120);
    say(`8 General ${lab} Save in Money`, { ...st(), toasts: since(n) });
    while (h.$("ov")) await back();
  }
  // 9. each kind of result: Back twice (app order), and Esc twice
  const kinds = [["tank", "main", (el) => el.closest && el.textContent.trim().startsWith("Main 40") && !el.dataset.sle], ["livestock", "neon", (el) => el.textContent.includes("Neon Tetra")], ["plant", "fern", (el) => el.textContent.includes("Java Fern") && el.dataset.splant], ["tank log", "vac in main", (el) => !!el.dataset.sle]];
  for (const [k, q, pred] of kinds) {
    for (const how of ["back", "esc"]) {
      await pick(q, pred); const a = st(); a.plHist = h.card._state.plHist || null;
      const f = how === "back" ? back : esc; if (how === "esc" && h.$("le_note")) h.$("le_note").focus();
      await f(); const b = st(); await f(); const c = st(); await f(); const d = st();
      say(`9 ${k} ${how} x3`, { a, b, c, d });
      while (h.$("ov")) await back();
    }
  }
  // 10. dirty General editor, then tap another result
  await pick("newer general 3", (el) => !!el.dataset.sle); h.set("le_note", "typed but not saved"); n = T();
  h.set("sq", "neon"); await tick(); [...h.$("sres").querySelectorAll("button")].find((el) => el.textContent.includes("Neon Tetra")).click(); await tick();
  say("10 dirty General editor then tap a livestock result", { ...st(), toasts: since(n) });
  while (h.$("ov")) await back();
  say("errors", errs);
  console.log(out.join("\n"));
  require("fs").writeFileSync(__dirname + "/out/s14_general_editor.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); console.log(out.join("\n")); process.exit(1); });
