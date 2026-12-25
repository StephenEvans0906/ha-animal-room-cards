// Check Before You Buy (test471): Will It Fit? from a tank's popup on Stephen's tanks: the entry under Livestock, search,
// pick, How Many (box and − / +), the verdict with Conflicts / Worth Knowing / Good To Go naming tankmates, the shared
// water rows, Change, ✕ back to the tank, nothing saved, names escaped, no entry on archived tanks, °C shown in °C.
const assert = require("assert");
const { boot, rec, tick, txt, J } = require("./species-boot.js");
const T = require("./fit-tanks.js");
(async () => {
  {
    const h = await boot({ tanks: T.records(rec, ["sorority", "murder", "axolotl"]) });
    const lists0 = J(h.st.lists);
    await h.open("Betta Sorority");
    const btn = h.$("fitbtn"); assert.ok(btn, "Will It Fit? under Livestock");
    assert.ok(txt(btn).includes("Will It Fit?") && txt(btn).includes("Check a fish against this tank before you buy"), txt(btn));
    btn.click(); await tick();
    assert.ok(h.modal().startsWith("🛒 Will It Fit?"), h.modal());
    assert.ok(h.modal().includes("For Betta Sorority · Nothing is saved"), "says which tank and that nothing is saved");
    assert.ok(h.$("fitq"), "search box"); assert.strictEqual(h.R.activeElement && h.R.activeElement.id, "fitq", "focused");
    h.set("fitq", "zzqx"); await tick();
    assert.ok(txt(h.$("fitres")).includes("Nothing in the species guide matches “zzqx”."));
    h.set("fitq", "tiger barb"); await tick();
    const opt = h.q('[data-fitsp="tiger-barb"]'); assert.ok(opt, "Tiger Barb offered: " + txt(h.$("fitres")));
    opt.click(); await tick();
    // picked: its facts, How Many prefilled with its group minimum
    const pick = txt(h.q(".fitpick"));
    assert.ok(pick.includes("Tiger Barb") && pick.includes("Puntigrus") && pick.includes("Groups Of 8+") && pick.includes("Needs 30+ Gal"), pick);
    assert.strictEqual(h.$("fitn").value, "8", "How Many starts at their group size");
    const v = txt(h.q(".fitv"));
    assert.ok(v.includes("1 Conflict To Check") && v.includes("8 Tiger Barbs In Betta Sorority"), v);
    const grp = (lv) => h.qa(`.fitgrp.fit-${lv} .fitln`).map(txt);
    assert.deepStrictEqual(grp("bad"), ["Tiger Barbs nip fins; your Female Bettas have long fins."], J(grp("bad")));
    assert.ok(grp("know").includes("Tiger Barbs are semi-aggressive and may push around your Ember Tetras and Pygmy Corydoras, half their size or less."), J(grp("know")));
    const good = grp("good");
    assert.ok(good.includes("Freshwater, like its tankmates.") && good.includes("Room to grow: needs 30+ gal, and this tank is 40 gal. Grows to 2.8 in.") && good.includes("A group of 8 is enough for their 8+."), J(good));
    assert.ok(good.includes("Shared water with all 6 tankmates: Temp, pH, GH, KH."), J(good));
    // the shared water rows (and About where the guide is less sure)
    const rows = h.qa(".fitwr").map(txt);
    assert.ok(/^Temp(About )?76–79°F/.test(rows[0]) && rows[0].includes("Your Target 72–80°F (Partly Outside)"), rows[0]);
    assert.ok(rows.some((x) => x.startsWith("KHAbout")), "KH window marked About: " + J(rows));
    assert.ok(h.qa(".fitbar .win").length === rows.length, "a bar per row");
    // How Many: fewer than their group → worth knowing; − and + step; typed
    h.$("fitminus").click(); await tick();
    assert.strictEqual(h.$("fitn").value, "7");
    assert.ok(grp("know").includes("Tiger Barbs do best in a group of 8+: that's 7, so get 1 more."), J(grp("know")));
    h.$("fitplus").click(); h.$("fitplus").click(); await tick(); assert.strictEqual(h.$("fitn").value, "9");
    h.set("fitn", ""); await tick();
    assert.ok(grp("know").includes("Tiger Barbs do best in a group of 8+: how many are you getting?"), J(grp("know")));
    assert.ok(txt(h.q(".fitv")).includes("Tiger Barbs In Betta Sorority") && !/\d Tiger/.test(txt(h.q(".fitv"))), "no count shown");
    h.set("fitn", "1"); await tick();
    assert.ok(txt(h.q(".fitv")).includes("1 Tiger Barb In Betta Sorority"), "one: singular");
    for (let i = 0; i < 3; i++) h.$("fitminus").click();
    await tick(); assert.strictEqual(h.$("fitn").value, "1", "never below 1");
    // a background redraw keeps the check
    h.card._render(); await tick();
    assert.strictEqual(h.$("fitn").value, "1"); assert.ok(h.q(".fitv"), "still showing");
    // Change: back to the search
    h.$("fitchg").click(); await tick();
    assert.ok(h.$("fitq") && !h.q(".fitpick"), "searching again");
    h.set("fitq", "exodon"); await tick(); h.q('[data-fitsp="exodon"]').click(); await tick();
    assert.strictEqual(h.$("fitn").value, "1", "a count typed is kept for the next species");
    const bad = grp("bad");
    assert.ok(bad.some((x) => x === "Exodons are aggressive and may bully your Ember Tetras, Pygmy Corydoras and Otocinclus."), J(bad));
    assert.ok(bad.includes("Exodons nip fins; your Female Bettas have long fins."), J(bad));
    assert.ok(bad.some((x) => x.startsWith("Exodons may eat your Ember Tetras")), J(bad));
    assert.ok(bad.includes("Exodons need about 55+ gal; this tank is 40 gal. Grows to 6 in."), "About from unc: " + J(bad));
    // a single animal tankmate: "Is"
    h.$("close").click(); await tick();
    assert.strictEqual(txt(h.q(".mtitle")), "Betta Sorority", "✕ goes back to the tank");
    await h.close();
    await h.open("Axolotl Tank"); h.$("fitbtn").click(); await tick();
    assert.ok(h.q(".fitpick") === null, "another tank starts fresh");
    h.set("fitq", "neon"); await tick(); h.q('[data-fitsp="neon-tetra"]').click(); await tick();
    const ax = h.qa(".fitgrp.fit-bad .fitln").map(txt);
    assert.ok(ax.includes("Your Axolotl may eat Neon Tetras."), J(ax));
    assert.ok(ax.some((x) => x.startsWith("No shared Temp: Neon Tetras want 70–79°F; Axolotl 60–68°F")), J(ax));
    assert.ok(txt(h.q(".fitwr")).includes("No Shared Range"), txt(h.q(".fitwr")));
    // Back (the app's Android Back / ✕ path) closes to the tank; nothing was saved anywhere
    assert.strictEqual(h.card._closeTo(), true); await tick();
    assert.strictEqual(txt(h.q(".mtitle")), "Axolotl Tank");
    assert.strictEqual(J(h.st.lists), lists0, "nothing saved");
    assert.strictEqual(h.toasts.length, 0, "no toasts: nothing was done");
  }
  {
    // names from the data are escaped; an archived tank has no entry; a planned tank does; °C on a phone set to °C
    const evil = '<img src=x onerror="window.__x=1">';
    const tanks = [rec("Evil", { id: "ev", name: `Tank ${evil}`, group: "Fish", wcDays: 0, volume: 20, volumeUnit: "gal", livestock: [{ name: `Fish ${evil}`, count: 2, species: "neon-tetra" }, { name: `Who ${evil}`, count: 1 }] }),
      rec("Old", { id: "old", name: "Old", group: "Fish", wcDays: 0, archived: true, livestock: [{ name: "Neons", count: 3, species: "neon-tetra" }] }),
      rec("Plan", { id: "pl", name: "Plan", group: "Fish", wcDays: 0, planned: true, volume: 29, volumeUnit: "gal", livestock: [] })];
    const h = await boot({ tanks }, { config: { units_pref: true }, ls: { "fishroom/pref.tempUnit": "C" } });
    await h.open("Evil"); h.$("fitbtn").click(); await tick();
    h.set("fitq", "betta"); await tick(); h.q('[data-fitsp="betta"]').click(); await tick();
    assert.ok(!h.q("img") && !h.w.__x, "no markup from names");
    assert.ok(h.modal().includes(`Fish ${evil}`) && h.modal().includes(`Who ${evil}`), "names shown as text");
    const temp = h.qa(".fitwr").map(txt)[0];
    assert.ok(/°F/.test(temp) && !/°C/.test(temp), "°F only, even with an old °C choice saved: " + temp);
    h.$("close").click(); await tick(); await h.close();
    await h.open("Old"); assert.ok(!h.$("fitbtn"), "archived: no Will It Fit?"); await h.close();
    await h.open("Plan"); assert.ok(h.$("fitbtn"), "planned tank: yes"); h.$("fitbtn").click(); await tick();
    assert.ok(h.modal().includes("For Plan (Planned)"), h.modal());
  }
  {
    // review fixes: text typed in Log Something survives the 🛒 button (✕ puts it back); wording for single animals,
    // swallow sizes per fish, a salt fish in a tank with a freshwater preset
    const tanks = [rec("Big", { id: "big", name: "Big", group: "Fish", wcDays: 0, volume: 125, volumeUnit: "gal", waterPreset: "tropical", livestock: [{ name: "Oscar", count: 1, species: "oscar" }, { name: "Neons", count: 10, species: "neon-tetra" }, { name: "Guppies", count: 5, species: "guppy" }] })];
    const h = await boot({ tanks });
    await h.open("Big");
    h.set("ev", "note", "change"); await tick(); h.set("fnote", "water looks cloudy");
    h.$("fitbtn").click(); await tick();
    h.$("close").click(); await tick();
    assert.strictEqual(h.$("ev").value, "note"); assert.strictEqual(h.$("fnote").value, "water looks cloudy", "the note typed is kept");
    h.$("fitbtn").click(); await tick();
    h.set("fitq", "pleco"); await tick(); h.q('[data-fitsp="bristlenose-pleco"]').click(); await tick();
    const lines = h.qa(".fitln").map(txt);
    assert.ok(!lines.some((x) => /Your Oscar Are\b/.test(x)), "one Oscar: Is, not Are: " + JSON.stringify(lines));
    h.$("fitchg").click(); await tick(); h.set("fitq", "oscar"); await tick(); h.q('[data-fitsp="oscar"]').click(); await tick();
    const ln = h.qa(".fitgrp.fit-know .fitln, .fitgrp.fit-bad .fitln").map(txt);
    assert.ok(ln.some((x) => x.startsWith("You already have 1 here, and they're aggressive")), JSON.stringify(ln));
    assert.ok(ln.includes("Oscars grow to 11 in and can swallow your Guppies (2 in)."), "the swallowed fish with its size: " + JSON.stringify(ln));
    assert.strictEqual(h.card._fitLine({ kind: "mouth", dir: "it", mates: [{ name: "Guppies", s: { sz: 2 } }, { name: "Platies", s: { sz: 2.5 } }] }, { s: h.card.speciesInfo("oscar") }), "Oscars grow to 11 in and can swallow your Guppies (2 in) and Platies (2.5 in).", "each fish its own size");
    h.$("fitchg").click(); await tick(); h.set("fitq", "clownfish"); await tick(); h.q('[data-fitsp="ocellaris-clownfish"]').click(); await tick();
    assert.ok(h.qa(".fitgrp.fit-bad .fitln").map(txt).includes("Ocellaris Clownfish need saltwater; this tank is set up for freshwater."), JSON.stringify(h.qa(".fitln").map(txt)));
  }
  {
    // no species guide loaded (an older app copy): no entry, nothing breaks
    const h = await boot({ tanks: T.records(rec, ["sorority"]) }, { noSpecies: true });
    await h.open("Betta Sorority"); assert.ok(!h.$("fitbtn"), "no guide, no entry");
    h.set("ev", "added", "change"); await tick(); assert.ok(!h.$("fitinline"), "no inline box either");
  }
  console.log("test471 ok");
})().catch((e) => { console.error(e); process.exit(1); });
