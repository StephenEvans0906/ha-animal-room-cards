// E13: the settings files written straight over the old copy (no spare): Leaflitter's Buyer Book (buyers.json), Pet Sitter
// Sheet details (sitter.json) and room readings (room.json); Siphon's Maintenance Days (maintdays.json) and Pet Sitter settings
// (sitter.json). A write that is cut off (the app killed, or Android emptying the file when the phone is full) leaves the file
// unreadable: what happens at the next start, and after the next save to it.
//   REPO=<checkout> node side-files.js
const fs = require("fs"), path = require("path");
const L = require("./leaf-lib");
const S = require("./sip-boot");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  // ---- Leaflitter: a Buyer Book with 3 buyers and a waitlist, then the next Buyer Book save is cut off
  {
    const p = {}; const a = await L.boot(p);
    await a.w.IsoApp.buyersSave({ v: 1, b: { sam: { name: "Sam", note: "Pays fast", wants: [{ what: "Dairy Cow", n: 10 }] }, kit: { name: "Kit", note: "Local pickup" }, lee: { name: "Lee", wants: [{ what: "Rubber Ducky", n: 5 }] } } });
    await a.w.IsoApp.sitterSave({ name: "Robin", phone: "555-0100", notes: "Mist the Dairy Cows daily" });
    await a.close();
    const keep = { ...p.files };
    say(`Leaflitter: Buyer Book ${Object.keys(JSON.parse(keep["fishroom/buyers.json"]).b).length} buyers · sitter.json ${keep["fishroom/sitter.json"].length} chars`);
    for (const f of ["buyers.json", "sitter.json"]) {
      const files = { ...keep }; files[`fishroom/${f}`] = ""; // emptied (Android truncates a file it opens for writing; the write then failed)
      const b = await L.boot({ files, ls: { ...p.ls } }); await L.tick(200);
      const bb = Object.keys((b.w.IsoApp.buyersLoad() || {}).b || {}).length, st = JSON.stringify(b.w.IsoApp.sitterLoad() || {});
      const probs = b.w.IsoApp.store.problems.join("; ");
      say(`  ${f} emptied → start says "${b.toast()}" · problems "${probs}" · Buyer Book ${bb} buyers · sitter ${st.length > 60 ? st.slice(0, 60) + "…" : st}`);
      const files2 = { ...keep }; files2[`fishroom/${f}`] = keep[`fishroom/${f}`].slice(0, 30); // cut in half
      const c = await L.boot({ files: files2, ls: { ...p.ls } }); await L.tick(200);
      say(`  ${f} cut off → start says "${c.toast()}" · Buyer Book ${Object.keys((c.w.IsoApp.buyersLoad() || {}).b || {}).length} buyers · sitter has Robin: ${/Robin/.test(JSON.stringify(c.w.IsoApp.sitterLoad() || {}))}`);
      // the next save to it (a new buyer / a new sitter note) writes over the damaged file
      if (f === "buyers.json") await c.w.IsoApp.buyersSave({ v: 1, b: { ...((c.w.IsoApp.buyersLoad() || {}).b || {}), max: { name: "Max", note: "New" } } });
      else await c.w.IsoApp.sitterSave({ ...(c.w.IsoApp.sitterLoad() || {}), notes: "New note" });
      say(`  … after the next save: ${f} = ${files2[`fishroom/${f}`].slice(0, 120)}`);
    }
  }
  // ---- Siphon: Maintenance Days cut off
  {
    S.setNow("2027-01-04T08:00:00");
    const p = {}; const h = await S.boot(p); await h.w.ARC.maintSave({ days: [2, 6], mode: "earlier" }); await h.close();
    const files = { ...p.files }; files["fishroom/maintdays.json"] = "";
    const b = await S.boot({ files, ls: { ...p.ls } }); await S.tick(300);
    say(`Siphon: maintdays.json emptied → start says "${b.toast()}" · Maintenance Days now ${JSON.stringify(b.w.ARC.maintDays)}`);
    const files2 = { ...p.files }; files2["fishroom/maintdays.json"] = p.files["fishroom/maintdays.json"].slice(0, 12);
    const c = await S.boot({ files: files2, ls: { ...p.ls } }); await S.tick(300);
    say(`Siphon: maintdays.json cut off → start says "${c.toast()}" · Maintenance Days now ${JSON.stringify(c.w.ARC.maintDays)} · Phone Data note: "${c.sq((c.$("msg") || {}).textContent || "")}"`);
  }
  fs.writeFileSync(path.join(OUT, "side-files.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
