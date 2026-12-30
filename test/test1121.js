// Isopod guide v2, on screen (test1121): an entry shows "Sources: … · Checked Dec 2026" (morphs too, and the colony's
// guide block); an approximate entry says what is genus-level; the Springtails filter lists every culture (the first five and the two added Dec 29); a springtail
// entry adds a springtail culture (Kind set, linked to that entry, with that species' care, test1260); picking for an isopod colony never
// offers a springtail; toasts confirm; labels stay Title Case.
const { boot, check, done } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  const G = a.w.ARC.ISOGUIDE;
  await a.tab("more");
  check(new RegExp(`Care for ${G.count()} species and morphs`).test(a.$("#guideopen").textContent) && G.count() >= 150, `More: ${a.$("#guideopen").textContent.trim()}`);
  await a.click("#guideopen", 80);
  const NS = G.springCount();
  check(NS >= 5 && new RegExp(`^${G.count()} Species And Morphs · ${NS} Springtails$`).test(a.$("#gcount").textContent.trim()), `the count line (${a.$("#gcount").textContent.trim()})`);

  // sources on an entry, a morph and an approximate entry
  await a.click('#glist [data-gid="porcellio-scaber"]', 80);
  const s1 = a.$("#gsrc") && a.$("#gsrc").textContent;
  check(/^Sources: .+ · Checked Dec 2026$/.test(s1 || "") && /Wikipedia/.test(s1), `an entry shows its sources (${s1})`);
  await a.click('.modal .gchips [data-gid="scaber-dalmatian"]', 80);
  check(/^Sources: .+ · Checked Dec 2026$/.test((a.$("#gsrc") || {}).textContent || ""), "a morph shows its sources");
  await a.click("#gback", 60);
  a.type("#gq", "Shrimp");
  await a.click('#glist [data-gid="cubaris-shrimp"]', 80);
  check(/Approximate: /.test(a.$(".modal").textContent) && /About /.test(a.$(".modal").textContent), "an approximate entry says what is genus-level and marks About");
  await a.click("#gback", 60);
  a.type("#gq", "");

  // the Springtails filter and a springtail entry
  await a.click('[data-gf="springtail"]', 60);
  const ids = a.$$("#glist [data-gid]").map((x) => x.dataset.gid);
  check(ids.length === NS && ids.every((id) => id.startsWith("springtail-")) && ["springtail-silver", "springtail-tropical-pink", "springtail-orange", "springtail-temperate-white", "springtail-tropical-white"].every((id) => ids.includes(id)) && new RegExp(`^${NS} Of \\d+ Shown$`).test(a.$("#gcount").textContent.trim()), `the Springtails filter lists every culture (${ids.join(", ")})`);
  await a.click('#glist [data-gid="springtail-temperate-white"]', 80);
  check(/Folsomia candida/.test(a.$(".modal").textContent) && /Checked Dec 2026/.test(a.$(".modal").textContent) && !/Starter Price|Temperament|Protein & Calcium/.test(a.$(".modal").textContent), "a springtail entry: its care, sources, no isopod-only rows");
  check(/Add This Culture/.test(a.$("#gaddsp").textContent), "its button says Add This Culture");
  await a.click("#gaddsp", 80);
  check(a.$("#newkind").value === "springtail" && a.$("#newname").value === "Temperate White Springtails" && /Care from the guide: Temperate White Springtails \(Folsomia candida\)/.test(a.$("#gsug").textContent), "the Add form opens as a springtail culture with the name and its guide line");
  await a.click("#addgo", 300);
  const sp = a.bins().find((x) => x.name === "Temperate White Springtails");
  check(sp && sp.d.kind === "springtail" && sp.d.guide === "springtail-temperate-white" && /Folsomia candida/.test(sp.d.care.name) && /60-75°F/.test(sp.d.care.temperature) && /✅ Added Temperate White Springtails/.test(a.toast()), `it is added as a springtail culture (${a.toast()})`);

  // a colony: its guide block shows the sources; picking never offers a springtail
  await a.tab("colonies");
  await a.click("#addbtn", 60);
  a.type("#newname", "Ember Bee");
  check(/Care from the guide: Ember Bee \(Ardentiella sp\. "Ember Bee"\)/.test(a.$("#gsug").textContent), "Ember Bee is found under its current genus");
  await a.click("#addgo", 300);
  await a.click('[data-open="Ember Bee"]', 80);
  check(/Sources: .+ · Checked Dec 2026/.test(a.$(".modal").textContent), "the colony's guide block shows the sources");
  await a.click("#gpick", 80);
  check(!a.$('[data-gf="springtail"]'), "no Springtails filter when picking for a colony");
  a.type("#gq", "springtail");
  check(!a.$$("#glist [data-gid]").some((x) => x.dataset.gid.startsWith("springtail-")), "and no springtail in its search");
  a.type("#gq", "");
  check(new RegExp(`^${G.count()} Species And Morphs$`).test(a.$("#gcount").textContent.trim()), "its count leaves the springtails out");
  done("test1121");
})().catch((e) => { console.error(e); process.exit(1); });
