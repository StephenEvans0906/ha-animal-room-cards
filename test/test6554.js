// test6554 (Duet campaign 4, E1 #3 and E5 #5, #11): a backup keeps One Reminder Per Colony (remind.each), and a restore puts
// it back (a backup made before it says nothing and the phone's is kept). Undo Last Import says plainly what sales and
// purchases logged on the imported colonies go with them, and its toast's Undo puts the colonies, their entries and Money
// back (and the deletion markers go). The importer at the free limit with no room says so, never "pick the 0".
const L = require("./e5leaf.js"), { tick, vis } = L;
const { check, done } = require("./iso-boot.js");
const lsOf = (a) => { const o = {}; for (let i = 0; i < a.w.localStorage.length; i++) { const k = a.w.localStorage.key(i); o[k] = a.w.localStorage.getItem(k); } return o; };
(async () => {
  // ---- E1 #3 ----
  const a = await L.boot({ now: "2026-12-20T10:00:00", ls: { "isopod/remind": "on", "isopod/remindAt": "19:30", "isopod/remEach": "1" } });
  await L.addColony(a, { name: "Dairy Cow", count: 40 });
  const doc = a.w.IsoApp.backupDoc();
  check(doc.remind && doc.remind.on === true && doc.remind.at === "19:30" && doc.remind.each === true, `the backup keeps remind.each (${JSON.stringify(doc.remind)})`);
  const restoreOn = async (txt, ls) => { const f = await L.boot({ now: "2026-12-20T09:00:00", ls }); await f.w.IsoApp.restore(txt); await tick(100); const go = f.w.document.getElementById("rgo"); if (go) { go.click(); await tick(800); } return f; };
  const f1 = await restoreOn(JSON.stringify(doc));
  check(f1.w.localStorage.getItem("isopod/remEach") === "1" && f1.w.localStorage.getItem("isopod/remindAt") === "19:30", "restored on a new phone: One Reminder Per Colony and 7:30 PM come back");
  const off = JSON.parse(JSON.stringify(doc)); off.remind.each = false;
  const f2 = await restoreOn(JSON.stringify(off), { "isopod/remEach": "1" });
  check(f2.w.localStorage.getItem("isopod/remEach") == null, "a backup with each off turns it off");
  const old = JSON.parse(JSON.stringify(doc)); delete old.remind.each;
  const f3 = await restoreOn(JSON.stringify(old), { "isopod/remEach": "1" });
  check(f3.w.localStorage.getItem("isopod/remEach") === "1", "a backup made before it keeps the phone's");
  check(a.w.IsoApp.readBackup(JSON.stringify(doc)).remind.each === true, "readBackup passes each on");
  // ---- E5 #5 ----
  let b = await L.boot({ now: "2027-01-04T19:00:00" });
  await L.addColony(b, { name: "Dairy Cow", count: 60 });
  const csv = "Name,Species,Count,Line\nRubber Ducky A,Cubaris sp.,30,A\nZebra B,Armadillidium maculatum,50,B\n";
  await b.w.IsoApp.importBytes("mine.csv", new TextEncoder().encode(csv)); await tick(150); b.w.document.getElementById("imgo").click(); await tick(1200);
  check(/Imported 2 Colonies/.test(b.toast()), `imported (${b.toast()})`);
  b = await L.boot({ files: b.files, ls: lsOf(b), now: "2027-01-08T19:00:00" });
  await L.saleForm(b, { bin: "Zebra B", qty: 10, price: 45, buyer: "Rae" });
  await L.saleForm(b, { bin: "Rubber Ducky A", qty: 5, price: 60, buyer: "Lee" });
  await L.saleForm(b, { bin: "Dairy Cow", qty: 5, price: 20, buyer: "Kim" });
  const M = b.w.ARC.MONEY, tot = () => { const mo = b.card()._model().money; return M.totals(mo.sales, mo.spends, { k: "all", a: "" }); };
  check(tot().in === 125, `Money: $125 In (${tot().in})`);
  b = await L.boot({ files: b.files, ls: lsOf(b), now: "2027-01-12T19:00:00" });
  await L.closeAll(b); await b.tab("more"); b.$('[data-app="undoimport"]').click(); await tick(150);
  const sh = b.sheet();
  check(/2 sales \(\$105(\.00)?\) logged on them go too, and Money loses them/.test(sh), `the sheet says the 2 sales ($105) go too (${sh.slice(0, 260)})`);
  const logN = b.lists().log.length, delN = b.lists().deleted.length;
  b.w.document.getElementById("unimgo").click(); await tick(500);
  check(/Import Undone: 2 Colonies Removed/.test(b.toast()) && /Undo/.test(b.w.document.getElementById("toastact").textContent), `the toast has Undo (${b.toast()})`);
  check(tot().in === 20 && !b.bins().some((x) => x.name === "Zebra B"), "the colonies and their sales are gone");
  b.w.document.getElementById("toastact").click(); await tick(600);
  check(/Put Back: 2 Colonies And Their Log/.test(b.toast()), `Undo puts them back (${b.toast()})`);
  check(tot().in === 125 && b.bins().some((x) => x.name === "Zebra B") && b.lists().log.length === logN, `Money $125 again, every entry back (${tot().in}, ${b.lists().log.length}/${logN})`);
  check(b.lists().deleted.length === delN, `the deletion markers are gone (${b.lists().deleted.length}/${delN})`);
  await L.closeAll(b); await b.tab("more");
  check(!!b.$('[data-app="undoimport"]'), "and Undo Last Import is offered again");
  // ---- E5 #11: the importer with no room ----
  const c = await L.boot({ now: "2027-01-04T19:00:00", pro: false });
  for (const n of ["Dairy Cow", "Zebra", "Rubber Ducky", "Panda King", "Magic Potion"]) await L.addColony(c, { name: n, count: 20 });
  await c.w.IsoApp.importBytes("more.csv", new TextEncoder().encode("Name,Count\nLemon Blue,20\nPowder Orange,20\n")); await tick(200);
  const ish = c.sheet();
  check(/There's No Room, So These 2 Go To Archived/.test(ish) && !/pick the 0/.test(ish) && !/0 Of 0 Free/.test(ish), `no room: said so (${(ish.match(/The Free Version[^.]*\./) || [""])[0]})`);
  const d = await L.boot({ now: "2027-01-04T19:00:00", pro: false });
  for (const n of ["Dairy Cow", "Zebra", "Rubber Ducky"]) await L.addColony(d, { name: n, count: 20 });
  await d.w.IsoApp.importBytes("more.csv", new TextEncoder().encode("Name,Count\nLemon Blue,20\nPowder Orange,20\nPanda King,20\n")); await tick(200);
  check(/pick the 2 to keep active/.test(d.sheet()) && /0 Of 2 Free|2 Of 2 Free/.test(d.sheet()), "with room for 2, the pick list as before");
  for (const x of [a, b, c, d]) check(!x.errs.length, `no script errors (${x.errs.slice(0, 2).join(" | ")})`);
  done("test6554");
})().catch((e) => { console.error(e); process.exit(1); });
