// Species guide in Edit Tank / Add A Tank: the species line under each livestock row (Link To X?, the picker, Not
// Linked), links saved with the tank (also rows a new tank makes through Added entries), the discard guard, Suggested
// Targets with conflicts, Use These (saves now with Undo; a new tank gets them in its form), °C, the public API.
const assert = require("assert");
const { boot, rec, tick, txt, P } = require("./species-boot.js");
const tank = (extra = {}) => rec(extra.name || "Community", { id: "t1", name: "Community", group: "Fish", wcDays: 0, volume: 29, volumeUnit: "gal", waterParams: [{ k: "temp", lo: 82, hi: 86 }, { k: "ph", lo: 6.5, hi: 7.5 }, { k: "nh3", lo: 0, hi: 0 }], livestock: [{ name: "Neons", count: 8 }, { name: "Discus", count: 2, species: "discus" }], ...extra });
const lsRow = (h, name) => h.qa('#rows_ls .erow[data-row="ls"]').find((r) => r.querySelector(".r-name").value === name);
const wpRow = (h, k) => h.qa('#rows_wp .erow[data-row="wp"]').find((r) => r.querySelector(".r-k").value === k);
(async () => {
  {
    const h = await boot({ tanks: [tank()] });
    await h.open("Community"); h.$("editbtn").click(); await tick();
    const neon = lsRow(h, "Neons"), dis = lsRow(h, "Discus");
    assert.ok(txt(neon.querySelector(".spline")).includes("Link To Neon Tetra?"), "a match offered under the row: " + txt(neon.querySelector(".spline")));
    assert.ok(txt(dis.querySelector(".spline")).includes("✓ Discus"), "a linked row says its species");
    assert.ok(neon.querySelector(".r-name").getAttribute("list") === "spnames" && h.$("spnames").options.length > 250, "names suggested while typing");
    const sec = () => txt(h.$("spsug"));
    assert.ok(!h.$("spsug").hidden && sec().includes("Suggested Targets") && sec().includes("From 1 Linked Species"), "Suggested Targets: " + sec());
    assert.ok(sec().includes("82–86°F") && sec().includes("✓ Same As Now"), "discus temperature, same as now: " + sec());
    assert.ok(h.card._edSig() === h.card._edClean, "nothing changed yet");
    // accept the match: in the form only, until Save
    neon.querySelector("[data-spset]").click(); await tick();
    assert.strictEqual(neon.dataset.sp, "neon-tetra");
    assert.strictEqual(h.last(), "✅ Neons → Neon Tetra · Saves With The Tank");
    assert.ok(!("species" in h.tank("Community").livestock[0]), "not saved yet");
    assert.ok(h.card._edSig() !== h.card._edClean, "a link picked is a change (discard guard asks)");
    assert.ok(sec().includes("From 2 Linked Species") && sec().includes("⚠️ Discus want 82–86°F; Neon Tetras want 70–79°F"), "conflict named: " + sec());
    // Save: the link goes on the saved row; name and count kept
    h.$("edsave").click(); await tick(400);
    const ls = h.tank("Community").livestock;
    assert.strictEqual(ls.find((x) => x.name === "Neons").species, "neon-tetra", "saved: " + JSON.stringify(ls));
    assert.strictEqual(ls.find((x) => x.name === "Neons").count, 8); assert.strictEqual(ls.find((x) => x.name === "Discus").species, "discus");
    // the picker: change Neons to Cardinal Tetra, unlink Discus
    await h.open("Community"); h.$("editbtn").click(); await tick();
    lsRow(h, "Neons").querySelector("[data-sppick]").click(); await tick();
    const q = lsRow(h, "Neons").querySelector(".spq"); assert.ok(q, "picker search box");
    h.set(q, "cardinl tetra"); await tick();
    const opt = [...lsRow(h, "Neons").querySelectorAll(".spopt")].find((b) => txt(b).includes("Cardinal Tetra")); assert.ok(opt, "typo still finds it");
    opt.click(); await tick();
    assert.strictEqual(lsRow(h, "Neons").dataset.sp, "cardinal-tetra"); assert.ok(!lsRow(h, "Neons").querySelector(".sppick"), "picker closed");
    lsRow(h, "Discus").querySelector("[data-sppick]").click(); await tick();
    h.btn("Not Linked", lsRow(h, "Discus")).click(); await tick();
    assert.strictEqual(h.last(), "✅ Discus Not Linked · Saves With The Tank");
    h.$("edsave").click(); await tick(400);
    const ls2 = h.tank("Community").livestock;
    assert.strictEqual(ls2.find((x) => x.name === "Neons").species, "cardinal-tetra"); assert.ok(!("species" in ls2.find((x) => x.name === "Discus")), "Discus unlinked");
  }
  // Use These: saves at once, the form follows, its own Save still works, Undo puts the old targets back
  {
    const h = await boot({ tanks: [tank({ livestock: [{ name: "Neons", count: 8, species: "neon-tetra" }, { name: "Corys", count: 6, species: "bronze-cory" }] })] });
    await h.open("Community"); h.$("editbtn").click(); await tick();
    assert.ok(txt(h.$("spsug")).includes("Now 82–86°F"), txt(h.$("spsug")));
    h.$("spuse").click(); await tick(500);
    let wp = h.tank("Community").waterParams;
    assert.deepStrictEqual(wp.find((p) => p.k === "temp"), { k: "temp", lo: 72, hi: 79 }, "temp saved: " + JSON.stringify(wp));
    assert.deepStrictEqual(wp.find((p) => p.k === "ph"), { k: "ph", lo: 6, hi: 7.5 });
    assert.deepStrictEqual(wp.find((p) => p.k === "gh"), { k: "gh", lo: 2, hi: 10 }, "a value the tank didn't track is added");
    assert.deepStrictEqual(wp.find((p) => p.k === "nh3"), { k: "nh3", lo: 0, hi: 0 }, "other values kept");
    assert.strictEqual(h.last(), "✅ Saved Suggested Targets For Community");
    assert.strictEqual(wpRow(h, "temp").querySelector(".r-lo").value, "72", "the form shows them");
    assert.ok(h.$("spuse").disabled && txt(h.$("spuse")).includes("Using These"), "button says they're in use");
    // the form's own Save afterwards is not refused as "changed while editing"
    h.set("ed_notes", "Planted, sand");
    h.$("edsave").click(); await tick(400);
    assert.ok(!h.toasts.some((t) => /Changed While You Were Editing/.test(t.message)), "Save not refused: " + h.toasts.map((t) => t.message).join(" | "));
    assert.strictEqual(h.tank("Community").notes, "Planted, sand");
    assert.deepStrictEqual(h.tank("Community").waterParams.find((p) => p.k === "temp"), { k: "temp", lo: 72, hi: 79 }, "kept by the form's Save");
    // Undo now: the targets changed since (the form saved them again) only if they differ; here they're the same, so Undo works
    const useToast = h.toasts.find((t) => t.message.startsWith("✅ Saved Suggested"));
    await useToast.action.action(); await tick(300);
    wp = h.tank("Community").waterParams;
    assert.deepStrictEqual(wp.find((p) => p.k === "temp"), { k: "temp", lo: 82, hi: 86 }, "Undo put the old target back: " + JSON.stringify(wp));
    assert.ok(!wp.some((p) => p.k === "gh"), "and took away the added one");
    assert.strictEqual(h.last(), "↩️ Undone: Old Targets Put Back");
  }
  // Undo with the form still open: the form's rows go back too, and Save afterwards works
  {
    const h = await boot({ tanks: [tank({ livestock: [{ name: "Neons", count: 8, species: "neon-tetra" }] })] });
    await h.open("Community"); h.$("editbtn").click(); await tick();
    h.$("spuse").click(); await tick(500);
    await h.undo(); await tick(300);
    assert.strictEqual(wpRow(h, "temp").querySelector(".r-lo").value, "82", "form row back to 82");
    assert.ok(!wpRow(h, "gh"), "added row gone from the form");
    assert.ok(h.card._edSig() === h.card._edClean, "form clean again");
    h.$("edsave").click(); await tick(400);
    assert.ok(!h.toasts.some((t) => /Changed While You Were Editing/.test(t.message)), "Save not refused");
  }
  // a new tank: links on rows made by Added entries; Use These fills the form (saved with the tank)
  {
    const h = await boot({});
    h.$("firsttank").click(); await tick();
    h.set("ed_name", "Shrimp Box"); h.$("wcq0").click(); await tick();
    h.q('[data-addrow="ls"]').click(); await tick();
    const row = h.qa('#rows_ls .erow[data-row="ls"]').pop();
    h.set(row.querySelector(".r-name"), "Blue Dream"); h.set(row.querySelector(".r-count"), "10"); await tick();
    assert.ok(txt(row.querySelector(".spline")).includes("Link To Neocaridina Shrimp?"), txt(row.querySelector(".spline")));
    row.querySelector("[data-spset]").click(); await tick();
    h.$("spuse").click(); await tick();
    assert.strictEqual(h.last(), "✅ Suggested Targets Filled In · Saves With The Tank");
    assert.ok(wpRow(h, "gh") && wpRow(h, "gh").querySelector(".r-lo").value !== "", "GH filled in the form");
    h.$("edsave").click(); await tick(600);
    const t = h.tank("Shrimp Box");
    assert.strictEqual(t.livestock.find((x) => x.name === "Blue Dream").species, "neocaridina-shrimp", "link on the row the Added entry made: " + JSON.stringify(t.livestock));
    assert.strictEqual(t.livestock.find((x) => x.name === "Blue Dream").count, 10);
    assert.ok(t.waterParams.some((p) => p.k === "gh" && p.lo != null), "targets saved with the tank");
  }
  // an old °C choice on the phone: still °F (US units only, Stephen 24 Dec 2026), saved in °F
  {
    const h = await boot({ tanks: [tank({ livestock: [{ name: "Neons", count: 8, species: "neon-tetra" }] })] }, { config: { units_pref: true }, ls: { "fishroom/pref.tempUnit": "C" } });
    await h.open("Community"); h.$("editbtn").click(); await tick();
    assert.ok(txt(h.$("spsug")).includes("70–79°F") && !/°C/.test(txt(h.$("spsug"))), "°F only: " + txt(h.$("spsug")));
    h.$("spuse").click(); await tick(500);
    assert.deepStrictEqual(h.tank("Community").waterParams.find((p) => p.k === "temp"), { k: "temp", lo: 70, hi: 79 }, "stored in °F");
    assert.strictEqual(wpRow(h, "temp").querySelector(".r-lo").value, "70");
    h.$("edsave").click(); await tick(400);
    assert.deepStrictEqual(h.tank("Community").waterParams.find((p) => p.k === "temp"), { k: "temp", lo: 70, hi: 79 }, "the form's Save keeps the exact °F");
  }
  // review fixes: a species-only edit is a real change (not "No Changes"); the picker alone leaves the form clean; Use
  // These refuses when the tank changed after Edit opened (the form's guard stays in force)
  {
    const h = await boot({ tanks: [tank()] });
    await h.open("Community"); h.$("editbtn").click(); await tick();
    lsRow(h, "Neons").querySelector("[data-sppick]").click(); await tick();
    h.set(lsRow(h, "Neons").querySelector(".spq"), "neon"); await tick();
    assert.ok(h.card._edSig() === h.card._edClean, "typing in the picker search isn't a change");
    lsRow(h, "Neons").querySelector("[data-spclose]").click(); await tick();
    lsRow(h, "Neons").querySelector("[data-spset]").click(); await tick();
    const n0 = h.st.lists.tanks.length;
    h.$("edsave").click(); await tick(400);
    assert.ok(!h.toasts.some((t) => /No Changes/.test(t.message)), "not 'No Changes': " + h.toasts.map((t) => t.message).join(" | "));
    assert.ok(h.toasts.some((t) => /^✅/.test(t.message) && /Community/.test(t.message)), "the Save toast: " + h.last());
    assert.strictEqual(h.tank("Community").livestock.find((x) => x.name === "Neons").species, "neon-tetra");
    assert.strictEqual(h.st.lists.tanks.length, n0);
    await h.open("Community"); h.$("editbtn").click(); await tick();
    await h.card._script("fish_tank_update", { tank: "t1", changes: { notes: "changed on another phone" } }); await tick(100);
    assert.ok(h.$("spuse"), "form still open");
    h.$("spuse").click(); await tick(300);
    assert.strictEqual(h.last(), "⚠️ This tank changed while you were editing. Close it and open it again.");
    assert.deepStrictEqual(h.tank("Community").waterParams.find((p) => p.k === "temp"), { k: "temp", lo: 82, hi: 86 }, "targets not saved");
  }
  // the public API for onboarding
  {
    const h = await boot({});
    assert.strictEqual(h.card.speciesSearch("blue dream")[0].id, "neocaridina-shrimp");
    const s = h.card.suggestTargets(["discus", "neon-tetra"]);
    assert.ok(s.conflicts.includes("Discus want 82–86°F; Neon Tetras want 70–79°F"), JSON.stringify(s.conflicts));
    const s2 = h.card.suggestTargets(["neon-tetra", "bronze-cory"]);
    assert.strictEqual(JSON.stringify(s2.ranges.temp), "[72,79]"); assert.ok(s2.waterParams.some((p) => p.k === "temp" && p.lo === 72));
    assert.ok(h.card.suggestTargets(["ocellaris-clownfish", "neon-tetra"]).conflicts[0].includes("is saltwater"), "salt with fresh named");
    assert.strictEqual(h.card.speciesInfo("betta").n, "Betta");
  }
  console.log("test335 ok");
})().catch((e) => { console.error(e); process.exit(1); });
