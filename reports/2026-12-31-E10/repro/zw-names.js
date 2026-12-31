// E10 (all three apps): names made of, or ending in, zero-width characters (U+200B, U+200C, U+200D, U+FEFF), as text
// copied from a web page or a chat brings them. Does each app take an invisible name, and a second "Mango" that only
// differs by a zero-width space (two records that look the same; the apps match entries by name)?
// Through each app's own add path: Siphon fish_tank_update (Add Tank and the voice script share it) and the Add Tank form,
// Corkbark's Add An Animal form, Leaflitter's isopod_add (Add Species uses it) and Import From A Spreadsheet.
// REPO=<checkout> node zw-names.js
const fs = require("fs"), path = require("path");
const S = require("./sip-boot.js");
const C = require("./cork-lib.js");
const Lf = require("./leaf-boot.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const show = (s) => JSON.stringify(s).replace(/\\u200[bcd]|\\ufeff/gi, (m) => `<${m.slice(2).toUpperCase()}>`);
(async () => {
  const ZW = ["\u200B", "\u200C\u200D", "\uFEFF"];
  // Siphon
  S.setNow("2026-12-31T10:00:00");
  const h = await S.boot({ build: { number: 1, commit: "9be7746", date: "2026-12-31" }, forcePro: true });
  for (const nm of ["Reef", "Reef\u200B", "\u200B", "\u200C\u200D\uFEFF", "Re\u200Bef"]) { const r = await h.send("fish_tank_update", { add: true, tank: nm, changes: { group: "Fish" } }); say(`Siphon fish_tank_update add ${show(nm)}: ${r && r.ok !== false ? "added" : "refused: " + (r && (r.error || r.message))}`); }
  await h.tick(100);
  say(`Siphon tanks now: ${h.recs("tanks").map((t) => show(t.summary)).join(", ")}`);
  // Corkbark: the Add An Animal form
  const T = await C.boot({ now: Date.parse("2026-12-31T10:00:00") }); T.R.db.settings.pro = true;
  for (const nm of ["Mango", "Mango\u200B", "\u200B\u200C", "\uFEFF\u200D", "Ma\u200Bngo"]) { await T.addAnimal(nm); say(`Corkbark Add An Animal ${show(nm)}: "${T.toast()}"${C.sherr(T) ? " · error " + C.sherr(T) : ""}`); await C.act(T, "close"); }
  say(`Corkbark animals now: ${T.R.db.lists.animals.map((t) => show(t.summary)).join(", ")}`);
  // Leaflitter: isopod_add (Add Species) and the importer
  const a = await Lf.boot({ now: "2026-12-31T10:00:00" });
  for (const nm of ["Dairy Cow", "Dairy Cow\u200B", "\u200B\u200C", "Dairy\u200B Cow"]) { const r = await a.w.IsoScripts.runScript(a.w.IsoApp.store, "isopod_add", { species: nm }); say(`Leaflitter isopod_add ${show(nm)}: ${r.ok ? "added" : "refused: " + r.error}`); }
  a.w.IsoApp.local.notify(); await Lf.tick(80);
  say(`Leaflitter bins now: ${a.bins().map((b) => show(b.name)).join(", ")}`);
  // what the screen shows: two rows that read the same
  await a.tab("colonies"); const txt = a.sr().textContent;
  say(`Leaflitter Colonies screen shows "Dairy Cow" ${(txt.match(/Dairy Cow/g) || []).length} times`);
  // a Sold logged by name goes to which bin?
  const r = await a.w.IsoScripts.runScript(a.w.IsoApp.store, "isopod_log", { species: "Dairy Cow", event: "Sold", quantity: "2", price: "10" });
  say(`Leaflitter isopod_log Sold to "Dairy Cow": ${r.ok ? r.summary || "ok" : r.error}`);
  fs.writeFileSync(path.join(__dirname, "../out/zw-names.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
