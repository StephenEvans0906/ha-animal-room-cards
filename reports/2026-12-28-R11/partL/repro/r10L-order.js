// R10 part L: an online order's What and Category are checked when it is made, never when it arrives. Edit Entry can move an
// open order out of Isopods (Category Supplies) and rename it "Cubaris" / "Orange Dairy Cow" with no line check, and
// 📦 Arrived then counts those animals into the Dairy Cow bin (owner's rule broken in a count). Also: isopod_log takes an
// open order with Category Supplies (the Purchase form refuses it), and a Supplies order that arrives is counted as isopods.
// Each case runs in a fresh app (test/iso-boot.js), and the last ones on the dashboard card too (HA lists, IsoScripts copy).
// Run: REPO=<checkout> node r10L-order.js   → out/r10L-order.txt  (on an older build: OUTF=r10L-order-<sha>.txt)
const path = require("path"), fs = require("fs");
const { app, tick, show, REPO } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const sk = (date) => Date.parse(`${date}T19:00:00Z`);
const BB = [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }, { summary: "Cubaris Rubber Ducky", d: { id: "b2", added: "2026-12-01", count: 20 } }];
const order = (what, cat) => ({ summary: `Dec 21 · Dairy Cow · Bought 10 · $30 · ${what}`, d: { type: "event", id: "o1", date: "2026-12-21", sortKey: sk("2026-12-21"), species: "Dairy Cow", event: "Bought", qty: 10, price: 30, what, cat, order: "open" } });

async function run(label, seedLog, prep) {
  const a = await app({ freeColonies: 99 }); const W = a.w;
  await a.seed({ tanks: BB, log: seedLog });
  const cnt = () => show(P(a.lists().tanks.find((x) => x.summary === "Dairy Cow")).count);
  const editEntry = async (id, set) => {
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === id), b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) return "(no ✏️)";
    await a.click(b, 150);
    for (const [k, v] of Object.entries(set)) { const el = a.$(`#le_${k}`); if (!el) return `(no box ${k})`; a.type(el, v); await tick(30); }
    await a.click("#lesave", 300); const t = a.toast(); await tick(100); return t;
  };
  const steps = await prep({ a, W, editEntry }); const W2 = W;
  const ord = a.lists().log.map(P).find((x) => x.event === "Bought");
  const before = cnt();
  let t = "(no open order)";
  if (ord && ord.order === "open") {
    await a.open("Dairy Cow"); const it = a.lists().log.find((y) => P(y).id === ord.id);
    const b = a.$$("[data-arrive]").find((el) => el.dataset.arrive === it.uid);
    if (!b) t = "(no 📦 Arrived button)"; else { await a.click(b, 120); a.type(a.$("#oalive"), "10"); await a.click("#oarrsave", 600); t = a.toast(); }
    await a.closeAll();
  }
  const arr = a.lists().log.map(P).find((x) => x.event === "Arrived");
  const iss = (a.A.lineIssues(a.lists().tanks, a.lists().log) || []).map((x) => `${x.kind}:${x.what || ""}`);
  const mixed = !!arr && cnt() !== before && !((W.IsopodLogic.isoCat ? W.IsopodLogic.isoCat(ord.cat) : ["", undefined, "Isopods"].includes(ord.cat)) && /^starter culture$/i.test(ord.what || ""));
  say(`${mixed ? "✗ COUNTED" : arr && cnt() !== before ? "ok (counted, as it should: Isopods Starter Culture)" : "ok"}  ${label}\n     steps: ${steps.map((x) => show(x).slice(0, 110)).join(" ‖ ")}\n     order ${show({ what: ord && ord.what, cat: ord && ord.cat, order: ord && ord.order })} · 📦 Arrived 10 → ${show(t).slice(0, 110)} · Dairy Cow count ${before} → ${cnt()} · lineIssues ${show(iss)}`);
  // and the Restore sheet of this phone's own backup
  try { const r = a.A.readBackup(JSON.stringify(a.A.backupDoc())); say(`     Restore of this phone's backup warns: ${show((r.warn || []).join(" | ")).slice(0, 200)}`); } catch (e) { say(`     backup: ${e.message}`); }
}

(async () => {
  say("== Edit Entry on an open order (made by the Purchase form: Isopods, What 'Starter Culture'), then 📦 Arrived 10");
  await run("one save: Category Supplies + What Cubaris", [order("Starter Culture", "Isopods")], async ({ editEntry }) => [await editEntry("o1", { cat: "Supplies", what: "Cubaris" })]);
  await run("one save: Category Other + What Orange Dairy Cow", [order("Starter Culture", "Isopods")], async ({ editEntry }) => [await editEntry("o1", { cat: "Other", what: "Orange Dairy Cow" })]);
  await run("two saves: Category Supplies, then What Cubaris", [order("Starter Culture", "Isopods")], async ({ editEntry }) => [await editEntry("o1", { cat: "Supplies" }), await editEntry("o1", { what: "Cubaris" })]);
  await run("control: What Cubaris alone (Isopods kept)", [order("Starter Culture", "Isopods")], async ({ editEntry }) => [await editEntry("o1", { what: "Cubaris" })]);
  say("\n== isopod_log (the HA script copy) and Restore");
  await run("isopod_log Bought 10 'Cubaris' Category Supplies, order open", [], async ({ a, W }) => {
    const r = await W.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Cubaris", cat: "Supplies", order: "open", date: "2026-12-21" }); await tick(100); a.A.local.notify(); await tick(150); return [r];
  });
  await run("isopod_log Bought 10 'Starter Culture' Category Supplies, order open (the Purchase form refuses this)", [], async ({ a, W }) => {
    const r = await W.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: "Supplies", order: "open", date: "2026-12-21" }); await tick(100); a.A.local.notify(); await tick(150); return [r];
  });
  await run("a restored backup with an open Supplies order 'Orange Dairy Cow'", [order("Orange Dairy Cow", "Supplies")], async () => ["(seeded as a restore leaves it)"]);
  await run("a Supplies order 'Cork Bark' (a real supply) that arrives", [order("Cork Bark", "Supplies")], async () => ["(seeded)"]);
  fs.mkdirSync(path.join(__dirname, "..", process.env.OUTDIR || "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", process.env.OUTDIR || "out", process.env.OUTF || "r10L-order.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
