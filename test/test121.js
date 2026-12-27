// Final review fixes, slice B (test121): gear dates follow Edit Entry and renames, one date source for Equipment, Due and
// Last Filter Clean, the shrimp Estimate, treatment twice, livestock names in toasts, logging checks, Search and Supplies.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();

async function boot(lists, { now = "2026-12-22T12:00:00" } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = function () { (w.__scrolled = w.__scrolled || []).push(this); }; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.FishLogic = FishLogic;
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    set: (id, v, ev = "change") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    tap: async (sel, ms = 200) => { const el = R.querySelector(sel); assert.ok(el, `${sel} is there`); el.click(); await tick(ms); },
    ov: () => sq(R.getElementById("ov") && R.getElementById("ov").textContent),
  });
  return h;
}
const logs = (h) => h.st.lists.log.map((x) => P(x.description));
const tankRec = (h, k = 0) => P(h.st.lists.tanks[k].description);
const piece = (h, n) => (tankRec(h).equipmentList || []).find((g) => g.name === n);
const open = async (h) => { if (!h.$("ov")) { h.R.querySelector("[data-open]").click(); await tick(); } };
const reopen = async (h) => { if (h.$("close")) { h.$("close").click(); await tick(); } await open(h); };
const gearRow = (h, n) => [...h.R.querySelectorAll("#ov .kv.gear")].find((r) => r.firstElementChild.firstChild.textContent.toLowerCase() === n.toLowerCase());
const gearLine = (h, n) => sq(gearRow(h, n).lastElementChild.innerHTML.replace(/<[^>]+>/g, " ")).replace(/&amp;/g, "&");
const lfc = (h) => sq((/Last Filter Clean(.*?)(Last |Livestock|$)/.exec(h.ov()) || [])[1]);
const editRow = (h, n) => [...h.R.querySelectorAll("#rows_gear .erow")].find((r) => r.querySelector(".r-name").value === n);
const change = (h, el, v) => { el.value = v; el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const uidOf = (h, id) => h.st.lists.log.find((x) => P(x.description).id === id).uid;
const editEntry = async (h, id, set) => {
  await open(h);
  h.R.querySelector(`[data-editlog="${uidOf(h, id)}"]`).click(); await tick();
  for (const [k, v] of Object.entries(set)) h.set(`le_${k}`, v, k === "what" ? "input" : "change");
  h.$("lesave").click(); await tick(250);
};
const delEntry = async (h, id) => { await open(h); const sel = `[data-del="${uidOf(h, id)}"]`; h.R.querySelector(sel).click(); await tick(); h.R.querySelector(sel).click(); await tick(300); };

const tankOf = (eq, more = {}) => rec("Planted", { id: "pl", name: "Planted", group: "Fish", wcDays: 0, started: "2026-01-01", livestock: [], equipmentList: eq, ...more });

(async () => {
  // 1. Edit Entry moves the gear's date: a clean re-dated or moved to another piece
  {
    const h = await boot({ tanks: [tankOf([{ name: "Canister", kind: "canister", every: 60, last: "2026-11-15" }, { name: "Sponge", kind: "sponge", every: 90, last: "2026-10-01" }])] });
    await open(h);
    gearRow(h, "Canister").querySelector("[data-gear]").click(); await tick(250);
    assert.strictEqual(piece(h, "Canister").last, "2026-12-22");
    const id = logs(h).find((d) => d.type === "filter").id;
    await editEntry(h, id, { date: "2026-12-01" });
    assert.strictEqual(piece(h, "Canister").last, "2026-12-01", "re-dated clean moves the date");
    await reopen(h);
    assert.ok(/^Due In 39d Cleaned 21d Ago · Every 60 Days/.test(gearLine(h, "Canister")), gearLine(h, "Canister"));
    await editEntry(h, id, { what: "Sponge" });
    assert.strictEqual(piece(h, "Canister").last, "2026-11-15", "Canister back to its date before");
    assert.strictEqual(piece(h, "Sponge").last, "2026-12-01", "Sponge takes the clean");
    const e = logs(h).find((d) => d.id === id);
    assert.deepStrictEqual(e.fx.gear, { Sponge: "2026-10-01" });
    await delEntry(h, id);
    assert.strictEqual(piece(h, "Sponge").last, "2026-10-01", "delete puts it back");
    assert.ok(/Tank Put Back/.test(h.last()) && /Cleaned · Sponge/.test(h.last()), h.last());
  }
  // 2. a piece renamed in Edit Tank keeps its entries; a removed piece's entries are no filter cleans
  {
    const h = await boot({ tanks: [tankOf([{ name: "Heater", kind: "heater", every: 30, last: "2026-11-30" }, { name: "FX4", kind: "canister", every: 60, last: "2026-11-20" }])] });
    await open(h);
    gearRow(h, "Heater").querySelector("[data-gear]").click(); await tick(250);
    assert.strictEqual(gearRow(h, "Heater").querySelector("[data-gear]").getAttribute("aria-label"), "Checked Heater");
    h.$("editbtn").click(); await tick();
    change(h, editRow(h, "Heater").querySelector(".r-name"), "Eheim Heater");
    h.$("edsave").click(); await tick(300);
    assert.ok(/^✅ Saved/.test(h.last()), h.last());
    const e = logs(h).find((d) => d.type === "filter");
    assert.deepStrictEqual([e.what, Object.keys(e.fx.gear)], ["Eheim Heater", ["Eheim Heater"]]);
    assert.ok(/Eheim Heater/.test(h.st.lists.log.find((x) => P(x.description).id === e.id).summary));
    await reopen(h);
    assert.strictEqual(lfc(h), "Fri, Nov 20 · FX4", "a heater check is no filter clean");
    await delEntry(h, e.id);
    assert.ok(/Checked · Eheim Heater · Tank Put Back/.test(h.last()), h.last());
    assert.strictEqual(piece(h, "Eheim Heater").last, "2026-11-30");
  }

  // 2a. gear names are saved capitalized: an old lowercase name becomes Title Case on the next save, and its entries follow
  {
    const h = await boot({ tanks: [tankOf([{ name: "heater", kind: "heater", every: 30, last: "2026-11-30" }])] });
    await open(h);
    gearRow(h, "heater").querySelector("[data-gear]").click(); await tick(250);
    h.$("editbtn").click(); await tick();
    h.$("edsave").click(); await tick(300);
    assert.ok(/^✅ Saved/.test(h.last()), h.last());
    assert.ok(piece(h, "Heater"), "saved as Heater");
    const e = logs(h).find((d) => d.type === "filter");
    assert.deepStrictEqual([e.what, Object.keys(e.fx.gear)], ["Heater", ["Heater"]], "its entry follows the new capitals");
    await reopen(h);
    await delEntry(h, e.id);
    assert.strictEqual(piece(h, "Heater").last, "2026-11-30", "deleting the entry still puts the date back");
  }

  // 2b. a removed piece's old entries don't count as filter cleans
  {
    const old = rec("x", { id: "o1", type: "filter", date: "2026-12-20", tankId: "pl", what: "Old heater", ts: 5, sortKey: 5 });
    const h = await boot({ tanks: [tankOf([{ name: "FX4", kind: "canister", every: 60, last: "2026-11-20" }])], log: [old] });
    await open(h);
    assert.strictEqual(lfc(h), "Fri, Nov 20 · FX4");
  }
  // 3. CO2 (two buttons): a Last Checked corrected in Edit Tank is what the line and Due both use
  {
    const h = await boot({ tanks: [tankOf([{ name: "CO2", kind: "co2", every: 30, last: "2026-12-10" }])] });
    await open(h);
    gearRow(h, "CO2").querySelector('[data-gact="Checked"]').click(); await tick(250);
    assert.ok(/^Due In 30d Checked Today/.test(gearLine(h, "CO2")), gearLine(h, "CO2"));
    h.$("editbtn").click(); await tick();
    editRow(h, "CO2").querySelector(".r-last").value = "2026-12-01";
    h.$("edsave").click(); await tick(300);
    await reopen(h);
    assert.ok(/^Due In 9d Checked 21d Ago · Every 30 Days/.test(gearLine(h, "CO2")), gearLine(h, "CO2"));
  }
  // 4. a cleared date: Equipment and Last Filter Clean agree (Never Logged, —)
  {
    const h = await boot({ tanks: [tankOf([{ name: "Canister", kind: "canister", every: 60, last: "2026-12-01" }])] });
    await open(h);
    gearRow(h, "Canister").querySelector("[data-gear]").click(); await tick(250);
    assert.strictEqual(lfc(h), "Tue, Dec 22 · Canister");
    h.$("editbtn").click(); await tick();
    editRow(h, "Canister").querySelector(".r-last").value = "";
    h.$("edsave").click(); await tick(300);
    await reopen(h);
    assert.ok(/^Overdue \d+d Never Logged · Every 60 Days/.test(gearLine(h, "Canister")), gearLine(h, "Canister"));
    assert.strictEqual(lfc(h), "—");
  }
  // 5. a piece added in Edit Tank remembers the day (due `every` days after that, not after the tank's start); the future
  //    date wording; 7. a piece with no schedule has its button and a Last line, no Due
  {
    const h = await boot({ tanks: [tankOf([{ name: "Heater", kind: "heater", last: "2026-12-19" }])] });
    await open(h);
    assert.strictEqual(gearLine(h, "Heater"), "Checked 3d Ago ✓ Checked");
    assert.ok(/Heater · No Schedule/.test(sq(gearRow(h, "Heater").firstElementChild.textContent)));
    h.$("editbtn").click(); await tick();
    editRow(h, "Heater").querySelector(".r-last").value = "2026-12-23";
    h.$("edsave").click(); await tick(200);
    assert.strictEqual(h.last(), "⚠️ That Last Checked For Heater Is In The Future");
    editRow(h, "Heater").querySelector(".r-last").value = "2026-12-19";
    h.R.querySelector("[data-addrow='gear']").click(); const nr = h.R.querySelector("#rows_gear .erow:last-child");
    change(h, nr.querySelector(".r-name"), "New Sponge"); change(h, nr.querySelector(".r-kind"), "sponge");
    h.$("edsave").click(); await tick(300);
    assert.strictEqual(piece(h, "New Sponge").added, "2026-12-22");
    assert.strictEqual(piece(h, "Heater").added, undefined, "an old piece isn't given one");
    await reopen(h);
    assert.ok(/^Due In 90d Never Logged · Every 90 Days/.test(gearLine(h, "New Sponge")), gearLine(h, "New Sponge"));
  }
  // 6. the tile says Overdue only for the late ones
  {
    const h = await boot({ tanks: [tankOf([{ name: "Sponge A", kind: "sponge", every: 30, last: "2026-11-22" }, { name: "HOB B", kind: "hob", every: 10, last: "2026-12-01" }])] });
    const tile = sq(h.R.querySelector("[data-open]").textContent);
    assert.ok(tile.includes("🧽 HOB B Overdue · Sponge A Due"), tile);
  }
  // 9. shrimp Estimate: a kind never counted counts from its Added
  {
    const L = (id, d) => rec(`2026-12 · ${id}`, { id, tankId: "sh", ...d });
    const h = await boot({
      tanks: [rec("Rack 1", { id: "sh", name: "Rack 1", group: "Shrimp", wcDays: 0, started: "2026-01-01", livestock: [{ name: "Blue Dream", count: 3 }, { name: "Crystal Red", count: 15 }] })],
      log: [L("a1", { type: "added", what: "Blue Dream", count: 20, date: "2026-12-01", ts: 1, sortKey: 1 }), L("c1", { type: "count", what: "Blue Dream", count: 3, date: "2026-12-10", ts: 2, sortKey: 2 }), L("a2", { type: "added", what: "Crystal Red", count: 15, date: "2026-12-15", ts: 3, sortKey: 3 })],
    });
    const tile = sq(h.R.querySelector("[data-open]").textContent);
    assert.ok(tile.includes("≈18 Shrimp") && !tile.includes("Basically Gone"), tile);
    await open(h);
    assert.ok(/Estimate≈18/.test(h.ov().replace(/\s/g, "")), h.ov().slice(0, 400));
  }
  // 10. the same treatment twice is refused; 13. dose unit with no amount, a Loss with no number, "Dosed That Day"
  {
    const tr = rec("x", { id: "tr1", type: "treat", what: "Prazipro", days: 5, date: "2026-12-21", tankId: "pl", ts: 1, sortKey: 1, dosed: true });
    const h = await boot({ tanks: [tankOf([], { livestock: [{ name: "Neon", count: 5 }] })], log: [tr] });
    await open(h);
    h.set("ev", "treat"); await tick();
    h.set("f_what", "prazipro"); h.set("f_days", "5");
    h.$("logbtn").click(); await tick(200);
    assert.strictEqual(h.last(), "⚠️ Prazipro Course Already Running · Day 2 Of 5");
    assert.strictEqual(logs(h).filter((d) => d.type === "treat").length, 1);
    assert.strictEqual(sq(h.$("f_tdosedl").textContent), "✅ Dosed Today");
    h.set("fdate", "2026-12-20");
    assert.strictEqual(sq(h.$("f_tdosedl").textContent), "✅ Dosed That Day");
    h.set("ev", "dose"); await tick();
    h.set("f_what", "Prime"); h.set("f_unit", "mL");
    h.$("logbtn").click(); await tick(200);
    assert.strictEqual(h.last(), "⚠️ Enter An Amount Or Clear The Unit");
    h.set("ev", "loss"); await tick();
    h.$("logbtn").click(); await tick(200);
    assert.strictEqual(h.last(), "⚠️ Enter How Many");
    // 11. a new kind typed in lowercase: the toast says it capitalized
    h.set("ev", "added"); await tick();
    h.set("f_what_sel", "__other__"); await tick();
    h.set("f_what", "tiger barb"); h.set("f_count", "4");
    h.$("logbtn").click(); await tick(250);
    assert.ok(/Tiger Barb Added To This Tank's Livestock/.test(h.last()), h.last());
    // the Row picker in Edit Entry names it capitalized too
    const id = logs(h).find((d) => d.type === "added").id;
    h.R.querySelector(`[data-editlog="${uidOf(h, id)}"]`).click(); await tick();
    h.set("le_what", "cherry barb", "input");
    const opts = [...h.$("le_into").options].map((o) => o.textContent);
    assert.ok(opts.includes("Rename This Row To Cherry Barb") && opts.includes("New Row: Cherry Barb"), opts.join(" | "));
  }
  // 14. Edit Tank: a count set to 0 says 0; a removed row logs a Count of 0 first (nothing for one already at 0)
  {
    const h = await boot({ tanks: [tankOf([], { livestock: [{ name: "Neon", count: 5 }, { name: "Guppy", count: 3 }, { name: "Snail", count: 0 }] })] });
    await open(h); h.$("editbtn").click(); await tick();
    const lsRow = (n) => [...h.R.querySelectorAll("#rows_ls .erow")].find((r) => r.querySelector(".r-name").value === n);
    lsRow("Neon").querySelector(".r-count").value = "0";
    lsRow("Guppy").querySelector(".rx").click(); lsRow("Snail").querySelector(".rx").click(); await tick();
    h.$("edsave").click(); await tick(400);
    assert.ok(/Logged 0: Guppy/.test(h.last()), h.last());
    const cs = logs(h).filter((d) => d.type === "count");
    assert.deepStrictEqual(cs.map((d) => [d.what, d.count, d.note]).sort(), [["Guppy", 0, "Removed in Edit Tank"], ["Neon", 0, "Changed in Edit Tank (was 5)"]]);
    assert.deepStrictEqual(tankRec(h).livestock.map((x) => x.name), ["Neon"]);
    await reopen(h);
    const recent = [...h.R.querySelectorAll("#ov .logline")].map((l) => sq(l.textContent));
    assert.ok(recent.some((x) => /Count · Neon · 0/.test(x)), recent.join(" | "));
  }
  // 14. Search: numeric dates, and the entry on that day first; opening one scrolls to it
  {
    const L = (id, d) => rec(`${d.date} · Planted · ${d.type}`, { id, tankId: "pl", ...d });
    const h = await boot({ tanks: [tankOf([])], log: [L("n1", { type: "note", note: "Gravel vac", date: "2026-12-10", ts: 1, sortKey: 1 }), L("t1", { type: "treat", what: "Salt", days: 10, date: "2026-12-01", ts: 2, sortKey: 2 })] });
    h.$("searchbtn").click(); await tick();
    h.set("sq", "12/10", "input"); await tick();
    const res = () => [...h.R.querySelectorAll("#sres [data-sle]")].map((b) => b.dataset.sle);
    assert.deepStrictEqual(res(), ["u-n1"], "12/10 finds the entry on that day only");
    h.set("sq", "12/10/26", "input"); await tick(); assert.deepStrictEqual(res(), ["u-n1"]);
    h.set("sq", "12/10/25", "input"); await tick(); assert.deepStrictEqual(res(), [], "another year");
    h.set("sq", "Dec 10", "input"); await tick();
    assert.strictEqual(res()[0], "u-n1", "the day itself first, then text matches (10 Days)");
    h.R.querySelector('#sres [data-sle="u-n1"]').click(); await tick(120);
    const ed = h.R.querySelector("#ov .logedit");
    assert.ok(ed && (h.w.__scrolled || []).includes(ed), "scrolled to the entry");
    assert.ok(ed.classList.contains("hiflash"), "flashed");
  }
  // 14. Supplies: 0 on hand is low; low and expiring counted apart; the orders link is the header itself; one Unarchive
  {
    const S = (id, d) => rec(d.name, { id, ...d });
    const order = rec("2026-12-20 · Planted · Purchase · Fire Red", { id: "o1", type: "expense", what: "Fire Red", count: 20, price: 40, cat: "Shrimp", order: "open", tankId: "pl", date: "2026-12-20", ts: 1, sortKey: 1 });
    const h = await boot({ tanks: [tankOf([]), rec("Old", { id: "old", name: "Old", group: "Fish", archived: true, livestock: [] })], log: [order], supplies: [S("s1", { name: "Prime", qty: 0 }), S("s2", { name: "Test Kit", qty: 3, expires: "2027-01-05" })] });
    const head = sq(h.R.querySelector(".head .big").textContent);
    assert.ok(head.includes("1 Supply Low · 1 Supply Expiring"), head);
    assert.ok(h.R.querySelector(".head .big #ordersopen"), "the header's On Order is the button");
    assert.ok(!h.R.querySelector(".ordersrow"), "no second link");
    h.R.querySelector('[data-open="u-old"], [data-arch="u-old"], [data-key="u-old"]')?.click(); await tick();
    if (!h.$("ov")) { h.card._state.open = "u-old"; h.card._render(); await tick(); }
    assert.strictEqual([...h.R.querySelectorAll("#ov button")].filter((b) => /Unarchive/.test(b.textContent)).length, 1, h.ov());
  }

  // 13. Edit Entry renaming an Added whose row other entries count on: kept on that row, and the toast says so
  {
    const h = await boot({ tanks: [tankOf([])] });
    await open(h);
    h.set("ev", "added"); await tick(); h.set("f_what_sel", "__other__"); await tick();
    h.set("f_what", "Neon"); h.set("f_count", "5"); h.$("logbtn").click(); await tick(250);
    h.set("ev", "loss"); await tick(); h.set("f_count", "1"); h.$("logbtn").click(); await tick(250);
    const id = logs(h).find((d) => d.type === "added").id;
    await editEntry(h, id, { what: "Neon Tetra" });
    assert.ok(/Row Kept As Neon/.test(h.last()), h.last());
  }
  console.log("test121 ok");
})().catch((e) => { console.error(e); process.exit(1); });
