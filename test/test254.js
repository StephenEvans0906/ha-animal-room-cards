// Isopod Phase I5 (test254): Money parity. Starter prices reach Money (Add Species logs them; older bins' starter prices are
// listed as a purchase on their Added day); purchases show How Many; a purchase of isopods into a bin adds to its count
// (only entries isopod_log counted: fx.count), or starts a New Bin; Sale has Platform and Fees and its category follows the
// bin; Purchase has From and Platform; rich Transactions, unpriced entries under Need A Look, General as no bin; the Money
// tile size setting.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
const w = dom.window;
const RealDate = w.Date, t0 = RealDate.now(), fixed = Date.parse("2026-12-22T19:00:00Z");
w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed + RealDate.now() - t0); } static now() { return fixed + RealDate.now() - t0; } };
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../app/www/isopodlogic.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/isopod-room-card.js"), "utf8"));
const J = JSON.stringify;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const L = w.customElements.get("isopod-room-card").IsoLogic;
const sq = (t) => String(t || "").replace(/\s+/g, " ").trim();

// 1. the count rule for purchases
{
  const B = (d) => ({ uid: "b", summary: "Bin", status: "needs_action", description: J(d) });
  const E = (...ds) => ds.map((d) => ({ it: { uid: d.id }, d }));
  const NOW = Date.now.call(w.Date);
  const counted = { type: "event", id: "p1", date: "2026-12-22", sortKey: NOW + 10, species: "Bin", event: "Bought", qty: 5, cat: "Isopods", fx: { at: NOW + 10, count: 10 } };
  const r = L.fix(B({ count: 15 }), E(counted), { added: [counted], pre: { count: 10 }, t0: NOW });
  assert.strictEqual(r.next.count, 15, "10 + 5");
  assert.strictEqual(L.fix(B(r.next), E(), { removed: [counted] }).next.count, 10, "deleting it takes them back off");
  // an old purchase (logged before purchases counted) or a starter culture never changed the count
  const old = { type: "event", id: "p2", date: "2026-12-09", sortKey: 5, species: "Bin", event: "Bought", qty: 10, cat: "Isopods" };
  assert.strictEqual(L.fix(B({ count: 12, countBase: { n: 12, at: NOW - 1 } }), E(), { removed: [old] }).next.count, 12);
  const starter = { ...counted, id: "p3", noCount: true, fx: { at: NOW + 20 } };
  assert.strictEqual(L.fix(B({ count: 10 }), E(starter), { added: [starter], pre: { count: 10 }, t0: NOW }).next.count, 10);
}

function mount(lists, handler) {
  const calls = [], data = { "todo.isopods": [], "todo.isopod_log": [], "todo.isopod_notes": [], ...lists };
  const hass = { states: {}, connection: {
    subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
    sendMessagePromise: async (m) => { if (m.service === "get_items") return { response: { [m.target.entity_id]: { items: data[m.target.entity_id] } } }; calls.push(JSON.parse(J(m))); return handler ? handler(m, data) : { response: { ok: true, summary: "ok", id: `id${calls.length}` } }; } },
    callService: async (dm, sv, d) => { calls.push({ dm, sv, d: JSON.parse(J(d)) }); if (sv === "remove_item") { const l = data[d.entity_id], i = l.findIndex((x) => x.uid === d.item); if (i >= 0) l.splice(i, 1); } } };
  const card = w.document.createElement("isopod-room-card"); card.setConfig({}); w.document.body.appendChild(card);
  const notes = []; card.addEventListener("hass-notification", (e) => notes.push(e.detail.message));
  card.hass = hass;
  const R = card.shadowRoot;
  return { card, R, $: (id) => R.getElementById(id), calls, data, notes, last: () => notes[notes.length - 1] || "", scripts: (n) => calls.filter((c) => c.service === n).map((c) => c.service_data) };
}
const ev = (uid, d) => ({ uid, summary: `${d.date} · ${d.species || "General"} · ${d.event}`, status: "needs_action", description: J({ type: "event", id: uid, sortKey: Date.parse(d.date), ...d }) });

(async () => {
  // 2. Money lists: How Many on purchases, a starter price with no purchase, unpriced under Need A Look, General = no bin
  {
    const h = mount({
      "todo.isopods": [
        { uid: "b1", summary: "Panda King", status: "needs_action", description: J({ added: "Dec 7, 2026", starterPrice: 45, starterSize: 12, care: {} }) },
        { uid: "b2", summary: "Rubber Ducky", status: "needs_action", description: J({ added: "2026-12-09", starterPrice: 80, care: {} }) },
      ],
      "todo.isopod_log": [
        ev("l1", { date: "2026-12-09", species: "Rubber Ducky", event: "Bought", qty: 10, price: 80, cat: "Isopods" }),
        ev("l2", { date: "2026-12-11", species: "", event: "Bought", price: 40, what: "Cappuccino", cat: "Isopods" }),
        ev("l3", { date: "2026-12-12", species: "Rubber Ducky", event: "Sold", qty: "3", what: "3ct", buyer: "Sam" }),
        ev("l4", { date: "2026-12-13", species: "Rubber Ducky", event: "Sold", qty: "2", price: "20", fee: "1.5", platform: "eBay", buyer: "Al" }),
      ],
    });
    await tick();
    const m = h.card._model().money;
    const buy = m.spends.find((e) => e.item.uid === "l1"); assert.strictEqual(buy.qty, 10, "How Many on a purchase");
    const st = m.spends.find((e) => e.starter); assert.ok(st && st.entity === "Panda King" && st.price === 45 && st.qty === 12 && st.date === "2026-12-07", J(st));
    assert.ok(!m.spends.some((e) => e.starter && e.entity === "Rubber Ducky"), "a starter price with its purchase logged isn't counted twice");
    assert.ok(m.spends.find((e) => e.item.uid === "l2").noTank, "General is no bin");
    assert.ok(m.unpriced.some((e) => e.item.uid === "l3") && !m.sales.some((e) => e.item.uid === "l3"), "a sale with no price is under Need A Look only");
    const fe = m.sales.find((e) => e.item.uid === "l4"); assert.deepStrictEqual([fe.fee, fe.platform], [1.5, "eBay"]);
    h.$("moneyopen").click(); await tick();
    const all = sq(h.R.getElementById("ov").textContent);
    assert.ok(/1 Needs A Look/.test(all), "Need A Look shown: " + all.slice(0, 400));
    h.$("msettings").click(); await tick();
    assert.ok(h.R.querySelector("#moneypref"), "tile size setting behind ⚙");
    assert.ok(h.R.querySelector("[data-mentry]") || h.R.querySelector(".mitem") || /Transactions/.test(all), "rich rows");
    // the starter row's sheet has no Edit / Delete
    h.R.querySelector('[data-mtab="txn"]') && h.R.querySelector('[data-mtab="txn"]').click(); await tick();
    const row = [...h.R.querySelectorAll("[data-mentry]")].find((x) => x.dataset.mentry === "starter:b1");
    assert.ok(row, "starter row listed"); row.click(); await tick();
    assert.ok(!h.$("mentryedit") && !h.$("mentrydel") && /Starter Price/.test(sq(h.R.querySelector("#mentry").textContent)));
    // Always Small
    if (!h.$("moneypref")) { h.$("msettings").click(); await tick(); }
    h.$("moneypref").value = "small"; h.$("moneypref").dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
    h.$("close").click(); await tick();
    assert.ok(h.R.querySelector("#moneyopen.slim"), "slim tile");
    w.localStorage.removeItem("arc/isopod-room-card/pref.moneyTile");
    h.card.remove();
  }
  // 3. Purchase into a bin (From, Platform, count note), Sale (Platform, Fees, category follows the bin)
  {
    const h = mount({ "todo.isopods": [{ uid: "b1", summary: "Rubber Ducky", status: "needs_action", description: J({ count: 10, care: {} }) }] });
    await tick();
    h.$("buyopen").click(); await tick();
    h.$("bfor").value = "Rubber Ducky"; h.$("bfor").dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
    h.$("bwhat").value = "Rubber Ducky"; h.$("bqty").value = "5"; h.$("bprice").value = "20";
    if (h.$("bseller")) h.$("bseller").value = "Isopod Shop"; if (h.$("bplatform")) h.$("bplatform").value = "Facebook";
    h.$("bsave").click(); await tick(80);
    const b = h.scripts("isopod_log")[0];
    assert.strictEqual(J(b), J({ event: "Bought", species: "Rubber Ducky", what: "Rubber Ducky", price: 20, cat: "Isopods", quantity: 5, seller: "Isopod Shop", platform: "Facebook" }));
    assert.ok(/Count Now 15/.test(h.last()), h.last());
    h.$("saleopen").click(); await tick();
    h.$("sfor").value = "Rubber Ducky"; h.$("sfor").dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
    assert.strictEqual(h.$("scat").value, "Isopods", "category follows the bin");
    h.$("sqty").value = "2"; h.$("sprice").value = "15"; h.$("sfee") && (h.$("sfee").value = "1.50"); h.$("splatform") && (h.$("splatform").value = "eBay");
    h.$("ssave").click(); await tick(80);
    const sd = h.scripts("isopod_log")[1];
    assert.strictEqual(sd.fee, 1.5); assert.strictEqual(sd.platform, "eBay");
    h.card.remove();
  }
  // 4. Purchase → New Bin: the bin is added, then its purchase is logged into it
  {
    const h = mount({});
    await tick();
    h.$("buyopen").click(); await tick();
    h.$("bfor").value = "\u0001new"; h.$("bfor").dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
    h.$("bwhat").value = "orange koi"; h.$("bqty").value = "25"; h.$("bprice").value = "35";
    h.$("bsave").click(); await tick(80);
    assert.strictEqual(J(h.scripts("isopod_add")[0]), J({ species: "Orange Koi" }));
    assert.strictEqual(J(h.scripts("isopod_log")[0]), J({ event: "Bought", species: "Orange Koi", what: "Orange Koi", price: 35, cat: "Isopods", quantity: 25 }));
    assert.ok(/Added Orange Koi With 25 From The Purchase/.test(h.last()), h.last());
    h.card.remove();
  }
  // 5. Edit Entry on a sale has Platform and Fees; on a purchase From and Platform
  {
    const h = mount({ "todo.isopods": [{ uid: "b1", summary: "Rubber Ducky", status: "needs_action", description: J({ care: {} }) }], "todo.isopod_log": [ev("l1", { date: "2026-12-12", species: "Rubber Ducky", event: "Sold", qty: "3", price: "9" }), ev("l2", { date: "2026-12-12", species: "Rubber Ducky", event: "Bought", qty: "3", price: "9" })] });
    await tick();
    [...h.R.querySelectorAll("[data-open]")][0].click(); await tick();
    h.R.querySelector('[data-editlog="l1"]').click(); await tick();
    assert.ok(h.$("le_platform") && h.$("le_fee") && !h.$("le_seller"));
    h.$("lecancel").click(); await tick();
    h.R.querySelector('[data-editlog="l2"]').click(); await tick();
    assert.ok(h.$("le_platform") && h.$("le_seller") && !h.$("le_fee"));
    h.card.remove();
  }
  console.log("test254 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
