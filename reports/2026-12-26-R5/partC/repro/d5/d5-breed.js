// D5: breeding and incubation, Make Animals against the free limit (with and without sample animals), Family Tree.
// Run: REPO=<checkout> node d5-breed.js   (writes ../out/d5-breed.txt)
const { boot, sleep, recorder } = require("./lib.js");
const { check, note, finish } = recorder("d5-breed");
const day = (d) => Date.parse(d + "T15:00:00");
const change = async (T, id, v) => { const el = T.w.document.getElementById(id); el.value = v; el.dispatchEvent(new T.w.Event("change", { bubbles: true })); await sleep(40); };
async function setup(withSamples) {
  const T = await boot({ now: day("2026-10-01") });
  if (withSamples) await T.click('[data-act="samples"]', 80);
  await T.addAnimal("Luna", { a_species: "Ball Python" });
  await T.tab("animals"); await T.click('[data-act="addanimal"]'); T.fill("a_name", "Atlas"); T.fill("a_species", "Ball Python"); await T.click('[data-act="picks"][data-v="Male"]'); await T.click('[data-act="save"]', 60);
  await T.R.db.lists.animals; // Luna: female
  await T.openAnimal("luna"); await T.click('[data-act="editanimal"][data-id="luna"]'); await T.click('[data-act="picks"][data-v="Female"]'); await T.click('#sheethost [data-act="save"]', 60);
  return T;
}
async function clutch(T) {
  await T.more("breeding");
  await T.click('.appbar [data-act="brclutchnew"]');
  if (T.$("#b_dam").value !== "luna") await change(T, "b_dam", "luna");
  if (T.$("#b_sire")) await change(T, "b_sire", "atlas");
  T.fill("b_count", "8"); if (T.$("#b_incf")) T.fill("b_incf", "88"); T.fill("b_date", "2026-10-01");
  await T.click('#sheethost [data-act="save"]', 80);
  return T.R.model.logs.map((l) => l.d).find((d) => d.type === "clutch");
}
(async () => {
  // ---- A: no samples
  let T = await setup(false);
  const c = await clutch(T);
  check("clutch logged on Luna with Atlas as mate", c && c.animalId === "luna" && c.mateId === "atlas", JSON.stringify(c));
  note("clutch page: " + T.text("main").slice(0, 600));
  await T.tab("today"); note("Today (Oct 1): " + T.$$(".trow, .card").map((x) => x.textContent.replace(/\s+/g, " ")).filter((x) => /Incubat|Hatch|Clutch/i.test(x)).slice(0, 3).join(" | "));
  T.setNow(day("2026-11-25")); T.R.refresh(); T.R.render(); await T.tab("today");
  note("Today (Nov 25): " + T.$$(".trow, .card").map((x) => x.textContent.replace(/\s+/g, " ")).filter((x) => /Incubat|Hatch|Clutch/i.test(x)).slice(0, 3).join(" | "));
  // hatch 8 on Nov 25
  await T.more("breeding"); const cb = T.$('[data-act="brclutch"]'); if (cb) await T.click(cb);
  const hb = T.$('[data-act="brhatch"]'); check("clutch page has Hatched", !!hb, T.acts().filter((x) => /^br/.test(x)).join(" | "));
  await T.click(hb); T.fill("b_count", "8"); await T.click('#sheethost [data-act="save"]', 80); note("hatch toast: " + T.toast());
  // Make Animals: 2 active (Luna, Atlas) → room 3
  const mk = T.$('[data-act="brhatchlings"]'); await T.click(mk);
  note("hatchlings sheet: " + T.sheet().slice(0, 300));
  await T.click('#sheethost [data-act="brmakeall"]', 120);
  check("Make All on Free with 2 active: 3 added, 5 wait", T.active().length === 5, `${T.active().length} active :: ${T.toasts.slice(-1)}`);
  const kid = T.R.model.animals.find((a) => a.clutchId === c.id);
  check("hatchling carries dam, sire, clutchId, hatched", kid && kid.dam === "luna" && kid.sire === "atlas" && kid.hatched === "2026-11-25", kid && JSON.stringify({ dam: kid.dam, sire: kid.sire, hatched: kid.hatched, stage: kid.stage, feedDays: kid.feedDays }));
  // Family tree
  await T.openAnimal(kid.id); await T.click(T.$$('[data-act="atab"]').find((b) => /Details/.test(b.textContent)));
  const fam = T.text("main").match(/Family.{0,300}/); note("hatchling Family card: " + (fam ? fam[0] : "none"));
  check("hatchling Family names Luna and Atlas as parents", fam && /Luna/.test(fam[0]) && /Atlas/.test(fam[0]));
  const famLinks = T.acts("main").filter((x) => /Luna|Atlas|Hatchling/.test(x)); note("family links: " + famLinks.join(" | "));
  const toLuna = T.$$('main [data-act="animal"]').find((b) => /Luna/.test(b.textContent));
  if (toLuna) { await T.click(toLuna); check("tapping Luna in the tree opens Luna", T.R.ui.animal === "luna", T.R.ui.animal); }
  await T.click(T.$$('[data-act="atab"]').find((b) => /Details/.test(b.textContent)));
  const famL = T.text("main").match(/Family.{0,300}/); note("Luna Family card: " + (famL ? famL[0] : "none"));
  check("Luna's Family shows Offspring 3 (1 clutch)", famL && /3/.test(famL[0]) && /Offspring/i.test(famL[0]));
  // archive a hatchling as Sold: still in the tree?
  await T.openAnimal(kid.id); await T.click(T.$$('[data-act="atab"]').find((b) => /Details/.test(b.textContent)));
  await T.click(`[data-act="archive"][data-id="${kid.id}"]`); note("archive first tap shows: " + T.acts("main").filter((x) => /arch/.test(x)).join(" | "));
  const sold = T.$$('[data-act="archwhy"]').find((b) => /Sold/.test(b.textContent)); if (sold) await T.click(sold, 60); note("archive toast: " + T.toast());
  await T.openAnimal("luna"); await T.click(T.$$('[data-act="atab"]').find((b) => /Details/.test(b.textContent)));
  note("Luna Family after one sold: " + ((T.text("main").match(/Family.{0,300}/) || [""])[0]));
  // the rest still waiting; room now 1 → Make All again
  await T.more("breeding"); const mk2 = T.$('[data-act="brhatchlings"]'); if (mk2) { await T.click(mk2); await T.click('#sheethost [data-act="brmakeall"]', 120); note("second Make All: " + T.toasts.slice(-1)); }
  check("no thrown errors (A)", !T.errors.length, T.errors.join(" | ").slice(0, 300));

  // ---- B: the same with the 3 sample animals still on the phone (they never count toward the limit)
  T = await setup(true);
  const c2 = await clutch(T);
  T.setNow(day("2026-11-25")); T.R.refresh(); T.R.render();
  await T.more("breeding"); await T.click('[data-act="brclutch"]'); await T.click('[data-act="brhatch"]'); T.fill("b_count", "8"); await T.click('#sheethost [data-act="save"]', 80);
  note("samples on: real active " + T.active().length + ", Gate.canAddActive " + T.R.Gate.canAddActive(T.R.model));
  await T.tab("animals"); await T.click('[data-act="addanimal"]'); const formOpens = !!T.$("#a_name"); await T.click('[data-act="close"]');
  check("with samples: ➕ Animal still opens the form (samples don't count)", formOpens);
  await T.more("breeding"); await T.click('[data-act="brhatchlings"]');
  note("hatchlings sheet with samples: " + T.sheet().slice(0, 260));
  await T.click('#sheethost [data-act="brmakeall"]', 120);
  check("with samples on: Make All adds 3 (as ➕ Animal would), not refused", T.active().length === 5, `${T.active().length} real active :: toasts ${JSON.stringify(T.toasts.slice(-2))} :: sheet ${T.sheet().slice(0, 120)}`);
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
