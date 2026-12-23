// Isopod Phase I3 (test252): the bin follows its log. Backdated entries never overwrite newer dates or check a bin off for a
// past week; delete and Undo put back what an entry changed (dates, tended check, problem, count) from its fx and the entries
// left; counts are its baseline plus Count / Sold / Traded / Loss in date order, so an edit, delete or backdate recounts;
// Undo for Tend All, Archive and Add Species.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
const w = dom.window;
// Tue Dec 22, 2026 noon Phoenix; the week started Mon Dec 21
const RealDate = w.Date, t0 = RealDate.now(), fixed = Date.parse("2026-12-22T19:00:00Z");
w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed + RealDate.now() - t0); } static now() { return fixed + RealDate.now() - t0; } };
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../app/www/isopodlogic.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/isopod-room-card.js"), "utf8"));
const J = JSON.stringify;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const L = w.customElements.get("isopod-room-card").IsoLogic;
const sk = (date, h = 12) => Date.parse(`${date}T00:00:00Z`) + 7 * 3600000 + h * 3600000;
const NOW = Date.now.call(w.Date);
const ent = (id, date, event, more = {}) => ({ type: "event", id, date, sortKey: sk(date), species: "Bin", event, ...more });
const E = (...ds) => ds.map((d) => ({ it: { uid: d.id, description: J(d) }, d }));
const B = (d, status = "needs_action") => ({ uid: "b1", summary: "Bin", status, description: J(d) });

// 1. dates: a removed entry gives back the newest of what it replaced and the entries left
{
  const mf = ent("e2", "2026-12-22", "Misted & Fed", { fx: { last_care: "Dec 15", status: "needs_action", at: NOW } });
  const r = L.fix(B({ last_care: "2026-12-22" }, "completed"), E(ent("e1", "2026-12-08", "Misted & Fed")), { removed: [mf] });
  assert.strictEqual(r.next.last_care, "2026-12-15", "back to what it replaced");
  assert.strictEqual(r.status, "needs_action", "no misting left this week");
  // another misting this week is left: still tended, last care that one
  const r2 = L.fix(B({ last_care: "2026-12-22" }, "completed"), E(ent("e1", "2026-12-21", "Misted & Fed")), { removed: [mf] });
  assert.strictEqual(r2.next.last_care, "2026-12-21"); assert.strictEqual(r2.status, "completed");
  // it was already tended before this entry: stays tended
  const mf3 = ent("e3", "2026-12-22", "Misted & Fed", { fx: { last_care: "2026-12-21", status: "completed", at: NOW } });
  assert.strictEqual(L.fix(B({ last_care: "2026-12-22" }, "completed"), E(), { removed: [mf3] }).status, "completed");
  // a backdated misting (last week) leaves a newer date and the tended check alone
  const back = ent("e4", "2026-12-14", "Misted & Fed");
  const r4 = L.fix(B({ last_care: "Dec 20" }), E(back), { added: [back] });
  assert.strictEqual(r4.next.last_care, "Dec 20", "the newer date stays (as stored)"); assert.strictEqual(r4.status, "needs_action");
  // deleting an entry the bin's date didn't come from changes nothing
  const r5 = L.fix(B({ protein: "2026-12-20" }), E(), { removed: [ent("e5", "2026-12-10", "Protein", { fx: { protein: "" } })] });
  assert.strictEqual(r5.next.protein, "2026-12-20");
  const r6 = L.fix(B({ protein: "2026-12-20" }), E(), { removed: [ent("e6", "2026-12-20", "Protein", { fx: { protein: "Dec 3" } })] });
  assert.strictEqual(r6.next.protein, "2026-12-03");
}
// 2. problem
{
  const mm = ent("p1", "2026-12-21", "Mold / Mites", { note: "white fuzz", fx: { problem: "" } });
  assert.strictEqual(L.fix(B({ problem: "Dec 21: white fuzz" }), E(), { removed: [mm] }).next.problem, "", "deleted: back to none");
  // a backdated Mold / Mites before a later Problem Cleared doesn't bring the problem back
  const cl = ent("p2", "2026-12-20", "Problem Cleared"), old = ent("p3", "2026-12-10", "Mold / Mites", { note: "mites" });
  assert.strictEqual(L.fix(B({ problem: "" }), E(old, cl), { added: [old] }).next.problem, "");
}
// 3. counts
{
  // a new sale after the baseline: 30 − 5
  const s1 = ent("c1", "2026-12-22", "Sold", { qty: "5", sortKey: NOW + 1000 });
  const r = L.fix(B({ count: 25 }), E(s1), { added: [s1], pre: { count: "30" }, t0: NOW });
  assert.strictEqual(r.next.count, 25); assert.deepStrictEqual([r.next.countBase.n, r.next.countBase.at], [30, NOW - 1]);
  // a backdated count of 40 (before the baseline, nothing between): the baseline becomes 40, the later sale still counts
  const cu = ent("c2", "2026-12-20", "Count Update", { qty: "40" });
  const bin1 = B({ count: 25, countBase: r.next.countBase });
  const r2 = L.fix(bin1, E(cu, s1), { added: [cu] });
  assert.strictEqual(r2.next.count, 35, "40 − 5");
  // delete the sale: 40
  const r3 = L.fix(B({ count: 35, countBase: r2.next.countBase }), E(cu), { removed: [s1] });
  assert.strictEqual(r3.next.count, 40);
  // an old sale (before the baseline, no later count) deleted: its animals come back
  const oldS = ent("c3", "2026-12-21", "Loss", { qty: "3" });
  const r4 = L.fix(B({ count: 40, countBase: { n: 40, at: NOW - 1 } }), E(), { removed: [oldS] });
  assert.strictEqual(r4.next.count, 43);
  // an old sale before a later count: the count already set the number
  const r5 = L.fix(B({ count: 40, countBase: { n: 40, at: NOW - 1 } }), E(cu), { removed: [ent("c4", "2026-12-15", "Sold", { qty: "9" })] });
  assert.strictEqual(r5.next.count, 40);
  // an old Count Update deleted: the number before it isn't known, so the count stays and says so
  const r6 = L.fix(B({ count: 40, countBase: { n: 40, at: NOW - 1 } }), E(), { removed: [cu] });
  assert.strictEqual(r6.next.count, 40); assert.ok(r6.kept);
  // a range counts as its middle and keeps the text; a sale after it drops the text
  const cr = ent("c5", "2026-12-22", "Count Update", { qty: "20-30", sortKey: NOW + 2000 });
  const r7 = L.fix(B({ count: 10 }), E(cr), { added: [cr], pre: { count: 10 }, t0: NOW });
  assert.deepStrictEqual([r7.next.count, r7.next.countNote], [25, "20-30"]);
  const s2 = ent("c6", "2026-12-22", "Sold", { qty: "5", sortKey: NOW + 3000 });
  const r8 = L.fix(B({ ...r7.next }), E(cr, s2), { added: [s2] });
  assert.strictEqual(r8.next.count, 20); assert.ok(!("countNote" in r8.next));
  // every bin it writes gets an id
  assert.ok(/^bin-/.test(r8.next.id));
}

// 3b. review fixes (2026-12-23)
{
  // editing the latest problem entry's note keeps the problem, with the new note
  const mm = ent("p9", "2026-12-21", "Mold / Mites", { note: "a", fx: { problem: "" } }), mm2 = { ...mm, note: "b" };
  assert.strictEqual(L.fix(B({ problem: "Dec 21: a" }), E(mm2), { removed: [mm], added: [mm2] }).next.problem, "Dec 21: b");
  // Undo of a bin's first count: no count again
  const cu = ent("k1", "2026-12-22", "Count Update", { qty: "40", sortKey: NOW + 10 });
  const first = L.fix(B({}), E(cu), { added: [cu], pre: {}, t0: NOW });
  assert.strictEqual(first.next.count, 40);
  const back = L.fix(B(first.next), E(), { removed: [cu] });
  assert.ok(!("count" in back.next) && !("countNote" in back.next), JSON.stringify(back.next));
  // editing an old Count Update (before the baseline) from 40 to 45: the count is 45, not "kept"
  const oc = ent("k2", "2026-12-15", "Count Update", { qty: "40" }), oc2 = { ...oc, qty: "45" };
  const ed = L.fix(B({ count: 40, countBase: { n: 40, at: NOW - 1 } }), E(oc2), { removed: [oc], added: [oc2] });
  assert.strictEqual(ed.next.count, 45); assert.ok(!ed.kept);
  // a backdated loss logged by voice after the baseline goes into it once; a later sale then counts from 27
  const vl = ent("k3", "2026-12-15", "Loss", { qty: "3", fx: { at: NOW + 50 } });
  const sale = ent("k4", "2026-12-22", "Sold", { qty: "5", sortKey: NOW + 100 });
  const v1 = L.fix(B({ count: 27, countBase: { n: 30, at: NOW - 1 } }), E(vl, sale), { added: [sale] });
  assert.strictEqual(v1.next.count, 22, "30 − 3 − 5");
  const v2 = L.fix(B(v1.next), E(vl, sale), { removed: [], added: [] });
  assert.strictEqual(v2.next.count, 22, "the voice loss isn't taken twice");
  // delete an older misting, then a newer one: back to the date before both (the newer entry's fx is repaired)
  const m1 = ent("m1", "2026-12-21", "Misted & Fed", { fx: { last_care: "2026-12-10", status: "needs_action", at: NOW } });
  const m2 = ent("m2", "2026-12-22", "Misted & Fed", { fx: { last_care: "2026-12-21", status: "completed", at: NOW + 5 } });
  const fixd = L.repairFx(m1, E(m2));
  assert.strictEqual(fixd.length, 1); assert.deepStrictEqual([fixd[0].d.fx.last_care, fixd[0].d.fx.status], ["2026-12-10", "needs_action"]);
  const after1 = L.fix(B({ last_care: "2026-12-22" }, "completed"), E(fixd[0].d), { removed: [m1] });
  const after2 = L.fix(B(after1.next, after1.status), E(), { removed: [fixd[0].d] });
  assert.deepStrictEqual([after2.next.last_care, after2.status], ["2026-12-10", "needs_action"]);
}

// 4. the card: delete, Undo, Tend All Undo, Archive Undo, Add Undo against a small stand-in for Home Assistant
function mount(lists) {
  const subs = {}, calls = [], data = { "todo.isopods": [], "todo.isopod_log": [], "todo.isopod_notes": [], "todo.isopod_supplies": [], "todo.isopod_deleted": [], ...lists };
  const push = (e) => subs[e] && subs[e]({ items: data[e].map((x) => ({ ...x })) });
  let n = 0;
  const hass = {
    states: {},
    connection: {
      subscribeMessage: (cb, msg) => { subs[msg.entity_id] = cb; setTimeout(() => push(msg.entity_id), 0); return Promise.resolve(() => {}); },
      sendMessagePromise: async (m) => {
        if (m.domain === "todo" && m.service === "get_items") { const e = m.target.entity_id; return { response: { [e]: { items: data[e].map((x) => ({ ...x })) } } }; }
        calls.push(JSON.parse(J(m)));
        const sd = m.service_data;
        if (m.service === "isopod_log") {
          // what script.isopod_log does (enough for these steps)
          const bin = data["todo.isopods"].find((b) => b.summary === sd.species), old = JSON.parse(bin.description);
          const id = `ha-${++n}`, date = sd.date || "2026-12-22", d = { type: "event", id, date, sortKey: sk(date) + n, species: sd.species, event: sd.event };
          if (sd.quantity != null) d.qty = String(sd.quantity);
          const nb = { ...old };
          if (sd.event === "Misted & Fed") { d.fx = { bin: sd.species, at: Date.now.call(w.Date), last_care: old.last_care || "", status: bin.status }; if (date > (old.last_care || "")) nb.last_care = date; if (date >= "2026-12-21") bin.status = "completed"; }
          if (sd.event === "Sold") { d.fx = { bin: sd.species, at: 0, count: old.count }; nb.count = Math.max(0, +old.count - +sd.quantity); }
          bin.description = J(nb);
          data["todo.isopod_log"].push({ uid: `u${id}`, summary: `Dec 22 · ${sd.species} · ${sd.event}${d.qty ? ` ${d.qty}` : ""}`, status: "needs_action", description: J(d) });
          push("todo.isopods"); push("todo.isopod_log");
          return { response: { ok: true, summary: `Dec 22 · ${sd.species} · ${sd.event}`, id } };
        }
        if (m.service === "isopod_add") {
          data["todo.isopods"].push({ uid: "new1", summary: sd.species, status: "completed", description: J({ count: sd.count }) });
          data["todo.isopod_log"].push({ uid: "addl", summary: `Dec 22 · ${sd.species} · Added`, status: "needs_action" });
          push("todo.isopods"); push("todo.isopod_log");
          return { response: { ok: true, summary: `Added ${sd.species}. Care research is running.` } };
        }
        return { response: { ok: true, summary: "ok" } };
      },
    },
    callService: async (domain, service, d) => {
      const list = data[d.entity_id];
      if (service === "update_item") { const it = list.find((x) => x.uid === d.item); if (d.description != null) it.description = d.description; if (d.status) it.status = d.status; if (d.rename) it.summary = d.rename; }
      if (service === "remove_item") { const i = list.findIndex((x) => x.uid === d.item); if (i >= 0) list.splice(i, 1); }
      push(d.entity_id);
    },
  };
  const card = w.document.createElement("isopod-room-card");
  card.setConfig({}); w.document.body.appendChild(card); card.hass = hass;
  const R = card.shadowRoot, notes = [];
  card.addEventListener("hass-notification", (e) => notes.push(e.detail));
  return { card, R, $: (id) => R.getElementById(id), calls, data, notes, last: () => (notes.length ? notes[notes.length - 1].message : ""), bin: (n) => { const b = data["todo.isopods"].find((x) => x.summary === n); return b && { ...JSON.parse(b.description), _status: b.status }; }, open: async (n) => { [...R.querySelectorAll("[data-open]")].find((b) => b.dataset.open === n).click(); await tick(); } };
}

(async () => {
  // misting then delete it: the bin goes back to due with its old date
  {
    const h = mount({ "todo.isopods": [{ uid: "b1", summary: "Rubber Ducky", status: "needs_action", description: J({ count: 30, last_care: "2026-12-15", care: { looks: "ok" } }) }] });
    await tick(); await h.open("Rubber Ducky");
    h.R.querySelector('[data-q="Misted & Fed"]').click(); await tick(80);
    assert.strictEqual(h.bin("Rubber Ducky")._status, "completed");
    const uid = h.data["todo.isopod_log"][0].uid;
    h.R.querySelector(`[data-del="${uid}"]`).click(); await tick(); h.R.querySelector(`[data-del="${uid}"]`).click(); await tick(120);
    const b = h.bin("Rubber Ducky");
    assert.strictEqual(b._status, "needs_action", "due again"); assert.strictEqual(b.last_care, "2026-12-15", "its old date back");
    assert.ok(/Deleted/.test(h.last()) && /Rubber Ducky Put Back/.test(h.last()), h.last());
    // a sale, then Undo from its toast: the count comes back
    h.$("binsold").click(); await tick();
    h.$("sqty").value = "5"; h.$("sprice").value = "20"; h.$("ssave").click(); await tick(120);
    assert.strictEqual(h.bin("Rubber Ducky").count, 25);
    const n = h.notes.filter((x) => x.action).pop();
    assert.ok(/Count Now 25/.test(n.message), n.message);
    await n.action.action(); await tick(200);
    assert.strictEqual(h.bin("Rubber Ducky").count, 30, "Undo put the count back");
    assert.ok(/Undone/.test(h.last()) && /Count Now 30/.test(h.last()), h.last());
    h.card.remove();
  }
  // Tend All: one Undo takes every misting back
  {
    const bins = ["A", "B"].map((x, i) => ({ uid: `b${i}`, summary: x, status: "needs_action", description: J({ last_care: "2026-12-15", care: {} }) }));
    const h = mount({ "todo.isopods": bins });
    await tick();
    h.$("tendall").click(); await tick(200);
    assert.deepStrictEqual(["A", "B"].map((x) => h.bin(x)._status), ["completed", "completed"]);
    const n = h.notes.filter((x) => x.action).pop(); assert.ok(/Tended 2 Bins/.test(n.message));
    await n.action.action(); await tick(2500);
    assert.deepStrictEqual(["A", "B"].map((x) => h.bin(x)._status), ["needs_action", "needs_action"], "both due again");
    assert.strictEqual(h.data["todo.isopod_log"].length, 0);
    h.card.remove();
  }
  // Archive, then Undo
  {
    const h = mount({ "todo.isopods": [{ uid: "b1", summary: "Zebra", status: "needs_action", description: J({ care: {} }) }] });
    await tick(); await h.open("Zebra");
    h.$("archbtn").click(); await tick(600); h.$("archbtn").click(); await tick();
    assert.ok(h.bin("Zebra").archived);
    const n = h.notes.filter((x) => x.action).pop(); await n.action.action(); await tick();
    assert.ok(!h.bin("Zebra").archived && h.bin("Zebra")._status === "needs_action", "back as it was");
    h.card.remove();
  }
  // Add Species, then Undo: the bin and its Added line go
  {
    const h = mount({});
    await tick(); h.$("addbtn").click(); await tick();
    h.$("newname").value = "Orange Koi"; h.$("addgo").click(); await tick(80);
    assert.ok(h.bin("Orange Koi"));
    const n = h.notes.filter((x) => x.action).pop(); await n.action.action(); await tick();
    assert.ok(!h.bin("Orange Koi"), "bin removed"); assert.strictEqual(h.data["todo.isopod_log"].length, 0, "Added line removed");
    h.card.remove();
  }
  console.log("test252 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
