// Isopod Phase I2 (test251): typed numbers and dates follow ARC.readNum / readDate; counts are numbers ("20-30" → 25,
// "1.5k" → 1500, "lots" has none) read the same way as script.isopod_log (cases checked against Home Assistant's own Jinja on
// 2026-12-23); selling or losing more than the bin holds is refused; toasts say "Count Now N"; an Edit Bin count change is
// logged as a Count Update.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
const w = dom.window;
const RealDate = w.Date, t0 = RealDate.now(), fixed = Date.parse("2026-12-08T19:00:00Z");
w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed + RealDate.now() - t0); } static now() { return fixed + RealDate.now() - t0; } };
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../app/www/isopodlogic.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/isopod-room-card.js"), "utf8"));
const J = JSON.stringify;
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const toasts = [];
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
const last = () => toasts[toasts.length - 1] || "";
const sq = (t) => String(t || "").replace(/\s+/g, " ").trim();

function mount(initial) {
  const subs = {}, calls = [], services = [];
  const data = { "todo.isopods": [], "todo.isopod_log": [], "todo.isopod_notes": [], ...initial };
  const hass = {
    states: {},
    connection: {
      subscribeMessage: (cb, msg) => { subs[msg.entity_id] = cb; setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
      sendMessagePromise: async (m) => { if (m.domain === "todo" && m.service === "get_items") { const e = m.target.entity_id; return { response: { [e]: { items: (data[e] || []).map((x) => ({ ...x })) } } }; } calls.push(JSON.parse(J(m))); return { response: { ok: true, summary: `${m.service_data.event || m.service} ok`, id: `id-${calls.length}` } }; },
    },
    callService: async (domain, service, d) => { services.push({ domain, service, d: JSON.parse(J(d)) }); },
  };
  const card = w.document.createElement("isopod-room-card");
  card.setConfig({}); w.document.body.appendChild(card); card.hass = hass;
  const R = card.shadowRoot;
  return { card, R, $: (id) => R.getElementById(id), calls, services, data, open: async (n) => { [...R.querySelectorAll("[data-open]")].find((b) => b.dataset.open === n).click(); await tick(); } };
}
const bin = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J({ care: { looks: "ok" }, ...d }) });

(async () => {
  // 1. the count rule, the same as Home Assistant's (live render of the script's macro)
  const cp = w.customElements.get("isopod-room-card").countParse;
  const HA = [["20-30", 25], ["1.5k", 1500], ["lots", null], ["~40", 40], ["1,500", 1500], ["25 to 34", 30], ["", null], [12, 12], ["About 40", 40], ["30+", 30], ["2.25k", 2250], ["7 - 8", 8]];
  for (const [v, n] of HA) assert.strictEqual(cp(v).n, n, `count ${J(v)}`);
  assert.strictEqual(cp("1,500").text, "", "a plain number with commas has no text");
  assert.strictEqual(cp("20-30").text, "20-30");

  // 2. shown: tile and Status
  {
    const h = mount({ "todo.isopods": [bin("b1", "Range", { count: "20-30" }), bin("b2", "Lots", { count: "lots" }), bin("b3", "Big", { count: 1500 })] });
    await tick();
    const tile = (n) => sq([...h.R.querySelectorAll(".tile")].find((t) => t.dataset.open === n).textContent);
    assert.ok(/About 25/.test(tile("Range")), tile("Range"));
    assert.ok(/Not Counted/.test(tile("Lots")), tile("Lots"));
    assert.ok(/About 1,500/.test(tile("Big")), tile("Big"));
    await h.open("Range");
    const count = sq([...h.R.querySelectorAll("#ov .kv")].find((k) => /^Count/.test(sq(k.textContent))).textContent);
    assert.strictEqual(count, "Count25 (20-30)");
    h.card.remove();
  }

  // 3. Log form rules
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", { count: "10" })] });
    await tick(); await h.open("Rubber Ducky");
    const pick = async (ev) => { h.$("ev").value = ev; h.$("ev").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(); };
    await pick("Count Update");
    h.$("qty").value = "a bunch"; h.$("logbtn").click(); await tick();
    assert.ok(/Range Like 20-30/.test(last()), last()); assert.strictEqual(h.calls.length, 0);
    h.$("qty").value = "20-30"; h.$("logbtn").click(); await tick(60);
    assert.strictEqual(h.calls[0].service_data.quantity, "20-30", "a range is sent as typed");
    assert.ok(/Count Now 25/.test(last()), last());
    await pick("Loss");
    h.$("qty").value = "12"; h.$("logbtn").click(); await tick();
    assert.ok(/Only 10 Rubber Ducky In The Bin/.test(last()), last()); assert.strictEqual(h.calls.length, 1);
    h.$("qty").value = "1.5"; h.$("logbtn").click(); await tick();
    assert.ok(/Whole Number/.test(last()), last());
    h.$("qty").value = "4"; h.$("fdate").value = "2027-01-05"; h.$("logbtn").click(); await tick();
    assert.ok(/In The Future/.test(last()), last()); assert.strictEqual(h.calls.length, 1);
    h.$("fdate").value = "2026-12-08"; h.$("logbtn").click(); await tick(60);
    assert.strictEqual(h.calls[1].service_data.quantity, 4);
    assert.ok(/Count Now 6/.test(last()), last());
    h.card.remove();
  }

  // 4. Sale form: more than the bin holds is refused
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", { count: "10" })] });
    await tick(); await h.open("Rubber Ducky");
    h.$("binsold").click(); await tick();
    h.$("sqty").value = "11"; h.$("sprice").value = "20"; h.$("ssave").click(); await tick();
    assert.ok(/Only 10 Rubber Ducky/.test(last()), last()); assert.strictEqual(h.calls.length, 0);
    h.$("sqty").value = "4"; h.$("ssave").click(); await tick(60);
    assert.strictEqual(h.calls.length, 1); assert.ok(/Count Now 6/.test(last()), last());
    h.card.remove();
  }

  // 5. Add Species: money and size rules
  {
    const h = mount({});
    await tick(); h.$("addbtn").click(); await tick();
    h.$("newname").value = "Zebra"; h.$("newprice").value = "abc"; h.$("addgo").click(); await tick();
    assert.ok(/Starter Price Must Be A Number/.test(last()), last()); assert.strictEqual(h.calls.length, 0);
    h.$("newprice").value = "1,250"; h.$("newsize").value = "12"; h.$("addgo").click(); await tick(60);
    assert.deepStrictEqual(h.calls[0].service_data, { species: "Zebra", count: "12", starterSize: 12, starterPrice: 1250 }); // no rough count: the starter size is the count
    h.card.remove();
  }

  // 6. Edit Bin: a count change is logged as a Count Update (the log explains the number); other fields saved directly
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", { count: "40", notes: "" })] });
    await tick(); await h.open("Rubber Ducky");
    h.$("editbtn").click(); await tick();
    assert.strictEqual(h.$("ed_count").value, "40");
    h.$("ed_count").value = "35"; h.$("ed_notes").value = "split soon";
    h.$("edsave").click(); await tick(60);
    const up = h.services.find((x) => x.service === "update_item");
    assert.ok(up, "notes saved"); const d = JSON.parse(up.d.description);
    assert.strictEqual(d.count, "40", "the count isn't written directly"); assert.strictEqual(d.notes, "split soon");
    assert.deepStrictEqual(h.calls[0].service_data, { species: "Rubber Ducky", event: "Count Update", quantity: 35, note: "Changed in Edit Bin (was 40)" });
    assert.ok(/Count Logged · Count Now 35/.test(last()), last());
    h.card.remove();
  }
  // a range shown as typed in Edit Bin
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", { count: 25, countNote: "20-30" })] });
    await tick(); await h.open("Rubber Ducky"); h.$("editbtn").click(); await tick();
    assert.strictEqual(h.$("ed_count").value, "20-30");
    h.$("edsave").click(); await tick();
    assert.strictEqual(last(), "No Changes");
    h.card.remove();
  }
  console.log("test251 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
