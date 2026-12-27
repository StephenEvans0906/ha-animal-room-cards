// Leaflitter guide, Use These Settings (test1306): from an entry's page (guide opened from More), pick a colony
// (those linked to this entry first, then the rest; springtail cultures and archived bins left out; none → it says so),
// a confirm screen says what it sets (guide link, care targets with what they were, care card filled or kept), saving
// goes through the same link path as Use For (guide, tgt, care.guide when the care card is the guide's or missing),
// the toast has Undo, and Undo puts back exactly the previous guide / tgt / care; Cancel and Back go back a step.
const { boot, tick, check, done } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  const tc = (t) => t.split(/\s+/).filter((w) => /^[a-z]/.test(w) && !/^(in|sp\.)$/.test(w)).length === 0;
  const openEntry = async (id) => { await a.tab("more"); await a.click("#guideopen", 80); await a.click(`#glist [data-gid="${id}"]`, 80); };
  const bin = (n) => a.bins().find((x) => x.name === n);
  const put = async (n, d) => { const it = a.lists().tanks.find((x) => x.summary === n); await a.card._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: it.uid, description: JSON.stringify({ ...JSON.parse(it.description || "{}"), ...d }) }); await tick(80); };

  // ---- no colonies yet ----
  await openEntry("porcellio-scaber");
  check(a.$("#guseset") && /Use These Settings/.test(a.$("#guseset").textContent), "an isopod entry has Use These Settings");
  await a.click("#guseset", 80);
  check(/^Use These Settings$/.test(a.$("#mtitle").textContent.trim()) && /No isopod colonies yet/.test(a.$("#gusnone").textContent), "with no colonies it says so");
  await a.click("#gusback", 60);
  check(a.$("#gmixes") && a.$("#guseset"), "‹ goes back to the entry");
  await a.click("#close", 60);

  // ---- colonies: linked, plain, hand-written care, a springtail culture, an archived bin ----
  await a.tab("colonies");
  const add = async (nm, pick) => { await a.click("#addbtn", 60); a.type("#newname", nm); if (pick && a.$(`[data-gadd="${pick}"]`)) await a.click(`[data-gadd="${pick}"]`, 30); await a.click("#addgo", 300); };
  await add("Scaber Tub", "porcellio-scaber");
  await add("Cow Bin", "laevis-dairy-cow");
  await add("Plain Tub", "none");
  await a.click("#addbtn", 60); a.$("#newkind").value = "springtail"; a.$("#newkind").dispatchEvent(new a.w.Event("change", { bubbles: true })); a.type("#newname", "Springtail Starter"); await a.click("#addgo", 300);
  // (the free plan holds 3 colonies: the 4th and 5th are written straight to the list)
  const mk = async (nm, d) => { await a.card._hass.callService("todo", "add_item", { entity_id: "todo.isopods", item: nm }); await tick(80); await put(nm, d); };
  if (!bin("Springtail Starter")) await mk("Springtail Starter", { id: "bin-sp", kind: "springtail" });
  await mk("Old Bin", { id: "bin-old", archived: true });
  const handCare = { name: "My Plain Tub Card", temperature: "Room temperature", edited: "2026-12-20" };
  await put("Plain Tub", { tgt: { moist: "dry", t: [60, 70] }, care: handCare });
  check(bin("Scaber Tub").d.guide === "porcellio-scaber" && bin("Cow Bin").d.guide === "laevis-dairy-cow" && !bin("Plain Tub").d.guide && bin("Springtail Starter").d.kind === "springtail" && bin("Old Bin").d.archived, `the colonies are set up (${a.bins().map((x) => x.name).join(", ")})`);

  await openEntry("porcellio-scaber");
  await a.click("#guseset", 80);
  const picks = a.$$("[data-gusepick]").map((x) => x.dataset.gusepick);
  check(picks.join("|") === "Scaber Tub|Cow Bin|Plain Tub", `linked colonies first, then the rest; no springtail culture or archived bin (${picks.join("|")})`);
  const heads = a.$$(".modal [role=heading]").map((x) => x.textContent.trim());
  check(heads.includes("Linked To Porcellio Scaber") && heads.includes("Other Colonies") && heads.every(tc), `headed sections (${heads.join(" | ")})`);
  check(/Now Dry · 60–70°F/.test(a.$('[data-gusepick="Plain Tub"]').textContent) && /Linked to Dairy Cow/.test(a.$('[data-gusepick="Cow Bin"]').textContent), "each row says its current targets and link");

  // ---- a hand-written care card is kept ----
  await a.click('[data-gusepick="Plain Tub"]', 80);
  const conf = a.$(".modal").textContent;
  check(/Use Porcellio Scaber's settings for Plain Tub\?/.test(conf) && /Care TargetsMedium · 60–85°F \(Was Dry · 60–70°F\)/.test(conf) && /Care CardYour Own Kept/.test(conf) && /Guide LinkPorcellio Scaber/.test(conf) && /Undo puts everything back\./.test(conf), "the confirm says what it sets");
  await a.click("#guseno", 60);
  check(a.$("#gmixes") && bin("Plain Tub").d.tgt.moist === "dry", "Cancel goes back to the entry and changes nothing");
  await a.click("#guseset", 60); await a.click('[data-gusepick="Plain Tub"]', 60);
  await a.back();
  check(a.$("[data-gusepick]") && !a.$("#gusego"), "Back from the confirm goes back to the colony pick");
  await a.click('[data-gusepick="Plain Tub"]', 60);
  const before = JSON.stringify(bin("Plain Tub").d);
  await a.click("#gusego", 300);
  let m = bin("Plain Tub").d;
  check(m.guide === "porcellio-scaber" && JSON.stringify(m.tgt) === '{"moist":"medium","t":[60,85]}' && JSON.stringify(m.care) === JSON.stringify(handCare), "saved: the guide link and targets; the hand-written care card kept");
  check(/^✅ Guide Linked: Porcellio Scaber · Targets Medium · 60–85°F · Your Care Card Kept/.test(a.toast()) && !a.w.document.getElementById("toastact").classList.contains("hidden"), `the toast confirms, with Undo (${a.toast()})`);
  check(a.$(".modal") && /Plain Tub/.test(a.$(".modal").textContent) && /Care Targets/.test(a.$(".modal").textContent) && !a.$("#gq"), "it lands on the colony, showing its targets");
  a.w.document.getElementById("toastact").click(); await tick(300);
  m = bin("Plain Tub").d;
  const strip = (d) => JSON.stringify({ guide: d.guide, tgt: d.tgt, care: d.care });
  check(strip(m) === strip(JSON.parse(before)) && /↩️ Undone/.test(a.toast()), "Undo puts back the exact guide, targets and care card");

  // ---- a colony linked elsewhere, its care card the guide's: replaced, and Undo brings the old one back ----
  await a.click("#close", 60);
  const cowBefore = bin("Cow Bin").d;
  await openEntry("porcellio-scaber");
  await a.click("#guseset", 80);
  await a.click('[data-gusepick="Cow Bin"]', 80);
  check(/Guide LinkPorcellio Scaber \(Was Dairy Cow\)/.test(a.$(".modal").textContent) && /Care CardFilled From The Guide/.test(a.$(".modal").textContent) && /Care TargetsMedium · 60–85°F(?! \(Was)/.test(a.$(".modal").textContent), "the confirm says the link it replaces, the targets (the same as Dairy Cow's since guide v2.2, so no Was), and that the care card is filled");
  const labels = [a.$("#mtitle").textContent, a.$("#gusego").textContent.replace(/^\S+\s/, ""), a.$("#guseno").textContent, a.$("#guseset") ? "" : "", ...a.$$(".modal .kv span").map((x) => x.textContent)].map((x) => x.trim()).filter(Boolean);
  check(labels.every(tc), `confirm labels are Title Case (${labels.filter((t) => !tc(t)).join(" | ")})`);
  await a.click("#gusego", 300);
  const cow = bin("Cow Bin").d;
  check(cow.guide === "porcellio-scaber" && cow.care.guide === "porcellio-scaber" && /Porcellio scaber/.test(cow.care.name) && JSON.stringify(cow.tgt) === '{"moist":"medium","t":[60,85]}', "saved: the scaber's link, targets and care card");
  check(/· Care Card Filled/.test(a.toast()), "the toast says the care card was filled");
  a.w.document.getElementById("toastact").click(); await tick(300);
  check(strip(bin("Cow Bin").d) === strip(cowBefore), "Undo puts the Dairy Cow link, targets and care card back exactly");
  // the springtail culture and the archived bin were never touched
  check(!bin("Springtail Starter").d.guide && !bin("Old Bin").d.guide, "the springtail culture and archived bin are untouched");

  // ---- picking for a colony (Pick From Guide) keeps Use For and offers no Use These Settings ----
  await a.click("#close", 60);
  await a.tab("colonies");
  await a.click('[data-open="Plain Tub"]', 80); await a.click("#gpick", 80);
  await a.click('#glist [data-gid="porcellio-scaber"]', 80);
  check(a.$('[data-guse="porcellio-scaber"]') && !a.$("#guseset") && a.$("#gcmp"), "from a colony: Use For it, Compare, no Use These Settings");
  done("test1306");
})().catch((e) => { console.error(e); process.exit(1); });
