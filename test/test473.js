// Check Before You Buy (test473): Which Of My Tanks Fits Best? On a free phone (pro_gate, no Siphon Pro) it is a ⭐ button
// that opens the Pro sheet (never a dead button); with Pro (and on the dashboard, no gate) it ranks every active tank,
// archived ones left out, and a tap checks that tank instead (toast); ✕ still goes back to the tank it was opened from.
// One active tank: no button at all.
const assert = require("assert");
const { boot, rec, tick, txt, J } = require("./species-boot.js");
const T = require("./fit-tanks.js");
const pick = async (h, tank, q, id) => { await h.open(tank); h.$("fitbtn").click(); await tick(); h.set("fitq", q); await tick(); h.q(`[data-fitsp="${id}"]`).click(); await tick(); };
(async () => {
  const tanks = () => T.records(rec, ["sorority", "murder", "axolotl", "cory", "guppy"], { guppy: { archived: true } });
  {
    // free phone
    const h = await boot({ tanks: tanks() }, { config: { pro_gate: true } });
    const pro = []; h.w.document.addEventListener("siphon-pro", (e) => pro.push(e.detail.why));
    await pick(h, "Cory Tank", "neon", "neon-tetra");
    assert.ok(h.q(".fitv"), "the single-tank check is free");
    const b = h.$("fitpro"); assert.ok(b && !h.$("fitall"), "the compare is offered as Pro");
    assert.strictEqual(txt(b), "⭐ Which Of My Tanks Fits Best? · Siphon Pro");
    b.click(); await tick();
    assert.deepStrictEqual(pro, ["fit"], "opens the Pro sheet");
    assert.ok(!h.q(".fitrank"), "no ranking without Pro");
    // Pro bought meanwhile: the next draw shows it
    h.w.SiphonPro = { active: true }; h.card._render(); await tick();
    assert.ok(h.$("fitall") && !h.$("fitpro"), "with Pro: the real button");
  }
  {
    // Pro: the ranking
    const h = await boot({ tanks: tanks() }, { config: { pro_gate: true } });
    h.w.SiphonPro = { active: true };
    await pick(h, "Murder Bowl 75g", "neon", "neon-tetra");
    h.set("fitn", "10"); await tick();
    h.$("fitall").click(); await tick();
    const rows = h.qa(".fitrk");
    const names = rows.map((x) => txt(x.querySelector("b")));
    assert.deepStrictEqual(names.slice().sort(), ["Axolotl Tank", "Betta Sorority", "Cory Tank", "Murder Bowl 75g"], "every active tank, the archived Guppy Tank left out: " + J(names));
    assert.ok(names.indexOf("Murder Bowl 75g") >= 2 && names.indexOf("Axolotl Tank") >= 2, "the tanks with conflicts last: " + J(names));
    assert.ok(rows[0].classList.contains("fit-good"), "a calm tank first");
    const mb = rows.find((x) => txt(x).includes("Murder Bowl"));
    assert.ok(mb.classList.contains("on") && mb.getAttribute("aria-current") === "true", "the tank being checked is marked");
    assert.ok(txt(mb).includes("Your Exodon Juveniles are aggressive"), "says why: " + txt(mb));
    // the ranking follows the count
    h.set("fitn", "3"); await tick();
    assert.ok(h.q(".fitrank"), "still open after the count changes");
    // a tap checks that tank
    h.q('[data-fittank="u-cory"]').click(); await tick();
    assert.ok(h.modal().includes("For Cory Tank"), h.modal().slice(0, 120));
    assert.strictEqual(h.last(), "✅ Now Checking Cory Tank");
    assert.ok(txt(h.q(".fitv")).includes("3 Neon Tetras In Cory Tank"), txt(h.q(".fitv")));
    assert.strictEqual(h.$("fitn").value, "3", "count kept");
    // ✕ goes back to where it was opened
    h.$("close").click(); await tick();
    assert.strictEqual(txt(h.q(".mtitle")), "Murder Bowl 75g");
  }
  {
    // the dashboard (no gate): all of it; with one active tank: no compare
    const h = await boot({ tanks: tanks() });
    await pick(h, "Cory Tank", "oscar", "oscar");
    assert.ok(h.$("fitall"), "dashboard: ranking offered");
    h.$("fitall").click(); await tick();
    assert.ok(txt(h.q(".fitall")).includes("No tank is free of conflicts for Oscars. Fewest first."), txt(h.q(".fitall")));
    h.$("fitall").click(); await tick(); assert.ok(!h.q(".fitrank"), "folds away");
    const h1 = await boot({ tanks: T.records(rec, ["cory"]) }, { config: { pro_gate: true } });
    await pick(h1, "Cory Tank", "neon", "neon-tetra");
    assert.ok(!h1.$("fitall") && !h1.$("fitpro"), "one tank: nothing to compare");
  }
  console.log("test473 ok");
})().catch((e) => { console.error(e); process.exit(1); });
