// Z6 part 4: smaller probes around the free limit (wording, damaged records, double taps, Go To My Tanks, the tank popup).
// Run: REPO=<checkout> node z6-probes.js
const L = require("./lib.js");
const { boot, check, tick, J, P, tanksN, tankItem, item, filesWith, set, click, openTank, addTankUI, closeModal } = L;
const FREE = { number: 9, commit: "6c8ebce", date: "2026-12-19", store: "play", proForAll: false };
const notes = [];
const note = (s) => { notes.push(s); console.log("   " + s); };

(async () => {
  // planned tanks: the header says "4 tanks + 1 planned", the Pro box says "you have 5 active"
  {
    const h = await boot(filesWith({ tanks: tanksN(4).concat([tankItem("Someday", { planned: true })]) }), { build: FREE });
    const head = h.pageText().match(/\d+ tanks?[^.]*\./); const s = await addTankUI(h, "New");
    const box = h.modalText();
    note(`header: "${head && head[0]}"; Pro box: "${(box.match(/Siphon Free covers[^.]*\./) || [""])[0]}"`);
    check("planned tank: Pro box and header agree on what counts", !(/4 tanks \+ 1 planned/.test(head && head[0]) && /you have 5 active/.test(box)), "header counts the planned tank apart, the Pro box calls it active");
    // Go To My Tanks closes the box
    const g = h.$("gotanks"); if (g) g.click(); await tick(60);
    check("Pro box: Go To My Tanks closes it", !h.R().querySelector(".modal"), "");
    h.w.close();
  }
  // a damaged tank record (unreadable description) counts as an active tank
  {
    const bad = { uid: "ubad", summary: "Broken", status: "needs_action", description: "{not json" };
    const badArch = { uid: "ubad2", summary: "Broken Old", status: "completed", description: "{\"archived\": tru" };
    const h = await boot(filesWith({ tanks: tanksN(4).concat([bad, badArch]) }), { build: FREE });
    const n = h.card()._activeTankCount();
    note(`4 good tanks + 2 unreadable records (one was archived): counted ${n}; page says "${(h.pageText().match(/\d+ tanks?[^.]*\./) || [""])[0]}"`);
    const s = await addTankUI(h, "Fifth");
    check("damaged records don't use up free slots (4 good tanks: a 5th can be added)", s === "form" && h.tanks().some((t) => t.name === "Fifth"), `counted=${n} screen=${s} box="${h.modalText().slice(0, 120)}"`);
    await closeModal(h);
    // can the damaged one be archived to free the slot?
    try { openTank(h, "Broken"); await tick(60); h.$("archbtn").click(); await tick(700); h.$("archbtn").click(); await tick(250); note(`archive the damaged tank: toast "${h.lastToast()}"; counted now ${h.card()._activeTankCount()}`); } catch (e) { note(`archive the damaged tank: ${e.message}`); }
    h.w.close();
  }
  // double tap on Save at 4 tanks: one tank, not two past the limit
  {
    const h = await boot(filesWith({ tanks: tanksN(4) }), { build: FREE });
    click(h, "addtankbtn"); await tick(40); set(h, "ed_name", "Twice");
    h.$("edsave").click(); h.$("edsave").click(); await tick(300);
    check("double tap Save at 4 tanks: one tank added", h.tanks().filter((t) => t.name === "Twice").length === 1 && h.active() === 5, `active=${h.active()}`);
    // two different names saved back to back (form reopened at once): the second is refused
    const s = await addTankUI(h, "Sixth");
    check("then a 6th: Pro box", s === "prolimit", s);
    h.w.close();
  }
  // the tank popup in a free build: does it show money totals from past years?
  {
    const sk = (d) => Date.parse(`${d}T12:00:00Z`);
    const lg = (id, d, extra) => item(`${d} · ${id}`, { id, tankId: "a", date: d, sortKey: sk(d), ...extra });
    const h = await boot(filesWith({ tanks: [tankItem("Alpha", { id: "a" })], log: [lg("s24", "2024-05-02", { type: "sale", what: "Neon", count: 10, price: 111.11 }), lg("e25", "2025-03-04", { type: "expense", what: "Filter", price: 44.44, cat: "Equipment" })] }), { build: FREE });
    openTank(h, "Alpha"); await tick(60);
    const m = h.R().querySelector(".modal").cloneNode(true);
    // the Recent list shows each entry with its price by design; look at the rest
    [...m.querySelectorAll(".log, .loglist, ul, li")].forEach((x) => x.remove());
    const rest = m.textContent.replace(/\s+/g, " ");
    const hits = ["155.55", "66.67", "All Time"].filter((x) => rest.includes(x));
    note(`free tank popup (Recent removed): ${rest.slice(0, 300)}`);
    check("free tank popup: no all-time or past-year money total", hits.length === 0, J(hits));
    h.w.close();
  }
  // the dashboard (no pro_gate) never limits, whatever SiphonPro says
  {
    const { JSDOM } = require(require("path").join(L.REPO, "node_modules/jsdom"));
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.SiphonPro = { active: false };
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(L.read(f));
    const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card" });
    check("dashboard card: never limited (no pro_gate)", c._pro() === true && c._proYears() === true, "");
    w.close();
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", "..", "out", "z6-probes-notes.txt"), notes.join("\n") + "\n");
  const bad = L.results.filter((r) => !r.ok);
  console.log(`\n${L.results.length - bad.length}/${L.results.length} passed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
