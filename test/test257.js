// Isopod Phase I8 (test257): Split into another or a new bin (two entries tied by `pair`, deleted and edited together),
// springtail cultures (own kind and care card, no mancae, no protein / calcium schedule), Supplies (todo.isopod_supplies:
// On Hand / Low / Expires, Used / Bought with Undo, header counts), online orders (Not Arrived Yet → Arrived with DOA /
// Cancel; the count waits), quarantine and treatment courses, the care card edited by hand, research optional.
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
const sq = (t) => String(t || "").replace(/\s+/g, " ").trim();
const L = w.customElements.get("isopod-room-card").IsoLogic;

function mount(lists, config = {}) {
  const subs = {}, calls = [], data = { "todo.isopods": [], "todo.isopod_log": [], "todo.isopod_notes": [], "todo.isopod_supplies": [], "todo.isopod_deleted": [], ...lists };
  const push = (e) => subs[e] && subs[e]({ items: data[e].map((x) => ({ ...x })) });
  let n = 0;
  const hass = { states: {}, connection: {
    subscribeMessage: (cb, m) => { subs[m.entity_id] = cb; setTimeout(() => push(m.entity_id), 0); return Promise.resolve(() => {}); },
    sendMessagePromise: async (m) => {
      if (m.service === "get_items") return { response: { [m.target.entity_id]: { items: data[m.target.entity_id].map((x) => ({ ...x })) } } };
      calls.push(JSON.parse(J(m)));
      const sd = m.service_data;
      if (m.service === "isopod_add") { data["todo.isopods"].push({ uid: `nb${++n}`, summary: sd.species, status: "completed", description: J({ id: `bin-ha-${n}` }) }); push("todo.isopods"); return { response: { ok: true, summary: `Added ${sd.species}.` } }; }
      if (m.service === "isopod_log") {
        // enough of script.isopod_log: counts for Split / Split In / Arrived, an open order waits
        const bin = data["todo.isopods"].find((b) => b.summary === sd.species), old = JSON.parse(bin.description), id = `ha-${++n}`;
        const d = { type: "event", id, date: sd.date || "2026-12-22", sortKey: w.Date.now() + n, species: sd.species, event: sd.event };
        ["qty", "note", "pair", "order", "price", "cat", "what"].forEach((k) => { const v = k === "qty" ? sd.quantity : sd[k]; if (v != null && v !== "") d[k] = String(v); });
        const q = +sd.quantity, cnt = old.count == null || old.count === "" ? null : +old.count;
        if (["Split", "Split In", "Arrived"].includes(sd.event) || (sd.event === "Bought" && sd.order !== "open")) {
          d.fx = { bin: sd.species, at: w.Date.now(), count: old.count ?? "" };
          old.count = sd.event === "Split" ? Math.max(0, (cnt || 0) - q) : (cnt || 0) + q;
        }
        bin.description = J(old);
        data["todo.isopod_log"].push({ uid: `u${id}`, summary: `Dec 22 · ${sd.species} · ${sd.event}${d.qty ? ` ${d.qty}` : ""}`, status: "needs_action", description: J(d) });
        push("todo.isopods"); push("todo.isopod_log");
        return { response: { ok: true, summary: `Dec 22 · ${sd.species} · ${sd.event}`, id } };
      }
      return { response: { ok: true, summary: "ok" } };
    } },
    callService: async (dm, sv, d) => {
      calls.push({ dm, sv, d: JSON.parse(J(d)) });
      const l = data[d.entity_id];
      if (sv === "add_item") l.push({ uid: `a${++n}`, summary: d.item, status: "needs_action", description: d.description });
      if (sv === "update_item") { const it = l.find((x) => x.uid === d.item); if (d.description) it.description = d.description; if (d.rename) it.summary = d.rename; if (d.status) it.status = d.status; }
      if (sv === "remove_item") { const i = l.findIndex((x) => x.uid === d.item); if (i >= 0) l.splice(i, 1); }
      push(d.entity_id);
    } };
  const card = w.document.createElement("isopod-room-card"); card.setConfig(config); w.document.body.appendChild(card);
  const notes = []; card.addEventListener("hass-notification", (e) => notes.push(e.detail));
  card.hass = hass;
  const R = card.shadowRoot;
  const h = { card, R, $: (id) => R.getElementById(id), calls, data, notes, last: () => (notes.length ? notes[notes.length - 1].message : ""),
    bin: (nm) => JSON.parse((data["todo.isopods"].find((x) => x.summary === nm) || {}).description || "null"),
    open: async (nm) => { [...R.querySelectorAll("[data-open]")].find((b) => b.dataset.open === nm).click(); await tick(); },
    pick: async (ev) => { R.getElementById("ev").value = ev; R.getElementById("ev").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(); } };
  return h;
}
const bin = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J({ id: `bin-${uid}`, care: { looks: "ok" }, ...d }) });

(async () => {
  // 1. Split into a new bin, then delete one half: both go, both counts come back
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", { count: 30 }), bin("b2", "Zebra", { count: 5 })] });
    await tick(); await h.open("Rubber Ducky");
    await h.pick("Split");
    assert.deepStrictEqual([...h.$("fsplit").options].map((o) => o.textContent), ["➕ New Bin"], "importfix: a bin it can't tell is the same line isn't offered");
    h.$("qty").value = "40"; h.$("logbtn").click(); await tick();
    assert.ok(/Only 30 Rubber Ducky In The Bin/.test(h.last()), h.last());
    h.$("fsplit").value = "\u0001new"; h.$("fsplitnew").value = "rubber ducky b"; h.$("qty").value = "10";
    h.$("logbtn").click(); await tick(150);
    assert.ok(h.bin("Rubber Ducky B"), "new bin, capitalized");
    assert.strictEqual(h.bin("Rubber Ducky").count, 20); assert.strictEqual(h.bin("Rubber Ducky B").count, 10);
    const halves = h.data["todo.isopod_log"].map((x) => JSON.parse(x.description));
    assert.strictEqual(halves.length, 2); assert.strictEqual(halves[0].pair, halves[1].pair);
    assert.ok(/Split 10 From Rubber Ducky Into Rubber Ducky B \(New Bin\) · Rubber Ducky Now 20/.test(h.last()), h.last());
    // edit one half's How Many: the other changes too
    const src = h.data["todo.isopod_log"].find((x) => JSON.parse(x.description).event === "Split");
    h.R.querySelector(`[data-editlog="${src.uid}"]`).click(); await tick();
    h.$("le_qty").value = "12"; h.$("lesave").click(); await tick(200);
    const after = h.data["todo.isopod_log"].map((x) => JSON.parse(x.description));
    assert.deepStrictEqual(after.map((d) => String(d.qty)), ["12", "12"], "both halves");
    assert.strictEqual(h.bin("Rubber Ducky").count, 18); assert.strictEqual(h.bin("Rubber Ducky B").count, 12);
    assert.ok(/Other Half Changed Too/.test(h.last()), h.last());
    // a half's bin can't be changed
    h.R.querySelector(`[data-editlog="${src.uid}"]`).click(); await tick();
    h.$("le_species").value = "Zebra"; h.$("lesave").click(); await tick(80);
    assert.ok(/Delete The Split And Split Again/.test(h.last()), h.last());
    h.$("lecancel").click(); await tick();
    // delete: both halves go, both counts back
    h.R.querySelector(`[data-del="${src.uid}"]`).click(); await tick(); h.R.querySelector(`[data-del="${src.uid}"]`).click(); await tick(250);
    assert.strictEqual(h.data["todo.isopod_log"].length, 0, "both halves deleted");
    assert.strictEqual(h.bin("Rubber Ducky").count, 30); assert.strictEqual(h.bin("Rubber Ducky B").count, undefined, "the new bin is uncounted again");
    assert.ok(/Other Half Deleted Too/.test(h.last()), h.last());
    h.card.remove();
  }
  // the count rule: a Split from before (a note, no fx) never moved a count
  {
    const B = (d) => ({ uid: "b", summary: "Bin", status: "needs_action", description: J(d) });
    const old = { type: "event", id: "s0", date: "2026-12-01", sortKey: 1, species: "Bin", event: "Split", note: "Split into (optional)" };
    assert.strictEqual(L.fix(B({ count: 30, countBase: { n: 30, at: 99 } }), [], { removed: [old] }).next.count, 30);
  }

  // 2. Online order: the count waits; Arrived adds the live ones (DOA noted); deleting the arrival reopens the order; Cancel
  {
    const h = mount({ "todo.isopods": [bin("b1", "Rubber Ducky", { count: 10 })] });
    await tick();
    h.$("buyopen").click(); await tick();
    h.$("bfor").value = "Rubber Ducky"; h.$("bfor").dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
    h.$("iorder").checked = true; h.$("iorder").dispatchEvent(new w.Event("change", { bubbles: true }));
    h.$("bwhat").value = "Rubber Ducky"; h.$("bqty").value = "10"; h.$("bprice").value = "60";
    h.$("bsave").click(); await tick(120);
    const ord = h.calls.find((c) => c.service === "isopod_log").service_data;
    assert.strictEqual(ord.order, "open"); assert.strictEqual(h.bin("Rubber Ducky").count, 10, "the count waits");
    assert.ok(/On Order/.test(sq(h.R.querySelector(".big").textContent)) && /📦 1 On Order/.test(sq(h.R.querySelector(".big").textContent)));
    await h.open("Rubber Ducky");
    assert.ok(/On Order/.test(sq(h.R.getElementById("ov").textContent)));
    h.R.querySelector("[data-arrive]").click(); await tick();
    assert.strictEqual(h.$("oalive").value, "10");
    h.$("oalive").value = "8"; h.$("odoa").value = "3"; h.$("oarrsave").click(); await tick(80);
    assert.ok(/Only 10 Were Ordered/.test(h.last()), h.last());
    h.$("odoa").value = "2"; h.$("oarrsave").click(); await tick(150);
    assert.strictEqual(h.bin("Rubber Ducky").count, 18);
    const od = JSON.parse(h.data["todo.isopod_log"][0].description);
    assert.deepStrictEqual([od.order, od.alive, od.doa], ["arrived", 8, 2]);
    assert.ok(/📦 Arrived: 8 Rubber Ducky \(2 DOA\) · Count Now 18/.test(h.last()), h.last());
    // Undo the arrival: the live ones go back off and the order is open again
    await h.notes.filter((x) => x.action).pop().action.action(); await tick(250);
    assert.strictEqual(h.bin("Rubber Ducky").count, 10);
    assert.strictEqual(JSON.parse(h.data["todo.isopod_log"][0].description).order, "open");
    // Cancel (tap twice): kept as a payment, marked cancelled
    h.R.querySelector("[data-cancelord]").click(); await tick(600); h.R.querySelector("[data-cancelord]").click(); await tick(80);
    assert.strictEqual(JSON.parse(h.data["todo.isopod_log"][0].description).order, "cancelled");
    assert.ok(/Delete It If You Were Refunded/.test(h.last()));
    h.card.remove();
  }

  // 3. Springtails: their own kind, no Mancae Spotted, no protein / calcium due, "Not Counted"
  {
    const h = mount({});
    await tick(); h.$("addbtn").click(); await tick();
    h.$("newkind").value = "springtail"; h.$("newname").value = "white springtails"; h.$("addgo").click(); await tick(120);
    assert.ok(!h.calls.some((c) => c.service === "isopod_add"), "no isopod research for a culture");
    const d = h.bin("White Springtails"); assert.strictEqual(d.kind, "springtail"); assert.ok(/Springtails/.test(d.care.name));
    const t = sq([...h.R.querySelectorAll(".tile")].find((x) => x.dataset.open === "White Springtails").textContent);
    assert.ok(/🌀 Springtails/.test(t) && !/Protein|Calcium/.test(t), t);
    await h.open("White Springtails");
    assert.ok(![...h.$("ev").options].some((o) => o.value === "Mancae Spotted"));
    // the care card edited by hand
    h.$("editcare").click(); await tick();
    h.$("ce_diet").value = "Yeast twice a week"; h.$("cesave").click(); await tick(80);
    const c2 = h.bin("White Springtails").care; assert.strictEqual(c2.diet, "Yeast twice a week"); assert.strictEqual(c2.edited, "2026-12-22");
    assert.ok(/Yeast twice a week/.test(sq(h.R.getElementById("ov").textContent)) && /Edited Dec 22/.test(sq(h.R.getElementById("ov").textContent)));
    h.card.remove();
  }

  // 4. Supplies: add, Used (Low), Undo, Expiring, header counts, edit, delete with Undo
  {
    const h = mount({});
    await tick();
    assert.ok(!h.R.querySelector(".sect2") || !/Supplies/.test(sq(h.R.querySelector("ha-card").textContent.replace("📦 Supplies", ""))), "no Supplies section while empty");
    h.$("supshow").click(); await tick();
    h.$("su_name").value = "leaf litter"; h.$("su_qty").value = "2"; h.$("su_unit").value = "Bags"; h.$("su_low").value = "1"; h.$("susave").click(); await tick(60);
    const it = () => h.data["todo.isopod_supplies"][0];
    assert.strictEqual(it().summary, "Leaf Litter");
    h.R.querySelector("[data-supused]").click(); await tick(60);
    assert.strictEqual(JSON.parse(it().description).qty, 1);
    assert.ok(/Leaf Litter: Used 1 · Now 1 Bag · Low/.test(h.last()), h.last());
    assert.ok(/1 Supply Low/.test(sq(h.R.querySelector(".big").textContent)));
    await h.notes.filter((x) => x.action).pop().action.action(); await tick(60);
    assert.strictEqual(JSON.parse(it().description).qty, 2, "Undo");
    h.R.querySelector("[data-supedit]").click(); await tick();
    h.$("su_exp").value = "2027-01-05"; h.$("susave").click(); await tick(60);
    assert.ok(/1 Supply Expiring/.test(sq(h.R.querySelector(".big").textContent)));
    h.R.querySelector("[data-supedit]").click(); await tick();
    h.$("sudel").click(); await tick(600); h.$("sudel").click(); await tick(60);
    assert.strictEqual(h.data["todo.isopod_supplies"].length, 0);
    await h.notes.filter((x) => x.action).pop().action.action(); await tick(60);
    assert.strictEqual(h.data["todo.isopod_supplies"].length, 1, "delete undone");
    h.card.remove();
  }

  // 5. Quarantine and treatment courses; research optional
  {
    const h = mount({
      "todo.isopods": [bin("b1", "Zebra", { count: 5 })],
      "todo.isopod_log": [{ uid: "t1", summary: "Dec 20 · Zebra · Treatment 14", status: "needs_action", description: J({ type: "event", id: "t1", date: "2026-12-20", sortKey: 1, species: "Zebra", event: "Treatment", qty: "14", note: "Predatory Mites" }) }],
    }, { research: false });
    await tick(); await h.open("Zebra");
    assert.ok(/🧪 Predatory Mites: Day 3 Of 14/.test(sq(h.R.getElementById("ov").textContent)));
    assert.ok(!h.$("rr"), "no Research button with research: false");
    h.$("editbtn").click(); await tick();
    h.$("ed_q").checked = true; h.$("ed_qdays").value = "30"; h.$("edsave").click(); await tick(80);
    assert.strictEqual(J(h.bin("Zebra").quarantine), J({ since: "2026-12-22", days: 30 }));
    assert.ok(/🩺 Quarantine: Day 1 Of 30 · Clears Jan 21, 2027/.test(sq(h.R.getElementById("ov").textContent)));
    h.$("close").click(); await tick();
    assert.ok(/🩺 Quarantine: 30 Days Left/.test(sq(h.R.querySelector(".tile").textContent)));
    const ds = h.card.dueSchedule(40); assert.ok(ds.some((x) => x.date === "2027-01-21" && x.named.includes("Quarantine Done: Zebra")), J(ds.filter((x) => x.named.length).map((x) => [x.date, x.named])));
    // a Treatment needs its days and what it is
    await h.open("Zebra"); await h.pick("Treatment");
    h.$("qty").value = "0"; h.$("fnote").value = "x"; h.$("logbtn").click(); await tick();
    assert.ok(/Days Must Be 1/.test(h.last()), h.last());
    h.card.remove();
  }
  console.log("test257 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
