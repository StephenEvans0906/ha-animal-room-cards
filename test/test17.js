// Fish Room card: Move, rack WC, name picker, never-logged gear, add Tank, Money tile, shrimp estimate.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"));

const J = JSON.stringify;
// Phoenix is UTC-7 all year. (Not toLocaleDateString("en-CA"): Node 24 writes that as 12/27/2026.)
const today = new Date(Date.now() - 7 * 3600000).toISOString().slice(0, 10);
const yr = today.slice(0, 4);

const calls = [];
const removals = [];
const toasts = [];
let nextId = 100;
let failSecondLog = false;

const data = {
  "todo.fish_tanks": [
    { uid: "t1", summary: "Community 40g", description: J({ id: "comm-40", group: "Fish", wcDays: 30, livestock: [{ name: "Neon Tetra", count: 12 }, { name: "Cory", count: 6 }], equipmentList: [{ name: "FX4", kind: "canister", every: 60, last: null }] }) },
    { uid: "t2", summary: "Hospital 10g", description: J({ id: "hosp-10", group: "Fish", wcDays: 30, livestock: [] }) },
    { uid: "t3", summary: "Blue Dreams", description: J({ id: "blue-dreams", group: "Shrimp", wcDays: 30, livestock: [{ name: "Blue Dream", count: 40 }] }) },
    { uid: "t4", summary: "Red Rili", description: J({ id: "red-rili", group: "Shrimp", wcDays: 30, livestock: [{ name: "Red Rili", count: 25 }] }) },
    { uid: "t5", summary: "Future Shrimp", description: J({ id: "fut-shrimp", group: "Shrimp", planned: true }) },
    { uid: "t6", summary: "Old Tank", description: J({ id: "old-tank", group: "Shrimp", archived: true }) },
  ],
  "todo.fish_log": [
    { uid: "l1", summary: "wc1", description: J({ id: "w1", tankId: "comm-40", type: "wc", pct: 20, date: today, sortKey: 1 }) },
    { uid: "l2", summary: "wc2", description: J({ id: "w2", tankId: "hosp-10", type: "wc", pct: 20, date: today, sortKey: 1 }) },
    { uid: "l3", summary: "wc3", description: J({ id: "w3", tankId: "blue-dreams", type: "wc", pct: 20, date: today, sortKey: 1 }) },
    { uid: "l4", summary: "wc4", description: J({ id: "w4", tankId: "red-rili", type: "wc", pct: 20, date: today, sortKey: 1 }) },
  ],
  "todo.fish_notes": [],
};

let pushCb = {};
const hass = {
  states: {},
  connection: {
    subscribeMessage: (cb, msg) => {
      pushCb[msg.entity_id] = cb;
      setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0);
      return Promise.resolve(() => {});
    },
    sendMessagePromise: async (m) => {
      calls.push({ service: m.service, data: m.service_data });
      if (m.service === "fish_log") {
        if (failSecondLog && m.service_data.type === "added") {
          return { response: { ok: false, error: "dest failed" } };
        }
        const id = "id_" + (++nextId);
        const item = { uid: "u_" + nextId, summary: `${m.service_data.type} ${m.service_data.tank}`, description: J({ id, ...m.service_data, date: today, sortKey: nextId }) };
        data["todo.fish_log"].push(item);
        if (pushCb["todo.fish_log"]) pushCb["todo.fish_log"]({ items: data["todo.fish_log"] });
        return { response: { ok: true, summary: item.summary, id } };
      }
      return { response: { ok: true, summary: `Saved ${m.service_data.tank || ""}` } };
    },
  },
  callService: async (d, s, x) => {
    if (d === "todo" && s === "remove_item") {
      removals.push(x.item);
      data[x.entity_id] = (data[x.entity_id] || []).filter((it) => it.uid !== x.item);
      if (pushCb[x.entity_id]) pushCb[x.entity_id]({ items: data[x.entity_id] });
    }
  },
};

const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ") : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));

const F = w.document.createElement("fish-room-card");
F.setConfig({});
w.document.body.appendChild(F);
F.hass = hass;
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail));

setTimeout(async () => {
  try {
    const r = F.shadowRoot;

    // 6a. Money empty message when no purchases or sales in the year
    assert.ok(r.getElementById("moneyopen").classList.contains("slim") && txt(r.getElementById("moneyopen")).includes("Money"), "nothing sold: a slim Money line");

    // 4. Never-logged equipment is due `every` days after the tank's start (W1 item 8; test91), not today
    assert.ok(!txt(r.querySelector(".head .big")).includes("Gear Due"), "never-logged equipment isn't due on day 1");
    const t1Tile = txt(r.querySelector("[data-open='t1']"));
    assert.ok(!t1Tile.includes("FX4"), "no gear badge yet: " + t1Tile);

    // 7. Shrimp detail screen: no "Not counted yet" or breeding lines without a Count
    r.querySelector("[data-open='t3']").click(); await tick();
    const shrimpNoCount = txt(r.querySelector(".modal"));
    assert.ok(!shrimpNoCount.includes("Not counted yet"), "no Not counted yet line");
    assert.ok(!shrimpNoCount.includes("Estimate"), "no Estimate without a Count");
    assert.ok(!shrimpNoCount.includes("Breeding"), "no breeding line");
    r.getElementById("close").click(); await tick();

    // Add a Count log for t3 and verify Estimate appears without old breeding/unlogged lines
    data["todo.fish_log"].push({ uid: "cnt1", summary: "count", description: J({ id: "c1", tankId: "blue-dreams", type: "count", count: 42, date: today, sortKey: 50 }) });
    pushCb["todo.fish_log"]({ items: data["todo.fish_log"] });
    await tick();
    r.querySelector("[data-open='t3']").click(); await tick();
    const shrimpWithCount = txt(r.querySelector(".modal"));
    assert.ok(shrimpWithCount.includes("Estimate") && shrimpWithCount.includes("≈42"), "Estimate shown when Count exists");
    assert.ok(!shrimpWithCount.includes("Unlogged breeding"), "no old unlogged breeding line");
    r.getElementById("close").click(); await tick();

    // 1. Move: open t1 (its never-cleaned FX4 says when it's due), click Move, save
    r.querySelector("[data-open='t1']").click(); await tick();
    assert.ok(/FX4.*Due In 60d.*Never Logged/.test(txt(r.querySelector(".modal"))), "FX4 Never Logged, due 60 days from the start");
    r.getElementById("movebtn").click(); await tick();
    const destOpts = [...r.getElementById("mv_dest").options].map((o) => o.value);
    assert.ok(destOpts.includes("hosp-10") && !destOpts.includes("old-tank") && !destOpts.includes("comm-40"), "dest select has other non-archived tanks only");
    r.getElementById("mv_dest").value = "hosp-10";
    r.getElementById("mv_what").value = "Neon Tetra";
    r.getElementById("mv_count").value = "5";
    toasts.length = 0; calls.length = 0; removals.length = 0;
    r.getElementById("mvsave").click(); await tick();
    assert.strictEqual(calls.length, 2, "Move makes two fish_log calls");
    assert.strictEqual(J(calls[0]), J({ service: "fish_log", data: { tank: "comm-40", type: "loss", what: "Neon Tetra", count: 5, note: "Moved to Hospital 10g", extra: { move: "out", moveTank: "hosp-10" } } }));
    assert.strictEqual(J(calls[1]), J({ service: "fish_log", data: { tank: "hosp-10", type: "added", what: "Neon Tetra", count: 5, note: "Moved from Community 40g", extra: { move: "in", moveTank: "comm-40" }, as_new: true } }));
    const moveToast = toasts.find((t) => t.message.includes("✅ Moved 5 Neon Tetra To Hospital 10g"));
    assert.ok(moveToast && moveToast.action, "Move shows one toast with Undo");
    assert.strictEqual(toasts.filter((t) => t.message.includes("Moved")).length, 1);
    await moveToast.action.action(); await tick();
    assert.strictEqual(removals.length, 2, "Move Undo removes both log entries");

    // 1b. Move rollback if second call fails
    failSecondLog = true;
    r.getElementById("movebtn").click(); await tick();
    r.getElementById("mv_dest").value = "hosp-10";
    r.getElementById("mv_what").value = "Cory";
    r.getElementById("mv_count").value = "2";
    toasts.length = 0; removals.length = 0;
    r.getElementById("mvsave").click(); await tick();
    assert.strictEqual(removals.length, 1, "Failed second Move call undoes first entry");
    assert.ok(toasts.some((t) => t.message.includes("dest failed")), "Toasts second call error");
    failSecondLog = false;
    r.getElementById("close")?.click(); await tick();

    // 3. Name picker in log form (loss/sale/count) + " · No Livestock Count Changed"
    r.querySelector("[data-open='t1']").click(); await tick();
    r.getElementById("ev").value = "loss"; r.getElementById("ev").dispatchEvent(new w.Event("change")); await tick();
    const sel = r.getElementById("f_what_sel");
    assert.ok(sel, "f_what_sel rendered for loss");
    assert.ok(!r.getElementById("f_what"), "f_what hidden until Other selected");
    toasts.length = 0;
    r.getElementById("f_count").value = "1";
    r.getElementById("logbtn").click(); await tick();
    assert.ok(toasts[0] && !toasts[0].message.includes("No Livestock Count Changed"), "matched livestock name has no suffix");

    sel.value = "__other__"; sel.dispatchEvent(new w.Event("change")); await tick();
    assert.ok(r.getElementById("f_what"), "Other reveals free-text f_what");
    r.getElementById("f_what").value = "Mystery Snail";
    r.getElementById("f_count").value = "1";
    toasts.length = 0;
    r.getElementById("logbtn").click(); await tick();
    assert.ok(toasts[0] && toasts[0].message.includes(" · No Livestock Count Changed"), "unmatched Other name appends suffix: " + (toasts[0] && toasts[0].message));
    r.getElementById("close").click(); await tick();

    // 2. Rack water change on Shrimp group
    const rackBtn = r.getElementById("rackwc");
    assert.ok(rackBtn && rackBtn.textContent.includes("Change"), "Shrimp section has Change button");
    rackBtn.click(); await tick();
    assert.strictEqual(r.getElementById("rwc_pct").value, "20", "default rack wc pct is 20");
    r.getElementById("rwc_pct").value = "25";
    calls.length = 0; toasts.length = 0; removals.length = 0;
    r.getElementById("rwcsave").click(); await tick();
    assert.strictEqual(calls.length, 2, "logs wc for 2 eligible shrimp tanks only (excludes planned & archived)");
    assert.strictEqual(J(calls.map((c) => c.data)), J([
      { tank: "blue-dreams", type: "wc", pct: 25 },
      { tank: "red-rili", type: "wc", pct: 25 },
    ]));
    const rwcToast = toasts.find((t) => t.message === "✅ Water Change Logged For 2 Tanks");
    assert.ok(rwcToast && rwcToast.action, "Rack WC shows one toast with Undo");
    await rwcToast.action.action(); await tick();
    assert.strictEqual(removals.length, 2, "Rack WC Undo removes all logged entries");

    // 5. Tank header button -> Add a Tank
    const addBtn = r.getElementById("addtankbtn");
    assert.ok(addBtn && addBtn.classList.contains("alt") && addBtn.textContent.includes("Tank"), "Header has Tank button with primary alt class");
    addBtn.click(); await tick();
    assert.ok(txt(r.querySelector(".modal .mhead")).includes("Add A Tank"), "modal title is Add A Tank");
    assert.strictEqual(r.getElementById("ed_name").value, "", "name input starts blank");
    calls.length = 0; toasts.length = 0;
    r.getElementById("edsave").click(); await tick();
    assert.strictEqual(calls.length, 0, "name required before calling fish_tank_update");
    assert.ok(toasts.some((t) => /give it a name/i.test(t.message)), "toasts missing name error");
    r.getElementById("ed_name").value = "Quarantine 20g";
    r.getElementById("ed_volume").value = "20";
    r.getElementById("edsave").click(); await tick();
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].service, "fish_tank_update");
    assert.strictEqual(calls[0].data.tank, "Quarantine 20g");
    assert.strictEqual(calls[0].data.add, true);
    assert.strictEqual(calls[0].data.changes.size, "20 gal"); assert.strictEqual(calls[0].data.changes.volume, 20);
    assert.ok(toasts.some((t) => t.message.includes("✅")), "toasts success on tank add");

    // 6b. Money tile with an expense in the year: hides empty message and shows expense category
    data["todo.fish_log"].push({ uid: "exp1", summary: "exp", description: J({ id: "e1", type: "expense", what: "Filter", price: 25, cat: "Equipment", date: `${yr}-02-01`, sortKey: 60 }) });
    pushCb["todo.fish_log"]({ items: data["todo.fish_log"] });
    await tick();
    // nothing sold, so the main page keeps the slim Money line; the popup files the purchase under Equipment
    r.getElementById("moneyopen").click(); await tick();
    r.querySelector('[data-mper="thisYear"]').click(); await tick(); r.querySelector('[data-mtab="cat"]').click(); await tick();
    const moneyTxt = txt(r.querySelector(".modal"));
    assert.ok(/Equipment\s*—\s*\$25/.test(moneyTxt), "expense category shown in the Money popup: " + moneyTxt.slice(0, 300));
    r.getElementById("close").click(); await tick();

    console.log("test17 ok");
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}, 50);
