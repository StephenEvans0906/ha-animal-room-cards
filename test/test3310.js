// R6 findings 4, 10 and 41 (Leaflitter Edit Bin): Save with nothing changed says "No Changes" and writes nothing on records
// older builds and the HA chat wrote: a lower case or double-spaced name, a name over 200 characters, a count " 40 ", notes
// with outer spaces, Moisture "Humid" or "wet" with a text range "70-80". Changing only Moisture keeps the "70-80" range;
// Quarantine Days typed with In Quarantine unticked is refused, never dropped. From Duet's r6L-nochange.js.
const { app, tick, check, done, filesOf, P, snap, diff } = require("./r6leaf.js");
const BINS = [
  ["dairy cow", { id: "n1", added: "2026-12-01", count: 40 }],
  ["Rubber  Ducky", { id: "n2", added: "2026-12-01", count: 30 }],
  ["Tgt Text", { id: "n7", added: "2026-12-01", count: 30, tgt: { moist: "Humid", t: "70-80" } }],
  ["Tgt Wet", { id: "n8", added: "2026-12-01", count: 30, tgt: { moist: "wet", t: [70, 80] } }],
  ["Note Spaces", { id: "n9", added: "2026-12-01", count: 30, notes: "  mist the left side  " }],
  ["Count Spaces", { id: "n12", added: "2026-12-01", count: " 40 " }],
  ["Long " + "x".repeat(230), { id: "n17", added: "2026-12-01", count: 30 }],
  ["Q None", { id: "n20", added: "2026-12-01", count: 30 }],
];
const LOG = [{ summary: "Dec 10 · dairy cow · Count Update 40", d: { type: "event", id: "l1", date: "2026-12-10", species: "dairy cow", event: "Count Update", qty: 40 } }];
const LISTS = { tanks: BINS.map(([summary, d]) => ({ summary, d })), log: LOG };
(async () => {
  const a = await app({ files: filesOf(LISTS), freeColonies: 99 });
  const edit = async (name) => { await a.closeAll(); await a.seed(LISTS); await a.open(name); await a.click("#editbtn", 120); };
  for (const [name] of BINS) {
    await edit(name);
    const s0 = snap(a); await a.click("#edsave", 300); await tick(80);
    const d = diff(s0, snap(a));
    check(a.toast() === "No Changes" && !d.length, `Edit Bin "${name.slice(0, 30)}" no change: ${a.toast()} ${d.join(" | ").slice(0, 300)}`);
  }
  // Moisture "Humid" shows as Humid; "wet" stays a choice of its own
  await edit("Tgt Text");
  check(a.doc("gt_moist").value === "humid", `"Humid" shows as Humid: ${a.doc("gt_moist").value}`);
  a.put("gt_moist", "dry"); await a.click("#edsave", 300);
  const tt = P(a.lists().tanks.find((x) => x.summary === "Tgt Text")).tgt;
  check(JSON.stringify(tt) === '{"moist":"dry","t":"70-80"}', `changing only Moisture keeps the "70-80" range: ${JSON.stringify(tt)}`);
  await edit("Tgt Wet");
  check(a.doc("gt_moist").value === "wet" && /Wet \(As Saved\)/.test(a.doc("gt_moist").selectedOptions[0].textContent), `"wet" is shown as saved: ${a.doc("gt_moist").value}`);
  // a rename still works and is capitalized
  await edit("dairy cow"); a.put("ed_name", "dairy cow b"); await a.click("#edsave", 400);
  check(a.lists().tanks.some((x) => x.summary === "Dairy Cow B"), `a typed name is still capitalized: ${a.toast()}`);
  // a changed count is still logged
  await edit("Count Spaces"); a.put("ed_count", "50"); await a.click("#edsave", 400);
  check(/Count Logged/.test(a.toast()) && P(a.lists().tanks.find((x) => x.summary === "Count Spaces")).count === 50, `a changed count is logged: ${a.toast()}`);
  // Quarantine Days without the tick
  await edit("Q None"); a.put("ed_qdays", "30"); const s1 = snap(a); await a.click("#edsave", 300);
  check(/⚠️ Check In Quarantine To Use Quarantine Days/.test(a.toast()) && !diff(s1, snap(a)).length, `Quarantine Days without the tick is refused: ${a.toast()}`);
  // a name with no letter is refused
  await edit("Q None"); a.put("ed_name", "🐛"); await a.click("#edsave", 300);
  check(/A Bin Name Needs A Letter/.test(a.toast()) && a.lists().tanks.some((x) => x.summary === "Q None"), `a name with no letter is refused: ${a.toast()}`);
  done("test3310");
})().catch((e) => { console.error(e); process.exit(1); });
