// Leaflitter guide features on screen (test1305): an entry's page shows Bin Mates (Springtails For This Bin, each
// opening its page; Keep It In Its Own Bin with its reasons, no isopod offered as a mix), a springtail's page lists
// Isopods It Suits by genus (a chip searches that genus); Compare picks another by search and shows the ten rows side by side,
// differences marked "≠ Differs" with a class, the temperature overlap; Back walks Compare → entry → list; the guide's
// home shows Your Colonies (linked entries with colony names) and Recently Viewed (this phone, last 10) above the search,
// hidden while searching; labels Title Case.
const { boot, check, done } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  const G = a.w.ARC.ISOGUIDE;
  const tc = (t) => t.split(/\s+/).filter((w) => /^[a-z]/.test(w) && !/^(in|sp\.)$/.test(w)).length === 0;
  await a.tab("more");
  await a.click("#guideopen", 80);
  check(!a.$("#gmine") && !a.$("#grecent") && a.$("#ghome") && a.$("#gq"), "a new phone: no Your Colonies or Recently Viewed yet");

  // ---- Bin Mates ----
  await a.click('#glist [data-gid="cubaris-rubber-ducky"]', 80);
  const mx = a.$("#gmixes");
  const heads = [...mx.querySelectorAll('.gsub[role="heading"]')].map((x) => x.textContent.trim());
  check(mx && /Bin Mates/.test(mx.textContent) && !/Mixes Well/.test(mx.textContent) && heads.join("|") === "Springtails For This Bin|Keep It In Its Own Bin", `an entry has a Bin Mates section: Springtails For This Bin, then Keep It In Its Own Bin (${heads.join("|")})`);
  const sps = [...mx.querySelectorAll("button.grow[data-gid]")].map((x) => x.dataset.gid);
  check(sps.length === G.mixes(G.byId("cubaris-rubber-ducky")).springtails.length && sps.length >= 3 && sps.every((id) => id.startsWith("springtail-")) && /Shares 70–80°F\. Same moisture\./.test(mx.textContent), `Rubber Ducky lists the springtails that fit (${sps.join(", ")})`);
  check(/A fast breeder in its bin would crowd it out\./.test(mx.textContent) && /When two species share a bin, one usually outcompetes the other\./.test(mx.textContent) && !/outcompete it:/.test(mx.textContent) && !mx.querySelector(".gchips"), "it says why it keeps its own bin, with no list of fast breeders");
  check([...mx.querySelectorAll("[data-gid]")].every((x) => G.byId(x.dataset.gid).kind === "springtail"), "no other isopod is offered as a bin mate");
  await a.click(mx.querySelector('[data-gid="springtail-tropical-pink"]'), 80);
  check(/Tropical Pink Springtails/.test(a.$("#mtitle").textContent), "a springtail in the list opens its page");
  const smx = a.$("#gmixes");
  check(/Isopods It Suits/.test(smx.textContent) && /Suits \d+ isopod species in the guide: humid and medium bins/.test(smx.textContent) && smx.querySelector("[data-ggen]") && !a.$("#guseset"), "a springtail's page lists what it suits by genus, and has no Use These Settings");
  const gen = smx.querySelector("[data-ggen]").dataset.ggen;
  await a.click(smx.querySelector("[data-ggen]"), 80);
  check(a.$("#gq") && a.$("#gq").value === gen && a.$$("#glist [data-gid]").length >= 1 && !a.$("#gmine") && !a.$("#grecent"), `a genus chip searches it (${gen}); the home sections hide while searching`);
  a.type("#gq", "");
  check(a.$("#grecent") && a.$$('#grecent [data-gid]').map((x) => x.dataset.gid).join() === "springtail-tropical-pink,cubaris-rubber-ducky", "clearing the search brings back Recently Viewed, newest first");
  const hp = await boot(); await hp.tab("more"); await hp.click("#guideopen", 80);
  await hp.click('#glist [data-gid="porcellio-hoffmannseggi"]', 80);
  check(/Springtails only last on the damp side of its bin\./.test(hp.$("#gmixes").textContent) && /may eat molting isopods/.test(hp.$("#gmixes").textContent) && /Other Porcellio species may hybridize/.test(hp.$("#gmixes").textContent), "Hoffmannseggi: damp-side springtails, molt eating, same genus");

  // ---- Compare ----
  await a.click('#grecent [data-gid="cubaris-rubber-ducky"]', 80);
  check(/Rubber Ducky/.test(a.$("#mtitle").textContent) && a.$("#gcmp"), "Recently Viewed opens the entry; it has Compare");
  await a.click("#gcmp", 80);
  check(/^Compare Rubber Ducky$/.test(a.$("#mtitle").textContent.trim()) && a.$("#gcq") && !a.$('#gclist [data-gcw="cubaris-rubber-ducky"]') && a.$$("#gclist [data-gcw]").length === G.list.length - 1, "Compare lists every other entry to pick");
  a.type("#gcq", "dairy");
  check(a.$('#gclist [data-gcw="laevis-dairy-cow"]') && a.$$("#gclist [data-gcw]").length < 10, "its search narrows in place");
  await a.click('#gclist [data-gcw="laevis-dairy-cow"]', 80);
  const tab = a.$("#gcmptab");
  check(tab && [...tab.querySelectorAll("thead th")].map((x) => x.textContent.trim()).join("|") === "Rubber Ducky|Dairy Cow", "side by side: Rubber Ducky and Dairy Cow");
  const rows = [...tab.querySelectorAll("tbody[data-row]")].map((tb) => ({ k: tb.dataset.row, l: tb.querySelector("th").textContent, v: [...tb.querySelectorAll("td")].map((x) => x.textContent), diff: tb.classList.contains("gdiff") }));
  check(rows.map((r) => r.k).join() === "diff,moist,t,overlap,vent,sz,breed,pro,temper,spring,price", "the ten rows plus Temp Overlap");
  const R = Object.fromEntries(rows.map((r) => [r.k, r]));
  check(R.moist.v.join("|") === "Humid|Medium" && R.moist.diff && /≠ Differs/.test(R.moist.l) && R.t.v.join("|") === "70–80°F|About 60–85°F" && R.overlap.v[0] === "Overlap 70–80°F" && !R.overlap.diff, "differences have the class and a text marker; temperatures show their overlap");
  check(rows.filter((r) => r.diff).every((r) => /≠ Differs/.test(r.l)) && rows.filter((r) => !r.diff).every((r) => !/Differs/.test(r.l)), "only the rows that differ are marked");
  check(R.temper.v.join("|") === "Peaceful|May Eat Molting Isopods" && R.price.v[0] === "Over ~$100 (Varies)" || R.price.v[0].endsWith("(Varies)"), "values as the guide shows them");
  check(/^\d+ of 10 differ: marked ≠ Differs\.$/.test(a.$("#gcsum").textContent.trim()), `a summary sentence (${a.$("#gcsum").textContent.trim()})`);
  const labels = [a.$("#mtitle").textContent, ...rows.map((r) => r.l.replace("≠", "")), a.$("#gcagain").textContent, a.$("#gcq") ? "" : "", ...[...tab.querySelectorAll("thead th")].map((x) => x.textContent)].map((x) => x.trim()).filter(Boolean);
  check(labels.every(tc), `compare labels are Title Case (${labels.filter((t) => !tc(t)).join(" | ")})`);
  await a.click("#gcagain", 80);
  check(a.$("#gcq") && a.$("#gcq").value === "", "Compare Another goes back to the pick");
  await a.click('#gclist [data-gcw="porcellio-scaber"]', 80);
  await a.back();
  check(a.$("#gcq") && !a.$("#gcmptab"), "Back from the table goes to the pick");
  await a.back();
  check(/Rubber Ducky/.test(a.$("#mtitle").textContent) && a.$("#gmixes") && !a.$("#gcq"), "Back from the pick goes to the entry");
  await a.click("#gcmp", 80); await a.click("#gcback", 60);
  check(a.$("#gmixes"), "‹ Rubber Ducky goes back to the entry");
  await a.back();
  check(a.$("#gq") && !a.$("#gback"), "Back from the entry goes to the list");

  // ---- Your Colonies ----
  await a.click("#close", 60);
  await a.tab("colonies");
  for (const nm of ["Ducky Tub A", "Ducky Tub B", "Cow Bin"]) {
    await a.click("#addbtn", 60); a.type("#newname", nm);
    await a.click(`[data-gadd="${nm.startsWith("Cow") ? "laevis-dairy-cow" : "cubaris-rubber-ducky"}"]`, 30).catch(() => {});
    await a.click("#addgo", 300);
  }
  // a bin named without a guide match, picked from the guide instead
  check(a.bins().filter((x) => x.d.guide === "cubaris-rubber-ducky").length === 2 && a.bins().some((x) => x.name === "Cow Bin" && x.d.guide === "laevis-dairy-cow"), `three linked colonies (${a.bins().map((x) => `${x.name}:${x.d.guide}`).join(", ")})`);
  await a.tab("more"); await a.click("#guideopen", 80);
  const mine = a.$$("#gmine [data-gid]").map((x) => `${x.dataset.gid}=${x.querySelector("small").textContent}`);
  check(mine.join(" | ") === "laevis-dairy-cow=Cow Bin | cubaris-rubber-ducky=Ducky Tub A, Ducky Tub B", `Your Colonies: each linked entry with its colonies (${mine.join(" | ")})`);
  check(a.$("#ghome").compareDocumentPosition(a.$("#gq")) & 4 && /Your Colonies/.test(a.$("#gmine [role=heading]").textContent) && /Recently Viewed/.test(a.$("#grecent [role=heading]").textContent), "both sections are headed and come before the search");
  await a.click('#gmine [data-gid="laevis-dairy-cow"]', 80);
  check(/Dairy Cow/.test(a.$("#mtitle").textContent), "a Your Colonies row opens its entry");
  await a.back();
  check(a.$$("#grecent [data-gid]")[0].dataset.gid === "laevis-dairy-cow", "and it is now first in Recently Viewed");
  for (const e of G.list.slice(0, 12)) G.remember(e.id);
  await a.click('[data-gf="dry"]', 60);
  check(a.$$("#grecent [data-gid]").length === 10, "Recently Viewed keeps the last 10");
  done("test1305");
})().catch((e) => { console.error(e); process.exit(1); });
