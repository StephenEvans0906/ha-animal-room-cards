// Corkbark's first add (test1382): Add An Animal shows the few fields that matter (Name, Species with Popular picks from
// the care guide, Life Stage, Type, Feeding) and keeps the rest in a closed More Details (open when editing); a Popular
// pick fills the species and its feeding from the guide; a name alone saves; Save stays on screen (sticky). Right after,
// a card under the first animal offers Fed Today / Weigh / Add A Photo; it shows once (Got It, or a tap on it or on the
// animal puts it away, also after a restart), and a phone that already had animals never sees it.
const { boot } = require("./reptile-app-rig.js");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const fs = require("fs"), path = require("path");
const guideSrc = ["rguide.js", "rguide-data.js"].map((f) => fs.readFileSync(path.join(__dirname, "../apps/reptile/www", f), "utf8"));
const withGuide = (w) => { const ap = w.document.head.appendChild.bind(w.document.head); w.document.head.appendChild = (el) => { if (el.tagName === "SCRIPT" && /rguide/.test(el.src)) { const i = /data/.test(el.src) ? 1 : 0; setTimeout(() => { w.eval(guideSrc[i]); el.onload && el.onload(); }, 0); return el; } return ap(el); }; };
(async () => {
  const t = await boot({}, undefined, withGuide);
  await t.click('[data-act="addanimal"]'); await t.sleep(80);
  const det = t.$("details.moredet");
  check(det && !det.open, "More Details starts closed for a new animal");
  const shown = ["a_name", "a_species"].every((id) => !t.$(`#${id}`).closest("details.moredet")); // (up front: in the Basics section with the kit, never under More Details)
  const hidden = ["a_morph", "a_fz", "a_enc", "a_notes", "a_gear0", "a_qsince"].every((id) => t.$(`#${id}`) && t.$(`#${id}`).closest("details"));
  check(shown && hidden && !t.$('[data-act="picks"]').closest("details") === false, "Name and Species up front; sex, morph, freezer, gear, quarantine and notes under More Details");
  check(t.$(".sheet .acts.stick"), "the Save row is sticky");
  const pop = t.$$('#a_sugg [data-act="guse"]').map((b) => b.textContent.trim());
  check(pop.length >= 5 && pop.includes("Leopard Gecko") && pop.includes("Ball Python"), `Popular picks from the guide (${pop.join(", ")})`);
  await t.click('#a_sugg [data-act="guse"][data-id="leopard-gecko"]'); await t.sleep(40);
  check(t.$("#a_species").value === "Leopard Gecko" && t.$("#a_guide").value === "leopard-gecko" && +t.$("#a_feed").value > 0 && t.$('[data-act="pickt"][data-v="lizard"]').getAttribute("aria-pressed") === "true", `a pick fills species, type and feeding (every ${t.$("#a_feed").value} days)`);
  t.fill("a_name", "mango"); await t.click('[data-act="save"]'); await t.sleep(40);
  check(t.R.db.lists.animals.length === 1 && t.R.db.lists.animals[0].summary === "Mango" && /Added Mango/.test(t.toast()), "saved, Title Case name, with a toast");

  // the first-animal card
  const hint = () => t.$(".hintcard");
  check(hint() && /Mango Is In/.test(hint().textContent) && hint().querySelector('[data-act="quickfeed"]') && hint().querySelector('[data-kind="weight"]') && hint().querySelector('[data-act="photo"]'), "right after: Mango Is In with Fed Today, Weigh and Add A Photo");
  const hb = [...hint().querySelectorAll("button")].map((b) => b.textContent.trim());
  check(hb.every((b) => b.split(/\s+/).every((w) => !/^[a-z]/.test(w))), `its buttons are Title Case (${hb.join(" | ")})`);
  await t.click('.hintcard [data-act="quickfeed"]'); await t.sleep(40);
  check(/Mango/.test(t.toast()) && t.R.db.lists.log.length === 1 && !hint(), "Fed Today logs it and the card goes");
  await t.click('.nav [data-t="today"]'); await t.click('.nav [data-t="animals"]');
  check(!hint(), "it doesn't come back");
  // edit: More Details open
  await t.click('[data-act="animal"]'); await t.click('.appbar [data-act="editanimal"]');
  check(t.$("details.moredet") && t.$("details.moredet").open && !t.$('#a_sugg [data-id="ball-python"]'), "editing: More Details open, no Popular picks");
  await t.click('[data-act="close"]');

  // Got It, and a restart
  const g = await boot({}, undefined, withGuide);
  await g.addAnimal("Pip");
  check(g.$(".hintcard"), "a new phone's first animal gets the card");
  await g.click('[data-act="hintok"]');
  check(!g.$(".hintcard") && g.w.localStorage.getItem("corkbark/hints"), "Got It puts it away");
  const g2 = await boot(g.dump(), undefined, withGuide);
  check(!g2.$(".hintcard") && g2.$$(".acard").length === 1, "and after a restart it stays away");
  // a phone that already had an animal (before this version) never sees it
  const old = { ...g.dump() }; delete old["corkbark/hints"];
  const o = await boot(old, undefined, withGuide);
  check(!o.$(".hintcard"), "an existing user never sees it");
  // no hint while samples are here
  const s = await boot({}, undefined, withGuide);
  await s.click('[data-act="samples"]'); await s.sleep(50);
  check(!s.$(".hintcard") && s.$(".samplebar"), "samples show the banner, not the first-animal card");
  if (failed) { console.log(`test1382: ${failed} failed`); process.exit(1); }
  console.log("test1382: all passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
