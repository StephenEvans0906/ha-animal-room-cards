// E19 part 1: a Pro seller's ledger over Nov 2026 - Jan 2027, typed through Leaflitter's own forms (Sale, Purchase, the
// Shipped row, the sale page's DOA), then every total checked by hand: the Money tab's month tiles, See All Money's
// totals (ARC.MONEY.totals, what its summary draws), Breeder Money per year, and the Money CSV summed per year.
// REPO=<checkout> node repro/s1-ledger.js   (out: out/s1-ledger.txt)
const L = require("./lib.js"); const { tick } = L;
const lines = []; const log = (...a) => { const t = a.join(" "); lines.push(t); console.log(t); };
let bad = 0; const chk = (ok, msg) => { if (!ok) bad++; log(`${ok ? "ok  " : "BAD "} ${msg}`); };
const r2 = (v) => Math.round(v * 100) / 100;
function parseCsv(t) { const rows = []; let row = [], cell = "", q = false; t = t.replace(/^\uFEFF/, ""); for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; } else if (ch === '"') q = true; else if (ch === ",") { row.push(cell); cell = ""; } else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; } else cell += ch; } if (cell || row.length) { row.push(cell); rows.push(row); } return rows; }
(async () => {
  const a = await L.boot({ now: "2027-01-10T19:00:00" });
  for (const [name, count] of [["Dairy Cow", 300], ["Rubber Ducky", 120], ["Magic Potion", 90], ["Zebra", 80]]) log("add:", await L.addColony(a, { name, count }));
  // the sale form, with the 📦 Shipped row's date set to the sale's own date
  const sale = async (o) => {
    const r = await L.saleWithShip(a, { ...o, ship: o.ship ? { ...o.ship } : null });
    log(`sale ${o.date} ${o.bin} ${o.qty || ""} $${o.price ?? ""}:`, r.t.slice(0, 160), r.still ? "(FORM STILL OPEN)" : "");
    return r;
  };
  // (saleWithShip doesn't type the date: patch the lib call by typing #sdate first)
  const origPut = a.put;
  async function saleDated(o) {
    await L.money(a); const sb = L.find(a, "button", /^\s*Sale Or Trade\s*$/); sb.click(); await tick(120);
    if (o.type && o.type !== "Sold") { a.put("#stype", o.type); await tick(80); }
    if (o.bin) { a.put("#sfor", o.bin); await tick(80); }
    if (o.what && a.$("#swhat")) a.put("#swhat", o.what);
    if (o.qty !== undefined) a.put("#sqty", String(o.qty)); if (o.price !== undefined) a.put("#sprice", String(o.price));
    if (o.buyer) a.put("#sbuyer", o.buyer); if (o.platform && a.$("#splatform")) a.put("#splatform", o.platform); if (o.fee !== undefined && a.$("#sfee")) a.put("#sfee", String(o.fee));
    if (o.date) a.put("#sdate", o.date);
    if (o.ship) { await L.fillShip(a, o.ship); if (a.$("#sh_date")) a.put("#sh_date", o.date); }
    await a.click("#ssave", 400); let t = a.toast(); if (a.$("#ssave") && a.$("#ov")) { await a.click("#ssave", 400); t += " || " + a.toast(); }
    const still = !!a.$("#ssave"); await L.closeAll(a);
    log(`sale ${o.date} ${o.type || "Sold"} ${o.bin} ${o.qty ?? ""} $${o.price ?? ""}:`, t.slice(0, 170), still ? "(FORM STILL OPEN)" : "");
  }
  async function buyDated(o) {
    await L.money(a); const bb = L.find(a, "button", /^\s*Purchase\s*$/); bb.click(); await tick(120);
    if (o.cat) { a.put("#bcat", o.cat); await tick(80); }
    if (o.bin) { a.put("#bfor", o.bin); await tick(80); }
    a.put("#bwhat", o.what); if (o.qty) a.put("#bqty", String(o.qty)); a.put("#bprice", String(o.price)); if (o.seller && a.$("#bseller")) a.put("#bseller", o.seller);
    if (o.date) a.put("#bdate", o.date);
    await a.click("#bsave", 500); let t = a.toast(); if (a.$("#bsave") && a.$("#ov")) { await a.click("#bsave", 500); t += " || " + a.toast(); }
    const still = !!a.$("#bsave"); await L.closeAll(a); log(`buy ${o.date} ${o.cat} ${o.what} $${o.price}:`, t.slice(0, 160), still ? "(FORM STILL OPEN)" : "");
  }
  // ---- the ledger (hand totals below) ----
  await saleDated({ date: "2026-11-05", bin: "Dairy Cow", qty: 10, price: 40, buyer: "Ann", platform: "Facebook" });
  await saleDated({ date: "2026-11-20", bin: "Rubber Ducky", qty: 5, price: 75, buyer: "Bo", platform: "eBay", fee: 9.61, ship: { pack: "heat", carrier: "USPS", charged: 12, postage: 9.15 } });
  await buyDated({ date: "2026-11-10", cat: "Substrate", what: "Leaf Litter", price: 25.5 });
  await saleDated({ date: "2026-12-03", bin: "Dairy Cow", qty: 20, price: 70, buyer: "Cy", ship: { carrier: "UPS", charged: 10, postage: 8.5 } });
  await saleDated({ date: "2026-12-15", bin: "Magic Potion", qty: 10, price: 120, buyer: "Di", platform: "Etsy", fee: 3.78, ship: { pack: "heat", carrier: "USPS", charged: 0, postage: 11.2 } });
  await saleDated({ date: "2026-12-20", type: "Traded", bin: "Zebra", qty: 10, buyer: "Eve" });
  await buyDated({ date: "2026-12-01", cat: "Supplies", what: "Cork Bark", price: 18.99 });
  await saleDated({ date: "2027-01-04", bin: "Dairy Cow", qty: 10, price: 40, buyer: "Ann" });
  await buyDated({ date: "2027-01-02", cat: "Food", what: "Fish Flakes", price: 7.25 });
  // DOA on the Dec 15 Magic Potion sale, reported today (Jan 10): 2 dead, $24 refund
  const mp = a.logs().find((x) => x.d.event === "Sold" && x.d.species === "Magic Potion");
  log("DOA:", await L.doa(a, mp.uid, { dead: 2, refund: 24, note: "cold box" }));
  // ---- by hand ----
  const H = {
    "2026-11": { in: 115, ship: 12, fees: 9.61, post: 9.15, buys: 25.5, refunds: 0, items: 15 },
    "2026-12": { in: 190, ship: 10, fees: 3.78, post: 19.7, buys: 18.99, refunds: 0, items: 30 },
    "2027-01": { in: 40, ship: 0, fees: 0, post: 0, buys: 7.25, refunds: 24, items: 10 },
  };
  const yr = (y) => Object.entries(H).filter(([k]) => k.startsWith(y)).reduce((t, [, v]) => { for (const k in v) t[k] = r2((t[k] || 0) + v[k]); return t; }, {});
  H["2026"] = yr("2026"); H["2027"] = yr("2027");
  const spentOf = (h) => r2(h.fees + h.post + h.buys + h.refunds), netOf = (h) => r2(h.in - spentOf(h));
  const M = a.w.ARC.MONEY, mo = a.card()._model().money;
  log("\n== See All Money (ARC.MONEY.totals, what the summary row draws) ==");
  for (const k of ["2026-11", "2026-12", "2027-01", "2026", "2027"]) {
    const T = M.totals(mo.sales, mo.spends, { k: k.length === 4 ? "year" : "month", a: k }), h = H[k];
    log(`${k}: In ${T.in} (ship ${T.shipIn}) · Spent ${T.spent} (fees+postage ${T.fees}, postage ${T.postage}, buys ${T.buys}) · Net ${T.net} · items ${T.items} · Avg ${T.avg}`);
    chk(T.in === h.in && T.spent === spentOf(h) && T.net === netOf(h), `${k} matches by hand: In ${h.in} · Spent ${spentOf(h)} · Net ${netOf(h)}`);
    const avgHand = h.items ? r2((h.in) / h.items) : 0, avgNoShip = h.items ? r2((h.in - h.ship) / h.items) : 0;
    if (h.ship) chk(T.avg === avgNoShip, `${k} Avg Each is the animals' price: by hand ${avgNoShip} without the $${h.ship} shipping charged (Money says ${T.avg}; with shipping it is ${avgHand})`);
  }
  // the Money tab's month tiles (kit), read from the screen
  log("\n== Money tab tiles (read from the screen) ==");
  await L.money(a);
  for (const ym of ["2027-01", "2026-12", "2026-11"]) {
    const s = a.card()._state; s.isoMoneyYm = ym; a.card()._render(); await tick(60);
    const st = a.$$(".k-stats.k-money .k-stat").map((x) => x.textContent.replace(/\s+/g, " ").trim());
    log(`${ym}:`, st.join(" | "));
    const h = H[ym], whole = (v) => Math.round(v);
    const nums = st.map((x) => +(x.match(/[−-]?\$[\d,]+/) || ["0"])[0].replace(/[$,]/g, "").replace("−", "-"));
    chk(nums[0] === whole(h.in) && nums[1] === whole(spentOf(h)) && nums[2] === whole(netOf(h)), `${ym} tiles = whole dollars of In ${h.in} / Spent ${spentOf(h)} / Net ${netOf(h)}`);
  }
  // See All Money's summary row, read from the screen on Last Month (Dec 2026) and Last Year (2026)
  log("\n== See All Money, the screen ==");
  await L.money(a); a.$("#moneyopen2").click(); await tick(150);
  const per = async (p) => { const b = a.$(`[data-mper="${p}"]`) || a.$$("button").find((x) => x.dataset && (x.dataset.mpreset === p || x.dataset.mq === p)); return b; };
  log("modal buttons:", L.btns(a).filter((x) => /mper|mq|mpreset|msheet/.test(x)).slice(0, 20).join(" "));
  log("summary (This Month):", (a.$(".msum") || { textContent: "(none)" }).textContent.replace(/\s+/g, " ").trim());
  // ---- Breeder Money ----
  log("\n== Breeder Money (isocharts.breeder) ==");
  const C = a.w.ARC.ISOCHARTS;
  for (const y of ["2026", "2027", "all"]) {
    const x = C.breeder(mo, y), t = x.total;
    log(`${y}: In ${t.in} · Out ${t.out} (buys ${t.buys}, fees ${t.fees}, postage ${t.postage}, refunds ${t.refunds}) · Profit ${t.profit} · Sold ${t.sold}`);
    log("   rows:", x.rows.map((r) => `${r.key}: in ${r.in} out ${r.out} profit ${r.profit} sold ${r.sold} avg ${r.avg == null ? "—" : r2(r.avg)}`).join(" | "));
    if (y !== "all") { const h = H[y]; chk(t.in === h.in && t.out === spentOf(h) && t.profit === netOf(h), `Breeder Money ${y} = Money ${y} (In ${h.in}, Out ${spentOf(h)}, Profit ${netOf(h)})`); }
  }
  const rp = C.breeder(mo, "2026").rows.find((r) => r.key === "Rubber Ducky");
  if (rp) chk(r2(rp.avg) === r2((75 - 12) / 5), `Breeder Money Rubber Ducky Avg per animal: by hand $${r2((75 - 12) / 5)} (75 less 12 shipping, / 5); it says $${r2(rp.avg)}`);
  // ---- the Money CSV ----
  log("\n== Money CSV (More › Export › Money) ==");
  const ex = a.card()._exportData("money"); const rows = parseCsv(ex.text); const head = rows[0];
  log("file:", ex.name, "· columns:", head.join(" | "));
  for (const r of rows.slice(1)) log("  ", r.join(" | "));
  const col = (n) => head.indexOf(n), num = (v) => (v === "" ? 0 : +v);
  for (const y of ["2026", "2027"]) {
    const R = rows.slice(1).filter((r) => r[0].startsWith(y)), sum = (kind, c) => r2(R.filter((r) => !kind || kind.includes(r[col("Kind")])).reduce((s, r) => s + num(r[col(c)]), 0));
    const gross = sum(["Sale", "Trade"], "Amount"), ship = sum(["Sale", "Trade"], "Shipping Charged"), post = sum(["Sale", "Trade"], "Postage Paid"), fees = sum(["Sale", "Trade"], "Fees"), refunds = sum(["Refund"], "Amount"), buys = sum(["Purchase"], "Amount");
    const net = r2(gross - fees - post - refunds - buys), h = H[y];
    log(`${y} from the CSV: gross ${gross} (shipping collected ${ship}) · fees ${fees} · postage ${post} · refunds ${refunds} · purchases ${buys} · net ${net}`);
    chk(gross === h.in && fees === h.fees && post === h.post && refunds === h.refunds && buys === h.buys && net === netOf(h), `CSV ${y} totals = Money ${y} (net ${netOf(h)})`);
  }
  log("CSV has a totals row or a per-year file:", rows.some((r) => /total/i.test(r.join(" "))) ? "yes" : "no", "· file name:", ex.name);
  log("\nerrors:", JSON.stringify(a.errs));
  log(bad ? `${bad} BAD` : "all ok");
  require("fs").writeFileSync(require("path").join(__dirname, "../out/s1-ledger.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
