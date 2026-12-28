// D9 step 1, Leaflitter: the Pet Sitter Sheet's typed fields (contacts, notes, a colony's own note) with the D9 junk,
// saved, then the sheet's text, a backup round trip and a fresh boot read back. Also Added "Dec 7" (no year, the older
// shape the card's comment names) in Money and the colony age.
// Run: REPO=<checkout> node d9L-sitter.js   → out/d9L-sitter.txt
const { app, tick, show, filesOf } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const BASE = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40, updated: 1, v: 1 } }, { summary: "First Card", d: { id: "b9", added: "Dec 7", count: "about 40", starterPrice: 25, starterSize: 10 } }], log: [], supplies: [] };
(async () => {
  const a = await app({ files: filesOf(BASE) });
  const D = a.w.document, put = (id, v) => { const el = D.getElementById(id); el.value = v; el.dispatchEvent(new a.w.Event("input", { bubbles: true })); return el.value; };
  await a.w.IsoSitter.open(); await tick(150);
  const junk = { st_on: "🐛 Kim\nSmith", st_op: "abc-75g ½", st_bn: "   ", st_vp: "12/26", st_notes: "Mist 10\n20 times 🐛\n\nKey under the mat " + "x".repeat(2100) };
  const typed = Object.fromEntries(Object.entries(junk).map(([k, v]) => [k, put(k, v)]));
  const item = [...D.querySelectorAll("[id^=st_in_]")][0]; if (item) { item.value = "Feed ½ tsp\nfish food 🐟"; item.dispatchEvent(new a.w.Event("input", { bubbles: true })); }
  D.getElementById("stsave").click(); await tick(150);
  say(`Save → ${show(a.toast())} · boxes took ${show(Object.fromEntries(Object.entries(typed).map(([k, v]) => [k, v.length > 60 ? `${v.slice(0, 40)}… (${v.length} chars)` : v])))}`);
  const s = a.A.sitterLoad();
  say(`stored: owner ${show(s.owner)} backup ${show(s.backup)} vet ${show(s.vet)} notes ${show(String(s.notes).slice(0, 50))}… (${String(s.notes).length} chars, typed ${junk.st_notes.length}) · item notes ${show(s.itemNotes)}`);
  const txt = (D.getElementById("sttext") || {}).textContent || (D.querySelector(".stprev") || {}).textContent || "";
  say(`sheet text has the notes' line break: ${/Mist 10\s*\n?\s*20/.test(txt) ? "yes" : "?"} · NaN/undefined: ${/NaN|undefined/.test(txt) ? "YES" : "no"}`);
  if (D.getElementById("stclose")) D.getElementById("stclose").click(); await tick(60);
  const doc = a.A.backupDoc(); const r = a.A.readBackup(JSON.stringify(doc));
  say(`backup keeps the sitter: ${JSON.stringify(doc.sitter) === JSON.stringify(s) ? "yes" : `no: ${show(doc.sitter).slice(0, 200)}`} · readBackup ok ${r.ok}`);
  // Added "Dec 7" with no year
  const m = a.card._model(), sp = m.money.spends.filter((e) => e.entity === "First Card");
  say(`Added "Dec 7" (no year): starter culture in Money ${show(sp.map((e) => ({ date: e.date, price: e.price, summary: e.item.summary })))} · This Year Spent ${show(m.money && m.money.yearSpent)}`);
  await a.open("First Card"); const det = (a.$(".modal") || a.sr()).textContent.replace(/\s+/g, " ");
  say(`  popup: ${show((det.match(/Added[^A-Z]*[A-Za-z0-9 ,]*/) || [""])[0].slice(0, 40))} · colony age shown: ${/Colony Age|Old|Months|Weeks|Days/i.test(det) ? show((det.match(/[0-9]+ (Days?|Weeks?|Months?|Mo|Yr)[^·]*/) || [""])[0].slice(0, 30)) : "no"}`);
  await a.closeAll(); await a.tab("money");
  say(`  Money tab text: ${show(a.sr().textContent.replace(/\s+/g, " ").slice(0, 260))}`);
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "d9L-sitter.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
