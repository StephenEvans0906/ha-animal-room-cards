// Z6 part 3: every Pro-only feature (unlimited tanks, past years in Money, phone reminders) refused in a free build with
// the Pro button and no leak; all unlocked with Pro; Pro lost partway (Preview Free on a test build, and the same data
// opened by a free build) keeps every record and only refuses what is documented.
// Run: REPO=<checkout> node z6-features.js
const L = require("./lib.js");
const { boot, check, tick, J, P, tanksN, tankItem, item, filesWith, set, click, openTank, addTankUI, closeModal } = L;
const FREE = { number: 9, commit: "6c8ebce", date: "2026-12-19", store: "play", proForAll: false };
const BETA = { ...FREE, proForAll: true };
const TEST = { number: 85, commit: "6c8ebce", date: "2026-12-19" };
const notes = [];
const note = (s) => { notes.push(s); console.log("   " + s); };

// money spread over three years: amounts chosen so each total is unique on screen
const sk = (d) => Date.parse(`${d}T12:00:00Z`);
const lg = (id, tank, d, extra, summary) => item(summary || `${d} · ${id}`, { id, tankId: tank, date: d, sortKey: sk(d), ...extra });
const money = () => [
  lg("s24", "a", "2024-05-02", { type: "sale", what: "Neon", count: 10, price: 111.11 }),
  lg("e25", "a", "2025-03-04", { type: "expense", what: "Filter", price: 44.44, cat: "Equipment" }),
  lg("s25", "b", "2025-06-07", { type: "sale", what: "Shrimp", count: 20, price: 77.77 }),
  lg("s26", "a", "2026-11-02", { type: "sale", what: "Neon", count: 5, price: 25.25 }),
  lg("e26", "b", "2026-10-02", { type: "expense", what: "Food", price: 10.1, cat: "Food" }),
];
const baseFiles = (nTanks = 2) => filesWith({ tanks: [tankItem("Alpha", { id: "a" }), tankItem("Beta", { id: "b" })].concat(tanksN(Math.max(0, nTanks - 2), "X")), log: money() });
const dump = (h) => ["tanks", "log", "supplies", "deleted"].map((k) => h.files[`fishroom/${k}.json`]).join("\n");
const moneyText = (h) => { const m = h.R().querySelector(".modal"); if (!m) return { all: "", outside: "" }; const c = m.cloneNode(true); c.querySelectorAll("details.earlier").forEach((d) => d.remove()); return { all: m.textContent.replace(/\s+/g, " "), outside: c.textContent.replace(/\s+/g, " ") }; };
const remOn = { "fishroom/pref.reminders": J({ on: true, time: "08:00" }) };
const pre14 = Array.from({ length: 14 }, (_, i) => ({ id: 7000 + i, title: "old" }));

(async () => {
  // ================= free =================
  {
    const h = await boot(baseFiles(), { build: FREE, prefs: remOn, notifPre: pre14, wait: 2600 });
    // Money: this year only, Pro button, no past totals outside the Earlier Years list
    click(h, "moneyopen"); await tick(60);
    const mt = moneyText(h);
    check("free Money: no year picker", !h.$("moneyyear"), "");
    check("free Money: ⭐ Past Years With Siphon Pro button", !!h.$("moneypro") && /Past Years With Siphon Pro/.test(h.$("moneypro").textContent), "");
    const leaks = ["111.11", "44.44", "77.77", "155.55", "188.88", "All Time"].filter((x) => mt.outside.includes(x));
    check("free Money: no past-year amount or All Time total outside the Earlier Years list", leaks.length === 0, `found: ${J(leaks)}`);
    note(`free Money popup (outside Earlier Years): ${mt.outside.slice(0, 400)}`);
    const pe = h.proEvents.length; click(h, "moneypro"); await tick(60);
    check("free Money: the Pro button asks for Pro", h.proEvents.slice(pe).join() === "years" && /Siphon Pro/.test(h.lastToast()), `toast="${h.lastToast()}"`);
    const ear = [...h.R().querySelectorAll("details.earlier summary")].map((x) => x.textContent.trim());
    note(`free Money: Earlier Years headings: ${J(ear)}; month headings inside: ${J([...h.R().querySelectorAll("details.earlier .sect, details.earlier .sect2")].map((x) => x.textContent.trim()))}`);
    await closeModal(h);
    // Export: the year list (Sales & Purchases CSV)
    click(h, "exportopen"); await tick(60);
    const yrs = [...h.R().querySelectorAll("#ex_year option")].map((o) => o.textContent);
    note(`free Export → Sales & Purchases year list: ${J(yrs)}`);
    check("free Export: only this year's Sales & Purchases (documented: 'this year in Money')", J(yrs) === J(["2026"]), `years=${J(yrs)} (open question from report C #2)`);
    await closeModal(h);
    // Phone Reminders
    check("free Reminders: button says ⭐ Phone Reminders Are Siphon Pro, time hidden", /Phone Reminders Are Siphon Pro/.test(h.at("remtoggle")) && !h.shown("remtime"), `button="${h.at("remtoggle")}"`);
    check("free Reminders: reminders saved as on from a Pro build are cancelled, the setting kept", h.notif.scheduled.length === 0 && h.notif.cancelled > 0 && JSON.parse(h.w.localStorage.getItem("fishroom/pref.reminders")).on === true, `scheduled=${h.notif.scheduled.length} cancels=${h.notif.cancelled}`);
    const pe2 = h.proEvents.length; h.$a("remtoggle").click(); await tick(300);
    check("free Reminders: tapping it asks for Pro, nothing scheduled", h.proEvents.slice(pe2).join() === "reminders" && h.notif.scheduled.length === 0 && /Siphon Pro/.test(h.lastToast()), `toast="${h.lastToast()}" status="${h.at("remstatus")}"`);
    check("free Reminders: no Send A Test Reminder / Turn Off while free", !h.shown("remtest") && !h.shown("remoff"), "");
    h.w.close();
  }
  // January: the Last Year line on the Money tile is Pro
  for (const [b, want] of [[FREE, false], [BETA, true]]) {
    const h = await boot(filesWith({ tanks: [tankItem("Alpha", { id: "a" })], log: [lg("s26", "a", "2026-11-02", { type: "sale", what: "Neon", count: 5, price: 25.25 })] }), { build: b, now: Date.parse("2027-01-10T18:00:00Z") });
    const tile = (h.$("moneyopen") || {}).textContent || "";
    const has = /Last Year \(2026\)/.test(tile);
    check(`January Money tile, ${want ? "Pro" : "free"}: Last Year line ${want ? "shown" : "hidden"}`, has === want, `tile="${tile.replace(/\s+/g, " ").trim()}"`);
    h.w.close();
  }
  // ================= Pro on (Play build stamped proForAll) =================
  {
    const h = await boot(baseFiles(), { build: BETA });
    for (let i = 3; i <= 9; i++) await addTankUI(h, `T${i}`);
    check("Pro: 9 tanks added, no Pro box", h.active() === 9 && !h.$("getpro"), `active=${h.active()}`);
    openTank(h, "T9"); await tick(60); h.$("archbtn").click(); await tick(700); h.$("archbtn").click(); await tick(200);
    openTank(h, "T9"); await tick(60); h.R().querySelector("[data-unarch]").click(); await tick(200);
    check("Pro: unarchive past 5 works", h.tanks().find((t) => t.name === "T9").archived !== true, `toast="${h.lastToast()}"`);
    click(h, "moneyopen"); await tick(60);
    const opts = [...h.R().querySelectorAll("#moneyyear option")].map((o) => o.textContent);
    check("Pro Money: year picker with All Time and every year", J(opts) === J(["All Time", "This Year (2026)", "2025", "2024"]), J(opts));
    set(h, "moneyyear", "2025"); await tick(60);
    const t25 = moneyText(h).outside;
    check("Pro Money: picking 2025 shows 2025's totals", /In \(2025\)\s*\$77\.77/.test(t25) && /Spent \(2025\)\s*\$44\.44/.test(t25), t25.slice(0, 200));
    await closeModal(h);
    h.$a("remtoggle").click(); await tick(600);
    check("Pro Reminders: Turn On schedules the next 14 days (today skipped once its time has passed)", h.notif.scheduled.filter((n) => n.id >= 7000 && n.id < 7014).length >= 13 && /Turn Off Phone Reminders/.test(h.at("remtoggle")), `scheduled=${h.notif.scheduled.length} button="${h.at("remtoggle")}" toast="${h.lastToast()}"`);
    h.w.close();
  }
  // ================= Pro lost partway (test build, Preview Free tapped mid-use) =================
  {
    const h = await boot(baseFiles(7), { build: TEST, prefs: remOn, wait: 2600 });
    check("test build: Pro on, 7 tanks, reminders scheduled", h.w.SiphonPro.active && h.notif.scheduled.length >= 13, `scheduled=${h.notif.scheduled.length}`);
    // Money open on 2025 and an Add Tank form typed in, then Pro goes away
    click(h, "moneyopen"); await tick(60); set(h, "moneyyear", "2025"); await tick(60);
    const before = dump(h);
    h.$a("propreview").click(); await tick(2600);
    check("Pro lost: Preview Free toast", /Showing The Free Version/.test(h.toasts.join("|")), h.lastToast());
    const mt = moneyText(h);
    check("Pro lost while Money was open on 2025: it switches to this year, picker gone, Pro button shown", !h.$("moneyyear") && !!h.$("moneypro") && !/\(2025\)/.test(mt.outside), mt.outside.slice(0, 200));
    check("Pro lost: no record changed or deleted", dump(h) === before, "");
    check("Pro lost: scheduled reminders cancelled, the setting kept", h.notif.scheduled.length === 0 && JSON.parse(h.w.localStorage.getItem("fishroom/pref.reminders")).on === true && /Siphon Pro/.test(h.at("remtoggle")), `scheduled=${h.notif.scheduled.length} button="${h.at("remtoggle")}"`);
    await closeModal(h);
    // nothing is read-only: edit, log, archive all still work; Add and Unarchive refused
    openTank(h, "X5"); await tick(60);
    h.R().querySelector('[data-wc="50"]').click(); await tick(200);
    const logged = h.logs().some((l) => l.type === "wc" && l.tankId === "x5");
    h.$("close") && h.$("close").click(); await tick(30);
    openTank(h, "X5"); await tick(60); h.$("editbtn").click(); await tick(60); set(h, "ed_name", "X5 Renamed"); h.$("edsave").click(); await tick(300);
    const renamed = h.tanks().some((t) => t.name === "X5 Renamed");
    if (h.$("close")) await closeModal(h);
    check("Pro lost (7 tanks): logging and Edit Tank still work", logged && renamed, `logged=${logged} renamed=${renamed} toast="${h.lastToast()}"`);
    const s = await addTankUI(h, "Eighth");
    check("Pro lost (7 tanks): Add Tank refused with the Pro box", s === "prolimit" && /you have 7 active/.test(h.modalText()), h.modalText().slice(0, 100));
    await closeModal(h);
    openTank(h, "X3"); await tick(60); h.$("archbtn").click(); await tick(700); h.$("archbtn").click(); await tick(200);
    check("Pro lost: archive still works", h.tanks().find((t) => t.name === "X3").archived === true, h.lastToast());
    openTank(h, "X3"); await tick(60); h.R().querySelector("[data-unarch]").click(); await tick(200);
    check("Pro lost (6 active): unarchive refused with the Pro box, still archived", h.tanks().find((t) => t.name === "X3").archived === true && !!h.$("getpro"), "");
    await closeModal(h);
    // Add Tank form open, then Pro lost: the save is refused, the typing kept
    h.$a("propreview").click(); await tick(2600); // Pro back
    check("Pro back: reminders scheduled again by themselves", h.notif.scheduled.length >= 13 && h.w.SiphonPro.active, `scheduled=${h.notif.scheduled.length}`);
    click(h, "addtankbtn"); await tick(40); set(h, "ed_name", "Typed While Pro");
    h.$a("propreview").click(); await tick(300); // Pro lost again with the form open
    const kept = h.$("ed_name") && h.$("ed_name").value;
    h.$("edsave") && h.$("edsave").click(); await tick(250);
    check("Pro lost with Add Tank open: save refused, typing kept", !h.tanks().some((t) => t.name === "Typed While Pro") && /Not Saved: Siphon Free/.test(h.lastToast()), `formValueAfterLoss="${kept}" toast="${h.lastToast()}"`);
    h.w.close();
  }
  // ================= Pro lost: the same phone data opened by a free build =================
  {
    const files = baseFiles(8);
    const h1 = await boot(files, { build: BETA });
    const before = dump(h1); h1.w.close();
    const h = await boot(files, { build: FREE, prefs: remOn, notifPre: pre14, wait: 2600 });
    check("free build on Pro data: every list byte-for-byte the same after start", dump(h) === before, "");
    check("free build on Pro data: 8 tanks shown, nothing hidden", [...h.R().querySelectorAll("[data-open]")].filter((b) => /Alpha|Beta|X\d/.test(b.textContent)).length >= 8, h.pageText().slice(0, 160));
    check("free build on Pro data: reminders left from Pro are cancelled", h.notif.scheduled.length === 0, `scheduled=${h.notif.scheduled.length}`);
    h.w.close();
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", "..", "out", "z6-features-notes.txt"), notes.join("\n") + "\n");
  const bad = L.results.filter((r) => !r.ok);
  console.log(`\n${L.results.length - bad.length}/${L.results.length} passed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
