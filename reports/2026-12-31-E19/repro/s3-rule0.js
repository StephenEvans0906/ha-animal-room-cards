// E19 Rule 0: the same Money / CSV checks in Siphon (test/app-boot.js) and Corkbark (test/reptile-app-rig.js), through
// their own Sale and Purchase forms: totals by hand against Money and the Money CSV, and the Platform box carried over to
// the next sale (the shared Sale form, cards/shared.js:1597 / :1680).
// REPO=<checkout> node repro/s3-rule0.js   (out: out/s3-rule0.txt)
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/e19w";
const lines = []; const log = (...a) => { const t = a.join(" "); lines.push(t); console.log(t); };
let bad = 0; const chk = (ok, msg) => { if (!ok) bad++; log(`${ok ? "ok  " : "BAD "} ${msg}`); };
const r2 = (v) => Math.round(v * 100) / 100;
function parseCsv(t) { const rows = []; let row = [], cell = "", q = false; t = t.replace(/^\uFEFF/, ""); for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; } else if (ch === '"') q = true; else if (ch === ",") { row.push(cell); cell = ""; } else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; } else cell += ch; } if (cell || row.length) { row.push(cell); rows.push(row); } return rows; }
(async () => {
  // ---------------- Siphon ----------------
  log("== Siphon ==");
  const SB = require(path.join(REPO, "test/app-boot.js"));
  const h = await SB.boot({ now: "2026-12-28T10:00:00" }); await SB.seed(h);
  const card = h.card(), s = () => card._state, tick = h.tick;
  const tankId = String(card._model().tanks[0].id || "");
  const R = (sel) => h.R(sel);
  const put = (sel, v) => { const el = R(sel); if (!el) throw new Error("no " + sel); el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
  async function sSale(o) {
    Object.assign(s(), { modal: "sale", saleType: "Sold", saleFor: tankId, saleCat: null, saleWhat: null, open: null }); card._render(); await tick(80);
    const platBefore = R("#splatform") ? R("#splatform").value : "(no box)";
    if (o.what) { const sel = R("#swhat_sel"); if (sel) { const op = [...sel.options].find((x) => x.value === o.what); put("#swhat_sel", op ? o.what : "__other__"); await tick(60); } if (R("#swhat")) put("#swhat", o.what); } put("#sqty", String(o.qty)); put("#sprice", String(o.price)); if (o.buyer) put("#sbuyer", o.buyer); if (o.platform != null && R("#splatform")) put("#splatform", o.platform); if (o.fee != null && R("#sfee")) put("#sfee", String(o.fee)); if (o.date) put("#sdate", o.date);
    R("#ssave").click(); await tick(300); if (R("#ssave")) { R("#ssave").click(); await tick(300); }
    log(`sale ${o.date} ${o.what} $${o.price} (Platform box when the form opened: "${platBefore}"):`, h.toast().slice(0, 120));
    return platBefore;
  }
  await sSale({ what: "Ember Tetras", qty: 4, price: 20, buyer: "Ann", platform: "AquaBid", fee: 2.5, date: "2026-12-05" });
  const p2 = await sSale({ what: "Ember Tetras", qty: 2, price: 10, buyer: "Bo", date: "2026-12-12" });
  chk(p2 === "", `Siphon: a new sale's Platform box opens empty (it opened with "${p2}", the last sale's platform)`);
  Object.assign(s(), { modal: "buy", open: null }); card._render(); await tick(80);
  if (R("#bwhat")) { put("#bwhat", "Fish Food"); put("#bprice", "12.75"); if (R("#bdate")) put("#bdate", "2026-12-10"); R("#bsave").click(); await tick(300); if (R("#bsave")) { R("#bsave").click(); await tick(300); } log("buy:", h.toast().slice(0, 100)); }
  const M = h.w.ARC.MONEY, mo = card._model().money || {}; const sales = mo.moneySales || mo.sales || [], spends = mo.moneySpends || mo.spends || [];
  log("saved sales:", sales.map((e) => `${e.date} ${e.what} $${e.price} fee ${e.fee || (e.item && e.item._d.fee) || 0} platform "${(e.item && e.item._d.platform) || ""}"`).join(" | "));
  const T = M.totals(sales, spends, { k: "year", a: "2026" });
  log(`Money 2026: In ${T.in} · Spent ${T.spent} · Net ${T.net} · Avg ${T.avg}`);
  const ex = card._exportData("money", "2026"); const rows = parseCsv(ex.text.replace(/^\uFEFF/, "")), head = rows[0], col = (n) => head.indexOf(n);
  log("CSV", ex.name, "columns:", head.join(" | ")); rows.slice(1).forEach((r) => log("  ", r.join(" | ")));
  const gross = r2(rows.slice(1).filter((r) => r[col("Kind")] === "Sale").reduce((a, r) => a + (+r[col("Amount $")] || 0), 0)), fees = r2(rows.slice(1).reduce((a, r) => a + (+r[col("Fee $")] || 0), 0)), buys = r2(rows.slice(1).filter((r) => r[col("Kind")] !== "Sale").reduce((a, r) => a + (+r[col("Amount $")] || 0), 0));
  chk(gross === T.in && r2(fees + buys) === T.spent, `Siphon CSV 2026 sums (gross ${gross}, fees ${fees}, purchases ${buys}) = Money 2026 (In ${T.in}, Spent ${T.spent})`);
  // ---------------- Corkbark ----------------
  log("\n== Corkbark ==");
  const CB = require(path.join(REPO, "test/reptile-app-rig.js"));
  const c = await CB.boot({}, Date.parse("2026-12-28T15:00:00"));
  await c.addAnimal("Loki", { a_species: "Ball Python" });
  const cSale = async (o) => {
    await c.click('[data-act="tab"][data-t="money"]'); await c.click(c.$$('[data-act="sale"]')[0]); await CB.sleep(40);
    c.fill("m_what", o.what); c.fill("m_price", String(o.price)); if (o.count) c.fill("m_count", String(o.count)); if (o.buyer) c.fill("m_buyer", o.buyer); if (o.fee != null) c.fill("m_fee", String(o.fee)); if (o.date) c.fill("m_date", o.date);
    await c.click('[data-act="save"]'); await CB.sleep(60); if (c.$('[data-act="save"]') && c.$("#m_what")) { await c.click('[data-act="save"]'); await CB.sleep(60); } log(`sale ${o.date} ${o.what} $${o.price}:`, c.toast().slice(0, 100));
  };
  const cBuy = async (o) => {
    await c.click('[data-act="tab"][data-t="money"]'); await c.click(c.$$('[data-act="purchase"]')[0]); await CB.sleep(40);
    c.fill("m_what", o.what); c.fill("m_price", String(o.price)); if (o.date) c.fill("m_date", o.date);
    await c.click('[data-act="save"]'); await CB.sleep(60); if (c.$("#m_what")) { await c.click('[data-act="save"]'); await CB.sleep(60); } log(`buy ${o.date} ${o.what} $${o.price}:`, c.toast().slice(0, 100));
  };
  await cSale({ what: "Ball Python Hatchling", price: 150, count: 1, buyer: "Cy", fee: 12.4, date: "2026-12-03" });
  await cSale({ what: "Ball Python Hatchling", price: 175.5, count: 1, buyer: "Di", date: "2026-11-20" });
  await cBuy({ what: "Heat Mat", price: 32.99, date: "2026-12-08" });
  const cm = c.R.model.money; log("Corkbark model money keys:", Object.keys(cm).join(", "));
  const csv = c.R.csvOf("money"), cr = parseCsv(csv), chd = cr[0], cc = (n) => chd.indexOf(n);
  log("CSV columns:", chd.join(" | ")); cr.slice(1).forEach((r) => log("  ", r.join(" | ")));
  for (const y of ["2026"]) {
    const R2 = cr.slice(1).filter((r) => r[0].startsWith(y)), gross = r2(R2.filter((r) => r[cc("Type")] === "Sale").reduce((a, r) => a + +r[cc("Amount ($)")], 0)), fees = r2(R2.reduce((a, r) => a + (+r[cc("Fees ($)")] || 0), 0)), buys = r2(R2.filter((r) => r[cc("Type")] !== "Sale").reduce((a, r) => a + +r[cc("Amount ($)")], 0));
    const hand = { in: 325.5, spent: r2(12.4 + 32.99) };
    log(`Corkbark CSV ${y}: gross ${gross} · fees ${fees} · purchases ${buys} · net ${r2(gross - fees - buys)}`);
    chk(gross === hand.in && r2(fees + buys) === hand.spent, `Corkbark CSV ${y} = by hand (In ${hand.in}, Spent ${hand.spent})`);
  }
  // Corkbark's kit tiles for Dec and Nov 2026
  await c.click('[data-act="tab"][data-t="money"]');
  log("Corkbark Money tiles (Dec 2026):", c.$$(".k-stats.k-money .k-stat").map((x) => x.textContent.replace(/\s+/g, " ").trim()).join(" | "));
  chk(/\$150/.test(c.$$(".k-stats.k-money .k-stat")[0].textContent) && /\$45/.test(c.$$(".k-stats.k-money .k-stat")[1].textContent), "Corkbark Dec tiles: In $150, Spent $45 (32.99 + 12.40)");
  log(bad ? `${bad} BAD` : "all ok");
  fs.writeFileSync(path.join(__dirname, "../out/s3-rule0.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
