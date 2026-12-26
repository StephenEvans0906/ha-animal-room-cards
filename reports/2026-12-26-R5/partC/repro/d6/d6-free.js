// D6 Leaflitter: the free limit of 3 active colonies on every path that makes one, on a store build with Pro not on
// sale (the limit with no way past), then Pro bought, then Pro lapsing (a subscription that ends).
//   REPO=<checkout> node d6-free.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
const res = [];
const line = (v, what, d) => { const l = `${v.padEnd(5)} ${what}${d ? ` :: ${d}` : ""}`; res.push(l); console.log(l); };
function fakeStore(owned = []) {
  const calls = [], have = owned.slice();
  return { calls, have,
    async getProducts({ productIdentifiers, productType }) { calls.push(["products", productType]); if (productType === "inapp") return { products: [{ identifier: "isopod_pro", priceString: "$44.99", price: 44.99 }] }; return { products: [{ identifier: "monthly", priceString: "$2.99", price: 2.99, offerToken: "m" }, { identifier: "yearly", priceString: "$19.99", price: 19.99, offerToken: "y" }] }; },
    async getPurchases({ productType }) { calls.push(["purchases", productType]); return { purchases: have.filter((t) => (productType === "subs") === (t.productIdentifier === "isopod_pro_sub")) }; },
    async purchaseProduct(o) { calls.push(["buy", o.productIdentifier]); const t = { productIdentifier: o.productIdentifier, purchaseState: "1", purchaseToken: `tok-${calls.length}`, isAcknowledged: false }; have.push(t); return t; },
    async acknowledgePurchase() { return {}; }, async addListener() { return { remove() {} }; },
  };
}
(async () => {
  const st = fakeStore();
  const a = await boot({ test: false, proOnSale: true, store: st, freeColonies: 3 }); await tick(150);
  const { w } = a, card = a.card;
  const live = () => a.bins().filter((x) => !x.d.archived).length;
  await seed(a, [["isopod_add", { species: "Dairy Cow", count: "100" }, "2026-12-01"], ["isopod_add", { species: "Rubber Ducky", count: "40" }, "2026-12-01"], ["isopod_add", { species: "Zebra", count: "40" }, "2026-12-01"], ["isopod_add", { species: "Old Line", count: "10" }, "2026-12-01"]]);
  // archive Old Line so 3 are active
  const ol = a.lists().tanks.find((x) => x.summary === "Old Line");
  await w.IsoApp.store.applyOps([{ op: "update", list: "tanks", uid: ol.uid, description: JSON.stringify({ ...P(ol.description), archived: true }), status: "completed" }]); w.IsoApp.local.notify(); await tick(80);
  line("info", "start", `Pro ${w.IsoPro.active}, ${live()} active of ${w.IsoPro.limit}`);
  const tryPath = async (what, fn) => { const n0 = live(), b0 = a.bins().length; let r; try { r = await fn(); } catch (e) { r = `threw ${e.message}`; } await tick(150); const n1 = live(); line(n1 > 3 ? "OVER" : "held", what, `active ${n0} -> ${n1} (bins ${b0} -> ${a.bins().length}) · toast '${a.toast()}' · ret ${JSON.stringify(r)}`); };
  const closeAll = async () => { if (a.$("#close")) await a.click("#close"); card._state.modal = null; card._state.isoTool = null; card._render(); await tick(30); };
  await tryPath("Add Species (form)", async () => { await a.tab("colonies"); await a.click("#addbtn", 60); a.type("#newname", "Magic Potion"); await a.click("#addgo", 250); });
  await closeAll();
  await tryPath("Add a springtail culture (form)", async () => { await a.click("#addbtn", 60); a.type("#newkind", "springtail"); a.type("#newname", "Orange Springtails"); await a.click("#addgo", 250); });
  await closeAll();
  await tryPath("Purchase -> New Bin", async () => card._purchaseCfg(card._model().bins.filter((b) => !b._d.archived)).onSubmit({ what: "Panda King", price: "40", cat: "Isopods", forVal: "\u0001new", qty: 10, note: "", date: "2026-12-24", seller: "", platform: "" }));
  await tryPath("Split -> New Bin (card)", async () => card._split(card._model().bins.find((b) => b.summary === "Dairy Cow"), "10", "\u0001new", "Dairy Cow #2", "", "2026-12-24"));
  await tryPath("Split -> New Bin with Into left blank", async () => card._split(card._model().bins.find((b) => b.summary === "Dairy Cow"), "10", "", "Dairy Cow #2", "", "2026-12-24"));
  await tryPath("Split Into New Bins (Colony Tools)", async () => { card._state.isoTool = "split"; card._state.isoSplit = { from: "Dairy Cow", n: "2", each: "10" }; card._render(); await tick(60); a.type("#sp_from", "Dairy Cow"); a.type("#sp_n", "2"); a.type("#sp_each", "10"); await a.click("#sp_go", 300); });
  await closeAll();
  await tryPath("Add Several Bins (Colony Tools)", async () => { card._state.isoTool = "bulk"; card._render(); await tick(60); a.type("#bk_sp", "Powder Orange"); a.type("#bk_n", "3"); await a.click("#bk_go", 300); });
  await closeAll();
  await tryPath("Unarchive Old Line (footer, tap twice)", async () => { await a.tab("colonies"); card._state.open = "Old Line"; card._render(); await tick(60); const b = card._model().bins.find((x) => x.summary === "Old Line"); await card._archiveBin(b); await tick(80); return a.toast(); });
  await closeAll();
  // Undo of an archive: archive Zebra (2 active), add one (3 active), then Undo the archive
  card._state.open = "Zebra"; card._render(); await tick(40);
  const zb = card._model().bins.find((x) => x.summary === "Zebra"); await card._archiveBin(zb); await tick(30); card._state.armAt = 0; await card._archiveBin(card._model().bins.find((x) => x.summary === "Zebra")); await tick(120);
  const undoBtn = w.document.getElementById("toastact"); const zebraArch = a.bins().find((x) => x.name === "Zebra").d.archived;
  await seed(a, [["isopod_add", { species: "Filler", count: "5" }, "2026-12-01"]]);
  await tryPath(`Undo of "Archived Zebra" when that would make 4 (archived ${zebraArch}, undo button ${!!undoBtn})`, async () => { if (undoBtn) undoBtn.click(); await tick(120); });
  // the guide's Add This Species → Add form
  await tryPath("Species guide -> Add This Species -> Add", async () => { card._state.modal = "add"; card._state.gPrefill = { name: "Rubber Ducky Line B", id: "cubaris-rubber-ducky", kind: "" }; card._render(); await tick(60); if (a.$("#newname")) a.type("#newname", "Rubber Ducky Line B"); await a.click("#addgo", 250); });
  await closeAll();
  // the raw script (as a restore or sync would never gate): not a user path, shown for completeness
  // a restore of a 6-colony backup on Free
  const mk = (n) => ({ summary: n, status: "needs_action", description: JSON.stringify({ id: `bin-r-${n.replace(/\W/g, "")}`, added: "2026-12-01", count: 10 }) });
  const doc = { format: "isopod-backup", v: 1, made: "2026-12-24T00:00:00Z", lists: { bins: ["R1", "R2", "R3", "R4", "R5", "R6"].map(mk), log: [], supplies: [], deleted: [] } };
  const FS = w.FishStore, parsed = FS.parseBackup(JSON.stringify({ format: FS.BACKUP_FORMAT, version: 1, exported: doc.made, lists: { tanks: doc.lists.bins, log: [], supplies: [], deleted: [] } }));
  await w.IsoApp.store.importBackup(parsed); await w.IsoApp.store.load(); w.IsoApp.local.notify(); await tick(100);
  line("info", "Restore (Store import) of a 6-colony backup on Free", `active now ${live()} (a restore isn't gated: the keeper's own data comes back); Pro row says '${(await (async () => { await a.tab("more"); return ((a.$$(".iso-pro")[0] || {}).textContent || "").replace(/\s+/g, " ").trim(); })())}'`);
  // over the limit: is anything locked? log on R6, edit R6, split R6 into R5 (an existing bin: no new colony)
  const r6 = card._model().bins.find((b) => b.summary === "R6");
  const lg = await card._logVia("isopod_log", { species: "R6", event: "Count Update", quantity: "12" }, "R6", "todo.isopod_log"); await tick(80);
  line(String(a.bins().find((x) => x.name === "R6").d.count) === "12" ? "ok" : "FAIL", "over the limit after a restore: logging on the 6th colony still works", `${lg} ${a.toast()}`);
  void r6;
  // ---- Pro bought, then lapsing ----
  await a.tab("more"); await a.click('[data-app="pro"]', 200);
  const sb = w.document.getElementById("sheetbody"); const buyBtn = sb && sb.querySelector('[data-buy="monthly"]');
  if (buyBtn) { buyBtn.click(); await tick(250); }
  line(w.IsoPro.active ? "ok" : "FAIL", "Pro bought (monthly)", `active ${w.IsoPro.active} · ${a.toast()}`);
  const x = w.document.getElementById("sheetx"); if (x) { x.click(); await tick(30); }
  await tryPath("Pro on: Add Species beyond 3", async () => { await a.tab("colonies"); await a.click("#addbtn", 60); a.type("#newname", "Pro Colony"); await a.click("#addgo", 250); });
  await closeAll();
  // the subscription ends (refund / cancelled): the store no longer has it; the app checks on resume
  st.have.length = 0;
  const B = w.IsoPro.billing();
  try { await B.check("resume"); } catch (e) { /* */ }
  await tick(200);
  line("info", "subscription gone from the store, app resumed", `Pro active now ${w.IsoPro.active} · ${live()} active colonies · toast '${a.toast()}'`);
  await tryPath("after Pro lapsed: Add Species", async () => { await a.tab("colonies"); await a.click("#addbtn", 60); a.type("#newname", "After Lapse"); await a.click("#addgo", 250); });
  await closeAll();
  const lg2 = await card._logVia("isopod_log", { species: "Pro Colony", event: "Count Update", quantity: "33" }, "Pro Colony", "todo.isopod_log"); await tick(80);
  line(String((a.bins().find((x) => x.name === "Pro Colony") || { d: {} }).d.count) === "33" ? "ok" : "FAIL", "after Pro lapsed: the colony made under Pro is still usable", `${lg2}`);
  await a.tab("more"); line("info", "More after lapse", ((a.$$(".iso-pro")[0] || {}).textContent || "").replace(/\s+/g, " ").trim().slice(0, 160));
  console.log("\nOVER:"); res.filter((l) => /^OVER|^FAIL/.test(l)).forEach((l) => console.log(l));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
