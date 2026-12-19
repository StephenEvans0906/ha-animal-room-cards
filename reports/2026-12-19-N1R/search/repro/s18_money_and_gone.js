// N1R: (a) a General sale/purchase opened from Search draws Money with every sale and purchase (moneySaleN/moneyBuyN 9999);
// (b) the General entry being edited in Search is deleted elsewhere (another device / sync) while its editor is open.
const { boot, rec, lg, tick, J } = require("./harness");
const out = []; const say = (k, v) => out.push(`${k}: ${typeof v === "string" ? v : J(v)}`);
(async () => {
  for (const N of [300, 3000]) {
    const tanks = [rec("Main", { id: "ta", name: "Main", group: "Fish", livestock: [] })];
    const log = []; for (let j = 0; j < N; j++) log.push(lg(`s${j}`, null, j % 2 ? "sale" : "expense", Math.floor(j / 4) + 1, { what: `item q${j}q`, price: 5, count: 1, cat: j % 2 ? undefined : "Supplies", ms: j }));
    const h = await boot({ tanks, log });
    let t0 = Date.now(); h.$("searchbtn").click(); await tick();
    await h.search(`q${N - 2}q`); const el = h.$("sres").querySelector("[data-sle]");
    t0 = Date.now(); el.click(); const ms = Date.now() - t0;
    const kb = Math.round(h.$("ov").innerHTML.length / 1024), lines = h.$("ov").querySelectorAll(".logline").length;
    t0 = Date.now(); h.$("lecancel").click(); const cancelMs = Date.now() - t0;
    h.$("close").click(); await tick(); h.$("close") && h.$("close").click(); await tick();
    // normal Money open for comparison
    const mb = [...h.R.querySelectorAll("button")].find((b) => /money|spent/i.test((b.id || "") + b.textContent));
    let normal = null, normalKb = null; if (mb) { t0 = Date.now(); mb.click(); normal = Date.now() - t0; normalKb = Math.round(h.$("ov").innerHTML.length / 1024); }
    say(`a General sales+purchases=${N}`, { openFromSearchMs: ms, popupKB: kb, loglines: lines, cancelEditorMs: cancelMs, normalMoneyOpenMs: normal, normalMoneyKB: normalKb });
    h.card.remove();
  }
  {
    const h = await boot({ tanks: [rec("Main", { id: "ta", name: "Main", group: "Fish", livestock: [] })], log: [lg("g1", null, "note", 2, { note: "old general zz", summary: "Note: old general zz" })] });
    await h.search("zz"); h.$("sres").querySelector("[data-sle]").click(); await tick();
    const a = { editor: !!h.R.querySelector(".logedit") };
    await h.local.hass.callService("todo", "remove_item", { entity_id: "todo.fish_log", item: ["ul-g1"] }); await tick(120);
    const b = { editor: !!h.R.querySelector(".logedit"), sedit: !!h.$("sedit"), editLog: h.card._state.editLog, results: h.$("sres") && h.$("sres").textContent.trim().slice(0, 40) };
    const n = h.toasts.length;
    const press = async () => { for (const id of ["lecancel", "edcancel", "mvcancel", "close"]) { const x = h.$(id); if (x) { h.card._viaBack = true; try { x.click(); } finally { h.card._viaBack = false; } await tick(); return id; } } return "none"; };
    const p1 = await press(); const c = { open: !!h.$("ov"), title: h.$("mtitle") && h.$("mtitle").textContent };
    const p2 = await press(); const d = { open: !!h.$("ov"), title: h.$("mtitle") && h.$("mtitle").textContent };
    const p3 = await press(); const e = { open: !!h.$("ov") };
    say("b General entry deleted elsewhere while its editor is open in Search", { a, b, back1: [p1, c], back2: [p2, d], back3: [p3, e], toasts: h.toasts.slice(n).map((x) => x.message) });
  }
  console.log(out.join("\n"));
  require("fs").writeFileSync(__dirname + "/out/s18_money_and_gone.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); console.log(out.join("\n")); process.exit(1); });
