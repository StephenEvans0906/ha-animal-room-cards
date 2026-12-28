// R12 part L: an entry that holds a count effect (fx.count) turned into a Bought of another Category in Edit Entry:
// is the "Cubaris" purchase counted into Dairy Cow? From: a counted purchase made a Note first, a Sale, a Loss, a Count Update.
// Run: REPO=<checkout> KIT=1 node r12L-evswap.js   → out/r12L-evswap.txt (exit 1 when a case mixes)
const path = require("path"), fs = require("fs");
const { app, tick, show, REPO } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
let fails = 0;
async function fresh() {
  const a = await app({ freeColonies: 99 });
  await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: [] });
  a.cnt = () => P(a.lists().tanks.find((x) => x.summary === "Dairy Cow")).count;
  a.editEntry = async (id, set) => {
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === id), b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) return "(no ✏️)";
    await a.click(b, 150);
    for (const [k, v] of Object.entries(set)) { const el = a.$(`#le_${k}`); if (!el) return `(no box ${k})`; a.type(el, v); await tick(60); }
    await a.click("#lesave", 300); const t = a.toast(); await tick(100); return t;
  };
  a.entry = (id) => a.lists().log.map(P).find((x) => x.id === id) || {};
  a.issues = () => (a.A.lineIssues(a.lists().tanks, a.lists().log) || []).map((x) => `${x.kind}:${x.what || ""}`);
  a.log = async (args) => { const r = await a.w.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", date: "2026-12-21", ...args }); await tick(100); a.A.local.notify(); await tick(150); return r; };
  return a;
}
const toBuy = { event: "Bought", price: "30", cat: "Supplies", what: "Cubaris", qty: "30" };
const warnOf = (a) => { try { return (a.A.readBackup(JSON.stringify(a.A.backupDoc())).warn || []).join(" | "); } catch (x) { return x.message; } };
(async () => {
  say(`R12 part L: count-carrying entries turned into a Bought "Cubaris" (Supplies) · ${process.env.KIT ? "kit boot" : "iso-boot"} · REPO ${REPO}`);
  const cases = [
    ["counted purchase (Isopods 'Starter Culture' 10) → Note, then → Bought", { event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: "Isopods" }, { event: "Note", note: "was a purchase" }],
    ["Sold 5 ($10)", { event: "Sold", quantity: "5", price: "10" }, null],
    ["Loss 3", { event: "Loss", quantity: "3" }, null],
    ["Count Update 45", { event: "Count Update", quantity: "45" }, null],
    ["control: Note (no count effect)", { event: "Note", note: "hello" }, null],
  ];
  const corkCases = [["Sold 5 ($10) → Bought Supplies 'Cork Bark' 30 (a supply, no line, but counted as isopods?)", { event: "Sold", quantity: "5", price: "10" }]];
  for (const [label, args, pre] of cases) {
    const a = await fresh(); const r = await a.log(args); const id = r && r.id; const c0 = a.cnt();
    let tp = ""; if (pre) tp = ` · → Note: ${show(await a.editEntry(id, pre)).slice(0, 70)} (count ${a.cnt()})`;
    const c1 = a.cnt();
    const t = await a.editEntry(id, toBuy); const c2 = a.cnt(), e = a.entry(id);
    // broken: a Supplies "Cubaris" purchase that raised Dairy Cow's count
    const mixed = e.what === "Cubaris" && e.event === "Bought" && c2 > c1;
    if (mixed) fails++;
    say(`${mixed ? "✗  " : "ok "} ${label}: logged ${show(r && (r.summary || r.error)).slice(0, 60)} · count ${c0}${tp}`);
    say(`      → Bought Supplies "Cubaris" 30: ${show(t).slice(0, 120)} · count ${c1} → ${c2} · entry ${show({ event: e.event, what: e.what, cat: e.cat, qty: e.qty, fx: e.fx })} · lineIssues ${show(a.issues())} · Restore warns ${show(warnOf(a))}`);
  }
  for (const [label, args] of corkCases) {
    const a = await fresh(); const r = await a.log(args); const id = r && r.id; const c1 = a.cnt();
    const t = await a.editEntry(id, { ...toBuy, what: "Cork Bark" }); const c2 = a.cnt(), e = a.entry(id);
    const bad = c2 > c1; if (bad) fails++;
    say(`${bad ? "✗  " : "ok "} ${label}: ${show(t).slice(0, 110)} · count ${c1} → ${c2} · entry ${show({ event: e.event, what: e.what, cat: e.cat, qty: e.qty })} · lineIssues ${show(a.issues())}`);
  }
  say(`\n${fails ? `✗ ${fails} case(s) count a non-isopod purchase into Dairy Cow` : "no case mixes"}`);
  const OUTD = path.join(__dirname, "..", process.env.OUTDIR || "out"); fs.mkdirSync(OUTD, { recursive: true });
  fs.writeFileSync(path.join(OUTD, "r12L-evswap.txt"), lines.join("\n") + "\n"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
