// Card input rules and robustness: one set of number / date rules in every form, refusals start with ⚠️, one bad record
// never stops the card, tank editor rows, Archive arm timeout, wording (money tile, estimate, categories, count notes),
// Show More in Recent, Add / Edit Tank keeps typing on a tap outside, export fixes.
// The card runs on the app stand-in (LocalHass + FishLogic over a Store), as in the phone app.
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

// One card on its own data. without: scripts this "Home Assistant" doesn't have (the card must fall back).
async function boot(lists, { without = [] } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  // the page's clock can be moved forward (left open over midnight)
  const RD = w.Date; let shift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const SCRIPTS = Object.fromEntries(Object.entries(FishLogic.SCRIPTS).filter(([k]) => !without.includes(k)));
  const logic = { ...FishLogic, SCRIPTS, runScript: (store, svc, data, o) => (SCRIPTS[svc] ? FishLogic.runScript(store, svc, data, o) : Promise.resolve({ ok: false, error: `Service script.${svc} not found` })) };
  const local = LocalHass.createLocalHass(st, logic);
  const h = { w, st, local, calls: [], svc: [], toasts: [], failScript: null, failSvc: null };
  const hass = {
    ...local.hass,
    connection: {
      ...local.hass.connection,
      sendMessagePromise: async (m) => {
        h.calls.push({ service: m.service, data: m.service_data });
        // (several calls saved as one fish_batch: a failing call inside it fails alone, as it does one at a time)
        if (h.failScript && m.service === "fish_batch") {
          const calls = m.service_data.calls, bad = calls.map((c) => !!h.failScript(c.service, c.data)), rest = calls.filter((c, i) => !bad[i]);
          const r = rest.length ? await local.hass.connection.sendMessagePromise({ ...m, service_data: { ...m.service_data, calls: rest } }) : { response: { ok: false, results: [] } };
          const got = (r.response && r.response.results) || []; let k = 0;
          const results = calls.map((c, i) => (bad[i] ? { ok: false, error: "boom" } : got[k++]));
          return { ...r, response: { ...(r.response || {}), ok: results.some((x) => x && x.ok), results } };
        }
        return h.failScript && h.failScript(m.service, m.service_data) ? { response: { ok: false, error: "boom" } } : local.hass.connection.sendMessagePromise(m);
      },
    },
    callService: (d, s, x) => { h.svc.push({ s, x }); return h.failSvc && h.failSvc(s, x) ? Promise.reject(new Error("boom")) : local.hass.callService(d, s, x); },
  };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tankByName: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
  });
  return h;
}
(async () => {
  // US units only (Stephen, 24 Dec 2026): a new tank in gallons and inches, no metric choice; the readable size on the tile
  {
    const h = await boot({ tanks: [rec("Metric", { id: "m", name: "Metric", group: "Fish", volume: 64.8, volumeUnit: "L", dimL: 60, dimW: 30, dimH: 36, dimUnit: "cm", size: "64.8 L · 60 × 30 × 36 cm" })] });
    h.$("addtankbtn").click(); await tick();
    assert.ok(!h.$("ed_volumeUnit") && !h.$("ed_dimUnit"), "no unit choice: gallons and inches only");
    h.set("ed_name", "Test Tank 1");
    h.set("ed_dimL", "24"); h.set("ed_dimW", "12"); h.set("ed_dimH", "16"); await tick();
    assert.ok(h.$("ed_volcalc").textContent.startsWith("≈ 19.9 gal From Dimensions"), h.$("ed_volcalc").textContent);
    h.$("ed_usevol").click(); await tick();
    assert.strictEqual(h.$("ed_volume").value, "19.9", "Use fills Volume"); assert.ok(!h.$("ed_usevol"), "no Use once Volume matches");
    h.set("ed_volume", "21"); await tick(); assert.ok(h.$("ed_usevol"), "Use is back when Volume differs");
    // a "change" from leaving a box keeps the same Use button, so the tap lands on the first try
    const use1 = h.$("ed_usevol"); h.$("ed_dimH").dispatchEvent(new h.w.Event("change", { bubbles: true })); assert.strictEqual(h.$("ed_usevol"), use1);
    h.$("ed_usevol").click(); await tick(); assert.strictEqual(h.$("ed_volume").value, "19.9");
    h.$("edsave").click(); await tick(80);
    const t = h.tankByName("Test Tank 1");
    assert.deepStrictEqual([t.volume, t.volumeUnit, t.dimL, t.dimW, t.dimH, t.dimUnit, t.size], [19.9, "gal", 24, 12, 16, "in", "19.9 gal · 24 × 12 × 16 in"]);
    assert.ok([...h.R.querySelectorAll(".tile")].some((x) => x.textContent.includes("19.9 gal · 24 × 12 × 16 in")), "the tile shows the size");
    // a tank saved earlier in liters and centimeters reads in gallons and inches (to 0.1), and saves that way
    const m = h.card._model().tanks.find((x) => x.name === "Metric");
    assert.deepStrictEqual([m.volume, m.volumeUnit, m.dimL, m.dimW, m.dimH, m.dimUnit], [17.1, "gal", 23.6, 11.8, 14.2, "in"], "L / cm read as gal / in");
    await h.open("Metric"); h.$("editbtn").click(); await tick();
    assert.strictEqual(h.$("ed_volume").value, "17.1"); assert.strictEqual(h.$("ed_dimL").value, "23.6");
    h.set("ed_line", "x"); h.$("edsave").click(); await tick(80);
    const ms = h.tankByName("Metric");
    assert.deepStrictEqual([ms.volume, ms.volumeUnit, ms.dimL, ms.dimUnit], [17.1, "gal", 23.6, "in"], "saved in US units");
    h.R.getElementById("close")?.click(); await tick();
  }
  // only dimensions (inches): the size shows the calculated gallons; only a volume: just that; neither: no size
  {
    const h = await boot({ tanks: [] });
    const add = async (name, f) => { h.$("addtankbtn").click(); await tick(); h.set("ed_name", name); for (const [k, v] of Object.entries(f)) h.set(k, v, k.endsWith("Unit") ? "change" : "input"); h.$("edsave").click(); await tick(80); return h.tankByName(name); };
    assert.strictEqual((await add("Dims", { ed_dimL: "24", ed_dimW: "12", ed_dimH: "16" })).size, "≈19.9 gal · 24 × 12 × 16 in");
    const v = await add("Vol", { ed_volume: "29" }); assert.strictEqual(v.size, "29 gal"); assert.ok(v.dimL == null || v.dimL === "", "no dimensions stored");
    assert.strictEqual((await add("Part", { ed_dimL: "36", ed_dimH: "18" })).size, "36 × ? × 18 in");
    assert.ok(!(await add("None", {})).size, "no size");
    // bad numbers are refused with a toast and nothing is saved
    h.$("addtankbtn").click(); await tick(); h.set("ed_name", "Bad"); h.set("ed_volume", "-5"); h.$("edsave").click(); await tick(80);
    assert.strictEqual(h.last(), "⚠️ Volume Can't Be Negative"); assert.ok(!h.st.lists.tanks.some((x) => x.summary === "Bad"));
    h.set("ed_volume", ""); h.set("ed_dimW", "0"); h.$("edsave").click(); await tick(80);
    assert.strictEqual(h.last(), "⚠️ Width Must Be More Than 0");
    h.set("ed_dimW", "abc"); h.$("edsave").click(); await tick(80); assert.strictEqual(h.last(), "⚠️ Width Must Be A Number");
  }
  // an older free-text size: "20g" fills Volume in Edit Tank; text that doesn't read as a size is shown and kept
  {
    const h = await boot({ tanks: [rec("Old", { id: "o", name: "Old", group: "Fish", size: "20g" }), rec("Odd", { id: "d", name: "Odd", group: "Fish", size: "the big one" }), rec("Box", { id: "b", name: "Box", group: "Fish", size: "24 x 12 x 16\"" })] });
    const edit = async (name) => { await h.open(name); h.$("editbtn").click(); await tick(); };
    await edit("Old"); assert.strictEqual(h.$("ed_volume").value, "20"); assert.ok(!h.$("ed_volumeUnit"), "gallons (the only unit)");
    // (D9, test3153: a save with no change writes nothing, so the text stays as typed and is read again each time)
    h.$("edsave").click(); await tick(80); assert.strictEqual(h.last(), "No Changes"); assert.strictEqual(h.tankByName("Old").size, "20g"); assert.strictEqual(h.tankByName("Old").volume, undefined);
    h.R.getElementById("close")?.click(); await tick();
    await edit("Box"); assert.deepStrictEqual([h.$("ed_dimL").value, h.$("ed_dimW").value, h.$("ed_dimH").value], ["24", "12", "16"]);
    h.R.getElementById("edcancel").click(); await tick(); h.R.getElementById("close")?.click(); await tick();
    await edit("Odd"); assert.ok(h.R.querySelector(".modal").textContent.includes("Size Before: the big one"));
    h.set("ed_line", "x"); h.$("edsave").click(); await tick(80); assert.strictEqual(h.tankByName("Odd").size, "the big one", "kept while Volume and Dimensions are empty");
  }
  // an older tank saved with nothing changed is "No Changes" (no units written for empty fields)
  {
    const h = await boot({ tanks: [rec("Plain", { id: "p", name: "Plain", group: "Fish", wcDays: 7 })] });
    await h.open("Plain"); h.$("editbtn").click(); await tick(); h.$("edsave").click(); await tick(80);
    assert.strictEqual(h.last(), "No Changes");
  }
  // a new tank with Water Change Every left blank has no schedule (0)
  {
    const h = await boot({ tanks: [] });
    h.$("addtankbtn").click(); await tick(); h.set("ed_name", "Blank WC"); h.$("edsave").click(); await tick(80);
    assert.strictEqual(String(h.tankByName("Blank WC").wcDays), "0");
  }
  // a new tank's starting animals: a row with a count is logged as Added (with what was paid), like a Purchase
  {
    const h = await boot({ tanks: [] });
    h.$("addtankbtn").click(); await tick(); h.set("ed_name", "Crays 10");
    h.set("ed_started", "2026-12-13");
    const add = async () => { h.R.querySelector("[data-addrow=ls]").click(); await tick(); return [...h.R.querySelectorAll("#rows_ls .erow")].at(-1); };
    let row = await add(); row.querySelector(".r-name").value = "Dwarf crayfish"; row.querySelector(".r-count").value = "11"; row.querySelector(".r-paid").value = "40";
    row = await add(); row.querySelector(".r-name").value = "Feeder guppies";
    h.$("edsave").click(); await tick(150);
    assert.ok(/✅ .*· 1 Added Entry$/.test(h.last()), h.last());
    const t = h.tankByName("Crays 10");
    assert.deepStrictEqual(t.livestock.map(({ base, ...x }) => x), [{ name: "Dwarf Crayfish", count: 11 }, { name: "Feeder Guppies", count: null }], "the form's order (W1 29)");
    const e = h.st.lists.log.map((x) => P(x.description)).find((d) => d.type === "added");
    assert.deepStrictEqual([e.what, e.count, e.price, e.date, e.tankId, !!(e.fx && e.fx.made)], ["Dwarf Crayfish", 11, 40, "2026-12-13", t.id, true]);
    // Paid is only offered for a new tank
    await h.open("Crays 10"); h.$("editbtn").click(); await tick();
    assert.ok(!h.R.querySelector(".modal").classList.contains("newtank"));
  }
  // round 8: emptying Volume / Dimensions clears the readable size too; Paid needs a count; a failed Added entry
  // still puts the animals on the tank; Start This Tank on a tank dated ahead starts it today
  {
    const h = await boot({ tanks: [rec("V", { id: "v", name: "V", group: "Fish", volume: 20, volumeUnit: "gal", size: "20 gal", mystery: 1 }), rec("G", { id: "g", name: "G", group: "Fish", size: "20g" }), rec("P", { id: "p", name: "P", group: "Fish", planned: true, started: "2099-01-01" })] });
    for (const n of ["V", "G"]) {
      await h.open(n); h.$("editbtn").click(); await tick(); h.set("ed_volume", ""); h.$("edsave").click(); await tick(80);
      assert.strictEqual(h.tankByName(n).size, "", `${n}: size cleared with Volume`); h.R.getElementById("close")?.click(); await tick();
    }
    assert.strictEqual(h.tankByName("V").mystery, 1);
    await h.open("P"); h.R.querySelector("[data-start]").click(); await tick(80);
    const p = h.tankByName("P"); assert.ok(!p.planned && p.started <= "2098", `started today: ${p.started}`);
    h.R.getElementById("close")?.click(); await tick();
    h.$("addtankbtn").click(); await tick(); h.set("ed_name", "N1");
    const add = async () => { h.R.querySelector("[data-addrow=ls]").click(); await tick(); return [...h.R.querySelectorAll("#rows_ls .erow")].at(-1); };
    let row = await add(); row.querySelector(".r-name").value = "Neon"; row.querySelector(".r-paid").value = "12";
    h.$("edsave").click(); await tick(80); assert.strictEqual(h.last(), "⚠️ Paid For Neon Needs A Count");
    row.querySelector(".r-count").value = "6";
    row = await add(); row.querySelector(".r-name").value = "Guppy"; row.querySelector(".r-count").value = "3";
    h.failScript = (svc, d) => svc === "fish_log" && d.what === "Guppy";
    h.$("edsave").click(); await tick(150); h.failScript = null;
    assert.ok(/Not logged \(added to the tank only\): Guppy × 3/.test(h.last()), h.last());
    assert.deepStrictEqual(h.tankByName("N1").livestock.map((x) => [x.name, x.count]).sort(), [["Guppy", 3], ["Neon", 6]]);
  }
  // equipment rows: Title Case, and no "Never Logged" for gear that has no cleaning schedule
  {
    const n0 = new Date(), today = `${n0.getFullYear()}-${String(n0.getMonth() + 1).padStart(2, "0")}-${String(n0.getDate()).padStart(2, "0")}`; // the app follows the device clock
    const h = await boot({ tanks: [rec("Gq", { id: "gq", name: "Gq", group: "Fish", equipmentList: [{ name: "FX6", kind: "canister", every: 60, last: today }, { name: "Lamp", kind: "light" }] })] });
    await h.open("Gq");
    const rows = [...h.R.querySelectorAll(".kv.gear")].map((x) => x.textContent.replace(/\s+/g, " ").trim());
    assert.ok(/Canister.*Due In 60d.*Cleaned Today · Every 60 Days/.test(rows[0]) && !/Canister · Every/.test(rows[0]), rows[0]);
    assert.ok(/Lamp ?Light/.test(rows[1]) && /Never Logged/.test(rows[1]), rows[1]); // (R7 #30: a piece never logged with no schedule says so)
  }
  // a Dose needs a product
  {
    const h = await boot({ tanks: [rec("Dz", { id: "dz", name: "Dz", group: "Fish" })] });
    await h.open("Dz"); h.set("ev", "dose", "change"); await tick();
    h.set("f_amount", "2"); h.$("logbtn").click(); await tick(80);
    assert.strictEqual(h.last(), "⚠️ Type The Product"); assert.strictEqual(h.st.lists.log.length, 0);
  }
  // selling an animal from the tank: the category isn't asked (the one used before, else a guess); money is green in, red out
  {
    const lg = (id, d) => rec(id, { id, tankId: "cr", sortKey: 1, date: "2026-12-13", ...d });
    const h = await boot({ tanks: [rec("Cr", { id: "cr", name: "Cr", group: "Fish", livestock: [{ name: "Dwarf Crayfish", count: 11 }, { name: "Neon", count: 5 }] })],
      log: [lg("l1", { type: "added", what: "Dwarf Crayfish", count: 11, price: 80, cat: "Shrimp" })] });
    await h.open("Cr"); h.set("ev", "sale", "change"); await tick();
    assert.ok(/Category: Shrimp/.test(h.R.querySelector(".catline").textContent), "remembered category shown, not asked");
    h.set("f_count", "2"); h.set("f_price", "40"); h.$("logbtn").click(); await tick(100);
    const sale = h.st.lists.log.map((x) => P(x.description)).find((d) => d.type === "sale"); assert.strictEqual(sale.cat, "Shrimp");
    h.set("f_what_sel", "Neon", "change"); await tick(); assert.ok(/Category: Fish/.test(h.R.querySelector(".catline").textContent));
    h.$("f_catchg").click(); await tick(); assert.strictEqual(h.$("f_cat").tagName, "SELECT", "Change opens the list");
    const lines = [...h.R.querySelectorAll(".logline")].map((x) => x.innerHTML);
    assert.ok(lines.some((x) => /class="pos amtc">\$40/.test(x)) && lines.some((x) => /class="outc amtc">\$80/.test(x)), "sale green, purchase orange (as in Money)");
  }
  // a crayfish with no history is an invert
  {
    const h = await boot({ tanks: [rec("Cz", { id: "cz", name: "Cz", group: "Fish", livestock: [{ name: "Blue Crayfish", count: 3 }] })] });
    await h.open("Cz"); h.set("ev", "sale", "change"); await tick();
    assert.ok(/Category: Invertebrates/.test(h.R.querySelector(".catline").textContent));
  }
  // a tank with no water-change schedule shows no status line on its tile (Last WC says it all)
  {
    const h = await boot({ tanks: [rec("Nw", { id: "nw", name: "Nw", group: "Fish", wcDays: 0 }), rec("Sw", { id: "sw", name: "Sw", group: "Fish", wcDays: 7 })] });
    const tile = (n) => [...h.R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(n));
    assert.ok(!tile("Nw").querySelector(".tstat") && tile("Sw").querySelector(".tstat"));
  }
  // a count changed in Edit Tank is logged as a Count; a renamed row, a blank count and an untouched row are not
  {
    const h = await boot({ tanks: [rec("Ec", { id: "ec", name: "Ec", group: "Fish", livestock: [{ name: "Neon", count: 10 }, { name: "Cory", count: 4 }, { name: "Pleco", count: 1 }, { name: "Snail", count: null }] })] });
    await h.open("Ec"); h.$("editbtn").click(); await tick();
    const rows = [...h.R.querySelectorAll("#rows_ls .erow")];
    rows[0].querySelector(".r-count").value = "8";          // Neon 10 -> 8
    rows[1].querySelector(".r-name").value = "Corydoras";   // renamed, same count
    rows[3].querySelector(".r-count").value = "";           // stays blank
    h.R.querySelector("[data-addrow=ls]").click(); await tick();
    const nr = [...h.R.querySelectorAll("#rows_ls .erow")].at(-1); nr.querySelector(".r-name").value = "Otocinclus"; nr.querySelector(".r-count").value = "3";
    h.$("edsave").click(); await tick(200);
    assert.strictEqual(h.last(), "✅ Saved Ec · Count Logged · 1 Added Entry", h.last());
    const counts = h.st.lists.log.map((x) => P(x.description)).filter((d) => d.type === "count").map((d) => [d.what, d.count, d.note]).sort();
    assert.deepStrictEqual(counts, [["Neon", 8, "Changed in Edit Tank (was 10)"]]);
    // a new row with a count is logged as Added (W1 12)
    assert.deepStrictEqual(h.st.lists.log.map((x) => P(x.description)).filter((d) => d.type === "added").map((d) => [d.what, d.count]), [["Otocinclus", 3]]);
    const t = h.tankByName("Ec"); assert.deepStrictEqual(t.livestock.map((x) => [x.name, x.count]), [["Neon", 8], ["Corydoras", 4], ["Pleco", 1], ["Snail", null], ["Otocinclus", 3]]);
  }
  console.log("test58 ok");
})().catch((e) => { console.error(e); process.exit(1); });
