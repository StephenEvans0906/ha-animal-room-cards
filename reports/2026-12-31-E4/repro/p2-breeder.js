// E4 persona 2: a 40-snake ball python breeder, Pro (a test build's Pro switch), 365 days (Jan 1 → Dec 31 2026).
// 40 ball pythons added by hand with Add And Start Another (morphs and hets typed as a breeder types them), a freezer of
// rats, two feeding nights a week with Done For All (refusals and skips set per row), monthly Done For All: Weigh, sheds
// and In Blue. Breeding: the Genetics Calculator on the season's pairs, pairings, locks, ovulation, pre-lay sheds,
// clutches, candling, an egg loss, hatching, hatchlings added as animals with morphs, holdbacks kept, the rest sold with
// Archive As Sold, fees and shipping. Mistakes: a clutch on the wrong mother (fixed with Edit), Add All tapped twice, a
// weight typo 15000 g for 1500 g. Timings as the collection grows.
// Run: REPO=<checkout> node p2-breeder.js   (writes ../out/p2-breeder.txt)
const { keeper, sleep } = require("./keeper.js");
let seed = 42; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const MALES = [["Atlas", "Pastel", "Het Clown"], ["Brutus", "Clown", ""], ["Cosmo", "Mojave", "66% Het Pied"], ["Dex", "Pied", ""], ["Echo", "Enchi Pastel", ""], ["Fang", "Banana", ""], ["Gus", "Spider", "Het Clown"], ["Hank", "Lesser", ""], ["Ike", "Normal", "Het Pied"], ["Jax", "Albino", ""], ["Kilo", "Fire", ""], ["Loki", "Super Pastel", ""], ["Milo", "Yellow Belly", ""], ["Nemo", "Cinnamon", ""]];
const FEMALES = [["Ada", "Pastel", "Het Clown"], ["Bea", "Clown", ""], ["Cleo", "Normal", "Het Clown"], ["Dot", "Pied", ""], ["Eve", "Mojave", "Het Pied"], ["Fay", "Normal", ""], ["Gia", "Enchi", ""], ["Hope", "Pastle", ""], ["Ivy", "Spider", ""], ["June", "Lesser", "Het Albino"], ["Kit", "Albino", ""], ["Lux", "Yellow Belly", ""], ["Mae", "Fire", ""], ["Nia", "Normal", "Het Clown"], ["Ora", "Banana", ""], ["Pip", "Cinnamon", ""], ["Quin", "Normal", ""], ["Rue", "Pastel", ""], ["Sky", "Mojave", ""], ["Tia", "Het Clown", ""], ["Uma", "Normal", "66% Het Pied"], ["Vi", "Clown", "Het Pied"]];
const JUVS = [["Bolt", "Pastel Clown", "", "Male"], ["Coco", "Normal", "Het Clown", "Female"], ["Duke", "Mojave", "", "Male"], ["Elle", "Spider", "", "Female"]];
(async () => {
  const W = { bytes: 0, writes: 0 };
  const setup = (w) => { const ls = w.localStorage, orig = ls.setItem.bind(ls); ls.setItem = (k, v) => { W.bytes += String(v).length; W.writes++; return orig(k, v); }; };
  const K = await keeper("p2-breeder", { start: "2026-01-01", hour: 9, setup, store: { "reptileroom/settings.json": JSON.stringify({ pro: true }) } });
  const { check, note } = K;
  check("Pro on (test build switch)", K.R.Gate.isPro());
  // the freezer
  const feeder = async (n, q, g, low) => { await K.more("freezer"); await K.tap("fzadd"); K.fill("z_name", n); K.fill("z_qty", String(q)); if (K.has("z_grams")) K.fill("z_grams", String(g)); if (low && K.has("z_low")) K.fill("z_low", String(low)); await K.save("add feeder"); return K.toast(); };
  note(await feeder("Small Rat", 120, 45, 20)); note(await feeder("Medium Rat", 60, 110, 10)); note(await feeder("Rat Pup", 40, 22, 10)); note(await feeder("Weaned Rat", 30, 30, 10));
  check("4 freezer sizes", K.model().freezer.length === 4, JSON.stringify(K.fz()));
  // 40 snakes with Add And Start Another
  const all = [...MALES.map(([n, m, h]) => [n, m, h, "Male", "adult"]), ...FEMALES.map(([n, m, h]) => [n, m, h, "Female", "adult"]), ...JUVS.map(([n, m, h, s]) => [n, m, h, s, "juv"])];
  let t0 = Date.now(), fails = 0;
  await K.tab("animals"); await K.tap("addanimal");
  for (let i = 0; i < all.length; i++) {
    const [n, morph, hets, sex, stage] = all[i];
    if (!K.has("a_name")) { await K.tab("animals"); await K.tap("addanimal"); }
    K.fill("a_name", n); K.fill("a_species", "Ball Python");
    await K.tap("pickst", { v: stage }); await K.tap("picks", { v: sex });
    K.fill("a_feed", stage === "juv" ? "7" : sex === "Male" ? "14" : "10");
    K.fill("a_morph", morph); if (hets) K.fill("a_hets", hets);
    const fz = K.T.$("#a_fz"); const want = stage === "juv" ? "Weaned Rat" : sex === "Male" ? "Small Rat" : "Medium Rat"; const o = fz && [...fz.options].find((x) => x.textContent === want); if (o) fz.value = o.value;
    K.fill("a_lastfed", K.addDays(K.date, -Math.floor(rnd() * 9) - 1));
    K.fill("a_acq", "2024-06-01");
    const last = i === all.length - 1;
    await K.tap(last ? "save" : "saveadd", {}, last ? "add (save)" : "add and start another", 30);
    if (!/Added/.test(K.toast())) { fails++; note("add failed for " + n + ": " + K.toast() + " " + K.sherr()); }
  }
  note(`40 animals added in ${Date.now() - t0} ms wall (jsdom), ${fails} failed`);
  check("40 active animals", K.model().active.length === 40, String(K.model().active.length));
  const id = (n) => K.idOf(n);
  const fem = FEMALES.map(([n]) => id(n)), males = MALES.map(([n]) => id(n));
  // the Genetics Calculator on three pairs
  const gen = async (dam, sire) => {
    await K.openAnimal(id(dam));
    // 🧬 Odds lives on a pairing row; from More → Genetics Calculator with the pickers
    await K.more("genetics");
    if (!K.find("genpick", { v: "dam" })) { await K.tab("more"); await K.tap("genopen"); }
    await K.tap("genpick", { v: "dam" }); await K.tap("genuse", { id: id(dam) });
    await K.tap("genpick", { v: "sire" }); await K.tap("genuse", { id: id(sire) });
    const rows = K.T.$$(".genrow").map((r) => r.textContent.replace(/\s+/g, " ").trim());
    return { rows, text: K.text(), toast: K.lastToasts(2) };
  };
  let g1 = await gen("Ada", "Brutus");
  note("Ada (Pastel Het Clown) × Brutus (Clown): " + g1.rows.join(" | "));
  const pct = (rows, re) => { const r = rows.find((x) => re.test(x)); const m = r && /(\d+(?:\.\d+)?)%/.exec(r); return m ? +m[1] : null; };
  check("Pastel Het Clown × Clown: 25% Pastel Clown", pct(g1.rows, /^Pastel Clown/) === 25, g1.rows.join(" | "));
  check("…and 25% Clown, 25% Pastel Het Clown, 25% Het Clown (Normal)", g1.rows.length === 4, g1.rows.length + " rows");
  let g2 = await gen("Hope", "Atlas");
  note("Hope (typed 'Pastle') × Atlas: " + g2.rows.join(" | ") + " :: " + g2.toast);
  check("a typo'd morph ('Pastle') is called out as Not In The Gene List", /Not In The Gene List/.test(g2.text), g2.text.slice(0, 300));
  let g3 = await gen("Tia", "Gus");
  note("Tia (Morph typed 'Het Clown', no Hets) × Gus (Spider Het Clown): " + g3.rows.join(" | ") + " :: " + g3.toast);
  check("'Het Clown' typed in Morph is read as a het (25% Clown)", g3.rows.some((r) => /^Spider Clown/.test(r) || /Clown/.test(r) && /12\.5|25/.test(r)), g3.rows.join(" | "));
  const spiderWarn = /wobble|neurolog|Spider/i.test(g3.text);
  check("Spider pairing shows the welfare note", /wobble|neurolog/i.test(g3.text), g3.text.slice(0, 200));
  let g4 = await gen("Uma", "Cosmo");
  note("Uma (Normal 66% Het Pied) × Cosmo (Mojave 66% Het Pied): " + g4.rows.join(" | "));
  // the year
  let expectedFz = Object.assign({}, K.fz()), bought = 0, pulls = 0, dupHatch = 0, hatchedIds = [], sold = 0, holdbacks = [];
  const pulledNow = () => K.allLogs().filter((l) => l.d.type === "freezer" && l.d.kind === "pull").length;
  const season = {
    pairs: [["Ada", "Brutus"], ["Bea", "Atlas"], ["Cleo", "Gus"], ["Eve", "Cosmo"], ["Gia", "Loki"], ["Uma", "Cosmo"], ["Vi", "Dex"], ["Nia", "Brutus"]],
  };
  const clutches = {};
  let weighTypo = false;
  for (let d = 1; d <= 364; d++) {
    await K.day(1, 20, d % 12 === 0);
    const date = K.date, wd = new Date(Date.parse(date + "T12:00:00Z")).getUTCDay();
    // feeding nights: Sunday and Wednesday, Done For All
    if (wd === 0 || wd === 3) {
      await K.tab("today");
      const btn = K.find("bulk", { k: "feed" });
      if (btn) {
        const t1 = Date.now();
        await K.tap("bulk", { k: "feed" }, "open Done For All feed");
        const rows = K.T.$$("#sheethost .bulkrow");
        // a few refuse, a few are skipped (not offered tonight)
        rows.forEach((r) => { const x = rnd(); const i = r.dataset.i; if (x < 0.12) { const b = r.querySelector('[data-act="bkout"][data-v="refuse"]'); if (b) b.click(); } else if (x < 0.15) { const b = r.querySelector('[data-act="bkout"][data-v="skip"]'); if (b) b.click(); } });
        await sleep(10);
        const before = pulledNow(); const wb = W.bytes, ww = W.writes;
        await K.save("Done For All feed (save)"); await sleep(400);
        if (d % 60 === 0 || d < 8) note(`Done For All save wrote ${(W.bytes - wb) / 1e6} M chars in ${W.writes - ww} writes`);
        pulls += pulledNow() - before;
        if (d < 15 || d % 60 === 0) note(`feed night: ${rows.length} rows, ${K.toast()} (${Date.now() - t1} ms wall)`);
      }
      // anything left due today that wasn't in the bulk (one by one)
    }
    // the freezer: buy when low (Today's Bought), 1st of the month order
    if (date.endsWith("-01")) {
      for (const f of K.model().freezer) {
        if (f.count < 40) {
          await K.more("freezer");
          const b = K.T.$(`[data-act="fzbuy"][data-id="${f.id}"]`);
          if (!b) { K.giveUp("no Bought button for " + f.name + " on the Freezer screen"); continue; }
          await K.click(b, "fzbuy");
          const qty = K.T.$$("#sheethost input").find((i) => /qty/.test(i.id)), pr = K.T.$$("#sheethost input").find((i) => /price|paid|cost/.test(i.id));
          if (qty) K.fill(qty.id, "50"); if (pr) K.fill(pr.id, String(f.name === "Medium Rat" ? 112.5 : 75));
          await K.save("freezer bought"); bought += 50;
        }
      }
    }
    // monthly Done For All: Weigh on the 15th
    if (date.endsWith("-15")) {
      await K.tab("animals");
      const opened = await K.tap("mainmenu", {}, "menu");
      const mg = K.T.$('[data-act="menugo"][data-v="batch:weight"]');
      if (mg) await K.click(mg, "open batch weigh"); else { K.giveUp("Done For All: Weigh not in the menu"); continue; }
      const boxes = K.T.$$('#sheethost input[id^="bw_"]');
      boxes.forEach((b, i) => { const a = K.A(b.dataset.id); const last = a && a.lastW ? a.lastW.g : a && a.stage === "juv" ? 300 : 1500; let v = Math.round(last * (1 + (rnd() - 0.4) * 0.05)); if (!weighTypo && i === 3 && date >= "2026-03-15") { v = 15000; weighTypo = b.dataset.id; } b.value = String(v); });
      await K.save("batch weigh (save)");
      if (weighTypo && !K.lines.some((l) => /15000/.test(l))) {
        const a = K.A(weighTypo);
        note(`batch weigh with one 15000 g typo (${a.name}): ${K.toast()} :: prey size now: ${a.preySize ? JSON.stringify(a.preySize.aim) + " " + (a.preySize.msg || a.preySize.text || "") : "none"} · statusText ${a.statusText}`);
        if (!K.sheetOpen()) K.confused(`Done For All: Weigh took 15000 g for ${a.name} (last ${a.weights.length > 1 ? a.weights[1].g : "?"} g) with no question; its prey size aim is now ${a.preySize ? a.preySize.aim.join("–") : "?"} g`);
        // fix it from History (✏️)
        await K.openAnimal(weighTypo); await K.tap("atab", { t: "history" });
        const w = a.logs.find((l) => l.d.type === "weight" && +l.d.grams === 15000);
        const eb = w && K.T.$(`[data-act="editlog"][data-uid="${w.uid}"]`);
        if (eb) { await K.click(eb, "editlog"); K.fill("e_g", "1500"); await K.save("edit weight"); }
        check("the 15000 g typo fixed from History", K.A(weighTypo).lastW.g === 1500, JSON.stringify(K.A(weighTypo).lastW));
        weighTypo = "done";
      }
    }
    // sheds: In Blue then the shed a week later, ~every 50 days per adult (one per night picked at random)
    if (d % 3 === 0) {
      const act = K.model().active.filter((a) => a.status !== "blue");
      const a = act[Math.floor(rnd() * act.length)];
      if (a) { await K.openAnimal(a.id); const q = K.find("quickblue", { id: a.id }); if (q) await K.tap("quickblue", { id: a.id }); else await K.logSheet(a.id, "blue"); }
      const blue = K.model().active.filter((x) => x.status === "blue" && x.blueSince && K.addDays(x.blueSince, 8) <= date);
      for (const b of blue.slice(0, 3)) await K.logSheet(b.id, "shed", {}, { pickq: rnd() < 0.85 ? "clean" : "pieces" });
    }
    // breeding season
    if (date === "2026-01-10") {
      for (const [dam, sire] of season.pairs) {
        await K.openAnimal(id(dam));
        const ok = K.find("brpairnew", { id: id(dam) });
        await K.tap("brpairnew", { id: id(dam) }, "open pairing");
        const s = K.T.$("#b_sire"); if (s) { s.value = id(sire); s.dispatchEvent(new K.w.Event("change", { bubbles: true })); await sleep(10); }
        await K.save("pairing");
        if (!/Logged|Paired|Saved/.test(K.toast())) note(`pairing ${dam}×${sire}: ${K.toast()} ${K.sherr()} (button on her page: ${!!ok})`);
      }
      check("8 pairings logged", K.allLogs().filter((l) => l.d.type === "pair").length === 8, String(K.allLogs().filter((l) => l.d.type === "pair").length));
      await K.more("breeding"); note("Breeding after pairing: " + K.text().slice(0, 400));
      const ms = K.timeRender("breeding"); note(`Breeding screen render ${ms.toFixed(0)} ms`);
    }
    if (date >= "2026-01-15" && date <= "2026-02-20" && wd === 2) {
      await K.more("breeding");
      const locks = K.T.$$('[data-act="brlock"]');
      for (const b of locks.slice(0, 3)) await K.click(b, "brlock");
      if (date === "2026-01-20") note(`locks on Breeding: ${locks.length} buttons; ${K.lastToasts(2)}`);
    }
    const stage = (type, dams, label) => { };
    if (date === "2026-03-05" || date === "2026-03-25") {
      const type = date === "2026-03-05" ? "ovul" : "preshed";
      for (const [dam] of season.pairs.slice(0, 6)) {
        await K.openAnimal(id(dam)); await K.tap("brpairnew", { id: id(dam) }, "open pairing");
        await K.tap("brpk", { v: type }); await K.save(type);
      }
      note(`${type} for 6: ${K.lastToasts(1)}`);
      await K.tab("today"); note("Today after " + type + ": " + K.text().slice(0, 300));
    }
    if (date === "2026-04-20") {
      // clutches: the first one logged on the wrong mother (Bea instead of Ada), then fixed with Edit
      for (const [i, [dam]] of season.pairs.slice(0, 6).entries()) {
        const on = i === 0 ? "Bea" : dam;
        await K.openAnimal(id(on)); await K.tap("brclutchnew", { id: id(on) }, "open clutch");
        K.fill("b_count", String(5 + Math.floor(rnd() * 4))); if (K.has("b_incf")) K.fill("b_incf", "89"); if (K.has("b_incname")) K.fill("b_incname", "Incubator 1");
        await K.save("clutch");
        note(`clutch on ${on}: ${K.toast()} ${K.sherr()}`);
      }
      // the fix: More → Breeding → the clutch → Edit → mother Ada
      await K.more("breeding");
      const row = K.T.$$('[data-act="brclutch"]').find((b) => /Bea/.test(b.textContent));
      if (row) { await K.click(row, "open clutch page"); const cid = row.dataset.id; await K.tap("bredit", { id: cid }); const s = K.T.$("#b_dam"); if (s) { s.value = id("Ada"); s.dispatchEvent(new K.w.Event("change", { bubbles: true })); await sleep(20); } const sv = K.T.$("#b_sire"); if (sv) { sv.value = id("Brutus"); sv.dispatchEvent(new K.w.Event("change", { bubbles: true })); } await K.save("edit clutch"); note("clutch moved to Ada: " + K.toast() + " " + K.sherr()); }
      else K.giveUp("couldn't find Bea's clutch on Breeding to fix the mother");
      const bm = () => K.allLogs().filter((l) => l.d.type === "clutch");
      check("6 clutches: the wrong one moved to Ada, Bea keeps her own", bm().length === 6 && bm().filter((l) => l.d.animalId === id("Ada")).length === 1 && bm().filter((l) => l.d.animalId === id("Bea")).length === 1, bm().map((l) => l.d.animalId).join(","));
      await K.tab("today"); note("Today with 6 clutches incubating: " + K.text().slice(0, 300));
      for (const n of ["Eve", "Ada", "Gia"]) { const a = K.A(id(n)); note(`${n}: status ${a.status} · ${a.statusText} · gravid ${a.gravid} · last 4: ${a.logs.slice().sort((x, y) => y.d.sortKey - x.d.sortKey).slice(0, 4).map((l) => l.d.date + " " + l.d.type + " sk" + l.d.sortKey).join(", ")}`); }
    }
    if (date === "2026-04-30") {
      await K.more("breeding");
      for (const b of K.T.$$('[data-act="brclutch"]')) { const cid = b.dataset.id; await K.more("breeding"); await K.tap("brclutch", { id: cid }); await K.tap("brcandle", { id: cid }); const good = K.T.$("#b_good"); if (good) K.fill("b_good", String(Math.max(1, +good.value - (rnd() < 0.5 ? 1 : 0)))); await K.save("candle"); }
      note("candled: " + K.lastToasts(1));
    }
    if (date === "2026-05-20") {
      await K.more("breeding"); const b = K.T.$('[data-act="brclutch"]'); if (b) { const cid = b.dataset.id; await K.tap("brclutch", { id: cid }); await K.tap("brloss", { id: cid }); await K.save("egg loss"); note("egg loss: " + K.toast()); }
    }
    if (date === "2026-06-15") {
      // hatch day for all, hatchlings added (Add All tapped twice on the first clutch)
      await K.more("breeding");
      const ids = K.T.$$('[data-act="brclutch"]').map((b) => b.dataset.id);
      for (const [i, cid] of ids.entries()) {
        await K.more("breeding"); await K.tap("brclutch", { id: cid }); await K.tap("brhatch", { id: cid }); await K.save("hatch");
        await K.tap("brhatchlings", { id: cid });
        const nameBoxes = K.T.$$('#sheethost input[id^="b_n"]');
        nameBoxes.forEach((nb, j) => { const m = K.T.$("#b_m" + j); if (m) m.value = j % 3 === 0 ? "Pastel Clown" : j % 3 === 1 ? "Clown" : "Normal"; const x = K.T.$("#b_x" + j); if (x) x.value = j % 2 ? "Female" : "Male"; });
        const n0 = K.model().active.length;
        const all = K.T.$('#sheethost [data-act="brmakeall"]');
        if (all) { all.click(); if (i === 0) all.click(); await sleep(60); }
        const n1 = K.model().active.length;
        if (i === 0) { note(`Add All tapped twice: ${nameBoxes.length} hatchlings, active ${n0} → ${n1}; ${K.lastToasts(2)}`); if (n1 - n0 > nameBoxes.length) dupHatch = n1 - n0 - nameBoxes.length; }
      }
      check("Add All tapped twice adds each hatchling once", dupHatch === 0, String(dupHatch));
      const hatch = K.model().active.filter((a) => a.hatched === "2026-06-15" || (a.stage === "baby"));
      hatchedIds = hatch.map((a) => a.id);
      note(`hatchlings: ${hatch.length} (e.g. ${hatch.slice(0, 3).map((a) => `${a.name} ${a.morph} ${a.sex} every ${a.feedDays} prey ${a.prey}`).join("; ")})`);
      check("hatchlings start with a feeding schedule from the guide", hatch.every((a) => a.feedDays > 0), hatch.map((a) => a.feedDays).join(","));
      await K.tab("today"); const ms = K.timeRender("today"); note(`Today with ${K.model().active.length} animals: ${ms.toFixed(0)} ms render; ${K.model().todayRows.length} rows`);
      // the hatchlings eat rat pups: give each one the freezer feeder (Edit), as a breeder does after the first shed
      for (const hid of hatchedIds) { await K.openAnimal(hid); await K.tap("editanimal", { id: hid }); const fz = K.T.$("#a_fz"); const o = fz && [...fz.options].find((x) => x.textContent === "Rat Pup"); if (o) fz.value = o.value; await K.save("edit hatchling"); }
    }
    // sales Aug–Oct: the hatchlings that aren't holdbacks (every 4th is held back)
    if (date >= "2026-08-01" && date <= "2026-10-31" && wd === 5 && hatchedIds.length) {
      const left = hatchedIds.filter((h, i) => i % 4 !== 0 && K.A(h) && !K.A(h).archived);
      holdbacks = hatchedIds.filter((h, i) => i % 4 === 0);
      for (const h of left.slice(0, 3)) {
        await K.tab("money"); await K.tap("sale");
        K.fill("m_what", K.A(h).name); const an = K.T.$("#m_animal"); if (an) { an.value = h; an.dispatchEvent(new K.w.Event("change", { bubbles: true })); await sleep(10); }
        K.fill("m_price", "250"); if (K.has("m_fee")) K.fill("m_fee", "12.50"); if (K.has("m_buyer")) K.fill("m_buyer", "Buyer " + (sold + 1));
        const arch = K.T.$("#m_arch"); if (arch) arch.checked = true;
        await K.tap("pickc", { v: "Animal" });
        await K.save("sale");
        if (/Archived As Sold/.test(K.toast())) sold++; else note("sale: " + K.toast() + " " + K.sherr() + (arch ? "" : " (no Archive As Sold box)"));
      }
    }
    if (d % 30 === 0) {
      for (const t of ["animals", "today", "log", "money"]) { await K.tab(t); K.timeRender(t + ` (${K.model().animals.length} animals, ${K.allLogs().length} entries)`.replace(/\(\d+ animals, \d+ entries\)/, "")); }
      note(`day ${d}: ${K.model().animals.length} animals (${K.model().active.length} active), ${K.allLogs().length} entries, localStorage ${(JSON.stringify(K.dump()).length / 1024).toFixed(0)} KB`);
    }
  }
  // end: checks
  note(`sold ${sold}, holdbacks ${holdbacks.length}, active ${K.model().active.length}, archived ${K.model().animals.filter((a) => a.archived).length}`);
  check("every sold hatchling is archived as sold", K.model().animals.filter((a) => a.archived).every((a) => a.archivedWhy === "sold" || /sold/i.test(String(a.archivedWhy))), K.model().animals.filter((a) => a.archived).map((a) => a.archivedWhy).join(","));
  check("holdbacks stay active", holdbacks.every((h) => K.A(h) && !K.A(h).archived));
  const fzNow = K.fz(), start = expectedFz;
  const pullsBySize = {}; K.allLogs().filter((l) => l.d.type === "freezer").forEach((l) => { const f = K.model().allFreezer.find((x) => x.id === l.d.item); if (!f) return; pullsBySize[f.name] = (pullsBySize[f.name] || 0) + (l.d.kind === "pull" ? -l.d.qty : l.d.kind === "buy" || l.d.kind === "add" ? +(l.d.qty || 0) : 0); });
  note("freezer now " + JSON.stringify(fzNow) + " · net freezer entries " + JSON.stringify(pullsBySize));
  check("freezer counts never below 0", Object.values(fzNow).every((n) => n >= 0));
  // the feeds ↔ pulls: each feed with a freezer item and stock takes one
  const feeds = K.allLogs().filter((l) => l.d.type === "feed").length;
  note(`feeds ${feeds}, refusals ${K.allLogs().filter((l) => l.d.type === "refuse").length}, pulls ${K.allLogs().filter((l) => l.d.type === "freezer" && l.d.kind === "pull").length}, sheds ${K.allLogs().filter((l) => l.d.type === "shed").length}`);
  await K.tab("money"); note("Money at year end: " + K.text().slice(0, 300));
  check("no thrown errors", !K.errorsSeen.length, K.errorsSeen.slice(0, 3).join(" | "));
  // a cold start at the end
  await K.reopen(); note("final cold start: " + K.times["cold start"].slice(-1)[0].toFixed(0) + " ms");
  for (const t of ["animals", "today", "log", "money"]) { await K.tab(t); K.timeRender(t + " (end)"); }
  await K.more("breeding"); K.timeRender("breeding (end)"); note("Breeding at the end: " + K.text().slice(0, 300));
  const sizes = Object.entries(K.dump()).map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1]).slice(0, 12);
  note("storage by key (chars): " + sizes.map(([k, n]) => `${k} ${(n / 1e6).toFixed(2)}M`).join(", "));
  K.finish(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
