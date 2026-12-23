// Species guide in the tank popup: matches to accept (Yes / Not This, both undoable), the name never changed, the
// species chip and care card, tips (hide one, turn them all off, Undo), escaping, archived tanks, no data = nothing.
const assert = require("assert");
const { boot, rec, tick, txt, P } = require("./species-boot.js");
const tank = (extra = {}) => rec(extra.name || "Community", { id: "t1", name: "Community", group: "Fish", wcDays: 0, volume: 10, volumeUnit: "gal", waterParams: [{ k: "temp", lo: 82, hi: 86 }, { k: "ph", lo: 6.5, hi: 7.5 }], livestock: [{ name: "Neons", count: 3 }, { name: "Blue Dream", count: 20 }, { name: "Mystery Fish", count: 1 }], ...extra });
(async () => {
  {
    const h = await boot({ tanks: [tank()] });
    await h.open("Community");
    const rv = h.$("spreview"); assert.ok(rv, "a match line in the livestock section");
    assert.strictEqual(txt(rv), "🔎 2 Rows Match The Species Guide", "says how many rows match: " + txt(rv));
    assert.ok(!h.q(".sptips"), "no tips before anything is linked");
    rv.click(); await tick();
    const rows = h.qa(".sprow").map(txt);
    assert.ok(rows.some((x) => x.includes("Neons → Neon Tetra")) && rows.some((x) => x.includes("Blue Dream → Neocaridina Shrimp")), "both matches listed: " + rows);
    assert.ok(!rows.some((x) => x.includes("Mystery Fish")), "a name the guide doesn't know isn't listed");
    // Not This: remembered on this phone, Undo brings it back
    h.q('[data-spno="Blue Dream"]').click(); await tick();
    assert.ok(/^✅ Won't Suggest Neocaridina Shrimp For Blue Dream Again$/.test(h.last()), h.last());
    assert.ok(!h.modal().includes("Blue Dream → "), "not suggested any more");
    assert.ok(h.w.localStorage.getItem("fishroom/species.no").includes("Neocaridina".toLowerCase().slice(0, 0) + "neocaridina-shrimp"), "kept on this device");
    await h.undo();
    assert.strictEqual(h.last(), "↩️ Undone: Suggestion Back");
    assert.ok(h.modal().includes("2 Rows Match"), "back after Undo");
    // Yes: the row gets the species id; its name stays
    if (!h.q('[data-spyes="Neons"]')) { h.$("spreview").click(); await tick(); }
    h.q('[data-spyes="Neons"]').click(); await tick(150);
    const row = h.tank("Community").livestock.find((x) => x.name === "Neons");
    assert.strictEqual(row.species, "neon-tetra", "species saved on the row: " + JSON.stringify(row));
    assert.strictEqual(row.count, 3, "count kept");
    assert.ok(h.tank("Community").livestock.every((x) => ["Neons", "Blue Dream", "Mystery Fish"].includes(x.name)), "no name changed");
    assert.strictEqual(h.last(), "✅ Linked To The Species Guide: Neons → Neon Tetra");
    // the row shows its species; tips now show
    const chip = h.q("[data-spinfo]"); assert.ok(chip && txt(chip).includes("Neon Tetra"), "species chip on the row");
    const tips = h.qa(".sptip").map(txt);
    assert.ok(tips.some((x) => x.includes("Neon Tetras Do Best In A Group Of 6+ (You Have 3)")), "group tip: " + tips);
    assert.ok(tips.some((x) => x.includes("Temp Target 82–86°F Is Outside What Neon Tetras Want (70–79°F)")), "target tip: " + tips);
    // the care card
    chip.click(); await tick();
    const card = txt(h.q(".spcard"));
    assert.ok(card.includes("Neon Tetra") && card.includes("Paracheirodon innesi") && card.includes("70–79°F") && card.includes("Smallest Tank") && card.includes("Groups Of 6+"), "care card: " + card);
    h.$("spclose").click(); await tick(); assert.ok(!h.q(".spcard"), "Close closes it");
    // hide one tip, Undo
    const n0 = h.qa(".sptip").length;
    h.q("[data-sphide]").click(); await tick();
    assert.strictEqual(h.last(), "✅ Tip Hidden On This Device"); assert.strictEqual(h.qa(".sptip").length, n0 - 1, "one fewer tip");
    await h.undo(); assert.strictEqual(h.qa(".sptip").length, n0, "back after Undo");
    // turn all tips off, Undo
    h.$("spoff").click(); await tick();
    assert.ok(h.last().startsWith("✅ Species Tips Off"), h.last()); assert.ok(!h.q(".sptips") && !h.$("spreview"), "tips and matches gone");
    assert.strictEqual(h.w.localStorage.getItem("fishroom/pref.speciesTips"), "false");
    await h.undo(); assert.ok(h.q(".sptips"), "tips back after Undo");
    // Undo of the link takes the species off again
    const linkToast = h.toasts.find((t) => t.message.startsWith("✅ Linked"));
    await linkToast.action.action(); await tick(150);
    assert.ok(!("species" in h.tank("Community").livestock.find((x) => x.name === "Neons")), "link Undone");
    assert.strictEqual(h.last(), "↩️ Undone: Species Link Taken Off");
    // Yes To All
    if (!h.$("spyesall")) { h.$("spreview").click(); await tick(); }
    h.$("spyesall").click(); await tick(150);
    const ls = h.tank("Community").livestock;
    assert.strictEqual(ls.find((x) => x.name === "Blue Dream").species, "neocaridina-shrimp"); assert.strictEqual(ls.find((x) => x.name === "Neons").species, "neon-tetra");
    assert.strictEqual(h.last(), "✅ Linked To The Species Guide: 2 Rows");
  }
  // user text is escaped; an archived tank shows the care chip but no tips; no species data loaded = nothing at all
  {
    const h = await boot({ tanks: [tank({ livestock: [{ name: "<img src=x onerror=alert(1)> Neon Tetra", count: 2 }] })] });
    await h.open("Community");
    assert.ok(!h.R.querySelector(".modal img[src=x]"), "no injected element");
    assert.ok(h.modal().includes("<img src=x"), "the name shows as text");
  }
  {
    const h = await boot({ tanks: [tank({ archived: true, livestock: [{ name: "Neons", count: 3, species: "neon-tetra" }] })] });
    h.card._state.showArch = true; h.card._state.open = "u-t1"; h.card._render(); await tick();
    assert.ok(h.modal().includes("Neons") && h.q("[data-spinfo]"), "the archived tank popup is open, its chip shown");
    assert.ok(!h.q(".sptips") && !h.$("spreview"), "an archived tank: no tips");
  }
  {
    const h = await boot({ tanks: [tank({ livestock: [{ name: "Neons", count: 3, species: "neon-tetra" }] })] }, { noSpecies: true });
    await h.open("Community");
    assert.ok(!h.q("[data-spinfo]") && !h.q(".spbox"), "without the guide loaded: nothing, no error");
    assert.ok(h.modal().includes("Neons"), "the popup still works");
  }
  // a link to an id the guide no longer has: shown as a plain row, no error
  {
    const h = await boot({ tanks: [tank({ livestock: [{ name: "Neons", count: 3, species: "gone-species" }] })] });
    await h.open("Community");
    assert.ok(!h.q("[data-spinfo]"), "no chip for an unknown id");
  }
  console.log("test334 ok");
})().catch((e) => { console.error(e); process.exit(1); });
