// Leaflitter selling (apps/isopod/src/isosell.js): the Buyer Book (Top Buyers tap through to a buyer's page with their
// history, a note and their waitlist), the Waitlist and its "⏳ 2 Waiting" chip on a colony page (beside Could Split Soon),
// Back / ✕ going back the way they came, and buyers.json: on the phone, in the backup file, restored and put back by Undo
// Restore, never synced (not in any todo list) and older backups (no buyers) keep the phone's.
const { boot, tick, check, done } = require("./iso-boot");
(async () => {
  const a = await boot();
  const C = a.card, s = C._state;
  for (const [sp, n] of [["Rubber Ducky #1", 60], ["Rubber Ducky #2", 45], ["Dairy Cow", 30]]) { const r = await C._script("isopod_add", { species: sp, count: String(n) }); check(r.ok, `added ${sp}`); }
  await C._script("isopod_log", { species: "Rubber Ducky #1", event: "Sold", quantity: "10", price: "60", buyer: "Sam Rivera", platform: "Facebook" });
  await C._script("isopod_log", { species: "Dairy Cow", event: "Sold", quantity: "10", price: "40", buyer: "sam rivera" });
  await C._script("isopod_log", { species: "Rubber Ducky #2", event: "Traded", quantity: "5", buyer: "Jo" });
  await tick(100);
  const tool = async (t) => { await a.click('[data-isotool="tools"]'); await a.click(`#isotoolov [data-isotool="${t}"]`); };
  await tool("sales");
  check(!!a.$("#isobuyersopen") && !!a.$("#isoavailopen"), "Sales Log has 📒 Buyer Book and 📣 Available List");
  const top = a.$$('#isotoolov [data-isobuyer]');
  check(top.length === 2 && /Sam Rivera/.test(top[0].textContent) && /\$100/.test(top[0].textContent), `Top Buyers are buttons, Sam first with $100 (${top.map((x) => x.textContent.replace(/\s+/g, " ")).join(" | ")})`);
  check(a.$$("#isotoolov [data-isosale]").length === 3, "every sale row is a button");
  await a.click(top[0]);
  check(s.isoTool === "buyer" && /Sam Rivera/.test(a.$("#isobuyert").textContent), "a Top Buyer opens their page");
  check(a.$$("#isotoolov [data-isosale]").length === 2, "their history: both sales (names matched loosely)");
  check(/2\s*Entries\s*20\s*Isopods\s*\$100/.test(a.$("#isotoolov .iso-stats").textContent), "their totals: 2 entries, 20 isopods, $100");
  // waitlist: Rubber Ducky, 10
  a.type("#bb_what", "rubber ducky"); a.type("#bb_n", "10"); await a.click("#bb_want", 200);
  check(/Sam Rivera Is Waiting For Rubber Ducky \(10\)/.test(a.toast()), `toast: ${a.toast()}`);
  check(/Rubber Ducky[\s\S]*10 Wanted/.test(a.$("#isotoolov").textContent), "the want shows on their page");
  a.type("#bb_n", "lots"); a.type("#bb_what", "Dairy Cow"); await a.click("#bb_want", 100);
  check(/Whole Number/.test(a.toast()), "How Many must be a number");
  a.type("#bb_n", ""); await a.click("#bb_want", 200);
  // a note
  a.type("#bb_note", "Pays fast. Ships to Ohio."); await a.click("#bb_notesave", 200);
  check(/Note Saved For Sam Rivera/.test(a.toast()), "note saved with a toast");
  const bk = () => JSON.parse(a.files["fishroom/buyers.json"] || "{}");
  check(bk().b && bk().b["sam rivera"] && bk().b["sam rivera"].note === "Pays fast. Ships to Ohio." && bk().b["sam rivera"].wants.length === 2, `buyers.json on the phone (${a.files["fishroom/buyers.json"]})`);
  check(!JSON.stringify(a.lists()).includes("Pays fast"), "the note isn't in any synced list");
  // Back goes to the Sales Log, then closes
  await a.back(); check(s.isoTool === "sales", "Back from a buyer goes to the Sales Log");
  check(/Waitlist[\s\S]*Sam Rivera[\s\S]*Waiting For Rubber Ducky/.test(a.$("#isotoolov").textContent), "the Sales Log shows the waitlist");
  await a.back(); check(!s.isoTool, "Back again closes it");

  // the colony chip: Rubber Ducky #1 and #2 (the line), not Dairy Cow (it's waited for too, by Sam)
  await a.tab("colonies");
  await a.click('[data-open="Rubber Ducky #2"]');
  check(/⏳ 1 Waiting/.test((a.$("#isowaitchip") || {}).textContent || "") && /Sam Rivera \(10\)/.test(a.$("#isowaitchip").textContent), "⏳ 1 Waiting on a bin of the line, with who");
  check(a.$("#isowaitchip").offsetParent !== undefined && a.$("#isowaitchip").tagName === "BUTTON", "the chip is a button");
  await a.click("#isowaitchip");
  check(s.isoTool === "buyers" && /Waiting For Rubber Ducky/.test(a.$("#isobuyerst").textContent) && !/Dairy Cow/.test(a.$("#isotoolov").textContent), "the chip opens that line's waitlist only");
  await a.click('#isotoolov [data-isobuyer="sam rivera"]');
  check(s.isoTool === "buyer", "and on to the buyer");
  await a.back(); check(s.isoTool === "buyers" && s.isoSellBin === "Rubber Ducky #2", "Back: the line's waitlist");
  await a.back(); check(!s.isoTool && s.open === "Rubber Ducky #2", "Back again: the colony page it came from");
  await a.click("#close");
  // a second buyer waiting: 2 Waiting
  await tool("sales"); await a.click("#isobuyersopen");
  check(/Buyer Book/.test(a.$("#isobuyerst").textContent) && /Jo/.test(a.$("#isotoolov").textContent), "Buyer Book lists everyone (Jo from a trade)");
  a.type("#bb_new", "  pat   lee "); a.type("#bb_newwant", "Rubber Ducky"); await a.click("#bb_add", 200);
  check(s.isoTool === "buyer" && /Pat Lee/.test(a.$("#isobuyert").textContent), `someone new is added and opened (${a.toast()})`);
  await a.click("[data-isosellx]"); check(s.isoTool === "buyers", "✕ goes back like Back");
  await a.click("[data-isosellx]"); check(s.isoTool === "sales", "✕ again: the Sales Log"); await a.click('#isotoolov [data-isotool=""]'); check(!s.isoTool, "and its ✕ closes");
  await a.click('[data-open="Rubber Ducky #1"]');
  check(/⏳ 2 Waiting/.test(a.$("#isowaitchip").textContent), "⏳ 2 Waiting with two buyers");
  await a.click("#close");
  // remove a want, with Undo
  await tool("sales"); await a.click('#isotoolov [data-isobuyer="pat lee"]');
  await a.click("[data-isowantx]", 200);
  check(/Removed Rubber Ducky From Pat Lee's Waitlist/.test(a.toast()) && !bk().b["pat lee"].wants.length, "Remove takes it off");
  a.w.document.getElementById("toastact").click(); await tick(200);
  check(bk().b["pat lee"].wants.length === 1, "Undo puts it back");
  await a.back(); await a.back();

  // backup: buyers in the file; restore replaces them; Undo Restore brings back the phone's
  const doc = a.w.IsoApp.backupDoc({ skipSamples: true });
  check(doc.buyers && doc.buyers.b["sam rivera"] && doc.buyers.b["pat lee"], "the backup file has the Buyer Book");
  const r = a.w.IsoApp.readBackup(JSON.stringify(doc));
  check(r.ok && r.buyers && r.buyers.b["sam rivera"].note === "Pays fast. Ships to Ohio.", "a backup's Buyer Book reads back");
  const old = JSON.parse(JSON.stringify(doc)); delete old.buyers;
  const r2 = a.w.IsoApp.readBackup(JSON.stringify(old));
  check(r2.ok && r2.buyers === null, "an older backup (no Buyer Book) still loads, with none");
  // restore a file with a different book, then Undo Restore
  const other = JSON.parse(JSON.stringify(doc)); other.buyers = { v: 1, b: { kim: { name: "Kim", wants: [{ id: "w1", what: "Dairy Cow", at: "2026-12-01" }] } } };
  await a.w.IsoApp.restore(JSON.stringify(other)); await tick(100);
  await a.w.document.getElementById("rgo")?.click?.(); await tick(800);
  check(bk().b.kim && !bk().b["sam rivera"], `restore replaces the Buyer Book (${a.files["fishroom/buyers.json"]})`);
  await a.w.IsoApp.action("undorestore"); await tick(800);
  check(bk().b["sam rivera"] && !bk().b.kim, `Undo Restore brings the phone's back (${a.toast()})`);
  // a damaged buyers.json is read as empty, and norm keeps only sane records
  const N = a.w.ARC.ISOSELL.norm;
  const n1 = N({ b: { x: { name: "X", wants: [{ what: "" }, { what: "A", n: -3 }, { what: "B", n: 5 }] }, y: { name: "Y" }, z: "bad" } });
  check(Object.keys(n1.b).join() === "x" && n1.b.x.wants.length === 2 && n1.b.x.wants[0].n === undefined && n1.b.x.wants[1].n === 5, "norm drops empty buyers and bad wants");
  done("test2220");
})().catch((e) => { console.error(e); process.exit(1); });
