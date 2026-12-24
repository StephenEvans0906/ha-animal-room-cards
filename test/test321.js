// Calculators in the Fish card (test321): 🧮 in the header and the links in a tank's popup open them, filled in from the
// tank (its Volume, or what its dimensions make); answers update as you type, with ⚠️ under a bad box; Copy; ✕ goes back
// to the tank; Save To Tank (size, with Undo), Save To Doses (a Regular Dose with its rate, kept by Edit Tank, with Undo),
// Start Treatment (the tank's Treatment form filled in, logged only by Log); refusals as ⚠️ toasts; no 🧮 without
// cards/calculators.js; tank names escaped.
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

async function boot(lists, { calc = true } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js"].concat(calc ? ["cards/calculators.js"] : [], ["cards/animal-room-cards.js"])) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [], copied: [] };
  w.ARC.copyText = async (t) => { h.copied.push(t); };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    lastT: () => h.toasts[h.toasts.length - 1],
    type: (id, v) => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); },
    pick: async (id, v) => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event("change", { bubbles: true })); await tick(); },
    tap: async (sel) => { const el = R.querySelector(sel); assert.ok(el, `${sel} is there`); el.click(); await tick(); },
    // an answer's text, a space between its parts, without the 📋 buttons
    out: (id) => { const el = R.getElementById(id); if (!el) return ""; const tw = w.document.createTreeWalker(el, 4), parts = []; let n; while ((n = tw.nextNode())) if (!n.parentNode.closest(".cxcp")) parts.push(n.textContent); return sq(parts.join(" ")); },
    tank: (id) => h.st.lists.tanks.map((x) => P(x.description)).find((t) => t.id === id),
  });
  return h;
}
const tanks = () => [
  rec("Reef 20", { id: "reef", name: "Reef 20", group: "Fish", wcDays: 7, volume: 20, volumeUnit: "gal", livestock: [{ name: "Clownfish", count: 2 }] }),
  rec("Shrimp Cube", { id: "cube", name: "Shrimp Cube", group: "Shrimp", wcDays: 7, dimL: 24, dimW: 12, dimH: 16, dimUnit: "in", livestock: [] }),
  rec("Bare <b>Tub</b>", { id: "tub", name: "Bare <b>Tub</b>", group: "Other", wcDays: 0, livestock: [], doses: [{ what: "prime", amount: 1, unit: "mL", every: 7 }] }),
];

(async () => {
  // ---- no calculators.js loaded (an older app copy): just 🔍, nothing breaks ----
  {
    const h = await boot({ tanks: tanks() }, { calc: false });
    assert.ok(h.$("searchbtn") && !h.$("calcopen"), "no 🧮 without the module");
    await h.tap("[data-open='u-reef']");
    assert.ok(!h.R.querySelector("[data-calc]"), "no calculator links in the popup");
  }
  const h = await boot({ tanks: tanks() });
  // ---- header: 🧮 beside 🔍 (they share one spot of the 2 × 2 phone header) ----
  {
    const b = h.$("calcopen");
    assert.ok(b && b.getAttribute("aria-label") === "Calculators" && b.parentNode === h.$("searchbtn").parentNode, "🧮 next to 🔍");
    assert.ok(b.parentNode.parentNode.classList.contains("hbtns"), "in the header buttons");
    assert.strictEqual(b.parentNode.parentNode.querySelectorAll(":scope > *").length, 4, "still four spots: Purchase, Sale, 🔍🧮, ➕ Tank");
    await h.tap("#calcopen");
    assert.ok(h.R.querySelector("#ov .calc"), "the popup opens");
    assert.strictEqual(sq(h.$("mtitle").textContent), "🧮 Calculators");
    assert.strictEqual(h.$("cx_tank").value, "", "three tanks: none picked");
    assert.strictEqual(J([...h.R.querySelectorAll("[data-cxtab]")].map((x) => sq(x.textContent))), J(["💧Water", "🧪Dosing", "💊Meds", "📐Volume", "🔁Units"]));
    assert.strictEqual(J([...h.R.querySelectorAll("[data-cxtab]")].map((x) => x.getAttribute("aria-label"))), J(["Water Change", "Dosing", "Medication", "Tank Volume", "Units"]), "each tab says its full name");
    assert.ok([...h.$("cx_tank").options].some((o) => o.textContent === "Bare <b>Tub</b>") && !h.R.querySelector("#cx_tank b"), "tank names escaped");
    // answers as typed, no redraw (the box keeps focus)
    h.type("cx_vol", "40"); h.type("cx_wcpct", "25");
    assert.ok(/Remove 10 gal.*Refill With 10 gal.*Left In The Tank 30 gal/.test(h.out("cr_wc")), h.out("cr_wc"));
    h.type("cx_vol", "abc");
    assert.strictEqual(h.out("ce_cx_vol"), "⚠️ Volume Must Be A Number", "a bad box says so under it");
    assert.strictEqual(h.out("cr_wc"), "", "and no answer from it");
    h.type("cx_vol", "-3"); assert.strictEqual(h.out("ce_cx_vol"), "⚠️ Volume Can't Be Negative");
    h.type("cx_vol", "9999999"); assert.strictEqual(h.out("ce_cx_vol"), "⚠️ Volume Looks Too Big (Over 100,000)");
    h.type("cx_vol", ""); assert.strictEqual(h.out("ce_cx_vol"), "", "blank: no warning");
    assert.ok(/Enter The Water Volume Above/.test(h.out("cr_wc")));
    // pick a tank: its volume goes in
    await h.pick("cx_tank", "u-reef");
    assert.strictEqual(h.$("cx_vol").value, "20"); assert.ok(!h.$("cx_volu") && /gal/.test(h.$("cx_vol").closest("label").textContent), "gallons (the only unit)");
    assert.strictEqual(h.out("cx_from"), "From Reef 20");
    assert.strictEqual(h.$("cx_wcpct").value, "25", "what was typed stays");
    assert.ok(/Remove 5 gal/.test(h.out("cr_wc")), h.out("cr_wc"));
    h.type("cx_vol", "18"); assert.strictEqual(h.out("cx_from"), "Reef 20 Is 20 gal", "typed over: says the tank's own");
    h.type("cx_vol", "20");
    // copy
    await h.tap("#cr_wc [data-cxcopy]");
    assert.strictEqual(h.copied[0], "5 gal"); assert.strictEqual(h.last(), "✅ Copied 5 gal");
    // the conditioner for the new water: Dosing with New Water filled in
    await h.tap("#cx_todose");
    assert.strictEqual(h.R.querySelector("[data-cxtab].on").dataset.cxtab, "dose");
    assert.strictEqual(h.$("cx_dnew").value, "5"); assert.ok(!h.$("cx_dnewu"), "gallons only");
    h.type("cx_damt", "5"); h.type("cx_dper", "50");
    assert.ok(/For 20 gal 2 mL.*New Water \(5 gal\) 0\.5 mL/.test(h.out("cr_dose")), h.out("cr_dose"));
    // two tabs later, still there
    await h.tap("[data-cxtab='units']"); await h.tap("[data-cxtab='dose']");
    assert.strictEqual(h.$("cx_damt").value, "5");
    // a dose with no product is refused; then saved to Reef 20 as a Regular Dose with its rate
    await h.tap("#cx_savedose");
    assert.strictEqual(h.last(), "⚠️ Type The Product");
    h.type("cx_dprod", "Prime");
    await h.tap("#cx_savedose"); await tick(80);
    assert.strictEqual(J(h.tank("reef").doses), J([{ what: "Prime", amount: 2, unit: "mL", rate: { amt: 5, unit: "mL", per: 50, perUnit: "gal" } }]));
    assert.strictEqual(h.last(), "✅ Saved To Reef 20's Doses: Prime 2 mL (5 mL Per 50 gal) · New Regular Dose");
    assert.strictEqual(h.lastT().action.text, "Undo");
    // Undo puts the old list back
    await h.lastT().action.action(); await tick(80);
    assert.strictEqual(J(h.tank("reef").doses || []), "[]", "undone");
    assert.strictEqual(h.last(), "↩️ Undone: Prime Dose Put Back");
    await h.tap("#cx_savedose"); await tick(80);
    assert.strictEqual(h.tank("reef").doses.length, 1);
    // an Undo once the doses changed again says so and changes nothing
    const undoOld = h.lastT().action.action;
    h.type("cx_damt", "10"); await h.tap("#cx_savedose"); await tick(80);
    assert.strictEqual(h.tank("reef").doses[0].amount, 4, "the same product is updated in place");
    assert.ok(!/New Regular Dose/.test(h.last()), h.last());
    await undoOld(); await tick(80);
    assert.strictEqual(h.last(), "⚠️ Couldn't Undo: Reef 20 Changed Since"); assert.strictEqual(h.tank("reef").doses[0].amount, 4);
  }
  // ---- a tank popup's links: filled in from that tank; ✕ goes back to the tank ----
  {
    await h.tap("#close");
    assert.ok(!h.R.querySelector("#ov"), "closed (opened from the header)");
    await h.tap("[data-open='u-cube']");
    // the footer link, and the Log Something links for Water Change, Dose and Treatment
    const foot = h.R.querySelector(".foot [data-calc]"); assert.ok(foot && sq(foot.textContent) === "🧮 Calculators");
    await h.pick("ev", "wc");
    assert.strictEqual(sq(h.R.querySelector("#ov [data-calc='wc']").textContent), "🧮 Water Change Calculator");
    await h.pick("ev", "dose"); assert.ok(h.R.querySelector("#ov [data-calc='dose']"));
    await h.pick("ev", "treat"); assert.ok(h.R.querySelector("#ov [data-calc='med']"));
    await h.pick("ev", "note"); assert.ok(!h.R.querySelector("#ov [data-calc='med']") && !h.R.querySelector("#ov [data-calc='wc']"));
    await h.pick("ev", "wc");
    h.$("f_pct").value = "35"; h.$("fnote").value = "Typed first";
    await h.tap("#ov [data-calc='wc']");
    assert.strictEqual(h.$("cx_tank").value, "u-cube");
    assert.strictEqual(h.$("cx_vol").value, "19.9", "a tank with only dimensions: what they make");
    assert.strictEqual(h.out("cx_from"), "From Shrimp Cube (From Its Dimensions)");
    await h.tap("#close");
    assert.strictEqual(h.card._state.open, "u-cube", "✕ goes back to the tank");
    assert.strictEqual(J([h.$("ev").value, h.$("f_pct").value, h.$("fnote").value]), J(["wc", "35", "Typed first"]), "what was typed in Log Something is still there");
    assert.ok(h.R.querySelector("#ov .foot"), "the tank's popup is showing");
    // Tank Volume from that tank: its dimensions are in the boxes
    await h.tap(".foot [data-calc]"); await h.tap("[data-cxtab='vol']");
    assert.strictEqual(J(["cx_vl", "cx_vw", "cx_vh", "cx_vdu", "cx_vou"].map((id) => h.$(id).value)), J(["24", "12", "16", "in", "gal"]));
    assert.ok(/Rectangle 19\.9 gal/.test(h.out("cr_vol")), h.out("cr_vol"));
    // Save To Tank: the volume (and dimensions), with Undo
    h.type("cx_vh", "18");
    assert.ok(/Rectangle 22\.4 gal/.test(h.out("cr_vol")), h.out("cr_vol"));
    await h.tap("#cx_savevol"); await tick(80);
    let t = h.tank("cube");
    assert.strictEqual(J([t.volume, t.volumeUnit, t.dimL, t.dimW, t.dimH, t.dimUnit, t.size]), J([22.4, "gal", 24, 12, 18, "in", "22.4 gal · 24 × 12 × 18 in"]));
    assert.strictEqual(h.last(), "✅ Saved To Shrimp Cube: 22.4 gal · 24 × 12 × 18 in");
    assert.strictEqual(h.$("cx_vol").value, "22.4", "the water volume follows");
    await h.tap("#cx_savevol"); assert.strictEqual(h.last(), "No Changes", "saved twice: nothing to change");
    h.type("cx_vh", "16"); await h.tap("#cx_savevol"); await tick(80);
    const undo = h.lastT().action.action; await undo(); await tick(80);
    t = h.tank("cube");
    assert.strictEqual(J([t.volume, t.dimH]), J([22.4, 18]), "Undo puts back the size before that save");
    assert.strictEqual(h.last(), "↩️ Undone: Size Put Back");
    // cylinder: only the volume is saved (its diameter isn't a length × width)
    await h.tap("[data-cxshape='cyl']");
    h.type("cx_vd", "12"); h.type("cx_vh", "18");
    assert.ok(/Cylinder 8\.8 gal/.test(h.out("cr_vol")), h.out("cr_vol"));
    await h.tap("#cx_savevol"); await tick(80);
    t = h.tank("cube"); assert.strictEqual(J([t.volume, t.dimL, t.dimH, t.size]), J([8.8, "", "", "8.8 gal"]), "a cylinder clears the old L × W × H");
    // a bad box is refused with its own words
    h.type("cx_vd", "x"); await h.tap("#cx_savevol"); assert.strictEqual(h.last(), "⚠️ Diameter Must Be A Number");
    h.type("cx_vd", ""); await h.tap("#cx_savevol"); assert.strictEqual(h.last(), "⚠️ Enter Every Measurement");
    // no tank: refused
    await h.pick("cx_tank", "");
    h.type("cx_vd", "12"); await h.tap("#cx_savevol"); assert.strictEqual(h.last(), "⚠️ Pick A Tank To Save This To");
    assert.strictEqual(h.out("cx_savevolnote"), "Pick A Tank Above To Save This To It");
    await h.tap("#close"); assert.strictEqual(h.card._state.open, "u-cube", "opened from the tank: ✕ goes back to it whatever is picked");
    await h.tap("#close"); if (h.R.querySelector("#ov")) await h.tap("#close"); assert.ok(!h.R.querySelector("#ov"), "the typed note asks once, then closes");
  }
  // ---- saved rates are offered again; Edit Tank keeps a dose's rate ----
  {
    await h.tap("#calcopen"); await h.tap("[data-cxtab='dose']");
    const chip = h.R.querySelector("[data-cxrate='0']");
    assert.ok(chip && sq(chip.textContent) === "Prime · 10 mL / 50 gal", chip && chip.textContent);
    await h.tap("[data-cxtab='vol']"); await h.tap("[data-cxshape='rect']"); h.type("cx_vl", "30"); h.type("cx_vw", "12"); h.type("cx_vh", "12");
    await h.pick("cx_tank", "u-tub"); assert.strictEqual(J(["cx_vl", "cx_vw", "cx_vh"].map((id) => h.$(id).value)), J(["", "", ""]), "another tank: the last one's measurements go");
    await h.tap("[data-cxtab='dose']");
    assert.strictEqual(h.out("cx_from"), "Bare <b>Tub</b> has no size yet. 📐 Tank Volume can work it out.");
    assert.strictEqual(h.$("cx_vol").value, "");
    await h.tap("[data-cxrate='0']");
    assert.strictEqual(J(["cx_dprod", "cx_damt", "cx_dunit", "cx_dper"].map((id) => h.$(id).value)), J(["Prime", "10", "mL", "50"])); assert.ok(!h.$("cx_dperu"), "per gallons (the only unit)");
    await h.tap("#cx_savedose"); assert.strictEqual(h.last(), "⚠️ Enter The Water Volume");
    h.type("cx_vol", "5");
    await h.tap("#cx_savedose"); await tick(80);
    assert.strictEqual(J(h.tank("tub").doses), J([{ what: "prime", amount: 1, unit: "mL", every: 7, rate: { amt: 10, unit: "mL", per: 50, perUnit: "gal" } }]), "the tank's own row (its name and Every kept)");
    assert.ok(/Saved To Bare <b>Tub<\/b>'s Doses: prime 1 mL/.test(h.last()), h.last());
    await h.tap("#close");
    // Edit Tank, a note changed: the rate stays on the dose
    await h.tap("[data-open='u-tub']"); await h.tap("#editbtn");
    h.$("ed_notes").value = "Rate kept"; await h.tap("#edsave"); await tick(120);
    assert.ok(/✅ Saved/.test(h.last()), h.last());
    assert.strictEqual(J(h.tank("tub").doses[0].rate), J({ amt: 10, unit: "mL", per: 50, perUnit: "gal" }), "Edit Tank keeps the rate");
    assert.strictEqual(h.tank("tub").notes, "Rate kept");
  }
  // ---- medication: a course, then Start Treatment fills in the tank's Treatment form ----
  {
    h.card._state.open = null; h.card._state.modal = null; h.card._render();
    await h.tap("[data-open='u-reef']"); await h.pick("ev", "treat"); await h.tap("#ov [data-calc='med']");
    assert.strictEqual(h.R.querySelector("[data-cxtab].on").dataset.cxtab, "med");
    h.type("cx_mname", "Prazipro"); h.type("cx_mamt", "1"); h.type("cx_mper", "10"); h.type("cx_mdays", "5"); h.type("cx_mevery", "2");
    assert.ok(/Each Dose 2 mL For 20 gal.*Doses 3 Every 2 Days For 5 Days.*Total Needed 6 mL/.test(h.out("cr_med")), h.out("cr_med"));
    h.type("cx_mdays", "4.5"); assert.strictEqual(h.out("ce_cx_mdays"), "⚠️ Course Length Must Be Whole Days");
    await h.tap("#cx_treat"); assert.strictEqual(h.last(), "⚠️ Course Length Must Be Whole Days", "refused with the box's own warning");
    h.type("cx_mdays", "5");
    await h.tap("#cx_treat");
    assert.strictEqual(h.card._state.open, "u-reef"); assert.ok(!h.R.querySelector(".calc"));
    assert.strictEqual(h.$("ev").value, "treat");
    assert.strictEqual(J(["f_what", "f_days", "f_amount", "f_unit", "fnote"].map((id) => h.$(id).value)), J(["Prazipro", "5", "2", "mL", "Dose every 2 days (3 doses)"]));
    assert.strictEqual(h.last(), "💊 Filled In: Prazipro · 5 Days · 2 mL · Every 2 Days (In The Note). Not Logged Yet");
    assert.ok(!h.st.lists.log.some((x) => P(x.description).type === "treat"), "nothing logged yet");
    await h.tap("#logbtn"); await tick(120);
    const tr = h.st.lists.log.map((x) => P(x.description)).find((d) => d.type === "treat");
    assert.ok(tr && tr.what === "Prazipro" && +tr.days === 5 && +tr.amount === 2 && tr.unit === "mL" && tr.tankId === "reef", J(tr));
    assert.ok(/✅ Logged/.test(h.last()), h.last());
    // no tank picked: refused
    await h.tap("#calcopen"); await h.pick("cx_tank", ""); await h.tap("[data-cxtab='med']");
    await h.tap("#cx_treat"); assert.strictEqual(h.last(), "⚠️ Pick A Tank To Start A Treatment On");
  }
  // ---- units ----
  {
    await h.tap("[data-cxtab='units']");
    assert.ok(!h.$("cx_tank"), "no tank picker on Units");
    assert.ok(!h.$("cu_temp_a") && !h.$("cu_vol_a") && !h.$("cu_len_a"), "no °C, liters or centimeters (US units only)");
    h.type("cu_hard_a", "4"); assert.strictEqual(h.$("cu_hard_b").value, "71");
    h.type("cu_hard_b", "125"); assert.strictEqual(h.$("cu_hard_a").value, "7", "both ways");
    h.type("cu_sal_a", "1.025"); assert.strictEqual(h.$("cu_sal_b").value, "33.2");
    h.type("cu_sal_a", "2"); assert.strictEqual(h.out("ce_cu_sal"), "⚠️ Salinity In SG Looks Too Big (Over 1.1)"); assert.strictEqual(h.$("cu_sal_b").value, "");
    // the side typed last is kept across tabs
    await h.tap("[data-cxtab='wc']"); await h.tap("[data-cxtab='units']");
    assert.strictEqual(J([h.$("cu_hard_a").value, h.$("cu_hard_b").value]), J(["7", "125"]));
  }
  // ---- Title Case: every label, button, tab and aria-label word starts with a capital (units and examples aside) ----
  {
    const bad = [];
    const ok = (w) => /^(drops|pumps|capfuls|tsp|g|tablets)$/.test(w) || /^(gal|L|in|cm|mL|ppm|ppt|mg\/L|dKH|dGH|SG|e\.g\.|°F|°C|\d|[^a-z])/.test(w);
    for (const tab of ["wc", "dose", "med", "vol", "units"]) {
      await h.tap(`[data-cxtab='${tab}']`);
      if (tab === "vol") for (const sh of ["rect", "cyl", "bow"]) await h.tap(`[data-cxshape='${sh}']`);
      for (const el of h.R.querySelectorAll("#ov label, #ov button, #ov .cxh, #ov .cxck, #ov option, #ov [aria-label]")) {
        const texts = [el.matches("label") ? [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ") : el.textContent, el.getAttribute("aria-label") || ""];
        for (const tx of texts) for (const wd of sq(tx).split(" ").filter(Boolean)) if (!ok(wd) && !/Tub|Reef|Cube|Shrimp|Bare|Prime/.test(tx)) bad.push(`${tab}: "${wd}" in "${sq(tx)}"`);
      }
    }
    assert.strictEqual(J(bad), "[]");
  }
  console.log("test321 ok");
})().catch((e) => { console.error(e); process.exit(1); });
