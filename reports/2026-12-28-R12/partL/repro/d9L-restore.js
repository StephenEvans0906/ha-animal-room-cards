// D9 step 2, Leaflitter: Home Assistant's lists as older scripts left them (an id-less bin from the first dashboard card,
// summary-only log lines from the first script.isopod_add / isopod_log, prices and How Many as the script saved them:
// text, "1,250.50" with its thousands comma kept), exported by the Isopod Grove card's own Full Backup on the dashboard,
// then restored into Leaflitter. What reaches the phone, what the Restore sheet says, and what is lost.
// Run: REPO=<checkout> node d9L-restore.js   → out/d9L-restore.txt
const path = require("path");
const fs = require("fs");
const { REPO, app, tick, show } = require("./lib.js");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };

// the dashboard (test1201's mount): the Isopod Grove card on Home Assistant's lists, run by the scripts' JS copies
async function dashboard(lists) {
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" });
  const w = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  for (const k of Object.keys(lists)) store.lists[k] = lists[k];
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await new Promise((r) => setTimeout(r, 150));
  return { w, store, card: c };
}
const it = (summary, d, i, status) => ({ uid: `ha-${i}`, summary, status: status || "needs_action", description: d == null ? "" : JSON.stringify(d) });

(async () => {
  const HA = {
    tanks: [
      it("Dairy Cow", { added: "Dec 7", count: "about 40", starterPrice: 25, starterSize: 10 }, 1, "completed"), // the first card: no id
      it("Rubber Ducky", { id: "bin-ha-2", added: "Dec 8, 2026", count: "24" }, 2),
    ],
    log: [
      it("Dec 7 · Dairy Cow · Added · ~about 40", null, 3), // summary-only (the first isopod_add)
      it("Dec 8 · Rubber Ducky · Added · ~24", null, 4),
      it("Dec 9 · Dairy Cow · Sold 10 · $1,250.50 · → Kim", { type: "event", id: "ha-5", date: "2026-12-09", sortKey: 1796799600000, species: "Dairy Cow", event: "Sold", qty: "10", price: "1,250.50", buyer: "Kim" }, 5),
      it("Dec 10 · Rubber Ducky · Bought 6 · $30", { type: "event", id: "ha-6", date: "2026-12-10", sortKey: 1796886000000, species: "Rubber Ducky", event: "Bought", qty: "6", price: "30" }, 6),
      it("Week of Dec 7", { type: "week", week: "2026-12-07", done: ["Dairy Cow"], missed: ["Rubber Ducky"] }, 7),
    ],
    supplies: [], deleted: [],
  };
  const dash = await dashboard(HA);
  const m0 = dash.card._model();
  say(`DASHBOARD reads: bins ${show(m0.bins.map((b) => b.summary))}, log ${m0.parsed.length} (${m0.parsed.map((p) => p.kind).join(", ")}), Money In ${show(m0.money.sales.map((e) => e.price))}`);
  const bk = dash.card._exportData("backup");
  const doc = JSON.parse(bk.text);
  say(`DASHBOARD Full Backup file: bins ${doc.lists.bins.length}, log ${doc.lists.log.length}`);

  const a = await app();
  const r = a.A.readBackup(bk.text);
  say(`readBackup: ok ${r.ok}${r.ok ? `, skipped ${show(r.parsed.skipped)}` : `, error ${show(r.error)}`}`);
  await a.A.restore(bk.text); await tick(80);
  const sheet = (a.w.document.getElementById("sheetbody") || {}).textContent || "";
  say(`Restore sheet says: ${show(sheet.replace(/\s+/g, " ").trim().slice(0, 600))}`);
  const go = a.w.document.getElementById("rgo"); if (go) { go.click(); await tick(300); }
  say(`after Restore toast ${show(a.toast())}`);
  const m = a.card._model();
  say(`APP has: bins ${show(a.bins().map((b) => b.name))}, log ${show(a.lists().log.map((x) => x.summary))}`);
  say(`APP Money: In ${show(m.money.sales.map((e) => [e.entity, e.price]))} · Need A Look ${show(m.money.unpriced.map((e) => [e.entity, e.event]))}`);
  const sold = a.lists().log.map((x) => JSON.parse(x.description || "{}")).find((d) => d.event === "Sold");
  say(`the Sold entry on the phone: ${show(sold)}`);
  require("fs").writeFileSync(path.join(__dirname, "..", process.env.OUTDIR || "out", "d9L-restore.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
