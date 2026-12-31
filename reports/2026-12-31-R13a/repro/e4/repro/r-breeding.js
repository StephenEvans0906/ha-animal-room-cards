// E4 repro: breeding, as a breeder and a corn snake keeper meet it (test build).
//  A. Log A Clutch picks the father by itself: with no pairing logged and exactly one active male of ANY species, he is
//     preselected (rbreedui.js lastMale ignores the species), so a corn snake's clutch saved as is gets the ball python
//     as father, and the hatchlings are added "with Noodle as father". Log Pairing does the same.
//  B. A female logged In Blue, then her Pre-lay Shed, then her clutch: the moment the clutch is saved she is "Feed Overdue
//     25d" (due the day after the pre-lay shed) and Today asks "Fed While You Were Away?"; without the In Blue entry the
//     same female is due a week after laying.
// Run: REPO=<checkout> node r-breeding.js   (prints ✓ / ✗ lines; writes ../out/r-breeding.txt)
const fs = require("fs"), path = require("path");
const { keeper, sleep } = require("./keeper.js");
const out = [], ok = (c, s) => { out.push(`${c ? "✓" : "✗"} ${s}`); };
(async () => {
  // ---- A ----
  let K = await keeper("r-breeding-a", { start: "2026-06-01", hour: 18 });
  await K.addAnimal("Maize", { a_species: "Corn Snake" }, { picks: "Female" });
  await K.addAnimal("Noodle", { a_species: "Ball Python" }, { picks: "Male" });
  const m = K.idOf("Maize");
  await K.openAnimal(m); await K.tap("brclutchnew", { id: m });
  const sel = K.T.$("#b_sire"); out.push(`A. Log A Clutch on Maize (corn snake): Father box shows "${sel.options[sel.selectedIndex].textContent}" (options: ${[...sel.options].map((o) => o.textContent).join(" / ")})`);
  ok(!sel.value, "A. no father is picked for her by itself (Noodle is a ball python and was never paired with her)");
  K.fill("b_count", "12"); await K.save("clutch");
  const c = K.allLogs().find((l) => l.d.type === "clutch");
  out.push(`A. saved clutch: ${K.toast()} · mateId ${JSON.stringify(c.d.mateId || (c.d.extra && c.d.extra.mateId) || null)} what ${JSON.stringify(c.d.what || null)}`);
  ok(!(c.d.mateId || c.d.what), "A. the clutch is saved with no father unless one was picked");
  await K.more("breeding"); const cid = K.T.$('[data-act="brclutch"]').dataset.id;
  K.T.setNow(K.at("2026-08-01", 18)); K.R.refresh(); K.R.render();
  await K.tap("brclutch", { id: cid }); await K.tap("brhatch", { id: cid }); await K.save("hatch"); await K.tap("brhatchlings", { id: cid });
  out.push(`A. hatchlings sheet: ${K.sheet().slice(0, 180)}`);
  await K.close();
  await K.openAnimal(m); await K.tap("brpairnew", { id: m }); const ps = K.T.$("#b_sire");
  out.push(`A. Log Pairing on Maize: Paired With shows "${ps.options[ps.selectedIndex].textContent}"`);
  ok(!/Noodle/.test(ps.options[ps.selectedIndex].textContent), "A. Log Pairing doesn't preselect a male of another species");
  // ---- B ----
  K = await keeper("r-breeding-b", { start: "2026-03-01", hour: 20 });
  for (const n of ["Eve", "Ada"]) await K.addAnimal(n, { a_species: "Ball Python", a_feed: "10", a_lastfed: "2026-03-01" }, { picks: "Female" });
  await K.addAnimal("Cosmo", { a_species: "Ball Python", a_feed: "60", a_lastfed: "2026-03-01" }, { picks: "Male" }); // (a male on a long schedule, so only the females can come due)
  const eve = K.idOf("Eve"), ada = K.idOf("Ada");
  const on = async (d) => { K.T.setNow(K.at(d, 20)); K.R.refresh(); K.R.render(); };
  for (const id of [eve, ada]) { await K.openAnimal(id); await K.tap("brpairnew", { id }); await K.save("pairing"); }
  await on("2026-03-12"); await K.openAnimal(eve); await K.tap("quickblue", { id: eve }); out.push(`B. Mar 12, Eve: ${K.toast()}`);
  await on("2026-03-25");
  for (const id of [eve, ada]) { await K.openAnimal(id); await K.tap("brpairnew", { id }); await K.tap("brpk", { v: "preshed" }); await K.save("preshed"); }
  out.push(`B. Mar 25 pre-lay sheds: Eve "${K.A(eve).statusText}", Ada "${K.A(ada).statusText}"`);
  await on("2026-04-20");
  for (const id of [eve, ada]) { await K.openAnimal(id); await K.tap("brclutchnew", { id }); K.fill("b_count", "6"); await K.save("clutch"); }
  out.push(`B. Apr 20 after the clutches: Eve "${K.A(eve).statusText}" · Ada "${K.A(ada).statusText}"`);
  await K.tab("today"); const t = K.text(); out.push(`B. Today: ${t.slice(0, 260)}`);
  ok(K.A(eve).statusText === K.A(ada).statusText, "B. Eve (logged In Blue before her pre-lay shed) gets the same first feed after laying as Ada");
  ok(!/Fed While You Were Away/.test(t), "B. no \"Fed While You Were Away?\" card: nobody was away, she just laid");
  const txt = out.join("\n"); console.log(txt); fs.writeFileSync(path.join(__dirname, "..", "out", "r-breeding.txt"), txt + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
